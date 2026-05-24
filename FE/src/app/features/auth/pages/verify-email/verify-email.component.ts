import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-verify-email',
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly isLoading = signal(false);
  readonly isResending = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly resendCountdown = signal(60);

  private intervalRef: ReturnType<typeof setInterval> | null = null;

  verifyForm = this.fb.group({
    code: [
      '',
      [Validators.required, Validators.pattern(/^\d{6}$/)],
    ],
  });

  get codeCtrl(): AbstractControl {
    return this.verifyForm.get('code')!;
  }

  ngOnInit(): void {
    this.startCountdown();
  }

  ngOnDestroy(): void {
    this.clearCountdown();
  }

  private startCountdown(): void {
    this.clearCountdown();
    this.resendCountdown.set(60);
    this.intervalRef = setInterval(() => {
      this.resendCountdown.update((v) => {
        if (v <= 1) {
          this.clearCountdown();
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  }

  private clearCountdown(): void {
    if (this.intervalRef !== null) {
      clearInterval(this.intervalRef);
      this.intervalRef = null;
    }
  }

  onSubmit(): void {
    if (this.verifyForm.invalid) {
      this.verifyForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    const code = this.verifyForm.value.code ?? '';

    this.authService.verifyEmail(code).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/launcher']);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Invalid or expired code. Please try again.');
      },
    });
  }

  resendCode(): void {
    if (this.resendCountdown() > 0) return;

    this.isResending.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.authService.resendCode().subscribe({
      next: () => {
        this.isResending.set(false);
        this.successMessage.set('Code resent! Check your email.');
        this.startCountdown();
      },
      error: (err: HttpErrorResponse) => {
        this.isResending.set(false);
        const apiMessage =
          (err.error as { message?: string })?.message ?? '';
        this.errorMessage.set(
          apiMessage || 'Could not resend the code. Please try again.'
        );
      },
    });
  }
}
