class SoundManager {
  private bgmAudio: HTMLAudioElement | null = null;
  private currentBgm: string = '';
  private bgmEnabled = true;
  private sfxEnabled = true;
  private lastSfxTime: Record<string, number> = {};

  setSettings(bgmEnabled: boolean, sfxEnabled: boolean): void {
    this.bgmEnabled = bgmEnabled;
    this.sfxEnabled = sfxEnabled;
    if (!bgmEnabled && this.bgmAudio) {
      this.bgmAudio.pause();
    } else if (bgmEnabled && this.bgmAudio && this.currentBgm) {
      void this.bgmAudio.play().catch(() => {});
    }
  }

  playBgm(filename: string, loop = true): void {
    if (this.currentBgm === filename && this.bgmAudio && !this.bgmAudio.paused) {
      return;
    }
    this.stopBgm();
    this.currentBgm = filename;
    if (!this.bgmEnabled) return;

    const audio = new Audio(`/assets/naruto/audio/${filename}`);
    audio.loop = loop;
    audio.volume = 0.32;
    this.bgmAudio = audio;
    void audio.play().catch(() => {});
  }

  stopBgm(): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
      this.bgmAudio = null;
    }
  }

  playSfx(filename: string, volume = 0.4, minGapMs = 80): void {
    if (!this.sfxEnabled) return;
    const now = performance.now();
    if (now - (this.lastSfxTime[filename] ?? 0) < minGapMs) return;
    this.lastSfxTime[filename] = now;

    const audio = new Audio(`/assets/naruto/audio/${filename}`);
    audio.volume = volume;
    void audio.play().catch(() => {});
  }
}

export const soundManager = new SoundManager();
