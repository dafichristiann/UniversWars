import { ENEMIES, getUnitStats, SKILLS, UNITS } from '../data/gameData';
import {
  BattleEntity,
  BattleSnapshot,
  FloatingText,
  Particle,
  Projectile,
  SaveData,
  StageDef
} from '../types/game';
import { soundManager } from '../utils/soundManager';
import { spriteLoader } from '../utils/spriteLoader';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 540;
export const GROUND_Y = 435;
export const PLAYER_CASTLE_X = 105;
export const ENEMY_CASTLE_X = 1175;

interface ScheduledSpawn {
  time: number;
  enemyId: string;
  spawned: boolean;
}

export class BattleEngine {
  private stage: StageDef;
  private save: SaveData;
  private onSnapshot: (snap: BattleSnapshot) => void;
  private onFinish: (victory: boolean, goldEarned: number, gemsEarned: number, timeElapsed: number) => void;

  private status: BattleSnapshot['status'] = 'playing';
  private timeElapsed = 0;
  private food = 100;
  private maxFood = 200;
  private foodRegenRate = 18;
  private inBattleFoodLevel = 1;

  private playerCastleHp: number;
  private playerCastleMaxHp: number;
  private enemyCastleHp: number;
  private enemyCastleMaxHp: number;

  private entities: BattleEntity[] = [];
  private projectiles: Projectile[] = [];
  private texts: FloatingText[] = [];
  private particles: Particle[] = [];

  private unitCooldowns: Record<string, number> = {};
  private skillCooldowns: Record<string, number> = {};
  private towerTimer = 0;
  private endlessWaveTimer = 2.0;
  private endlessDifficulty = 1;
  private scheduledSpawns: ScheduledSpawn[] = [];

  private kills = 0;
  private goldEarned = 0;
  private bossActive = false;
  private speedMultiplier: 1 | 2 = 1;
  private autoSpawn = false;
  private nextUid = 1;
  private snapshotTimer = 0;
  private finishedEmitted = false;
  private bgImg: HTMLImageElement | null = null;
  private castleShakePlayer = 0;
  private castleShakeEnemy = 0;

  constructor(
    stage: StageDef,
    save: SaveData,
    onSnapshot: (snap: BattleSnapshot) => void,
    onFinish: (victory: boolean, goldEarned: number, gemsEarned: number, timeElapsed: number) => void
  ) {
    this.stage = stage;
    this.save = save;
    this.onSnapshot = onSnapshot;
    this.onFinish = onFinish;

    this.playerCastleMaxHp = 1000 + (save.castleLevel - 1) * 350;
    this.playerCastleHp = this.playerCastleMaxHp;
    this.enemyCastleMaxHp = stage.enemyCastleHp;
    this.enemyCastleHp = stage.enemyCastleHp;

    this.maxFood = 200 + (save.foodLevel - 1) * 40;
    this.food = Math.min(this.maxFood, 95 + (save.foodLevel - 1) * 15);
    this.foodRegenRate = 18 + (save.foodLevel - 1) * 3.5;

    for (const u of save.equippedUnits) {
      this.unitCooldowns[u] = 0;
    }
    for (const sk of SKILLS) {
      this.skillCooldowns[sk.id] = 0;
    }

    for (const w of stage.waves) {
      for (let i = 0; i < w.count; i++) {
        this.scheduledSpawns.push({
          time: w.delay + i * w.interval,
          enemyId: w.enemyId,
          spawned: false
        });
      }
    }

    soundManager.playSfx('battle_start.ogg', 0.45, 200);
    void this.preloadAssets();
    this.emitSnapshot();
  }

  private async preloadAssets(): Promise<void> {
    await spriteLoader.loadAtlas();
    this.bgImg = await spriteLoader.loadImage(this.stage.bgImage);

    const sheets = [
      ...UNITS.filter((u) => this.save.equippedUnits.includes(u.id)).map((u) => u.spritePrefix),
      ...Object.values(ENEMIES).map((e) => e.spritePrefix),
      'Tower1',
      this.stage.enemyCastleFrame,
      'SkillEffect',
      'DamageEffect'
    ];
    spriteLoader.preloadSheets(sheets);
  }

  setPaused(paused: boolean): void {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.status = paused ? 'paused' : 'playing';
    this.emitSnapshot();
  }

  toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.emitSnapshot();
  }

  toggleAutoSpawn(): void {
    this.autoSpawn = !this.autoSpawn;
    this.emitSnapshot();
  }

  upgradeInBattleFood(): void {
    if (this.status !== 'playing' || this.inBattleFoodLevel >= 8) return;
    const cost = this.getInBattleFoodUpgradeCost();
    if (this.food < cost) return;
    this.food -= cost;
    this.inBattleFoodLevel += 1;
    this.maxFood += 55;
    this.foodRegenRate += 5.5;
    soundManager.playSfx('confirm2.ogg', 0.4);
    this.addFloatingText(PLAYER_CASTLE_X + 20, GROUND_Y - 140, `CHAKRA LV ${this.inBattleFoodLevel}!`, '#38bdf8', true);
    this.emitSnapshot();
  }

  private getInBattleFoodUpgradeCost(): number {
    return 65 + (this.inBattleFoodLevel - 1) * 45;
  }

  spawnPlayerUnit(unitId: string): boolean {
    if (this.status !== 'playing') return false;
    const def = UNITS.find((u) => u.id === unitId);
    if (!def) return false;
    if ((this.unitCooldowns[unitId] ?? 0) > 0) return false;
    if (this.food < def.foodCost) return false;

    this.food -= def.foodCost;
    this.unitCooldowns[unitId] = def.spawnCooldown;

    const lv = this.save.unitLevels[unitId] ?? 1;
    const stats = getUnitStats(def, lv);

    this.entities.push({
      uid: this.nextUid++,
      defId: def.id,
      name: def.name,
      side: 'player',
      x: PLAYER_CASTLE_X + 45 + (Math.random() * 14 - 7),
      y: GROUND_Y + (Math.random() * 16 - 8),
      hp: stats.hp,
      maxHp: stats.hp,
      atk: stats.atk,
      attackRange: def.attackRange,
      moveSpeed: def.moveSpeed,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.25,
      isRanged: def.isRanged,
      isAoe: Boolean(def.isAoe),
      aoeRadius: def.aoeRadius ?? 0,
      isBoss: false,
      goldDrop: 0,
      spritePrefix: def.spritePrefix,
      scale: def.scale ?? 1.25,
      animTime: Math.random() * 2,
      state: 'walk',
      hitFlash: 0,
      freezeTimer: 0,
      projectileColor: def.projectileColor ?? '#38bdf8'
    });

    soundManager.playSfx('select.ogg', 0.28, 100);
    this.emitSnapshot();
    return true;
  }

  private spawnEnemy(enemyId: string, difficultyMult = 1): void {
    const def = ENEMIES[enemyId];
    if (!def) return;

    if (def.isBoss && !this.bossActive) {
      this.bossActive = true;
      const bossSfx =
        enemyId === 'itachi'
          ? 'Itachi_ougis.ogg'
          : enemyId === 'pain'
          ? 'Pain_ougis.ogg'
          : 'MadaraMusou_ougis.ogg';
      soundManager.playSfx(bossSfx, 0.55, 250);
      if (this.stage.bossBgm) {
        soundManager.playBgm(this.stage.bossBgm);
      }
      this.addFloatingText(WORLD_WIDTH / 2, 140, `BOSS: ${def.name.toUpperCase()}!`, '#ef4444', true);
    }

    this.entities.push({
      uid: this.nextUid++,
      defId: def.id,
      name: def.name,
      side: 'enemy',
      x: ENEMY_CASTLE_X - 45 + (Math.random() * 14 - 7),
      y: GROUND_Y + (Math.random() * 16 - 8),
      hp: Math.round(def.hp * difficultyMult),
      maxHp: Math.round(def.hp * difficultyMult),
      atk: Math.round(def.atk * difficultyMult),
      attackRange: def.attackRange,
      moveSpeed: def.moveSpeed,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.25,
      isRanged: Boolean(def.isRanged),
      isAoe: false,
      aoeRadius: 0,
      isBoss: Boolean(def.isBoss),
      goldDrop: Math.round(def.goldDrop * (0.9 + difficultyMult * 0.1)),
      spritePrefix: def.spritePrefix,
      scale: def.scale ?? 1.25,
      animTime: Math.random() * 2,
      state: 'walk',
      hitFlash: 0,
      freezeTimer: 0,
      projectileColor: '#f43f5e'
    });
  }

  castSkill(skillId: string): boolean {
    if (this.status !== 'playing') return false;
    const def = SKILLS.find((s) => s.id === skillId);
    if (!def) return false;
    if ((this.skillCooldowns[skillId] ?? 0) > 0) return false;

    this.skillCooldowns[skillId] = def.cooldown;
    const skillMult = 1 + (this.save.skillLevel - 1) * 0.25;
    const dmg = Math.round(def.baseDamage * skillMult);

    if (skillId === 'rasenshuriken') {
      soundManager.playSfx('Naruto_ougis.ogg', 0.55);
      const enemies = this.entities.filter((e) => e.side === 'enemy' && e.state !== 'dead');
      const targetX = enemies.length > 0 ? enemies[0].x : WORLD_WIDTH * 0.55;
      for (let i = 0; i < 4; i++) {
        const mx = Math.max(180, Math.min(ENEMY_CASTLE_X - 30, targetX + (i - 1.5) * 75));
        this.projectiles.push({
          uid: this.nextUid++,
          side: 'player',
          x: mx - 120,
          y: -60 - i * 45,
          targetX: mx,
          targetY: GROUND_Y,
          vx: 160,
          vy: 620,
          damage: Math.round(dmg * 0.55),
          isAoe: true,
          aoeRadius: 115,
          color: '#38bdf8',
          kind: 'meteor',
          life: 2.0
        });
      }
    } else if (skillId === 'shuriken_storm') {
      soundManager.playSfx('blade.ogg', 0.5);
      for (let i = 0; i < 12; i++) {
        const ax = 220 + i * 75 + (Math.random() * 30 - 15);
        this.projectiles.push({
          uid: this.nextUid++,
          side: 'player',
          x: PLAYER_CASTLE_X + 30,
          y: 120 + (i % 3) * 18,
          targetX: ax,
          targetY: GROUND_Y,
          vx: (ax - (PLAYER_CASTLE_X + 30)) / 0.55,
          vy: (GROUND_Y - 120) / 0.55,
          damage: Math.round(dmg * 0.65),
          isAoe: true,
          aoeRadius: 65,
          color: '#e2e8f0',
          kind: 'arrow',
          life: 0.7
        });
      }
    } else if (skillId === 'genjutsu') {
      soundManager.playSfx('Itachi_ougis.ogg', 0.5);
      for (const e of this.entities) {
        if (e.side === 'enemy' && e.state !== 'dead') {
          e.freezeTimer = 4.0;
          this.damageEntity(e, dmg, '#c084fc');
        }
      }
      this.spawnParticles(WORLD_WIDTH / 2, GROUND_Y - 50, '#c084fc', 24);
      this.addFloatingText(WORLD_WIDTH / 2, 190, 'TSUKUYOMI!', '#c084fc', true);
    } else if (skillId === 'katsuyu_heal') {
      soundManager.playSfx('confirm2.ogg', 0.5);
      const healAmount = Math.round(this.playerCastleMaxHp * 0.2);
      this.playerCastleHp = Math.min(this.playerCastleMaxHp, this.playerCastleHp + healAmount);
      this.addFloatingText(PLAYER_CASTLE_X + 10, GROUND_Y - 160, `+${healAmount} HP`, '#4ade80', true);
      for (const p of this.entities) {
        if (p.side === 'player' && p.state !== 'dead') {
          const uHeal = Math.round(p.maxHp * 0.35);
          p.hp = Math.min(p.maxHp, p.hp + uHeal);
          this.addFloatingText(p.x, p.y - 60, `+${uHeal}`, '#4ade80');
        }
      }
      this.spawnParticles(PLAYER_CASTLE_X + 20, GROUND_Y - 80, '#4ade80', 18);
    }

    this.emitSnapshot();
    return true;
  }

  update(rawDt: number): void {
    if (this.status !== 'playing') return;

    const dt = Math.min(rawDt, 0.05) * this.speedMultiplier;
    this.timeElapsed += dt;

    this.food = Math.min(this.maxFood, this.food + this.foodRegenRate * dt);

    for (const k of Object.keys(this.unitCooldowns)) {
      if (this.unitCooldowns[k] > 0) {
        this.unitCooldowns[k] = Math.max(0, this.unitCooldowns[k] - dt);
      }
    }
    for (const k of Object.keys(this.skillCooldowns)) {
      if (this.skillCooldowns[k] > 0) {
        this.skillCooldowns[k] = Math.max(0, this.skillCooldowns[k] - dt);
      }
    }

    if (this.autoSpawn) {
      for (const uid of this.save.equippedUnits) {
        const def = UNITS.find((u) => u.id === uid);
        if (def && this.food >= def.foodCost && (this.unitCooldowns[uid] ?? 0) <= 0) {
          this.spawnPlayerUnit(uid);
          break;
        }
      }
    }

    if (!this.stage.isEndless) {
      for (const s of this.scheduledSpawns) {
        if (!s.spawned && this.timeElapsed >= s.time) {
          s.spawned = true;
          this.spawnEnemy(s.enemyId);
        }
      }
      if (this.scheduledSpawns.length > 0 && this.scheduledSpawns.every((s) => s.spawned)) {
        this.endlessWaveTimer -= dt;
        if (this.endlessWaveTimer <= 0) {
          this.endlessWaveTimer = 4.5;
          const pool = this.stage.waves.map((w) => w.enemyId);
          const pick = pool[Math.floor(Math.random() * pool.length)] ?? 'suna_ninja';
          this.spawnEnemy(pick);
        }
      }
    } else {
      this.endlessWaveTimer -= dt;
      if (this.endlessWaveTimer <= 0) {
        this.endlessDifficulty = 1 + this.timeElapsed / 45;
        this.endlessWaveTimer = Math.max(1.4, 3.4 - this.timeElapsed / 90);
        const pool = ['suna_ninja', 'iwa_ninja', 'kiri_ninja', 'kumo_ninja', 'deidara', 'konan', 'hidan', 'kisame', 'kakuzu'];
        const maxIdx = Math.min(pool.length, 2 + Math.floor(this.timeElapsed / 18));
        const pick = pool[Math.floor(Math.random() * maxIdx)];
        this.spawnEnemy(pick, this.endlessDifficulty);
        if (Math.floor(this.timeElapsed) % 45 === 0 && Math.random() < 0.45) {
          this.spawnEnemy('itachi', this.endlessDifficulty * 0.85);
        }
      }
    }

    // Konoha Tower Shuriken Defense
    this.towerTimer -= dt;
    if (this.towerTimer <= 0) {
      const target = this.findNearestTarget('player', PLAYER_CASTLE_X + 20, 420);
      if (target) {
        this.towerTimer = Math.max(0.7, 1.5 - (this.save.towerLevel - 1) * 0.08);
        const towerDmg = 24 + (this.save.towerLevel - 1) * 14;
        this.launchProjectile(
          'player',
          PLAYER_CASTLE_X + 25,
          GROUND_Y - 135,
          target.x,
          target.y - 28,
          towerDmg,
          false,
          0,
          '#e2e8f0',
          'arrow'
        );
        soundManager.playSfx('blade.ogg', 0.18, 170);
      }
    }

    for (const ent of this.entities) {
      if (ent.state === 'dead') continue;
      if (ent.hitFlash > 0) ent.hitFlash = Math.max(0, ent.hitFlash - dt);
      if (ent.freezeTimer > 0) {
        ent.freezeTimer = Math.max(0, ent.freezeTimer - dt);
        continue;
      }

      ent.animTime += dt;
      ent.attackTimer = Math.max(0, ent.attackTimer - dt);

      const target = this.findNearestTarget(ent.side, ent.x, ent.attackRange);
      const enemyCastleDist =
        ent.side === 'player' ? ENEMY_CASTLE_X - 35 - ent.x : ent.x - (PLAYER_CASTLE_X + 35);

      if (target || enemyCastleDist <= ent.attackRange) {
        ent.state = 'attack';
        if (ent.attackTimer <= 0) {
          ent.attackTimer = ent.attackCooldown;
          if (target) {
            if (ent.isRanged) {
              this.launchProjectile(
                ent.side,
                ent.x + (ent.side === 'player' ? 18 : -18),
                ent.y - 32,
                target.x,
                target.y - 28,
                ent.atk,
                ent.isAoe,
                ent.aoeRadius,
                ent.projectileColor,
                ent.side === 'player' ? (ent.isAoe ? 'magic' : 'arrow') : 'enemy_shot'
              );
              soundManager.playSfx(ent.isAoe ? 'bom.ogg' : 'blade.ogg', 0.22, 140);
            } else {
              if (ent.isAoe) {
                this.applyAoeDamage(ent.side === 'player' ? 'enemy' : 'player', target.x, ent.aoeRadius, ent.atk);
              } else {
                this.damageEntity(target, ent.atk);
              }
              soundManager.playSfx(ent.isBoss ? 'bijyudama.ogg' : 'blade_damage.ogg', 0.22, 120);
            }
          } else {
            if (ent.side === 'player') {
              this.damageEnemyCastle(ent.atk);
            } else {
              this.damagePlayerCastle(ent.atk);
            }
            soundManager.playSfx('break_sound.ogg', 0.25, 160);
          }
        }
      } else {
        ent.state = 'walk';
        const dir = ent.side === 'player' ? 1 : -1;
        ent.x += dir * ent.moveSpeed * dt;
      }
    }

    for (const proj of this.projectiles) {
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.kind === 'meteor' || proj.kind === 'arrow') {
        if (proj.y >= GROUND_Y - 12 || proj.life <= 0) {
          proj.life = -1;
          if (proj.isAoe) {
            this.applyAoeDamage('enemy', proj.x, proj.aoeRadius, proj.damage);
            this.spawnParticles(proj.x, GROUND_Y - 15, proj.color, proj.kind === 'meteor' ? 14 : 6);
          } else {
            const hit = this.findNearestTarget('player', proj.x, 45);
            if (hit) {
              this.damageEntity(hit, proj.damage);
            } else if (Math.abs(proj.x - ENEMY_CASTLE_X) < 60) {
              this.damageEnemyCastle(proj.damage);
            }
          }
        }
      } else {
        const targetSide = proj.side === 'player' ? 'enemy' : 'player';
        const hit = this.entities.find(
          (e) => e.side === targetSide && e.state !== 'dead' && Math.abs(e.x - proj.x) < 28
        );
        if (hit) {
          proj.life = -1;
          if (proj.isAoe) {
            this.applyAoeDamage(targetSide, hit.x, proj.aoeRadius, proj.damage);
            this.spawnParticles(hit.x, hit.y - 25, proj.color, 10);
          } else {
            this.damageEntity(hit, proj.damage);
          }
        } else if (proj.side === 'player' && proj.x >= ENEMY_CASTLE_X - 35) {
          proj.life = -1;
          this.damageEnemyCastle(proj.damage);
        } else if (proj.side === 'enemy' && proj.x <= PLAYER_CASTLE_X + 35) {
          proj.life = -1;
          this.damagePlayerCastle(proj.damage);
        }
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.life > 0);
    this.entities = this.entities.filter((e) => e.state !== 'dead');

    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 32 * dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);

    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    if (this.castleShakePlayer > 0) this.castleShakePlayer = Math.max(0, this.castleShakePlayer - dt);
    if (this.castleShakeEnemy > 0) this.castleShakeEnemy = Math.max(0, this.castleShakeEnemy - dt);

    if (this.playerCastleHp <= 0 && !this.finishedEmitted) {
      this.playerCastleHp = 0;
      this.status = 'defeat';
      this.finishedEmitted = true;
      soundManager.playSfx('battle_over.ogg', 0.5, 200);
      this.emitSnapshot();
      this.onFinish(false, this.goldEarned, 0, this.timeElapsed);
      return;
    }

    if (!this.stage.isEndless && this.enemyCastleHp <= 0 && !this.finishedEmitted) {
      this.enemyCastleHp = 0;
      this.status = 'victory';
      this.finishedEmitted = true;
      soundManager.playSfx('battle_over.ogg', 0.5, 200);
      this.emitSnapshot();
      this.onFinish(true, this.goldEarned + this.stage.rewardGold, this.stage.rewardGems, this.timeElapsed);
      return;
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.08) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private findNearestTarget(mySide: 'player' | 'enemy', myX: number, range: number): BattleEntity | null {
    let best: BattleEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.entities) {
      if (e.side === mySide || e.state === 'dead') continue;
      const d = mySide === 'player' ? e.x - myX : myX - e.x;
      if (d >= -24 && d <= range && Math.abs(d) < bestDist) {
        best = e;
        bestDist = Math.abs(d);
      }
    }
    return best;
  }

  private launchProjectile(
    side: 'player' | 'enemy',
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    damage: number,
    isAoe: boolean,
    aoeRadius: number,
    color: string,
    kind: Projectile['kind']
  ): void {
    const dx = targetX - x;
    const dy = targetY - y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = kind === 'magic' ? 460 : 540;
    this.projectiles.push({
      uid: this.nextUid++,
      side,
      x,
      y,
      targetX,
      targetY,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      damage,
      isAoe,
      aoeRadius,
      color,
      kind,
      life: 1.5
    });
  }

  private applyAoeDamage(targetSide: 'player' | 'enemy', centerX: number, radius: number, damage: number): void {
    for (const e of this.entities) {
      if (e.side === targetSide && e.state !== 'dead' && Math.abs(e.x - centerX) <= radius) {
        this.damageEntity(e, damage);
      }
    }
    if (targetSide === 'enemy' && Math.abs(ENEMY_CASTLE_X - 35 - centerX) <= radius) {
      this.damageEnemyCastle(Math.round(damage * 0.6));
    }
  }

  private damageEntity(ent: BattleEntity, dmg: number, textColor = '#ffffff'): void {
    if (ent.state === 'dead') return;
    ent.hp -= dmg;
    ent.hitFlash = 0.12;
    this.addFloatingText(ent.x, ent.y - 52, `-${dmg}`, ent.side === 'enemy' ? textColor : '#fca5a5');
    if (ent.hp <= 0) {
      ent.hp = 0;
      ent.state = 'dead';
      this.spawnParticles(ent.x, ent.y - 24, ent.side === 'enemy' ? '#f87171' : '#93c5fd', 10);
      if (ent.side === 'enemy') {
        this.kills += 1;
        this.goldEarned += ent.goldDrop;
        this.addFloatingText(ent.x, ent.y - 74, `+${ent.goldDrop}G`, '#facc15');
      }
    }
  }

  private damagePlayerCastle(dmg: number): void {
    this.playerCastleHp = Math.max(0, this.playerCastleHp - dmg);
    this.castleShakePlayer = 0.18;
    this.addFloatingText(PLAYER_CASTLE_X + 15, GROUND_Y - 120, `-${dmg}`, '#ef4444', true);
  }

  private damageEnemyCastle(dmg: number): void {
    if (this.stage.isEndless) return;
    this.enemyCastleHp = Math.max(0, this.enemyCastleHp - dmg);
    this.castleShakeEnemy = 0.18;
    this.addFloatingText(ENEMY_CASTLE_X - 15, GROUND_Y - 120, `-${dmg}`, '#fbbf24', true);
  }

  private addFloatingText(x: number, y: number, text: string, color: string, isCrit = false): void {
    this.texts.push({
      uid: this.nextUid++,
      x: x + (Math.random() * 18 - 9),
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      isCrit
    });
  }

  private spawnParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      this.particles.push({
        uid: this.nextUid++,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        size: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 1. Naruto Senki Map Background
    if (this.bgImg) {
      ctx.drawImage(this.bgImg, 0, 0, WORLD_WIDTH, GROUND_Y + 25);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      grad.addColorStop(0, '#1e3a5f');
      grad.addColorStop(1, '#3b82f6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    }

    // Ground lane
    const groundColors: Record<StageDef['theme'], [string, string]> = {
      plains: ['#4d7c0f', '#365314'],
      poison: ['#78716c', '#44403c'],
      ice: ['#475569', '#1e293b'],
      citadel: ['#92400e', '#451a03']
    };
    const [gTop, gBot] = groundColors[this.stage.theme];
    const gGrad = ctx.createLinearGradient(0, GROUND_Y - 10, 0, WORLD_HEIGHT);
    gGrad.addColorStop(0, gTop);
    gGrad.addColorStop(1, gBot);
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, GROUND_Y - 12, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y + 12);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, GROUND_Y + 18, WORLD_WIDTH, 18);

    // 2. Konoha Player Tower (Tower1 frame 0)
    const pShake = this.castleShakePlayer > 0 ? Math.sin(this.castleShakePlayer * 60) * 5 : 0;
    if (!spriteLoader.drawNarutoFrame(ctx, 'Tower1', 0, PLAYER_CASTLE_X - 74 + pShake, GROUND_Y - 168, 148, 168, false)) {
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(PLAYER_CASTLE_X - 55 + pShake, GROUND_Y - 150, 110, 150);
    }
    this.drawCastleBar(ctx, PLAYER_CASTLE_X, GROUND_Y - 186, this.playerCastleHp, this.playerCastleMaxHp, '#3b82f6');

    // 3. Enemy Akatsuki / Village Tower (frame 1)
    const eShake = this.castleShakeEnemy > 0 ? Math.sin(this.castleShakeEnemy * 60) * 5 : 0;
    if (!spriteLoader.drawNarutoFrame(ctx, this.stage.enemyCastleFrame, 1, ENEMY_CASTLE_X - 74 + eShake, GROUND_Y - 168, 148, 168, true)) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ENEMY_CASTLE_X - 55 + eShake, GROUND_Y - 150, 110, 150);
    }
    if (!this.stage.isEndless) {
      this.drawCastleBar(ctx, ENEMY_CASTLE_X, GROUND_Y - 186, this.enemyCastleHp, this.enemyCastleMaxHp, '#ef4444');
    }

    // 4. Shinobi Entities sorted by Y
    const sorted = [...this.entities].sort((a, b) => a.y - b.y);
    for (const ent of sorted) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(ent.x, ent.y + 4, 20 * ent.scale, 6 * ent.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const anim = spriteLoader.getCharAnim(ent.spritePrefix);
      const seq = ent.state === 'attack' ? anim.attack : anim.walk;
      const frameIdx = seq[Math.floor(ent.animTime * (ent.state === 'attack' ? 11 : 10)) % seq.length] ?? 0;
      const frameInfo = spriteLoader.getFrame(ent.spritePrefix, frameIdx);
      const drawW = (frameInfo ? frameInfo.w : 52) * ent.scale;
      const drawH = (frameInfo ? frameInfo.h_px : 68) * ent.scale;

      ctx.save();
      if (ent.freezeTimer > 0) {
        ctx.filter = 'hue-rotate(220deg) brightness(1.25)';
      } else if (ent.hitFlash > 0) {
        ctx.filter = 'brightness(2.2)';
      }

      const flipX = ent.side === 'enemy';
      const drawn = spriteLoader.drawNarutoFrame(
        ctx,
        ent.spritePrefix,
        frameIdx,
        ent.x - drawW / 2,
        ent.y - drawH + 8,
        drawW,
        drawH,
        flipX
      );
      if (!drawn) {
        ctx.fillStyle = ent.side === 'player' ? '#60a5fa' : '#f87171';
        ctx.fillRect(ent.x - 18, ent.y - 46, 36, 46);
      }
      ctx.restore();

      if (ent.hp < ent.maxHp || ent.isBoss) {
        const bw = ent.isBoss ? 76 : 42;
        const bh = ent.isBoss ? 7 : 5;
        const bx = ent.x - bw / 2;
        const by = ent.y - drawH - 4;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = ent.side === 'player' ? '#22c55e' : '#ef4444';
        ctx.fillRect(bx, by, bw * Math.max(0, ent.hp / ent.maxHp), bh);
      }
    }

    // 5. Projectiles (Rasenshuriken / Kunai / Chakra Blasts)
    for (const p of this.projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      if (p.kind === 'meteor') {
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 16;
        ctx.translate(p.x, p.y);
        ctx.rotate(this.timeElapsed * 12);
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.moveTo(0, -22);
        ctx.lineTo(0, 22);
        ctx.stroke();
      } else if (p.kind === 'magic') {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillRect(-10, -2, 20, 4);
      }
      ctx.restore();
    }

    // 6. Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 7. Floating texts
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = t.isCrit ? 'bold 20px "Paytone One", sans-serif' : 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  private drawCastleBar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    y: number,
    hp: number,
    maxHp: number,
    color: string
  ): void {
    const w = 120;
    const h = 11;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(cx - w / 2 - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = color;
    ctx.fillRect(cx - w / 2, y, w * Math.max(0, hp / maxHp), h);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(hp)} / ${maxHp}`, cx, y - 6);
  }

  private emitSnapshot(): void {
    this.onSnapshot({
      status: this.status,
      timeElapsed: this.timeElapsed,
      food: this.food,
      maxFood: this.maxFood,
      foodRegenRate: this.foodRegenRate,
      inBattleFoodLevel: this.inBattleFoodLevel,
      inBattleFoodUpgradeCost: this.getInBattleFoodUpgradeCost(),
      playerCastleHp: this.playerCastleHp,
      playerCastleMaxHp: this.playerCastleMaxHp,
      enemyCastleHp: this.enemyCastleHp,
      enemyCastleMaxHp: this.enemyCastleMaxHp,
      unitCooldowns: { ...this.unitCooldowns },
      skillCooldowns: { ...this.skillCooldowns },
      kills: this.kills,
      goldEarned: this.goldEarned,
      bossActive: this.bossActive,
      speedMultiplier: this.speedMultiplier,
      autoSpawn: this.autoSpawn
    });
  }
}
