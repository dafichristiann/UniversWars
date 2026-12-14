import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  FastForward,
  Bot,
  Coins,
  Skull,
  RotateCcw,
  Map,
  ArrowUpCircle,
  Zap,
  Gem,
  Wind,
  Swords,
  Eye,
  HeartPulse,
  ArrowRight
} from 'lucide-react';
import { SKILLS, UNITS } from '../data/gameData';
import { BattleEngine, WORLD_HEIGHT, WORLD_WIDTH } from '../engine/BattleEngine';
import { BattleSnapshot, SaveData, StageDef } from '../types/game';
import { soundManager } from '../utils/soundManager';
import { spriteLoader } from '../utils/spriteLoader';
import { SpriteIcon } from './SpriteIcon';

interface BattleScreenProps {
  stage: StageDef;
  save: SaveData;
  onExitToMap: () => void;
  onRetry: () => void;
  onNextStage?: () => void;
  onBattleResult: (victory: boolean, goldEarned: number, gemsEarned: number, timeElapsed: number) => void;
}

const SKILL_ICONS: Record<string, React.ReactNode> = {
  rasenshuriken: <Wind size={24} color="#38bdf8" />,
  shuriken_storm: <Swords size={24} color="#e2e8f0" />,
  genjutsu: <Eye size={24} color="#c084fc" />,
  katsuyu_heal: <HeartPulse size={24} color="#4ade80" />
};

