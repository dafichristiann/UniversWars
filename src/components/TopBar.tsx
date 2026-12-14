import React from 'react';
import { ArrowLeft, Coins, Gem, Shield, Swords, Volume2, VolumeX, Castle } from 'lucide-react';
import { ScreenId, SaveData } from '../types/game';
import { soundManager } from '../utils/soundManager';

interface TopBarProps {
  save: SaveData;
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  onToggleAudio: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  save,
  currentScreen,
  onNavigate,
  onToggleAudio
}) => {
  const fmt = (n: number) => (n >= 9999999 ? '∞' : n.toLocaleString());

  return (
    <header
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '10px 20px',
        background: 'linear-gradient(180deg, #2b2118 0%, #1c150f 100%)',
        borderBottom: '3px solid #4a3520',
        position: 'sticky',
        top: 0,
        zIndex: 30
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          className="bc-btn bc-btn-dark"
          onClick={() => {
            soundManager.playSfx('select.ogg');
            onNavigate('title');
          }}
          style={{
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Title</span>
        </button>

        <nav aria-label="Main navigation" style={{ display: 'flex', gap: 8 }}>
          <button
            className={currentScreen === 'map' ? 'bc-btn font-display' : 'bc-btn bc-btn-dark'}
            aria-current={currentScreen === 'map' ? 'page' : undefined}
            onClick={() => {
              soundManager.playSfx('select.ogg');
              onNavigate('map');
            }}
            style={{
              padding: '8px 14px',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <Swords size={15} aria-hidden="true" />
            Shinobi Map
          </button>

          <button
            className={currentScreen === 'upgrade' ? 'bc-btn font-display' : 'bc-btn bc-btn-dark'}
            aria-current={currentScreen === 'upgrade' ? 'page' : undefined}
            onClick={() => {
              soundManager.playSfx('select.ogg');
              onNavigate('upgrade');
            }}
            style={{
              padding: '8px 14px',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <Shield size={15} aria-hidden="true" />
            Shinobi & Tower
          </button>
        </nav>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="bc-pill" style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Castle size={15} color="#93c5fd" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>Tower Lv.{save.castleLevel}</span>
        </div>

        <div className="bc-pill" style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Coins size={15} color="#ffcc00" />
          <span style={{ fontSize: 13, fontWeight: 800, color: '#fde047' }}>{fmt(save.gold)}</span>
        </div>

        <div className="bc-pill" style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Gem size={15} color="#38bdf8" />
          <span style={{ fontSize: 13, fontWeight: 800, color: '#7dd3fc' }}>{fmt(save.gems)}</span>
        </div>

        <button
          className="bc-btn bc-btn-dark"
          onClick={() => {
            soundManager.playSfx('select.ogg');
            onToggleAudio();
          }}
          style={{ padding: '7px 12px', display: 'flex', alignItems: 'center' }}
          aria-label={save.bgmEnabled ? 'Mute audio' : 'Unmute audio'}
          aria-pressed={save.bgmEnabled}
          title={save.bgmEnabled ? 'Mute audio' : 'Unmute audio'}
        >
          {save.bgmEnabled ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
};
