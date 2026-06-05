import { Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';

/**
 * Global audio service that centralizes music and SFX playback.
 * Respects user preferences from SettingsService (mute/volume).
 */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly settingsService = inject(SettingsService);

  private readonly musicCache = new Map<string, HTMLAudioElement>();
  private readonly sfxCache = new Map<string, HTMLAudioElement>();

  private currentMusicKey: string | null = null;

  playMusic(src: string, loop = true): void {
    this.stopMusic();

    let audio = this.musicCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.musicCache.set(src, audio);
    }

    this.currentMusicKey = src;
    audio.loop = loop;
    this.applyMusicSettings(audio);

    if (this.settingsService.musicEnabled()) {
      audio.play().catch(() => {
        // Autoplay may be blocked by browser policy; silently ignore.
      });
    }
  }

  stopMusic(): void {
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

    // Clone for overlapping sounds
    const clone = audio.cloneNode() as HTMLAudioElement;
    clone.volume = this.settingsService.sfxVolume() / 100;
    clone.play().catch(() => {
      // Silently ignore playback errors.
    });
  }

  updateVolumes(): void {
    // Update current music volume
    if (this.currentMusicKey) {
      const audio = this.musicCache.get(this.currentMusicKey);
      if (audio) {
        this.applyMusicSettings(audio);
      }
    }
  }

  private applyMusicSettings(audio: HTMLAudioElement): void {
    const enabled = this.settingsService.musicEnabled();
    const volume = this.settingsService.musicVolume() / 100;
    audio.volume = enabled ? volume : 0;

    if (!enabled) {
      audio.pause();
    } else if (audio.paused && this.currentMusicKey) {
      audio.play().catch(() => {
        // Autoplay may be blocked.
      });
    }
  }
}
