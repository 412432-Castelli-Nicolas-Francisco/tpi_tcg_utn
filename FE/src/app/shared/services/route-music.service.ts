import { Injectable, Injector, effect, inject, runInInjectionContext } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AudioService } from './audio.service';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class RouteMusicService {
  private readonly router = inject(Router);
  private readonly audioService = inject(AudioService);
  private readonly settingsService = inject(SettingsService);
  private readonly injector = inject(Injector);

  private readonly menuPlaylist = [
    '/audio/bg_music/bg_music_01.mp3',
    '/audio/bg_music/bg_music_02.mp3',
    '/audio/bg_music/bg_music_03.mp3',
    '/audio/bg_music/bg_music_04.mp3',
  ];
  private readonly playTrack = '/audio/phoenix-rising.m4a';
  private readonly shopTrack = '/audio/shop-theme.mp3';
  private readonly fadeDurationMs = 400;
  private readonly gameTransitionMs = 1500;

  constructor() {
    runInInjectionContext(this.injector, () => {
      effect(() => {
        this.settingsService.musicEnabled();
        this.settingsService.musicVolume();
        this.audioService.updateVolumes();
      });
    });

    this.handleRoute(this.router.url);

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((event) => this.handleRoute(event.urlAfterRedirects));
  }

  private handleRoute(url: string): void {
    if (url.startsWith('/auth/')) {
      // No precargar la música acá: bajaba ~2.2MB en el login. Arranca igual
      // al entrar a /launcher/ (playMusic), con un mínimo delay la 1ª vez.
      this.audioService.stopMusic();
    } else if (url.startsWith('/game/')) {
      this.audioService.fadeOutAndStop(this.gameTransitionMs);
    } else if (url.startsWith('/launcher/play')) {
      // Sección play: tema propio (Phoenix Rising) en loop con crossfade.
      this.audioService.playMusic(this.playTrack, true, this.fadeDurationMs, this.fadeDurationMs);
    } else if (url.startsWith('/launcher/shop')) {
      // Tienda: tema propio en loop con crossfade.
      this.audioService.playMusic(this.shopTrack, true, this.fadeDurationMs, this.fadeDurationMs);
    } else if (url.startsWith('/launcher/')) {
      // Resto del launcher (home, decks, colección, perfil, etc.): bg default
      // en playlist; no se reinicia al navegar entre estas rutas.
      this.audioService.playPlaylist(this.menuPlaylist, this.fadeDurationMs);
    }
  }
}
