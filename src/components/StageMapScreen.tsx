import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Play, Skull, Flame, Coins, Gem } from 'lucide-react';
import { STAGES, UNITS } from '../data/gameData';
import { SaveData, StageDef } from '../types/game';
import { soundManager } from '../utils/soundManager';
import { spriteLoader } from '../utils/spriteLoader';
import { SpriteIcon } from './SpriteIcon';

interface StageMapScreenProps {
  save: SaveData;
  onSelectStage: (stage: StageDef) => void;
  onGoUpgrade: () => void;
}

export const StageMapScreen: React.FC<StageMapScreenProps> = ({
  save,
  onSelectStage,
  onGoUpgrade
}) => {
  const highestCleared = save.clearedStages.length > 0 ? Math.max(...save.clearedStages) : 0;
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

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 20px 48px' }}>
      {atlasState === 'loading' && (
        <div role="status" className="bc-panel-dark" style={{ padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
          Loading Shinobi sprite atlas...
        </div>
      )}
      {atlasState === 'error' && (
        <div role="alert" className="bc-panel-dark" style={{ padding: '10px 14px', marginBottom: 14, borderColor: '#dc2626', color: '#fecaca', fontSize: 13 }}>
          Failed to load sprite atlas. Refresh the page to retry.
        </div>
      )}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 22
        }}
      >
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: 28, color: '#ffcc00' }}>
            Shinobi World Map
          </h1>
          <p style={{ margin: '4px 0 0', color: '#d6cbb8', fontSize: 14 }}>
            Pilih stage untuk menyerang menara Akatsuki & desa rival. Hadapi Boss di Stage 5, 8, & 10!
          </p>
        </div>

        <div className="bc-panel" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700 }}>Active Team ({save.equippedUnits.length}/6):</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {save.equippedUnits.map((uid) => {
              const u = UNITS.find((x) => x.id === uid);
              return u ? (
                <div
                  key={uid}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    background: '#1e1b18',
                    border: '2px solid #3a2614',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title={u.name}
                >
                  <SpriteIcon frame={u.iconFrame} size={32} />
                </div>
              ) : null;
            })}
          </div>
          <button
            className="bc-btn bc-btn-blue"
            style={{ padding: '7px 12px', fontSize: 12 }}
            onClick={() => {
              soundManager.playSfx('select.ogg');
              onGoUpgrade();
            }}
          >
            Edit Team
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
          gap: 16
        }}
      >
        {STAGES.map((stage) => {
          const isCleared = save.clearedStages.includes(stage.id);
          const isUnlocked =
            save.modMode || stage.isEndless || stage.id <= highestCleared + 1 || stage.id === 1;
          const hasBoss = stage.waves.some(
            (w) => w.enemyId === 'itachi' || w.enemyId === 'pain' || w.enemyId === 'madara'
          );

          return (
            <div
              key={stage.id}
              className="bc-panel"
              style={{
                overflow: 'hidden',
                opacity: isUnlocked ? 1 : 0.6,
                gridColumn: hasBoss || stage.isEndless ? 'span 1' : undefined,
                borderColor: stage.isEndless
                  ? '#ea580c'
                  : hasBoss
                  ? '#dc2626'
                  : isCleared
                  ? '#16a34a'
                  : '#3a2614',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div
                style={{
                  height: hasBoss || stage.isEndless ? 114 : 96,
                  position: 'relative',
                  backgroundImage: `linear-gradient(180deg, rgba(20,16,12,0.18) 0%, rgba(20,16,12,0.92) 100%), url('/assets/naruto/images/${stage.bgImage}')`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  padding: '10px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  color: '#fffbeb'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    className="bc-pill"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 9px',
                      color: stage.isEndless ? '#fb923c' : '#ffcc00'
                    }}
                  >
                    {stage.isEndless ? 'ENDLESS' : `STAGE ${stage.id}`}
                  </span>

                  {isCleared && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#dcfce7',
                        background: '#16a34a',
                        border: '2px solid #14532d',
                        padding: '2px 8px',
                        borderRadius: 999
                      }}
                    >
                      <CheckCircle2 size={13} /> Cleared
                    </span>
                  )}
                  {hasBoss && !isCleared && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#fee2e2',
                        background: '#dc2626',
                        border: '2px solid #450a0a',
                        padding: '2px 8px',
                        borderRadius: 999
                      }}
                    >
                      <Skull size={13} /> BOSS
                    </span>
                  )}
                </div>

                <div>
                  <div style={{ fontSize: 11, color: '#e5dccb' }}>{stage.chapter}</div>
                  <div className="font-display" style={{ fontSize: 18 }}>
                    {stage.name}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#92400e', fontWeight: 800 }}>
                    <Coins size={14} color="#d97706" /> +{stage.rewardGold}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#0369a1', fontWeight: 800 }}>
                    <Gem size={14} color="#0284c7" /> +{stage.rewardGems}
                  </span>
                </div>

                <button
                  className={stage.isEndless ? 'bc-btn bc-btn-red font-display' : 'bc-btn bc-btn-green font-display'}
                  disabled={!isUnlocked}
                  onClick={() => {
                    soundManager.playSfx('confirm.ogg');
                    onSelectStage(stage);
                  }}
                  style={{
                    padding: '8px 16px',
                    fontSize: 13,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  {!isUnlocked ? (
                    <>
                      <Lock size={14} /> Locked
                    </>
                  ) : stage.isEndless ? (
                    <>
                      <Flame size={14} /> Survive
                    </>
                  ) : (
                    <>
                      <Play size={14} fill="currentColor" /> Battle
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
