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
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  AuthService,
  LAUNCHER_ENTRY_KEY,
  PENDING_VERIFICATION_EMAIL_KEY,
} from '../shared/auth.service';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '../shared/auth.service';

@Component({
  selector: 'app-verify-email',
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe],
})
export class VerifyEmailComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChildren('digitInput') digitInputs!: QueryList<ElementRef<HTMLInputElement>>;

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  readonly digits = Array.from({ length: 6 }, () => signal(''));

  readonly email = signal('');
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

  private resendIntervalRef: ReturnType<typeof setInterval> | null = null;
  private expiryIntervalRef: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const stored = sessionStorage.getItem(PENDING_VERIFICATION_EMAIL_KEY);
    if (stored) {
      this.email.set(stored);
    } else {
      const user = this.authService.getCurrentUser();
      if (user?.email) {
        this.email.set(user.email);
      }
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
    if (this.digits.every((d) => d()) && !this.isLoading()) {
      this.onSubmit();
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
    const nextEmpty = Math.min(nums.length, 5);
    this.focusDigit(nextEmpty);
    if (nums.length === 6 && !this.isLoading()) {
      this.onSubmit();
    }
  }

  onSubmit(): void {
    if (this.isLoading()) return;
    const code = this.digits.map((d) => d()).join('');
    if (code.length < 6) return;
    if (!this.email()) {
      this.errorMessage.set(this.translate.instant('VERIFY.ERROR_EMAIL_NOT_FOUND'));
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.verifyEmail(this.email(), code).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
        localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
        sessionStorage.removeItem(PENDING_VERIFICATION_EMAIL_KEY);
        // Reset cached user so emailVerifiedGuard re-fetches and sees emailVerified=true
        this.authService.setCurrentUser(null);
        sessionStorage.setItem(LAUNCHER_ENTRY_KEY, 'true');
        void this.router.navigate(['/launcher']);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        this.errorMessage.set(msg || this.translate.instant('VERIFY.ERROR_INVALID_CODE'));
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

    this.authService.resendCode(this.email()).subscribe({
      next: () => {
        this.isResending.set(false);
        this.successMessage.set(this.translate.instant('VERIFY.SUCCESS_RESENT'));
        this.startResendCountdown();
        this.startExpiryCountdown();
      },
      error: (err: HttpErrorResponse) => {
        this.isResending.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        this.errorMessage.set(msg || this.translate.instant('VERIFY.ERROR_RESEND'));
      },
    });
  }
}
