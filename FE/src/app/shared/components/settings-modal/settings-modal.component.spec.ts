import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SettingsModalComponent } from './settings-modal.component';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { SettingsService } from '../../../shared/services/settings.service';
import { provideTranslateService } from '@ngx-translate/core';
import { computed, signal } from '@angular/core';
import { of } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('SettingsModalComponent', () => {
  let fixture: ComponentFixture<SettingsModalComponent>;
  let component: SettingsModalComponent;

  beforeEach(async () => {
    const authSpy = jasmine.createSpyObj('AuthService', ['getTwoFactorStatus', 'getCurrentUser'], {
      currentUser$: of({ id: 1, username: 'ash', avatarUrl: null }),
    });
    authSpy.getTwoFactorStatus.and.returnValue(of({ enabled: false }));
    authSpy.getCurrentUser.and.returnValue({ id: 1, username: 'ash', avatarUrl: null });

    const settingsSpy = jasmine.createSpyObj('SettingsService', [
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
});
