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
  private duckRafId = 0;
  private pendingDuckSfx: HTMLAudioElement | null = null;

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
          const resumePromise = audio.play();
          if (resumePromise !== undefined) {
            resumePromise
              .then(() => {
                if (this.pendingFadeMs > 0) {
                  this.fadeIn(audio, this.pendingFadeMs);
                } else {
                  this.applyMusicSettings(audio);
                }
              })
              .catch(() => {});
          } else if (this.pendingFadeMs > 0) {
            this.fadeIn(audio, this.pendingFadeMs);
          } else {
            this.applyMusicSettings(audio);
          }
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

  playMusic(src: string, loop = true, fadeInMs = 0, fadeOutMs = 0): void {
    if (this.currentMusicKey === src) {
      const audio = this.musicCache.get(src);
      if (audio && audio.paused && this.settingsService.musicEnabled()) {
        this.applyMusicSettings(audio);
        audio.play().catch(() => {});
      }
      return;
    }

    const currentAudio = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    const shouldFadeOut = fadeOutMs > 0 && currentAudio && !currentAudio.paused;

    if (shouldFadeOut) {
      this.cancelFade();
      this.duckMusic(currentAudio, 0, fadeOutMs, () => {
        this.stopMusic();
        this.startNewTrack(src, loop, fadeInMs);
      });
    } else {
      this.cancelFade();
      this.stopMusic();
      this.startNewTrack(src, loop, fadeInMs);
    }
  }

  private startNewTrack(src: string, loop: boolean, fadeInMs: number): void {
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

  fadeOutAndStop(durationMs: number): void {
    const audio = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    if (!audio || audio.paused) {
      this.stopMusic();
      return;
    }
    this.cancelFade();
    this.duckMusic(audio, 0, durationMs, () => this.stopMusic());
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

  /** Corta la instancia anterior del mismo SFX antes de reproducirlo (evita solapamiento). */
  playSfxExclusive(src: string): void {
    if (!this.settingsService.sfxEnabled()) return;

    let audio = this.sfxCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.sfxCache.set(src, audio);
    }

    audio.pause();
    audio.currentTime = 0;
    audio.volume = this.settingsService.sfxVolume() / 100;
    audio.play().catch(() => {});
  }

  /**
   * Reproduce un SFX con intensidad acorde a la rareza de la carta.
   * - legendary: duckea la música casi a 0, volumen máximo
   * - epic: duckea fuerte, volumen alto
   * - rare: duckea suave
   * - common: playback exclusivo normal
   */
  playSfxRarity(src: string, tier: 'common' | 'rare' | 'epic' | 'legendary'): void {
    if (!this.settingsService.sfxEnabled()) return;

    const base = this.settingsService.sfxVolume() / 100;
    const volumeByTier: Record<string, number> = {
      legendary: 1.0,
      epic:      0.95,
      rare:      0.88,
      common:    0.80,
    };

    let audio = this.sfxCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.sfxCache.set(src, audio);
    }

    audio.pause();
    audio.currentTime = 0;
    audio.volume = Math.min(1, base * volumeByTier[tier]);

    const musicAudio = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    const originalVolume = musicAudio?.volume ?? 0;

    if ((tier === 'legendary' || tier === 'epic') && musicAudio && this.settingsService.musicEnabled()) {
      const duckTarget  = tier === 'legendary' ? 0.04 : 0.10;
      const duckMs      = tier === 'legendary' ? 150  : 200;
      const unduckMs    = tier === 'legendary' ? 1200 : 900;

      this.duckMusic(musicAudio, originalVolume * duckTarget, duckMs, () => {
        audio!.play().catch(() => {});
        audio!.onended = () => this.unduckMusic(musicAudio, originalVolume, unduckMs);
      });
    } else {
      audio.play().catch(() => {});
    }
  }

  playSfxWithDuck(src: string): void {
    if (!this.settingsService.sfxEnabled()) return;

    // Cancel any previous duck+SFX still pending or playing
    if (this.pendingDuckSfx) {
      this.pendingDuckSfx.pause();
      this.pendingDuckSfx.onended = null;
      this.pendingDuckSfx = null;
      if (this.duckRafId) {
        cancelAnimationFrame(this.duckRafId);
        this.duckRafId = 0;
      }
    }

    let audio = this.sfxCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.sfxCache.set(src, audio);
    }

    const sfx = audio.cloneNode() as HTMLAudioElement;
    this.pendingDuckSfx = sfx;
    sfx.volume = this.settingsService.sfxVolume() / 100;

    const musicAudio = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    const originalVolume = musicAudio?.volume ?? 0;

    if (musicAudio && this.settingsService.musicEnabled()) {
      this.duckMusic(musicAudio, originalVolume * 0.15, 300, () => {
        if (this.pendingDuckSfx !== sfx) return;
        sfx.play().catch(() => {});
        sfx.onended = () => {
          if (this.pendingDuckSfx === sfx) this.pendingDuckSfx = null;
          this.unduckMusic(musicAudio, originalVolume, 600);
        };
      });
    } else {
      sfx.play().catch(() => {});
      sfx.onended = () => {
        if (this.pendingDuckSfx === sfx) this.pendingDuckSfx = null;
      };
    }
  }

  private duckMusic(audio: HTMLAudioElement, targetVolume: number, durationMs: number, onDone: () => void): void {
    if (this.duckRafId) cancelAnimationFrame(this.duckRafId);
    const start = performance.now();
    const fromVolume = audio.volume;
    const step = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      audio.volume = fromVolume + (targetVolume - fromVolume) * progress;
      if (progress < 1) {
        this.duckRafId = requestAnimationFrame(step);
      } else {
        this.duckRafId = 0;
        onDone();
      }
    };
    this.duckRafId = requestAnimationFrame(step);
  }

  private unduckMusic(audio: HTMLAudioElement, targetVolume: number, durationMs: number): void {
    if (this.duckRafId) cancelAnimationFrame(this.duckRafId);
    const start = performance.now();
    const fromVolume = audio.volume;
    const step = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      audio.volume = fromVolume + (targetVolume - fromVolume) * progress;
      if (progress < 1) {
        this.duckRafId = requestAnimationFrame(step);
      } else {
        this.duckRafId = 0;
      }
    };
    this.duckRafId = requestAnimationFrame(step);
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
