export type ScreenId = 'title' | 'map' | 'upgrade' | 'shop' | 'battle';

export interface UnitDef {
  id: string;
  name: string;
  role: string;
  description: string;
  spritePrefix: string; // e.g. 'u_archer'
  iconFrame: string;
  unlockCostGold: number;
  unlockCostGems: number;
  baseHp: number;
  baseAtk: number;
  attackRange: number; // px in 1280-wide world
  moveSpeed: number; // px/sec
  attackCooldown: number; // sec
  foodCost: number;
  spawnCooldown: number; // sec
  isRanged: boolean;
  isAoe?: boolean;
  aoeRadius?: number;
  projectileColor?: string;
  scale?: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  spritePrefix: string;
  hp: number;
  atk: number;
  attackRange: number;
  moveSpeed: number;
  attackCooldown: number;
  goldDrop: number;
  isRanged?: boolean;
  isBoss?: boolean;
  scale?: number;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  iconFrame: string;
  cooldown: number; // sec
  baseDamage: number;
}

export interface WaveEntry {
  enemyId: string;
  count: number;
  interval: number; // sec between spawns
  delay: number; // sec from battle start
}

export interface StageDef {
  id: number;
  name: string;
  chapter: string;
  theme: 'plains' | 'poison' | 'ice' | 'citadel';
  bgImage: string;
  bgm: string;
  bossBgm?: string;
  enemyCastleHp: number;
  enemyCastleFrame: string;
  rewardGold: number;
  rewardGems: number;
  waves: WaveEntry[];
  isEndless?: boolean;
}

export interface SaveData {
  gold: number;
  gems: number;
  castleLevel: number;
  foodLevel: number;
  towerLevel: number;
  skillLevel: number;
  unlockedUnits: string[];
  equippedUnits: string[];
  unitLevels: Record<string, number>;
  clearedStages: number[];
  endlessBestTime: number;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  modMode: boolean; // Unlimited gems/gold toggle inspired by an1 mod
}

export interface BattleEntity {
  uid: number;
  defId: string;
  name: string;
  side: 'player' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  attackRange: number;
  moveSpeed: number;
  attackCooldown: number;
  attackTimer: number;
  isRanged: boolean;
  isAoe: boolean;
  aoeRadius: number;
  isBoss: boolean;
  goldDrop: number;
  spritePrefix: string;
  scale: number;
  animTime: number;
  state: 'walk' | 'attack' | 'dead';
  hitFlash: number;
  freezeTimer: number;
  projectileColor: string;
}

export interface Projectile {
  uid: number;
  side: 'player' | 'enemy';
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  damage: number;
  isAoe: boolean;
  aoeRadius: number;
  color: string;
  kind: 'arrow' | 'magic' | 'meteor' | 'enemy_shot';
  life: number;
}

export interface FloatingText {
  uid: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit?: boolean;
}

export interface Particle {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BattleSnapshot {
  status: 'playing' | 'paused' | 'victory' | 'defeat';
  timeElapsed: number;
  food: number;
  maxFood: number;
  foodRegenRate: number;
  inBattleFoodLevel: number;
  inBattleFoodUpgradeCost: number;
  playerCastleHp: number;
  playerCastleMaxHp: number;
  enemyCastleHp: number;
  enemyCastleMaxHp: number;
  unitCooldowns: Record<string, number>;
  skillCooldowns: Record<string, number>;
  kills: number;
  goldEarned: number;
  bossActive: boolean;
  speedMultiplier: 1 | 2;
  autoSpawn: boolean;
}
