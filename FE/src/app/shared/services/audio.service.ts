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

  private playlist: string[] = [];
  private playlistIndex = 0;
  private playlistFadeMs = 400;
  private playlistActive = false;
  private playlistTimeUpdate: (() => void) | null = null;

  // Track de la playlist que dejamos sonando en MUTE por debajo de un overlay
  // (tienda / play). No lo pausamos: así al volver sólo subimos el volumen, sin
  // tener que re-invocar play() (que el navegador puede bloquear por autoplay en
  // un callback de navegación). null = no hay overlay activo.
  private mutedBaseKey: string | null = null;

  constructor() {
    this.setupResumeOnInteraction();
  }

  private resumeListener: (() => void) | null = null;

  private setupResumeOnInteraction(): void {
    // No usamos { once: true }: la primera interacción puede ocurrir antes de
    // que haya un track configurado (p. ej. recién bootstrapeando tras un F5, o
    // durante /auth/). Si consumimos el listener ahí, el track que el navegador
    // bloqueó por autoplay queda en pausa para siempre y la música sólo
    // "revive" al cambiar de track o tocar settings. Mantenemos la escucha y la
    // soltamos sólo cuando logramos reproducir algo.
    const resume = () => {
      this.resumed = true;
      this.resumeCurrent();
    };
    this.resumeListener = resume;
    document.addEventListener('click', resume);
    document.addEventListener('touchstart', resume);
    document.addEventListener('keydown', resume);
  }

  private removeResumeListener(): void {
    if (!this.resumeListener) return;
    document.removeEventListener('click', this.resumeListener);
    document.removeEventListener('touchstart', this.resumeListener);
    document.removeEventListener('keydown', this.resumeListener);
    this.resumeListener = null;
  }

  /**
   * (Re)inicia el track actual si quedó pausado (típicamente porque el navegador
   * bloqueó el autoplay). Seguro de llamar varias veces: si no hay nada pausado
   * que reproducir, no hace nada.
   */
  private resumeCurrent(): void {
    if (!this.currentMusicKey) return;
    const audio = this.musicCache.get(this.currentMusicKey);
    if (!audio || !audio.paused || !this.settingsService.musicEnabled()) return;

    this.cancelFade();
    audio.volume = 0;
    const onPlaying = () => {
      this.removeResumeListener();
      if (this.pendingFadeMs > 0) {
        this.fadeIn(audio, this.pendingFadeMs);
      } else {
        this.applyMusicSettings(audio);
      }
    };
    const resumePromise = audio.play();
    if (resumePromise !== undefined) {
      resumePromise.then(onPlaying).catch(() => {});
    } else {
      onPlaying();
    }
  }

  preloadMusic(src: string): void {
    if (this.musicCache.has(src)) return;
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.load();
    this.musicCache.set(src, audio);
  }

  playPlaylist(tracks: string[], fadeMs = 400): void {
    if (tracks.length === 0) return;
    // Si esta playlist quedó sonando en mute bajo un overlay (tienda/play), la
    // reanudamos subiendo el volumen en lugar de reiniciarla con un play() nuevo.
    if (this.mutedBaseKey && this.playlistTracksMatch(tracks)) {
      this.resumeMutedBase(fadeMs);
      return;
    }
    // Don't restart if this exact playlist is already running, pero si su track
    // quedó pausado (autoplay bloqueado o música recién re-activada) hay que
    // reanudarlo en lugar de no hacer nada.
    if (this.playlistActive && this.playlistTracksMatch(tracks)) {
      this.resumeCurrent();
      return;
    }
    // Cambiar a una playlist distinta descarta cualquier base en mute previa.
    this.teardownMutedBase();
    // Cancel any in-flight duck RAF — it may carry a stale callback that would
    // call stopMusic() and clobber the new playlist right after it starts.
    if (this.duckRafId) { cancelAnimationFrame(this.duckRafId); this.duckRafId = 0; }
    this.stopPlaylistState();
    this.playlist = [...tracks];
    this.playlistFadeMs = fadeMs;
    this.playlistActive = true;
    this.advancePlaylistTo(0);
  }

  private playlistTracksMatch(tracks: string[]): boolean {
    return (
      tracks.length === this.playlist.length &&
      tracks.every((t, i) => t === this.playlist[i])
    );
  }

  private advancePlaylistTo(index: number): void {
    if (!this.playlistActive || this.playlist.length === 0) return;

    const src = this.playlist[index];
    this.playlistIndex = index;
    this.cancelFade();

    // Clean up previous track
    if (this.currentMusicKey && this.currentMusicKey !== src) {
      const old = this.musicCache.get(this.currentMusicKey);
      if (old) {
        old.pause();
        old.currentTime = 0;
        old.onended = null;
      }
    }
    if (this.playlistTimeUpdate && this.currentMusicKey) {
      const old = this.musicCache.get(this.currentMusicKey);
      old?.removeEventListener('timeupdate', this.playlistTimeUpdate);
      this.playlistTimeUpdate = null;
    }

    let audio = this.musicCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.musicCache.set(src, audio);
    }

    this.currentMusicKey = src;
    audio.loop = false;
    audio.currentTime = 0;
    audio.onended = null;

    const fadeMs = this.playlistFadeMs;

    if (fadeMs > 0 && this.settingsService.musicEnabled()) {
      audio.volume = 0;
      this.pendingFadeMs = fadeMs;
      audio.play().catch(() => {});
      this.fadeIn(audio, fadeMs);
    } else {
      this.applyMusicSettings(audio);
      if (this.settingsService.musicEnabled()) audio.play().catch(() => {});
    }

    this.attachPlaylistAdvance(audio, index, fadeMs);
  }

  /** Engancha el fade-out + avance al siguiente track de la playlist. */
  private attachPlaylistAdvance(audio: HTMLAudioElement, index: number, fadeMs: number): void {
    // Fade out before track ends, then advance
    const onTimeUpdate = () => {
      if (!this.playlistActive || audio.paused) return;
      const remaining = (audio.duration - audio.currentTime) * 1000;
      if (!isNaN(remaining) && remaining > 0 && remaining <= fadeMs) {
        audio.removeEventListener('timeupdate', onTimeUpdate);
        this.playlistTimeUpdate = null;
        this.duckMusic(audio, 0, remaining, () => {
          if (!this.playlistActive) return;
          audio.pause();
          audio.currentTime = 0;
          this.advancePlaylistTo((index + 1) % this.playlist.length);
        });
      }
    };

    this.playlistTimeUpdate = onTimeUpdate;
    audio.addEventListener('timeupdate', onTimeUpdate);

    // Fallback in case timeupdate fires too late
    audio.onended = () => {
      if (!this.playlistActive) return;
      this.playlistTimeUpdate = null;
      this.advancePlaylistTo((index + 1) % this.playlist.length);
    };
  }

  private stopPlaylistState(): void {
    this.playlistActive = false;
    if (this.playlistTimeUpdate && this.currentMusicKey) {
      const audio = this.musicCache.get(this.currentMusicKey);
      audio?.removeEventListener('timeupdate', this.playlistTimeUpdate);
    }
    this.playlistTimeUpdate = null;
  }

  /**
   * Reproduce un track "overlay" (tienda, sección play) por encima del bg.
   * Si venimos de una playlist sonando, ésta NO se detiene: queda en mute y en
   * loop por debajo, lista para reanudarse al volver con sólo subir el volumen
   * (evita el play() que el navegador puede bloquear por autoplay). Si ya hay un
   * overlay activo, sólo intercambia el track audible y conserva la base.
   */
  playOverlay(src: string, fadeMs = 400): void {
    if (this.currentMusicKey === src) {
      this.resumeCurrent();
      return;
    }

    // Primera vez que pasamos de la playlist a un overlay: dejar el bg en mute.
    if (this.playlistActive && this.currentMusicKey && this.mutedBaseKey === null) {
      const base = this.musicCache.get(this.currentMusicKey);
      if (base && !base.paused) {
        this.suspendPlaylistAsMutedBase(base, fadeMs);
      }
    }

    // Iniciar / cambiar el track audible sin tocar la base en mute.
    const overlay = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    const swapOut = overlay && this.currentMusicKey !== this.mutedBaseKey;
    this.cancelFade();

    if (swapOut && fadeMs > 0 && !overlay!.paused) {
      this.duckMusic(overlay!, 0, fadeMs, () => {
        overlay!.pause();
        overlay!.currentTime = 0;
        this.currentMusicKey = null;
        this.startNewTrack(src, true, fadeMs);
      });
    } else {
      if (swapOut) {
        overlay!.pause();
        overlay!.currentTime = 0;
      }
      this.currentMusicKey = null;
      this.startNewTrack(src, true, fadeMs);
    }
  }

  private suspendPlaylistAsMutedBase(base: HTMLAudioElement, fadeMs: number): void {
    if (this.playlistTimeUpdate) {
      base.removeEventListener('timeupdate', this.playlistTimeUpdate);
      this.playlistTimeUpdate = null;
    }
    base.onended = null;
    base.loop = true; // que no se quede en silencio si termina durante el overlay
    this.mutedBaseKey = this.currentMusicKey;
    // Conservamos playlist[] y playlistIndex para reanudar en el mismo punto.
    this.playlistActive = false;
    this.cancelFade();
    this.duckMusic(base, 0, Math.min(fadeMs, 300), () => {});
    this.currentMusicKey = null;
  }

  private resumeMutedBase(fadeMs: number): void {
    const base = this.mutedBaseKey ? this.musicCache.get(this.mutedBaseKey) : null;

    // Cortar el overlay audible (tienda/play) si todavía suena.
    if (this.currentMusicKey && this.currentMusicKey !== this.mutedBaseKey) {
      const overlay = this.musicCache.get(this.currentMusicKey);
      if (overlay) {
        if (fadeMs > 0 && !overlay.paused) {
          this.duckMusic(overlay, 0, fadeMs, () => {
            overlay.pause();
            overlay.currentTime = 0;
          });
        } else {
          overlay.pause();
          overlay.currentTime = 0;
        }
      }
    }

    if (!base) {
      // No pudimos conservar la base: arrancar la playlist desde cero.
      const tracks = [...this.playlist];
      this.mutedBaseKey = null;
      this.playlistActive = false;
      this.currentMusicKey = null;
      this.playPlaylist(tracks, fadeMs);
      return;
    }

    this.currentMusicKey = this.mutedBaseKey;
    this.mutedBaseKey = null;
    base.loop = false;
    this.playlistActive = true;

    const enabled = this.settingsService.musicEnabled();
    const target = enabled ? this.settingsService.musicVolume() / 100 : 0;
    if (base.paused && enabled) base.play().catch(() => {});
    this.cancelFade();
    this.unduckMusic(base, target, fadeMs);

    this.attachPlaylistAdvance(base, this.playlistIndex, this.playlistFadeMs);
  }

  /** Detiene y descarta la base en mute (al ir a un track no-playlist, game o auth). */
  private teardownMutedBase(): void {
    if (!this.mutedBaseKey) return;
    const base = this.musicCache.get(this.mutedBaseKey);
    if (base) {
      base.pause();
      base.currentTime = 0;
      base.loop = false;
      base.onended = null;
    }
    this.mutedBaseKey = null;
  }

  playMusic(src: string, loop = true, fadeInMs = 0, fadeOutMs = 0): void {
    this.stopPlaylistState();
    this.teardownMutedBase();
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
    this.stopPlaylistState();
    this.teardownMutedBase();
    if (this.currentMusicKey) {
      const audio = this.musicCache.get(this.currentMusicKey);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
        audio.onended = null;
      }
      this.currentMusicKey = null;
    }
  }

  fadeOutAndStop(durationMs: number): void {
    this.stopPlaylistState();
    const audio = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    if (!audio || audio.paused) {
      this.stopMusic();
      return;
    }
    this.cancelFade();
    this.duckMusic(audio, 0, durationMs, () => this.stopMusic());
  }

  /** Selecciona aleatoriamente un src según pesos relativos (no necesitan sumar 100). */
  pickWeighted(options: Array<{ src: string; weight: number }>): string {
    const total = options.reduce((sum, o) => sum + o.weight, 0);
    let rand = Math.random() * total;
    for (const option of options) {
      rand -= option.weight;
      if (rand <= 0) return option.src;
    }
    return options[options.length - 1].src;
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

  playSfxWithMute(src: string): void {
    if (!this.settingsService.sfxEnabled()) return;

    if (this.pendingDuckSfx) {
      this.pendingDuckSfx.pause();
      this.pendingDuckSfx.onended = null;
      this.pendingDuckSfx = null;
      if (this.duckRafId) { cancelAnimationFrame(this.duckRafId); this.duckRafId = 0; }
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
    const originalVolume = this.settingsService.musicEnabled() ? this.settingsService.musicVolume() / 100 : 0;

    if (musicAudio && this.settingsService.musicEnabled()) {
      this.duckMusic(musicAudio, 0, 150, () => {
        if (this.pendingDuckSfx !== sfx) return;
        sfx.play().catch(() => {});
        sfx.onended = () => {
          if (this.pendingDuckSfx === sfx) this.pendingDuckSfx = null;
          this.unduckMusic(musicAudio, originalVolume, 800);
        };
      });
    } else {
      sfx.play().catch(() => {});
      sfx.onended = () => { if (this.pendingDuckSfx === sfx) this.pendingDuckSfx = null; };
    }
  }

  cancelMutedSfx(): void {
    if (!this.pendingDuckSfx) return;
    this.pendingDuckSfx.pause();
    this.pendingDuckSfx.onended = null;
    this.pendingDuckSfx = null;
    if (this.duckRafId) { cancelAnimationFrame(this.duckRafId); this.duckRafId = 0; }
    const musicAudio = this.currentMusicKey ? this.musicCache.get(this.currentMusicKey) : null;
    if (musicAudio && this.settingsService.musicEnabled()) {
      this.unduckMusic(musicAudio, this.settingsService.musicVolume() / 100, 400);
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
