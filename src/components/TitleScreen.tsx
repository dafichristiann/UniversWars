import React from 'react';
import { Play, Flame, Volume2, VolumeX } from 'lucide-react';
import { SaveData } from '../types/game';
import { soundManager } from '../utils/soundManager';
import { SpriteIcon } from './SpriteIcon';

interface TitleScreenProps {
  save: SaveData;
  onStartCampaign: () => void;
  onStartEndless: () => void;
  onToggleMod: () => void;
  onToggleAudio: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onStartCampaign,
  onStartEndless,
  onToggleMod,
  onToggleAudio
}) => {
  return (
    <main
      style={{
        minHeight: '100vh',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundImage: `linear-gradient(180deg, rgba(27,23,19,0.45) 0%, rgba(27,23,19,0.88) 100%), url('/assets/naruto/images/map_bg1.png')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      }}
    >
      <button
        onClick={() => {
          soundManager.playSfx('select.ogg');
          onToggleAudio();
        }}
        className="bc-btn bc-btn-dark"
        style={{
          position: 'absolute',
          top: 20,
          right: 20,
          padding: '9px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 13
        }}
        aria-pressed={save.bgmEnabled}
      >
        {save.bgmEnabled ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
        <span>{save.bgmEnabled ? 'Audio ON' : 'Audio OFF'}</span>
      </button>

      <div
        className="bc-panel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          maxWidth: 460,
          width: '100%',
          padding: '28px 26px',
          textAlign: 'center'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
          <SpriteIcon frame="Naruto" size={72} />
          <SpriteIcon frame="Sasuke" size={72} />
          <SpriteIcon frame="Kakashi" size={72} />
        </div>

        <h1
          className="font-display"
          style={{
            margin: '0 0 4px',
            fontSize: 40,
            lineHeight: 1.05,
            color: '#dc2626',
            textShadow: '0 3px 0 #3a2614'
          }}
        >
          UNIVERS WARS
        </h1>
        <div
          className="font-display"
          style={{ fontSize: 16, color: '#92400e', marginBottom: 12, letterSpacing: '0.06em' }}
        >
          SHINOBI WARS EDITION
        </div>

        <div
          className="bc-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 14px',
            fontSize: 12,
            marginBottom: 22
          }}
        >
          <span>Naruto Assets</span>
          <span>•</span>
          <span style={{ color: '#ffcc00', fontWeight: 700 }}>Balanced Defense</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
          <button
            className="bc-btn bc-btn-red font-display"
            style={{
              padding: '15px 22px',
              fontSize: 21,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10
            }}
            onClick={() => {
              soundManager.playSfx('confirm.ogg');
              onStartCampaign();
            }}
          >
            <Play size={22} fill="currentColor" />
            SHINOBI CAMPAIGN
          </button>

          <button
            className="bc-btn bc-btn-blue font-display"
            style={{
              padding: '13px 20px',
              fontSize: 17,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10
            }}
            onClick={() => {
              soundManager.playSfx('confirm.ogg');
              onStartEndless();
            }}
          >
            <Flame size={19} />
            ENDLESS SHINOBI WAR
          </button>

          <div
            className="bc-panel-dark"
            style={{
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>
                Free-Play MOD Mode
              </div>
              <div style={{ fontSize: 11, color: '#d6cbb8' }}>
                OFF = Progresi Fair · ON = Gold & Gems Tak Terbatas
              </div>
            </div>
            <button
              onClick={() => {
                soundManager.playSfx('select.ogg');
                onToggleMod();
              }}
              aria-pressed={save.modMode}
              aria-label="Toggle Free-Play MOD Mode"
              className={save.modMode ? 'bc-btn bc-btn-green' : 'bc-btn bc-btn-dark'}
              style={{
                padding: '7px 14px',
                fontSize: 12
              }}
            >
              {save.modMode ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
