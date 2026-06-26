import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { SettingsModalComponent } from './settings-modal.component';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { SettingsService } from '../../../shared/services/settings.service';
import { provideTranslateService } from '@ngx-translate/core';
import { computed } from '@angular/core';
import { of, throwError } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('SettingsModalComponent', () => {
  let fixture: ComponentFixture<SettingsModalComponent>;
  let component: SettingsModalComponent;
  let authSpy: jasmine.SpyObj<AuthService>;
  let settingsSpy: jasmine.SpyObj<SettingsService>;

  beforeEach(async () => {
    authSpy = jasmine.createSpyObj('AuthService', ['getCurrentUser', 'getMe', 'setCurrentUser', 'toggle2FA'], {
      currentUser$: of({ id: 1, username: 'ash', avatarUrl: null }),
    });
    authSpy.getCurrentUser.and.returnValue({ id: 1, username: 'ash', twoFactorEnabled: false, avatarUrl: null } as any);

    settingsSpy = jasmine.createSpyObj('SettingsService', [
      'setLanguage', 'setMusicEnabled', 'setMusicVolume', 'setSfxEnabled', 'setSfxVolume',
    ], {
      language: computed(() => 'es' as const),
      musicEnabled: computed(() => true),
      musicVolume: computed(() => 30),
      sfxEnabled: computed(() => true),
      sfxVolume: computed(() => 50),
    });

    await TestBed.configureTestingModule({
      imports: [SettingsModalComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authSpy },
        { provide: SettingsService, useValue: settingsSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('open defaults to false', () => { expect(component.open()).toBe(false); });

  it('isLoading starts false', () => { expect(component.isLoading()).toBe(false); });

  it('successMessage starts empty', () => { expect(component.successMessage()).toBe(''); });

  it('errorMessage starts empty', () => { expect(component.errorMessage()).toBe(''); });

  it('language() reflects settingsService', () => { expect(component.language()).toBe('es'); });

  it('musicEnabled() reflects settingsService', () => { expect(component.musicEnabled()).toBe(true); });

  it('languages is non-empty', () => { expect(component.languages.length).toBeGreaterThan(0); });

  it('close output emits', () => {
    let emitted = 0;
    component.close.subscribe(() => emitted++);
    component.close.emit();
    expect(emitted).toBe(1);
  });

  // ── onClose ───────────────────────────────────────────────────────────────

  it('onClose() emite el evento close', () => {
    let emitted = false;
    component.close.subscribe(() => emitted = true);
    component.onClose();
    expect(emitted).toBeTrue();
  });

  // ── onLanguageChange ──────────────────────────────────────────────────────

  it('onLanguageChange() delega en settingsService.setLanguage', () => {
    component.onLanguageChange('en');
    expect(settingsSpy.setLanguage).toHaveBeenCalledWith('en');
  });

  // ── toggleMusic ───────────────────────────────────────────────────────────

  it('toggleMusic() llama setMusicEnabled con el valor invertido', () => {
    component.toggleMusic();
    expect(settingsSpy.setMusicEnabled).toHaveBeenCalledWith(false);
  });

  // ── onMusicVolumeChange ───────────────────────────────────────────────────

  it('onMusicVolumeChange() llama setMusicVolume con el valor del input', () => {
    const event = { target: { value: '75' } } as unknown as Event;
    component.onMusicVolumeChange(event);
    expect(settingsSpy.setMusicVolume).toHaveBeenCalledWith(75);
  });

  // ── toggleSfx ─────────────────────────────────────────────────────────────

  it('toggleSfx() llama setSfxEnabled con el valor invertido', () => {
    component.toggleSfx();
    expect(settingsSpy.setSfxEnabled).toHaveBeenCalledWith(false);
  });

  // ── onSfxVolumeChange ─────────────────────────────────────────────────────

  it('onSfxVolumeChange() llama setSfxVolume con el valor del input', () => {
    const event = { target: { value: '20' } } as unknown as Event;
    component.onSfxVolumeChange(event);
    expect(settingsSpy.setSfxVolume).toHaveBeenCalledWith(20);
  });

  // ── toggle2FA — success ───────────────────────────────────────────────────

  it('toggle2FA() en success setea twoFactorEnabled y muestra mensaje', fakeAsync(() => {
    authSpy.toggle2FA.and.returnValue(of(undefined as any));
    component.toggle2FA();
    tick(3000);
    expect(component.twoFactorEnabled()).toBeTrue();
    expect(component.isLoading()).toBeFalse();
    expect(component.successMessage()).toBe('');
  }));

  // ── toggle2FA — error ─────────────────────────────────────────────────────

  it('toggle2FA() en error setea errorMessage', fakeAsync(() => {
    authSpy.toggle2FA.and.returnValue(throwError(() => ({ error: { message: '2FA no permitido' } })));
    component.toggle2FA();
    tick();
    expect(component.isLoading()).toBeFalse();
    expect(component.errorMessage()).toBe('2FA no permitido');
  }));

  it('toggle2FA() en error sin mensaje usa fallback', fakeAsync(() => {
    authSpy.toggle2FA.and.returnValue(throwError(() => ({ error: {} })));
    component.toggle2FA();
    tick();
    expect(component.isLoading()).toBeFalse();
    expect(component.errorMessage()).toBeTruthy();
  }));

  // ── ngOnInit sin user ─────────────────────────────────────────────────────

  it('ngOnInit sin user llama getMe y setea twoFactorEnabled', fakeAsync(() => {
    authSpy.getCurrentUser.and.returnValue(null);
    authSpy.getMe.and.returnValue(of({ twoFactorEnabled: true } as any));
    component.ngOnInit();
    tick();
    expect(component.twoFactorEnabled()).toBeTrue();
    expect(authSpy.setCurrentUser).toHaveBeenCalled();
  }));

  // ── sfxVolume / musicVolume ───────────────────────────────────────────────

  it('sfxVolume() refleja settingsService', () => { expect(component.sfxVolume()).toBe(50); });
  it('musicVolume() refleja settingsService', () => { expect(component.musicVolume()).toBe(30); });
  it('sfxEnabled() refleja settingsService', () => { expect(component.sfxEnabled()).toBe(true); });
});
