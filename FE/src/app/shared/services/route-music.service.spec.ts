import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { RouteMusicService } from './route-music.service';
import { AudioService } from './audio.service';
import { SettingsService } from './settings.service';

describe('RouteMusicService', () => {
  let service: RouteMusicService;
  let audioSpy: jasmine.SpyObj<AudioService>;
  let routerEvents$: Subject<any>;

  beforeEach(() => {
    audioSpy = jasmine.createSpyObj('AudioService', ['stopMusic', 'playMusic', 'playPlaylist', 'fadeOutAndStop', 'updateVolumes']);
    routerEvents$ = new Subject();

    const routerSpy = {
      url: '/',
      events: routerEvents$.asObservable(),
    };

    const settingsSpy = jasmine.createSpyObj('SettingsService', [], {
      musicEnabled: jasmine.createSpy().and.returnValue(true),
      musicVolume: jasmine.createSpy().and.returnValue(30),
    });

    TestBed.configureTestingModule({
      providers: [
        RouteMusicService,
        { provide: AudioService, useValue: audioSpy },
        { provide: SettingsService, useValue: settingsSpy },
        { provide: Router, useValue: routerSpy },
      ],
    });
    service = TestBed.inject(RouteMusicService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('stops music for /auth/ route on navigation', () => {
    routerEvents$.next(new NavigationEnd(1, '/auth/login', '/auth/login'));
    expect(audioSpy.stopMusic).toHaveBeenCalled();
  });

  it('fades out for /game/ route', () => {
    routerEvents$.next(new NavigationEnd(2, '/game/xyz', '/game/xyz'));
    expect(audioSpy.fadeOutAndStop).toHaveBeenCalled();
  });

  it('plays shop theme for /launcher/shop', () => {
    routerEvents$.next(new NavigationEnd(3, '/launcher/shop', '/launcher/shop'));
    expect(audioSpy.playMusic).toHaveBeenCalledWith(
      jasmine.stringContaining('shop-theme'),
      true,
      jasmine.any(Number),
      jasmine.any(Number),
    );
  });

  it('plays play track for /launcher/play', () => {
    routerEvents$.next(new NavigationEnd(4, '/launcher/play/ranked', '/launcher/play/ranked'));
    expect(audioSpy.playMusic).toHaveBeenCalledWith(
      jasmine.stringContaining('phoenix'),
      true,
      jasmine.any(Number),
      jasmine.any(Number),
    );
  });

  it('plays menu playlist for /launcher/ (not shop/play)', () => {
    routerEvents$.next(new NavigationEnd(5, '/launcher/home', '/launcher/home'));
    expect(audioSpy.playPlaylist).toHaveBeenCalledWith(
      jasmine.arrayContaining([jasmine.stringContaining('bg_music')]),
      jasmine.any(Number),
    );
  });

  it('no hace nada para rutas no reconocidas', () => {
    audioSpy.stopMusic.calls.reset();
    audioSpy.playMusic.calls.reset();
    audioSpy.fadeOutAndStop.calls.reset();
    routerEvents$.next(new NavigationEnd(6, '/unknown/route', '/unknown/route'));
    expect(audioSpy.stopMusic).not.toHaveBeenCalled();
    expect(audioSpy.playMusic).not.toHaveBeenCalled();
    expect(audioSpy.fadeOutAndStop).not.toHaveBeenCalled();
  });
});