export const BattleScreen: React.FC<BattleScreenProps> = ({
  stage,
  save,
  onExitToMap,
  onRetry,
  onNextStage,
  onBattleResult
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);

  const [snap, setSnap] = useState<BattleSnapshot>({
    status: 'playing',
    timeElapsed: 0,
    food: 95,
    maxFood: 200,
    foodRegenRate: 18,
    inBattleFoodLevel: 1,
    inBattleFoodUpgradeCost: 65,
    playerCastleHp: 1000,
    playerCastleMaxHp: 1000,
    enemyCastleHp: stage.enemyCastleHp,
    enemyCastleMaxHp: stage.enemyCastleHp,
    unitCooldowns: {},
    skillCooldowns: {},
    kills: 0,
    goldEarned: 0,
    bossActive: false,
    speedMultiplier: 1,
    autoSpawn: false
  });

  const [resultInfo, setResultInfo] = useState<{
    victory: boolean;
    gold: number;
    gems: number;
    time: number;
  } | null>(null);
  const [atlasState, setAtlasState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    spriteLoader
      .loadAtlas()
      .then((a) => {
        if (!cancelled) setAtlasState(Object.keys(a).length > 0 ? 'ready' : 'error');
      })
      .catch(() => {
        if (!cancelled) setAtlasState('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    soundManager.playBgm(stage.bgm);

    const engine = new BattleEngine(
      stage,
      save,
      (s) => setSnap(s),
      (victory, goldEarned, gemsEarned, timeElapsed) => {
        setResultInfo({ victory, gold: goldEarned, gems: gemsEarned, time: timeElapsed });
        onBattleResult(victory, goldEarned, gemsEarned, timeElapsed);
      }
    );
    engineRef.current = engine;

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.update(dt);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          engine.render(ctx);
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (e.key >= '1' && e.key <= '6') {
        const idx = parseInt(e.key, 10) - 1;
        const uid = save.equippedUnits[idx];
        if (uid) eng.spawnPlayerUnit(uid);
      } else if (e.key.toLowerCase() === 'q') {
        eng.castSkill(SKILLS[0].id);
      } else if (e.key.toLowerCase() === 'w') {
        eng.castSkill(SKILLS[1].id);
      } else if (e.key.toLowerCase() === 'e') {
        eng.castSkill(SKILLS[2].id);
      } else if (e.key.toLowerCase() === 'r') {
        eng.castSkill(SKILLS[3].id);
      } else if (e.key.toLowerCase() === 'f') {
        eng.upgradeInBattleFood();
      } else if (e.code === 'Space') {
        e.preventDefault();
        eng.setPaused(snap.status === 'playing');
      } else if (e.key === 'Escape') {
        if (resultInfo) {
          onExitToMap();
        } else if (snap.status === 'paused') {
          eng.setPaused(false);
        } else if (snap.status === 'playing') {
          eng.setPaused(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [save.equippedUnits, snap.status, resultInfo, onExitToMap]);

  const equippedDefs = save.equippedUnits
    .map((id) => UNITS.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#1b1713',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between'
      }}
    >
      {/* Top Battle HUD (Battle Cats style) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '10px 16px',
          background: 'linear-gradient(180deg, #2b2118 0%, #1c150f 100%)',
          borderBottom: '3px solid #4a3520'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            className="bc-btn bc-btn-dark"
            onClick={() => engineRef.current?.setPaused(snap.status === 'playing')}
            style={{
              padding: '7px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12
            }}
          >
            {snap.status === 'paused' ? <Play size={16} /> : <Pause size={16} />}
            <span>{snap.status === 'paused' ? 'Resume' : 'Pause'}</span>
          </button>

          <div>
            <div className="font-display" style={{ fontSize: 15, color: '#ffcc00' }}>
              {stage.isEndless ? 'Endless Shinobi War' : `Stage ${stage.id}: ${stage.name}`}
            </div>
            <div style={{ fontSize: 11, color: '#d6cbb8' }}>
              Time: <strong style={{ color: '#fffbeb' }}>{formatTime(snap.timeElapsed)}</strong> ·
              KOs: <strong style={{ color: '#f87171' }}>{snap.kills}</strong> ·
              Earned: <strong style={{ color: '#fde047' }}>+{snap.goldEarned}G</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {snap.bossActive && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 999,
                background: '#dc2626',
                border: '2px solid #450a0a',
                fontSize: 12,
                fontWeight: 800,
                color: '#fff'
              }}
            >
              <Skull size={14} /> BOSS WAVE
            </div>
          )}

          <button
            className={snap.autoSpawn ? 'bc-btn bc-btn-green' : 'bc-btn bc-btn-dark'}
            onClick={() => engineRef.current?.toggleAutoSpawn()}
            style={{
              padding: '7px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12
            }}
          >
            <Bot size={15} /> Auto: {snap.autoSpawn ? 'ON' : 'OFF'}
          </button>

          <button
            className={snap.speedMultiplier === 2 ? 'bc-btn' : 'bc-btn bc-btn-dark'}
            onClick={() => engineRef.current?.toggleSpeed()}
            style={{
              padding: '7px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12
            }}
          >
            <FastForward size={15} /> {snap.speedMultiplier}x
          </button>
        </div>
      </div>

      {/* Main Battle Canvas + Kage Jutsu Skills */}
      <main
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '8px 12px'
        }}
      >
        {atlasState === 'loading' && (
          <div role="status" className="bc-panel-dark" style={{ padding: '6px 12px', marginBottom: 8, fontSize: 12 }}>
            Loading battle sprites...
          </div>
        )}
        {atlasState === 'error' && (
          <div role="alert" className="bc-panel-dark" style={{ padding: '6px 12px', marginBottom: 8, borderColor: '#dc2626', color: '#fecaca', fontSize: 12 }}>
            Failed to load battle sprites. Refresh to retry.
          </div>
        )}
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 1200,
            aspectRatio: `${WORLD_WIDTH} / ${WORLD_HEIGHT}`,
            borderRadius: 16,
            overflow: 'hidden',
            border: '3px solid #4a3520',
            boxShadow: '0 14px 40px rgba(0,0,0,0.65)'
          }}
        >
          <canvas
            ref={canvasRef}
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />

          <div
            className="bc-panel-dark"
            style={{
              position: 'absolute',
              top: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: 10,
              padding: '6px 10px'
            }}
          >
            {SKILLS.map((sk, i) => {
              const cd = snap.skillCooldowns[sk.id] ?? 0;
              const ready = cd <= 0 && snap.status === 'playing';
              const hotkeys = ['Q', 'W', 'E', 'R'];
              return (
                <button
                  key={sk.id}
                  disabled={!ready}
                  onClick={() => engineRef.current?.castSkill(sk.id)}
                  aria-label={`${sk.name} (${hotkeys[i]})`}
                  title={`${sk.name} (${hotkeys[i]}): ${sk.description}`}
                  className={ready ? 'bc-btn bc-btn-blue' : 'bc-btn bc-btn-dark'}
                  style={{
                    position: 'relative',
                    width: 50,
                    height: 50,
                    padding: 2,
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <span aria-hidden="true">{SKILL_ICONS[sk.id]}</span>
                  <span
                    style={{
                      position: 'absolute',
                      top: 2,
                      left: 4,
                      fontSize: 10,
                      fontWeight: 800,
                      color: '#ffcc00',
                      textShadow: '0 1px 2px #000'
                    }}
                  >
                    {hotkeys[i]}
                  </span>
                  {cd > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(0,0,0,0.75)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 14,
                        fontWeight: 800,
                        color: '#fff'
                      }}
                    >
                      {Math.ceil(cd)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Bottom Shinobi Deck & Chakra Gauge (Battle Cats style) */}
      <div
        style={{
          background: 'linear-gradient(180deg, #2b2118 0%, #1c150f 100%)',
          borderTop: '3px solid #4a3520',
          padding: '10px 16px 14px'
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12
          }}
        >
          <div
            className="bc-panel"
            style={{
              padding: '8px 12px',
              minWidth: 215,
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 800, color: '#0369a1' }}>
                <Zap size={14} /> CHAKRA
              </span>
              <span style={{ fontWeight: 800 }}>
                {Math.floor(snap.food)} / {snap.maxFood}
              </span>
            </div>

            <div
              style={{
                height: 11,
                borderRadius: 999,
                background: '#27221d',
                border: '2px solid #3a2614',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, (snap.food / snap.maxFood) * 100)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                  transition: 'width 0.08s linear'
                }}
              />
            </div>

            <button
              className="bc-btn bc-btn-blue font-display"
              disabled={
                snap.inBattleFoodLevel >= 8 ||
                snap.food < snap.inBattleFoodUpgradeCost ||
                snap.status !== 'playing'
              }
              onClick={() => engineRef.current?.upgradeInBattleFood()}
              style={{
                padding: '5px 8px',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5
              }}
            >
              <ArrowUpCircle size={13} />
              {snap.inBattleFoodLevel >= 8
                ? 'CHAKRA MAX (Lv.8)'
                : `Lv.${snap.inBattleFoodLevel} → +1 (${snap.inBattleFoodUpgradeCost}) [F]`}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, flex: 1 }}>
            {equippedDefs.map((unit, idx) => {
              const cd = snap.unitCooldowns[unit.id] ?? 0;
              const canSpawn = snap.food >= unit.foodCost && cd <= 0 && snap.status === 'playing';
              return (
                <button
                  key={unit.id}
                  disabled={!canSpawn}
                  onClick={() => engineRef.current?.spawnPlayerUnit(unit.id)}
                  className={canSpawn ? 'bc-panel' : 'bc-panel-dark'}
                  style={{
                    position: 'relative',
                    width: 108,
                    padding: '6px 6px 8px',
                    cursor: canSpawn ? 'pointer' : 'not-allowed',
                    opacity: snap.food >= unit.foodCost ? 1 : 0.65,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    overflow: 'hidden'
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: 4,
                      left: 6,
                      fontSize: 10,
                      fontWeight: 800,
                      color: canSpawn ? '#5c4028' : '#94a3b8'
                    }}
                  >
                    [{idx + 1}]
                  </span>
                  <SpriteIcon frame={unit.iconFrame} size={46} />
                  <div style={{ fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap' }}>{unit.name}</div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: canSpawn ? '#0369a1' : '#38bdf8' }}>
                    {unit.foodCost} Chakra
                  </div>

                  {cd > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(0,0,0,0.68)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 16,
                        fontWeight: 800,
                        color: '#ffcc00'
                      }}
                    >
                      {cd.toFixed(1)}s
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pause Modal */}
      {snap.status === 'paused' && !resultInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50
          }}
        >
          <div className="bc-panel" style={{ padding: 28, width: 340, textAlign: 'center' }}>
            <h2 id="pause-modal-title" className="font-display" style={{ margin: '0 0 18px', fontSize: 24 }}>
              GAME PAUSED
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="bc-btn bc-btn-green font-display"
                style={{ padding: 12, fontSize: 16 }}
                onClick={() => engineRef.current?.setPaused(false)}
              >
                Resume Battle
              </button>
              <button
                className="bc-btn bc-btn-blue font-display"
                style={{ padding: 12, fontSize: 15 }}
                onClick={onRetry}
              >
                Restart Stage
              </button>
              <button
                className="bc-btn bc-btn-red font-display"
                style={{ padding: 12, fontSize: 15 }}
                onClick={onExitToMap}
              >
                Retreat to Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result Modal */}
      {resultInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="result-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60
          }}
        >
          <div
            className="bc-panel"
            style={{
              padding: 28,
              width: 390,
              maxWidth: '92%',
              textAlign: 'center',
              borderColor: resultInfo.victory ? '#16a34a' : '#dc2626'
            }}
          >
            <h2
              id="result-modal-title"
              className="font-display"
              style={{
                margin: '0 0 8px',
                fontSize: 32,
                color: resultInfo.victory ? '#15803d' : '#dc2626'
              }}
            >
              {resultInfo.victory ? 'VICTORY!' : 'DEFEAT'}
            </h2>
            <p style={{ margin: '0 0 18px', color: '#5c4028', fontSize: 13, fontWeight: 600 }}>
              {resultInfo.victory
                ? `Menara musuh di ${stage.name} berhasil dihancurkan!`
                : `Menara Konoha hancur setelah bertahan ${formatTime(resultInfo.time)}.`}
            </p>

            <div
              className="bc-panel-dark"
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 20,
                padding: '12px 16px',
                borderRadius: 10,
                marginBottom: 20
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#fde047', fontWeight: 800 }}>
                <Coins size={18} /> +{resultInfo.gold} Gold
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#7dd3fc', fontWeight: 800 }}>
                <Gem size={18} /> +{resultInfo.gems} Gems
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {resultInfo.victory && onNextStage && (
                <button
                  className="bc-btn bc-btn-green font-display"
                  style={{
                    width: '100%',
                    padding: 13,
                    fontSize: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8
                  }}
                  onClick={() => {
                    soundManager.playSfx('confirm.ogg');
                    onNextStage();
                  }}
                >
                  Next Stage <ArrowRight size={17} aria-hidden="true" />
                </button>
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="bc-btn bc-btn-blue font-display"
                  style={{
                    flex: 1,
                    padding: 12,
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                  onClick={onRetry}
                >
                  <RotateCcw size={15} aria-hidden="true" /> Retry
                </button>
                <button
                  className={resultInfo.victory && onNextStage ? 'bc-btn bc-btn-dark font-display' : 'bc-btn bc-btn-green font-display'}
                  style={{
                    flex: 1,
                    padding: 12,
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                  onClick={onExitToMap}
                >
                  <Map size={15} aria-hidden="true" /> Shinobi Map
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
