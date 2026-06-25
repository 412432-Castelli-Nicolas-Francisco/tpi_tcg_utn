import { TestBed } from '@angular/core/testing';
import { AudioService } from './audio.service';
import { SettingsService } from './settings.service';

function makeMockAudio(overrides: Partial<HTMLAudioElement> = {}): HTMLAudioElement {
  return {
    play: jasmine.createSpy('play').and.returnValue(Promise.resolve()),
    pause: jasmine.createSpy('pause'),
    load: jasmine.createSpy('load'),
    cloneNode: jasmine.createSpy('cloneNode').and.callFake(() => makeMockAudio()),
    paused: false,
    volume: 1,
    currentTime: 0,
    loop: false,
    preload: 'auto',
    onended: null,
    ...overrides,
  } as unknown as HTMLAudioElement;
}

describe('AudioService', () => {
  let service: AudioService;
  let settingsSpy: jasmine.SpyObj<SettingsService>;
  let mockAudio: HTMLAudioElement;

  beforeEach(() => {
    settingsSpy = jasmine.createSpyObj('SettingsService', [], {
      musicEnabled: jasmine.createSpy().and.returnValue(true),
      musicVolume: jasmine.createSpy().and.returnValue(50),
      sfxEnabled: jasmine.createSpy().and.returnValue(true),
      sfxVolume: jasmine.createSpy().and.returnValue(80),
    });

    mockAudio = makeMockAudio({ paused: true });

    spyOn(window as any, 'Audio').and.returnValue(mockAudio);

    TestBed.configureTestingModule({
      providers: [
        AudioService,
        { provide: SettingsService, useValue: settingsSpy },
      ],
    });
    service = TestBed.inject(AudioService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('preloadMusic() creates an Audio element and caches it', () => {
    service.preloadMusic('/audio/test.mp3');
    expect(window.Audio).toHaveBeenCalledWith('/audio/test.mp3');
  });

  it('preloadMusic() does nothing on second call with same src', () => {
    service.preloadMusic('/audio/test.mp3');
    ((window as any).Audio as jasmine.Spy).calls.reset();
    service.preloadMusic('/audio/test.mp3');
    expect(window.Audio).not.toHaveBeenCalled();
  });

  it('stopMusic() pauses current music and resets', () => {
    service.playMusic('/audio/test.mp3', false, 0, 0);
    service.stopMusic();
    expect(mockAudio.pause).toHaveBeenCalled();
  });

  it('playMusic() same src while paused: plays again', () => {
    (mockAudio as any).paused = true;
    service.playMusic('/audio/test.mp3', true, 0, 0);
    (mockAudio.play as jasmine.Spy).calls.reset();
    service.playMusic('/audio/test.mp3', true, 0, 0);
    expect(mockAudio.play).toHaveBeenCalled();
  });

  it('playSfx() does nothing when sfxEnabled is false', () => {
    (settingsSpy.sfxEnabled as jasmine.Spy).and.returnValue(false);
    service.playSfx('/audio/sfx.mp3');
    expect(mockAudio.cloneNode).not.toHaveBeenCalled();
  });

  it('playSfx() plays a cloned audio element', () => {
    const clone = makeMockAudio();
    (mockAudio.cloneNode as jasmine.Spy).and.returnValue(clone);
    service.preloadMusic('/audio/sfx.mp3');
    service.playSfx('/audio/sfx.mp3');
    // cloneNode called on the cached audio
    expect(clone.play).toHaveBeenCalled();
  });

  it('playSfxExclusive() pauses then plays audio', () => {
    service.preloadMusic('/audio/sfx.mp3');
    service.playSfxExclusive('/audio/sfx.mp3');
    expect(mockAudio.pause).toHaveBeenCalled();
    expect(mockAudio.play).toHaveBeenCalled();
  });

  it('playSfxExclusive() does nothing when sfxEnabled is false', () => {
    (settingsSpy.sfxEnabled as jasmine.Spy).and.returnValue(false);
    service.playSfxExclusive('/audio/sfx.mp3');
    expect(mockAudio.play).not.toHaveBeenCalled();
  });

  it('updateVolumes() applies music settings to current track', () => {
    service.playMusic('/audio/track.mp3', true, 0, 0);
    (mockAudio as any).paused = false;
    service.updateVolumes();
    expect(mockAudio.volume).toBe(0.5); // musicVolume=50/100
  });

  it('fadeOutAndStop() calls stopMusic when audio is paused', () => {
    spyOn(service, 'stopMusic');
    service.fadeOutAndStop(500);
    expect(service.stopMusic).toHaveBeenCalled();
  });

  it('playSfxRarity() does nothing when sfxEnabled is false', () => {
    (settingsSpy.sfxEnabled as jasmine.Spy).and.returnValue(false);
    service.playSfxRarity('/audio/rare.mp3', 'common');
    expect(mockAudio.play).not.toHaveBeenCalled();
  });

  it('playSfxRarity() plays common tier without ducking', () => {
    service.playSfxRarity('/audio/common.mp3', 'common');
    expect(mockAudio.play).toHaveBeenCalled();
  });

  it('playSfxWithDuck() does nothing when sfxEnabled is false', () => {
    (settingsSpy.sfxEnabled as jasmine.Spy).and.returnValue(false);
    service.playSfxWithDuck('/audio/duck.mp3');
    expect(mockAudio.cloneNode).not.toHaveBeenCalled();
  });
});
