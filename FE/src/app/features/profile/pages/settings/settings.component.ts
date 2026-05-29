import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../auth/services/auth.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsComponent implements OnInit {
  private readonly authService = inject(AuthService);

  readonly isLoading = signal(false);
  readonly successMessage = signal('');
  readonly errorMessage = signal('');
  readonly twoFactorEnabled = signal(false);

  ngOnInit(): void {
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

  toggle2FA(): void {
    const newValue = !this.twoFactorEnabled();
    this.isLoading.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    this.authService.toggle2FA(newValue).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.twoFactorEnabled.set(newValue);
        this.successMessage.set(
          newValue
            ? 'Two-factor authentication enabled.'
            : 'Two-factor authentication disabled.'
        );
        setTimeout(() => this.successMessage.set(''), 3000);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        this.errorMessage.set(msg || 'Failed to update 2FA settings. Please try again.');
      },
    });
  }
}
