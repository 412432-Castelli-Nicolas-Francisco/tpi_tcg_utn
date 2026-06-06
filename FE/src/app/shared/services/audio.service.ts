import { Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly settingsService = inject(SettingsService);

  private readonly musicCache = new Map<string, HTMLAudioElement>();
  private readonly sfxCache = new Map<string, HTMLAudioElement>();

  private currentMusicKey: string | null = null;
  private fading = false;
  private fadeRafId = 0;
  private resumed = false;
  private pendingFadeMs = 0;

  constructor() {
    this.setupResumeOnInteraction();
  }

  private setupResumeOnInteraction(): void {
    const resume = () => {
      if (this.resumed) return;
      this.resumed = true;
      if (this.currentMusicKey) {
        const audio = this.musicCache.get(this.currentMusicKey);
        if (audio?.paused) {
          this.cancelFade();
          audio.volume = 0;
          audio.currentTime = 0;
          audio.play()
            .then(() => {
              if (this.pendingFadeMs > 0) {
                this.fadeIn(audio, this.pendingFadeMs);
              } else {
                this.applyMusicSettings(audio);
              }
            })
            .catch(() => {});
        }
      }
    };
    document.addEventListener('click', resume, { once: true });
    document.addEventListener('touchstart', resume, { once: true });
    document.addEventListener('keydown', resume, { once: true });
  }

  preloadMusic(src: string): void {
    if (this.musicCache.has(src)) return;
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.load();
    this.musicCache.set(src, audio);
  }

  playMusic(src: string, loop = true, fadeInMs = 0): void {
    if (this.currentMusicKey === src) {
      const audio = this.musicCache.get(src);
      if (audio && audio.paused && this.settingsService.musicEnabled()) {
        this.applyMusicSettings(audio);
        audio.play().catch(() => {});
      }
      return;
    }

    this.cancelFade();
    this.stopMusic();

    let audio = this.musicCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.musicCache.set(src, audio);
    }

    this.currentMusicKey = src;
    audio.loop = loop;

    if (fadeInMs > 0 && this.settingsService.musicEnabled()) {
      audio.volume = 0;
      this.pendingFadeMs = fadeInMs;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => this.fadeIn(audio, fadeInMs))
          .catch(() => {});
      } else {
        this.fadeIn(audio, fadeInMs);
      }
    } else {
      this.applyMusicSettings(audio);
      if (this.settingsService.musicEnabled()) {
        audio.play().catch(() => {});
      }
    }
  }

  stopMusic(): void {
    this.cancelFade();
    if (this.currentMusicKey) {
      const audio = this.musicCache.get(this.currentMusicKey);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      this.currentMusicKey = null;
    }
  }

  playSfx(src: string): void {
    if (!this.settingsService.sfxEnabled()) return;

    let audio = this.sfxCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.sfxCache.set(src, audio);
    }

    const clone = audio.cloneNode() as HTMLAudioElement;
    clone.volume = this.settingsService.sfxVolume() / 100;
    clone.play().catch(() => {});
  }

  updateVolumes(): void {
    this.cancelFade();
    if (this.currentMusicKey) {
      const audio = this.musicCache.get(this.currentMusicKey);
      if (audio) {
        this.applyMusicSettings(audio);
      }
    }
  }

  private fadeIn(audio: HTMLAudioElement, durationMs: number): void {
    this.fading = true;
    const start = performance.now();
    const step = (now: number) => {
      if (!this.fading) return;
      const elapsed = now - start;
      const progress = Math.min(elapsed / durationMs, 1);
      const target = this.settingsService.musicVolume() / 100;
      audio.volume = target * progress;
      if (progress < 1 && this.settingsService.musicEnabled()) {
        this.fadeRafId = requestAnimationFrame(step);
      } else {
        this.fading = false;
      }
    };
    this.fadeRafId = requestAnimationFrame(step);
  }

  private cancelFade(): void {
    if (this.fadeRafId) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = 0;
    }
    this.fading = false;
  }

  private applyMusicSettings(audio: HTMLAudioElement): void {
    const enabled = this.settingsService.musicEnabled();
    const volume = this.settingsService.musicVolume() / 100;
    audio.volume = enabled ? volume : 0;

    if (!enabled) {
      audio.pause();
    } else if (audio.paused && this.currentMusicKey) {
      audio.play().catch(() => {});
    }
  }
}
