import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChildren,
  computed,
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
  selector: 'app-reset-password',
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule, NgIconComponent, TranslatePipe],
})
export class ResetPasswordComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChildren('digitInput') digitInputs!: QueryList<ElementRef<HTMLInputElement>>;

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly digits = Array.from({ length: 6 }, () => signal(''));
  readonly email = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly codeVerified = signal(false);
  readonly isLoading = signal(false);
  readonly isResending = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly resendCountdown = signal(60);
  readonly expiryCountdown = signal(30 * 60);

  readonly expiryMinutes = computed(() => Math.floor(this.expiryCountdown() / 60));
  readonly expirySeconds = computed(() => {
    const s = this.expiryCountdown() % 60;
    return s < 10 ? `0${s}` : `${s}`;
  });

  readonly passwordMismatch = computed(() =>
    this.confirmPassword().length > 0 && this.newPassword() !== this.confirmPassword()
  );

  private resendIntervalRef: ReturnType<typeof setInterval> | null = null;
  private expiryIntervalRef: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const stored = sessionStorage.getItem(PENDING_RESET_EMAIL_KEY);
    if (stored) {
      this.email.set(stored);
    } else {
      this.router.navigate(['/auth/forgot-password']);
    }
    this.startResendCountdown();
    this.startExpiryCountdown();
  }

  ngAfterViewInit(): void {
    this.focusDigit(0);
  }

  ngOnDestroy(): void {
    this.clearResendCountdown();
    this.clearExpiryCountdown();
  }

  private startResendCountdown(): void {
    this.clearResendCountdown();
    this.resendCountdown.set(60);
    this.resendIntervalRef = setInterval(() => {
      this.resendCountdown.update((v) => {
        if (v <= 1) { this.clearResendCountdown(); return 0; }
        return v - 1;
      });
    }, 1000);
  }

  private clearResendCountdown(): void {
    if (this.resendIntervalRef !== null) {
      clearInterval(this.resendIntervalRef);
      this.resendIntervalRef = null;
    }
  }

  private startExpiryCountdown(): void {
    this.clearExpiryCountdown();
    this.expiryCountdown.set(30 * 60);
    this.expiryIntervalRef = setInterval(() => {
      this.expiryCountdown.update((v) => {
        if (v <= 1) { this.clearExpiryCountdown(); return 0; }
        return v - 1;
      });
    }, 1000);
  }

  private clearExpiryCountdown(): void {
    if (this.expiryIntervalRef !== null) {
      clearInterval(this.expiryIntervalRef);
      this.expiryIntervalRef = null;
    }
  }

  private focusDigit(index: number): void {
    const inputs = this.digitInputs?.toArray();
    if (inputs && inputs[index]) {
      inputs[index].nativeElement.focus();
    }
  }

  onDigitInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '').slice(-1);
    this.digits[index].set(val);
    input.value = val;
    if (val && index < 5) {
      this.focusDigit(index + 1);
    }
    if (this.digits.every((d) => d())) {
      this.verifyCode();
    }
  }

  onKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.digits[index]() && index > 0) {
      this.focusDigit(index - 1);
    }
  }

  onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const text = event.clipboardData?.getData('text') ?? '';
    const nums = text.replace(/\D/g, '').slice(0, 6);
    nums.split('').forEach((ch, i) => this.digits[i]?.set(ch));
    this.focusDigit(Math.min(nums.length, 5));
    if (nums.length === 6) {
      this.verifyCode();
    }
  }

  verifyCode(): void {
    const code = this.digits.map((d) => d()).join('');
    if (code.length < 6 || this.isLoading()) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.verifyResetCode(this.email(), code).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.codeVerified.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        if (msg === 'CODE_EXPIRED') {
          this.errorMessage.set('Code expired. Please request a new one.');
        } else if (msg === 'TOO_MANY_ATTEMPTS') {
          this.errorMessage.set('Too many attempts. Please try again later.');
        } else {
          this.errorMessage.set('Invalid code. Please try again.');
        }
        this.digits.forEach((d) => d.set(''));
        this.focusDigit(0);
      },
    });
  }

  onSubmit(): void {
    if (this.isLoading()) return;
    const code = this.digits.map((d) => d()).join('');
    if (!this.newPassword()) { this.errorMessage.set('Please enter a new password.'); return; }
    if (this.newPassword().length < 8) { this.errorMessage.set('Password must be at least 8 characters.'); return; }
    if (this.newPassword() !== this.confirmPassword()) { this.errorMessage.set('Passwords do not match.'); return; }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.resetPassword(this.email(), code, this.newPassword()).subscribe({
      next: () => {
        this.isLoading.set(false);
        sessionStorage.removeItem(PENDING_RESET_EMAIL_KEY);
        this.router.navigate(['/auth/login'], { queryParams: { passwordReset: 'true', email: this.email() } });
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        if (msg === 'CODE_EXPIRED') {
          this.errorMessage.set('Code expired. Please request a new one.');
        } else if (msg === 'TOO_MANY_ATTEMPTS') {
          this.errorMessage.set('Too many attempts. Please try again later.');
        } else {
          this.errorMessage.set(msg || 'Invalid code. Please try again.');
        }
        this.codeVerified.set(false);
        this.digits.forEach((d) => d.set(''));
        this.focusDigit(0);
      },
    });
  }

  resendCode(): void {
    if (this.resendCountdown() > 0 || !this.email()) return;

    this.isResending.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.authService.forgotPassword(this.email()).subscribe({
      next: () => {
        this.isResending.set(false);
        this.successMessage.set('Code resent! Check your email.');
        this.startResendCountdown();
        this.startExpiryCountdown();
      },
      error: (err: HttpErrorResponse) => {
        this.isResending.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        this.errorMessage.set(msg || 'Could not resend the code. Please try again.');
      },
    });
  }
}
