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
import { AuthService, LAUNCHER_ENTRY_KEY, PENDING_2FA_TOKEN_KEY } from '../shared/auth.service';

@Component({
  selector: 'app-two-factor',
  templateUrl: './two-factor.component.html',
  styleUrl: './two-factor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe],
})
export class TwoFactorComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChildren('digitInput') digitInputs!: QueryList<ElementRef<HTMLInputElement>>;

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  readonly digits = Array.from({ length: 6 }, () => signal(''));
  readonly verificationToken = signal('');
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');
  readonly expiryCountdown = signal(5 * 60);

  readonly expiryMinutes = computed(() => Math.floor(this.expiryCountdown() / 60));
  readonly expirySeconds = computed(() => {
    const s = this.expiryCountdown() % 60;
    return s < 10 ? `0${s}` : `${s}`;
  });

  private expiryIntervalRef: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const token = sessionStorage.getItem(PENDING_2FA_TOKEN_KEY);
    if (!token) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.verificationToken.set(token);
    this.startExpiryCountdown();
  }

  ngAfterViewInit(): void {
    this.focusDigit(0);
  }

  ngOnDestroy(): void {
    this.clearExpiryCountdown();
  }

  private startExpiryCountdown(): void {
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
    if (inputs?.[index]) {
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
    if (nums.length === 6) {
      this.onSubmit();
    }
  }

  onSubmit(): void {
    const code = this.digits.map((d) => d()).join('');
    if (code.length < 6) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.verify2FA(this.verificationToken(), code).subscribe({
      next: () => {
        this.isLoading.set(false);
        sessionStorage.removeItem(PENDING_2FA_TOKEN_KEY);
        sessionStorage.setItem(LAUNCHER_ENTRY_KEY, 'true');
        this.authService.setCurrentUser(null);
        void this.router.navigate(['/launcher']);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        if (err.status === 423) {
          this.errorMessage.set(this.translate.instant('2FA.ERROR_BLOCKED'));
        } else if (err.status === 410) {
          this.errorMessage.set(this.translate.instant('2FA.ERROR_EXPIRED'));
        } else {
          const msg = (err.error as { message?: string })?.message ?? '';
          this.errorMessage.set(msg || this.translate.instant('2FA.ERROR_INVALID'));
        }
        this.digits.forEach((d) => d.set(''));
        this.focusDigit(0);
      },
    });
  }
}
