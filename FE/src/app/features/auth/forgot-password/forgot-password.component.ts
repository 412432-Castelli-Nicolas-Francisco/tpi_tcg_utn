import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService, PENDING_RESET_EMAIL_KEY } from '../shared/auth.service';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule, NgIconComponent, TranslatePipe],
})
export class ForgotPasswordComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly email = signal('');
  readonly isLoading = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal('');

  onSubmit(): void {
    if (this.isLoading() || !this.email()) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.forgotPassword(this.email()).subscribe({
      next: () => {
        this.isLoading.set(false);
        sessionStorage.setItem(PENDING_RESET_EMAIL_KEY, this.email());
        this.router.navigate(['/auth/reset-password']);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        if (err.status === 429) {
          this.errorMessage.set('Please wait before requesting another code.');
        } else {
          sessionStorage.setItem(PENDING_RESET_EMAIL_KEY, this.email());
          this.router.navigate(['/auth/reset-password']);
        }
      },
    });
  }
}
