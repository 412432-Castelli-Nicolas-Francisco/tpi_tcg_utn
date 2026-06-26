import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { SettingsService } from '../../../shared/services/settings.service';
import { AudioService } from '../../../shared/services/audio.service';

@Component({
  selector: 'app-settings-modal',
  imports: [TranslatePipe, NgIconComponent],
  templateUrl: './settings-modal.component.html',
  styleUrl: './settings-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsModalComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly settingsService = inject(SettingsService);
  private readonly translate = inject(TranslateService);
  private readonly audioService = inject(AudioService);

  readonly open = input<boolean>(false);
  readonly close = output<void>();

  readonly isLoading = signal(false);
  readonly successMessage = signal('');
  readonly errorMessage = signal('');
  readonly twoFactorEnabled = signal(false);

  readonly language = computed(() => this.settingsService.language());
  readonly musicEnabled = computed(() => this.settingsService.musicEnabled());
  readonly musicVolume = computed(() => this.settingsService.musicVolume());
  readonly sfxEnabled = computed(() => this.settingsService.sfxEnabled());
  readonly sfxVolume = computed(() => this.settingsService.sfxVolume());

  readonly languages = [
    { value: 'es', label: 'LANGUAGE.ES' },
    { value: 'en', label: 'LANGUAGE.EN' },
  ] as const;

  ngOnInit(): void {
    this.translate.use(this.settingsService.language());
    const user = this.authService.getCurrentUser();
    if (user) {
      this.twoFactorEnabled.set(user.twoFactorEnabled);
    } else {
      this.authService.getMe().subscribe({
        next: (u) => {
          this.authService.setCurrentUser(u);
          this.twoFactorEnabled.set(u.twoFactorEnabled);
        },
        error: () => {},
      });
    }
  }

  onClose(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.close.emit();
  }

  onLanguageChange(value: 'es' | 'en'): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.settingsService.setLanguage(value);
    this.translate.use(value);
  }

  toggleMusic(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.settingsService.setMusicEnabled(!this.musicEnabled());
  }

  onMusicVolumeChange(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.settingsService.setMusicVolume(value);
  }

  toggleSfx(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.settingsService.setSfxEnabled(!this.sfxEnabled());
  }

  onSfxVolumeChange(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.settingsService.setSfxVolume(value);
  }

  toggle2FA(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    const newValue = !this.twoFactorEnabled();
    this.isLoading.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    this.authService.toggle2FA(newValue).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.twoFactorEnabled.set(newValue);
        this.translate.get(newValue ? 'FEEDBACK.2FA_ENABLED' : 'FEEDBACK.2FA_DISABLED').subscribe((msg) => {
          this.successMessage.set(msg);
        });
        setTimeout(() => this.successMessage.set(''), 3000);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        this.translate.get('FEEDBACK.ERROR').subscribe((fallback) => {
          this.errorMessage.set(msg || fallback);
        });
      },
    });
  }
}
