import { TestBed } from '@angular/core/testing';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let service: SettingsService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SettingsService);
  });

  afterEach(() => localStorage.clear());

  it('initialises with default values when localStorage is empty', () => {
    expect(service.language()).toBe('es');
    expect(service.musicEnabled()).toBe(true);
    expect(service.musicVolume()).toBe(30);
    expect(service.sfxEnabled()).toBe(true);
    expect(service.sfxVolume()).toBe(50);
  });

  it('loads persisted settings from localStorage', () => {
    localStorage.setItem('codemon_settings', JSON.stringify({ language: 'en', musicVolume: 80 }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const s = TestBed.inject(SettingsService);
    expect(s.language()).toBe('en');
    expect(s.musicVolume()).toBe(80);
  });

  it('patch() updates a single field', () => {
    service.patch({ musicVolume: 75 });
    expect(service.musicVolume()).toBe(75);
  });

  it('patch() persists to localStorage', () => {
    service.patch({ sfxVolume: 42 });
    const stored = JSON.parse(localStorage.getItem('codemon_settings')!);
    expect(stored.sfxVolume).toBe(42);
  });

  it('patch() resets invalid language to default "es"', () => {
    service.patch({ language: 'fr' as any });
    expect(service.language()).toBe('es');
  });

  it('setLanguage() changes language', () => {
    service.setLanguage('en');
    expect(service.language()).toBe('en');
  });

  it('setMusicEnabled() changes musicEnabled', () => {
    service.setMusicEnabled(false);
    expect(service.musicEnabled()).toBe(false);
  });

  it('setMusicVolume() clamps to 0-100', () => {
    service.setMusicVolume(-10);
    expect(service.musicVolume()).toBe(0);
    service.setMusicVolume(150);
    expect(service.musicVolume()).toBe(100);
  });

  it('setSfxEnabled() changes sfxEnabled', () => {
    service.setSfxEnabled(false);
    expect(service.sfxEnabled()).toBe(false);
  });

  it('setSfxVolume() clamps to 0-100', () => {
    service.setSfxVolume(-5);
    expect(service.sfxVolume()).toBe(0);
    service.setSfxVolume(200);
    expect(service.sfxVolume()).toBe(100);
  });

  it('settings() returns current snapshot', () => {
    service.patch({ musicVolume: 60, sfxVolume: 70 });
    const s = service.settings();
    expect(s.musicVolume).toBe(60);
    expect(s.sfxVolume).toBe(70);
  });

  it('handles corrupt localStorage gracefully', () => {
    localStorage.setItem('codemon_settings', 'NOT_JSON');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const s = TestBed.inject(SettingsService);
    expect(s.language()).toBe('es');
  });
});
