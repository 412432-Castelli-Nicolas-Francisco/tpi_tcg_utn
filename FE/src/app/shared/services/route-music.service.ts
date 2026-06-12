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

  private readonly menuTrack = '/audio/menu-theme.mp3';
  private readonly fadeDurationMs = 400;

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
      this.audioService.stopMusic();
      this.audioService.preloadMusic(this.menuTrack);
    } else if (url.startsWith('/game/')) {
      this.audioService.stopMusic();
    } else if (url.startsWith('/launcher/')) {
      this.audioService.playMusic(this.menuTrack, true, this.fadeDurationMs);
    }
  }
}
