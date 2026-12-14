import React from 'react';
import { Castle, Coins, Gem, Shield, Sparkles, Swords, Zap, Check, Plus } from 'lucide-react';
import { getUpgradeCost, getUnitStats, UNITS } from '../data/gameData';
import { SaveData } from '../types/game';
import { soundManager } from '../utils/soundManager';
import { SpriteIcon } from './SpriteIcon';

interface UpgradeScreenProps {
  save: SaveData;
  onUpgradeBase: (field: 'castleLevel' | 'foodLevel' | 'towerLevel' | 'skillLevel', cost: number) => void;
  onUnlockUnit: (unitId: string, goldCost: number, gemCost: number) => void;
  onUpgradeUnit: (unitId: string, goldCost: number) => void;
  onToggleEquip: (unitId: string) => void;
}

export const UpgradeScreen: React.FC<UpgradeScreenProps> = ({
  save,
  onUpgradeBase,
  onUnlockUnit,
  onUpgradeUnit,
  onToggleEquip
}) => {
  const baseUpgrades: Array<{
    key: 'castleLevel' | 'foodLevel' | 'towerLevel' | 'skillLevel';
    label: string;
    desc: string;
    level: number;
    cost: number;
    icon: React.ReactNode;
  }> = [
    {
      key: 'castleLevel',
      label: 'Konoha Tower Defense',
      desc: `Max HP: ${(1000 + (save.castleLevel - 1) * 350).toLocaleString()} (+350/lv)`,
      level: save.castleLevel,
      cost: getUpgradeCost(save.castleLevel, 160),
      icon: <Castle size={22} color="#2563eb" />
    },
    {
      key: 'foodLevel',
      label: 'Chakra Regeneration',
      desc: `Max: ${200 + (save.foodLevel - 1) * 40} · Regen: ${(18 + (save.foodLevel - 1) * 3.5).toFixed(1)}/s`,
      level: save.foodLevel,
      cost: getUpgradeCost(save.foodLevel, 150),
      icon: <Zap size={22} color="#0284c7" />
    },
    {
      key: 'towerLevel',
      label: 'Tower Shuriken Turret',
      desc: `Auto-shuriken DMG: ${24 + (save.towerLevel - 1) * 14} (+14/lv)`,
      level: save.towerLevel,
      cost: getUpgradeCost(save.towerLevel, 175),
      icon: <Shield size={22} color="#16a34a" />
    },
    {
      key: 'skillLevel',
      label: 'Kage Jutsu Power',
      desc: `Jutsu Damage Multiplier: ${(100 + (save.skillLevel - 1) * 25)}%`,
      level: save.skillLevel,
      cost: getUpgradeCost(save.skillLevel, 200),
      icon: <Sparkles size={22} color="#9333ea" />
    }
  ];

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 20px 56px' }}>
      <h1 className="font-display" style={{ margin: '0 0 6px', fontSize: 28, color: '#ffcc00' }}>
        Konoha Tower & Shinobi Upgrades
      </h1>
      <p style={{ margin: '0 0 20px', color: '#d6cbb8', fontSize: 14 }}>
        Tingkatkan menara Konoha, regenerasi Chakra, buka shinobi baru, dan pilih hingga 6 shinobi ke dalam tim.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
          gap: 14,
          marginBottom: 30
        }}
      >
        {baseUpgrades.map((item) => {
          const canAfford = save.gold >= item.cost;
          return (
            <div
              key={item.key}
              className="bc-panel"
              style={{
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: '#fffbeb',
                    border: '2px solid #3a2614',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {item.icon}
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {item.label}{' '}
                    <span style={{ color: '#2563eb', fontSize: 12 }}>Lv.{item.level}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#5c4028', marginTop: 3 }}>{item.desc}</div>
                </div>
              </div>

              <button
                className="bc-btn font-display"
                disabled={!canAfford}
                onClick={() => {
                  soundManager.playSfx('confirm2.ogg');
                  onUpgradeBase(item.key, item.cost);
                }}
                style={{
                  padding: '9px 14px',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                <Coins size={14} /> Upgrade ({item.cost.toLocaleString()} G)
              </button>
            </div>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 14
        }}
      >
        <h2 className="font-display" style={{ margin: 0, fontSize: 22, color: '#ffcc00' }}>
          Shinobi Roster & Battle Team ({save.equippedUnits.length}/6)
        </h2>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: 16
        }}
      >
        {UNITS.map((unit) => {
          const unlocked = save.unlockedUnits.includes(unit.id);
          const equipped = save.equippedUnits.includes(unit.id);
          const level = save.unitLevels[unit.id] ?? 1;
          const stats = getUnitStats(unit, level);
          const upgCost = getUpgradeCost(level, 140);
          const canUnlock =
            save.gold >= unit.unlockCostGold && save.gems >= unit.unlockCostGems;
          const canUpgrade = save.gold >= upgCost;

          return (
            <div
              key={unit.id}
              className={unlocked ? 'bc-panel' : 'bc-panel-dark'}
              style={{
                padding: 16,
                borderColor: equipped ? '#15803d' : unlocked ? '#3a2614' : '#4a3520',
                opacity: unlocked ? 1 : 0.88,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                  <div
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 12,
                      background: '#27221d',
                      border: '2.5px solid #3a2614',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <SpriteIcon frame={unit.iconFrame} size={54} />
                  </div>
                  <div>
                    <div className="font-display" style={{ fontSize: 17 }}>
                      {unit.name}
                    </div>
                    <div style={{ fontSize: 11, color: unlocked ? '#92400e' : '#fbbf24', fontWeight: 800 }}>
                      {unit.role} · {unlocked ? `Lv.${level}` : 'Locked'}
                    </div>
                    <div style={{ fontSize: 11, color: unlocked ? '#0369a1' : '#7dd3fc', fontWeight: 800, marginTop: 2 }}>
                      Chakra Cost: {unit.foodCost}
                    </div>
                  </div>
                </div>

                <p style={{ margin: '0 0 10px', fontSize: 12, color: unlocked ? '#5c4028' : '#d6cbb8', lineHeight: 1.4 }}>
                  {unit.description}
                </p>

                <div
                  className="bc-panel-dark"
                  style={{
                    display: 'flex',
                    gap: 12,
                    fontSize: 12,
                    padding: '6px 10px',
                    borderRadius: 8
                  }}
                >
                  <span>
                    HP: <strong style={{ color: '#4ade80' }}>{stats.hp}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <Swords size={12} color="#f87171" />
                    ATK: <strong style={{ color: '#fca5a5' }}>{stats.atk}</strong>
                  </span>
                </div>
              </div>

              {unlocked ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="bc-btn font-display"
                    disabled={!canUpgrade}
                    onClick={() => {
                      soundManager.playSfx('confirm2.ogg');
                      onUpgradeUnit(unit.id, upgCost);
                    }}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      fontSize: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5
                    }}
                  >
                    <Coins size={13} /> Lv+ ({upgCost}G)
                  </button>

                  <button
                    className={equipped ? 'bc-btn bc-btn-green font-display' : 'bc-btn bc-btn-blue font-display'}
                    onClick={() => {
                      soundManager.playSfx('select.ogg');
                      onToggleEquip(unit.id);
                    }}
                    style={{
                      padding: '8px 12px',
                      fontSize: 12,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    {equipped ? (
                      <>
                        <Check size={14} /> In Team
                      </>
                    ) : (
                      <>
                        <Plus size={14} /> Equip
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <button
                  className="bc-btn bc-btn-blue font-display"
                  disabled={!canUnlock}
                  onClick={() => {
                    soundManager.playSfx('confirm2.ogg');
                    onUnlockUnit(unit.id, unit.unlockCostGold, unit.unlockCostGems);
                  }}
                  style={{
                    padding: '9px 12px',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  {unit.unlockCostGems > 0 ? (
                    <>
                      <Gem size={14} /> Unlock ({unit.unlockCostGems} Gems)
                    </>
                  ) : (
                    <>
                      <Coins size={14} /> Unlock ({unit.unlockCostGold.toLocaleString()} G)
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
