import { useEffect, useState } from 'react';
import { DEFAULT_SAVE, STAGES } from './data/gameData';
import { SaveData, ScreenId, StageDef } from './types/game';
import { soundManager } from './utils/soundManager';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { StageMapScreen } from './components/StageMapScreen';
import { UpgradeScreen } from './components/UpgradeScreen';
import { BattleScreen } from './components/BattleScreen';

const STORAGE_KEY = 'naruto_senki_wars_save_v1';

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE;
    return { ...DEFAULT_SAVE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SAVE;
  }
}

export default function App() {
  const [save, setSave] = useState<SaveData>(loadSave);
  const [screen, setScreen] = useState<ScreenId>('title');
  const [activeStage, setActiveStage] = useState<StageDef>(STAGES[0]);
  const [battleNonce, setBattleNonce] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // ignore storage quota errors
    }
    soundManager.setSettings(save.bgmEnabled, save.sfxEnabled);
  }, [save]);

  useEffect(() => {
    if (screen === 'title') {
      soundManager.playBgm('intro_music.ogg');
    } else if (screen === 'map' || screen === 'upgrade') {
      soundManager.playBgm('menu_music.ogg');
    }
  }, [screen]);

  const handleToggleAudio = () => {
    setSave((prev) => ({
      ...prev,
      bgmEnabled: !prev.bgmEnabled,
      sfxEnabled: !prev.bgmEnabled
    }));
  };

  const handleToggleMod = () => {
    setSave((prev) => {
      const nextMod = !prev.modMode;
      return {
        ...prev,
        modMode: nextMod,
        gold: nextMod ? Math.max(prev.gold, 9999999) : Math.min(prev.gold, 2500),
        gems: nextMod ? Math.max(prev.gems, 9999999) : Math.min(prev.gems, 100)
      };
    });
  };

  const handleUpgradeBase = (
    field: 'castleLevel' | 'foodLevel' | 'towerLevel' | 'skillLevel',
    cost: number
  ) => {
    setSave((prev) => {
      if (prev.gold < cost) return prev;
      return {
        ...prev,
        gold: prev.gold - cost,
        [field]: prev[field] + 1
      };
    });
  };

  const handleUnlockUnit = (unitId: string, goldCost: number, gemCost: number) => {
    setSave((prev) => {
      if (prev.unlockedUnits.includes(unitId)) return prev;
      if (prev.gold < goldCost || prev.gems < gemCost) return prev;
      const nextEquipped =
        prev.equippedUnits.length < 6 ? [...prev.equippedUnits, unitId] : prev.equippedUnits;
      return {
        ...prev,
        gold: prev.gold - goldCost,
        gems: prev.gems - gemCost,
        unlockedUnits: [...prev.unlockedUnits, unitId],
        equippedUnits: nextEquipped
      };
    });
  };

  const handleUpgradeUnit = (unitId: string, goldCost: number) => {
    setSave((prev) => {
      if (prev.gold < goldCost) return prev;
      return {
        ...prev,
        gold: prev.gold - goldCost,
        unitLevels: {
          ...prev.unitLevels,
          [unitId]: (prev.unitLevels[unitId] ?? 1) + 1
        }
      };
    });
  };

  const handleToggleEquip = (unitId: string) => {
    setSave((prev) => {
      const isEquipped = prev.equippedUnits.includes(unitId);
      if (isEquipped) {
        if (prev.equippedUnits.length <= 1) return prev; // Keep at least 1 unit
        return {
          ...prev,
          equippedUnits: prev.equippedUnits.filter((id) => id !== unitId)
        };
      }
      if (prev.equippedUnits.length >= 6) {
        return {
          ...prev,
          equippedUnits: [...prev.equippedUnits.slice(1), unitId]
        };
      }
      return {
        ...prev,
        equippedUnits: [...prev.equippedUnits, unitId]
      };
    });
  };

  const handleBattleResult = (
    victory: boolean,
    goldEarned: number,
    gemsEarned: number,
    timeElapsed: number
  ) => {
    setSave((prev) => {
      const cleared =
        victory && !activeStage.isEndless && !prev.clearedStages.includes(activeStage.id)
          ? [...prev.clearedStages, activeStage.id]
          : prev.clearedStages;
      return {
        ...prev,
        gold: prev.gold + goldEarned,
        gems: prev.gems + gemsEarned,
        clearedStages: cleared,
        endlessBestTime: activeStage.isEndless
          ? Math.max(prev.endlessBestTime, timeElapsed)
          : prev.endlessBestTime
      };
    });
  };

  if (screen === 'title') {
    return (
      <TitleScreen
        save={save}
        onStartCampaign={() => setScreen('map')}
        onStartEndless={() => {
          const endless = STAGES.find((s) => s.isEndless) ?? STAGES[0];
          setActiveStage(endless);
          setBattleNonce((n) => n + 1);
          setScreen('battle');
        }}
        onToggleMod={handleToggleMod}
        onToggleAudio={handleToggleAudio}
      />
    );
  }

  if (screen === 'battle') {
    const nextStage = !activeStage.isEndless
      ? STAGES.find((s) => !s.isEndless && s.id === activeStage.id + 1)
      : undefined;
    return (
      <BattleScreen
        key={`${activeStage.id}-${battleNonce}`}
        stage={activeStage}
        save={save}
        onExitToMap={() => setScreen('map')}
        onRetry={() => setBattleNonce((n) => n + 1)}
        onNextStage={
          nextStage
            ? () => {
                setActiveStage(nextStage);
                setBattleNonce((n) => n + 1);
              }
            : undefined
        }
        onBattleResult={handleBattleResult}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bc-bg)' }}>
      <TopBar
        save={save}
        currentScreen={screen}
        onNavigate={setScreen}
        onToggleAudio={handleToggleAudio}
      />

      <main>
        {screen === 'map' && (
          <StageMapScreen
            save={save}
            onSelectStage={(stage) => {
              setActiveStage(stage);
              setBattleNonce((n) => n + 1);
              setScreen('battle');
            }}
            onGoUpgrade={() => setScreen('upgrade')}
          />
        )}

        {screen === 'upgrade' && (
          <UpgradeScreen
            save={save}
            onUpgradeBase={handleUpgradeBase}
            onUnlockUnit={handleUnlockUnit}
            onUpgradeUnit={handleUpgradeUnit}
            onToggleEquip={handleToggleEquip}
          />
        )}
      </main>
    </div>
  );
}
