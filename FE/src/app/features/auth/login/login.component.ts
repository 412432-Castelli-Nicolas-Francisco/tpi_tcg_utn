import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  OnInit,
  ViewChild,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';
import gsap from 'gsap';

import { AnimationService } from '../../../core/services/animation.service';
import { EASE_SMOOTH, DURATIONS } from '../../../core/constants/animation.constants';
import {
  AuthService,
  LAUNCHER_ENTRY_KEY,
  PENDING_2FA_TOKEN_KEY,
  PENDING_VERIFICATION_EMAIL_KEY,
} from '../shared/auth.service';
import { BackgroundCanvasService } from './background-canvas.service';
import { LoginRequest, LoginResponse, RegisterRequest } from '../shared/auth.models';

// ── Helpers ───────────────────────────────────────────────────────────────────

const NARRATIVE_COUNT = 5;

export function randomNarrativeIndex(random = Math.random): number {
  return Math.floor(random() * NARRATIVE_COUNT);
}

export const passwordMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const pass = group.get('password')?.value ?? '';
  const confirm = group.get('confirmPassword')?.value ?? '';
  return pass === confirm ? null : { passwordMismatch: true };
};

export function calcPasswordStrength(password: string): number {
  let strength = 0;
  if (password.length >= 8) strength++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
  if (/\d/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;
  return strength;
}

// ── Component ─────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, NgIconComponent],
  host: {
    '(window:resize)': 'onResize()',
  },
})
export class LoginComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('bgCanvas', { static: true })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly anim = inject(AnimationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly el = inject(ElementRef);
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly canvasService = inject(BackgroundCanvasService);
  private readonly translate = inject(TranslateService);
  private readonly injector = inject(Injector);
  private returnUrl = '/launcher/home';

  // ── Forms ────────────────────────────────────────────────────────────────
  readonly loginForm = this.fb.group({
    usernameOrEmail: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(8)]],
    rememberMe: [true],
  });

  readonly registerForm = this.fb.group(
    {
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(20)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
      acceptTerms: [false, Validators.requiredTrue],
    },
    { validators: passwordMatch }
  );

  // ── Signals ──────────────────────────────────────────────────────────────
  readonly activeTab = signal<'login' | 'register'>('login');
  readonly isLoading = signal(false);
  readonly showSuccess = signal(false);
  readonly resetSuccessMessage = signal('');
  readonly shake = signal(false);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly errorMessage = signal('');
  readonly showTermsModal = signal(false);
  readonly termsContent = signal('');
  readonly isModeSwitching = signal(false);
  readonly narrativeIndex = signal(randomNarrativeIndex());
  readonly narrativeFade = signal<'idle' | 'out' | 'in'>('idle');

  readonly narrativeLoginTitle = computed(() => `AUTH.NARRATIVE.LOGIN_TITLE_${this.narrativeIndex()}`);
  readonly narrativeLoginBody  = computed(() => `AUTH.NARRATIVE.LOGIN_BODY_${this.narrativeIndex()}`);
  readonly narrativeRegisterTitle = computed(() => `AUTH.NARRATIVE.REGISTER_TITLE_${this.narrativeIndex()}`);
  readonly narrativeRegisterBody  = computed(() => `AUTH.NARRATIVE.REGISTER_BODY_${this.narrativeIndex()}`);

  private static readonly NARRATIVE_PROMISES: Record<'login' | 'register', [string, string, string][]> = {
    login: [
      ['AUTH.NARRATIVE.LOGIN_PROMISE_0_A', 'AUTH.NARRATIVE.LOGIN_PROMISE_0_B', 'AUTH.NARRATIVE.LOGIN_PROMISE_0_C'],
      ['AUTH.NARRATIVE.LOGIN_PROMISE_1_A', 'AUTH.NARRATIVE.LOGIN_PROMISE_1_B', 'AUTH.NARRATIVE.LOGIN_PROMISE_1_C'],
      ['AUTH.NARRATIVE.LOGIN_PROMISE_2_A', 'AUTH.NARRATIVE.LOGIN_PROMISE_2_B', 'AUTH.NARRATIVE.LOGIN_PROMISE_2_C'],
      ['AUTH.NARRATIVE.LOGIN_PROMISE_3_A', 'AUTH.NARRATIVE.LOGIN_PROMISE_3_B', 'AUTH.NARRATIVE.LOGIN_PROMISE_3_C'],
      ['AUTH.NARRATIVE.LOGIN_PROMISE_4_A', 'AUTH.NARRATIVE.LOGIN_PROMISE_4_B', 'AUTH.NARRATIVE.LOGIN_PROMISE_4_C'],
    ],
    register: [
      ['AUTH.NARRATIVE.REGISTER_PROMISE_0_A', 'AUTH.NARRATIVE.REGISTER_PROMISE_0_B', 'AUTH.NARRATIVE.REGISTER_PROMISE_0_C'],
      ['AUTH.NARRATIVE.REGISTER_PROMISE_1_A', 'AUTH.NARRATIVE.REGISTER_PROMISE_1_B', 'AUTH.NARRATIVE.REGISTER_PROMISE_1_C'],
      ['AUTH.NARRATIVE.REGISTER_PROMISE_2_A', 'AUTH.NARRATIVE.REGISTER_PROMISE_2_B', 'AUTH.NARRATIVE.REGISTER_PROMISE_2_C'],
      ['AUTH.NARRATIVE.REGISTER_PROMISE_3_A', 'AUTH.NARRATIVE.REGISTER_PROMISE_3_B', 'AUTH.NARRATIVE.REGISTER_PROMISE_3_C'],
      ['AUTH.NARRATIVE.REGISTER_PROMISE_4_A', 'AUTH.NARRATIVE.REGISTER_PROMISE_4_B', 'AUTH.NARRATIVE.REGISTER_PROMISE_4_C'],
    ],
  };

  readonly narrativePromises = computed(() =>
    LoginComponent.NARRATIVE_PROMISES[this.activeTab()][this.narrativeIndex()]
  );

  readonly trainerDisplayName = computed(() => {
    const currentUser = this.authService.getCurrentUser();
    const formValue = this.loginForm.value.usernameOrEmail?.trim();
    return currentUser?.username || formValue || this.translate.instant('AUTH.NARRATIVE.TRAINER');
  });

  readonly sessionDisplacedReason = toSignal(
    this.route.queryParamMap.pipe(map(p => p.get('reason')))
  );

  // Convert the register password FormControl valueChanges to a Signal
  // so that computed() re-runs reactively on every keystroke.
  readonly registerPasswordValue = toSignal(
    this.registerForm.get('password')!.valueChanges,
    { initialValue: '' }
  );

  readonly passwordStrength = computed(() =>
    calcPasswordStrength(this.registerPasswordValue() ?? '')
  );

  // ── Lifecycle ────────────────────────────────────────────────────────────
  private _animInited = false;
  private modeSwitchTimer: ReturnType<typeof setTimeout> | null = null;
  private navigationTimer: ReturnType<typeof setTimeout> | null = null;
  private narrativeTimer: ReturnType<typeof setInterval> | null = null;
  private narrativeAnimTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // afterNextRender() and effect() must run in an injection context.
    // ngOnInit is not one, so the animation wiring lives here instead.
    this._initAnimations();
  }

  ngOnInit(): void {
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] ?? '/launcher/home';
    if (this.router.url.startsWith('/auth/register')) {
      this.activeTab.set('register');
    }
    this.canvasService.init(this.canvasRef.nativeElement);

    const oauthError = this.route.snapshot.queryParams['error'];
    if (oauthError) {
      this.errorMessage.set(decodeURIComponent(oauthError));
    }

    const passwordReset = this.route.snapshot.queryParams['passwordReset'];
    const resetEmail = this.route.snapshot.queryParams['email'];
    if (passwordReset === 'true' && resetEmail) {
      this.loginForm.patchValue({ usernameOrEmail: resetEmail });
      this.resetSuccessMessage.set('Password reset successfully! You can now log in.');
    }

    void this.loadTermsContent();
    this.startNarrativeTimer();
  }

  private startNarrativeTimer(): void {
    this.narrativeTimer = setInterval(() => this.advanceNarrative(), 12000);
  }

  private advanceNarrative(): void {
    this.narrativeFade.set('out');
    this.narrativeAnimTimer = setTimeout(() => {
      this.narrativeIndex.update(i => (i + 1) % NARRATIVE_COUNT);
      this.narrativeFade.set('in');
      this.narrativeAnimTimer = setTimeout(() => {
        this.narrativeFade.set('idle');
        this.narrativeAnimTimer = null;
      }, 500);
    }, 350);
  }

  ngAfterViewInit(): void {
    // Pre-fill remembered username AFTER formControlName directives have
    // initialized inside the @if block and registered their _onChange callbacks.
    // Calling patchValue here guarantees the DOM input is updated correctly.
    const remembered = this.authService.getRememberedUsername();
    if (remembered) {
      this.loginForm.patchValue({ usernameOrEmail: remembered, rememberMe: true });
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.canvasService.destroy();
    if (this.modeSwitchTimer) clearTimeout(this.modeSwitchTimer);
    if (this.navigationTimer) clearTimeout(this.navigationTimer);
    if (this.narrativeTimer) clearInterval(this.narrativeTimer);
    if (this.narrativeAnimTimer) clearTimeout(this.narrativeAnimTimer);
  }

  private _initAnimations(): void {
    afterNextRender({
      write: () => {
        const card = this.el.nativeElement.querySelector('.login-card') as HTMLElement | null;
        if (card) {
          this.anim.fromTo(
            card,
            { opacity: 0, y: 24, scale: 0.97 },
            { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: EASE_SMOOTH },
          );
        }
      },
    }, { injector: this.injector });

    effect(() => {
      if (this.shake()) {
        const card = this.el.nativeElement.querySelector('.login-card') as HTMLElement | null;
        if (!card) return;
        this.anim.killTweensOf(card);
        this.anim
          .timeline()
          .to(card, { x: -8, duration: 0.1, ease: 'power2.inOut' })
          .to(card, { x: 8, duration: 0.1, ease: 'power2.inOut' })
          .to(card, { x: -5, duration: 0.1, ease: 'power2.inOut' })
          .to(card, { x: 5, duration: 0.1, ease: 'power2.inOut' })
          .to(card, { x: 0, duration: 0.1, ease: 'power2.inOut' });
      }
    }, { injector: this.injector });

    effect(() => {
      if (this.showSuccess()) {
        afterNextRender({
          write: () => {
            const overlay = this.el.nativeElement.querySelector('.success-overlay') as HTMLElement | null;
            if (overlay) {
              this.anim.fromTo(
                overlay,
                { opacity: 0, scale: 0.5 },
                { opacity: 1, scale: 1, duration: 1.5, delay: 0.1, ease: 'back.out(1.7)' },
              );
            }
          },
        }, { injector: this.injector });
      }
    }, { injector: this.injector });

    effect(() => {
      const _ = this.activeTab();
      afterNextRender({
        write: () => {
          const form = this.el.nativeElement.querySelector('form') as HTMLElement | null;
          if (form) {
            this.anim.fromTo(
              form,
              { opacity: 0, y: 12 },
              { opacity: 1, y: 0, duration: 0.6, ease: EASE_SMOOTH },
            );
          }
        },
      }, { injector: this.injector });
    }, { injector: this.injector });
  }

  onResize(): void {
    this.canvasService.onResize();
  }

  navigateToForgotPassword(): void {
    this.router.navigate(['/auth/forgot-password']);
  }

  // ── Auth mode ────────────────────────────────────────────────────────────
  toggleAuthMode(): void {
    this.switchTab(this.activeTab() === 'login' ? 'register' : 'login');
  }

  switchTab(tab: 'login' | 'register'): void {
    if (tab === this.activeTab() || this.isModeSwitching()) return;
    this.isModeSwitching.set(true);
    this.activeTab.set(tab);
    this.errorMessage.set('');
    this.shake.set(false);
    this.narrativeIndex.set(randomNarrativeIndex());
    this.narrativeFade.set('idle');
    if (this.narrativeTimer) clearInterval(this.narrativeTimer);
    if (this.narrativeAnimTimer) { clearTimeout(this.narrativeAnimTimer); this.narrativeAnimTimer = null; }
    this.startNarrativeTimer();
    this.modeSwitchTimer = setTimeout(() => {
      this.isModeSwitching.set(false);
      this.modeSwitchTimer = null;
    }, 620);
  }

  // ── Submit ───────────────────────────────────────────────────────────────
  onSubmit(): void {
    if (this.activeTab() === 'login') {
      if (this.loginForm.invalid) {
        this.loginForm.markAllAsTouched();
        this.triggerShake();
        return;
      }
      this.doLogin();
    } else {
      if (this.registerForm.invalid) {
        this.registerForm.markAllAsTouched();
        this.triggerShake();
        return;
      }
      this.doRegister();
    }
  }

  private doLogin(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const request: LoginRequest = {
      usernameOrEmail: this.loginForm.value.usernameOrEmail ?? '',
      password: this.loginForm.value.password ?? '',
      rememberMe: this.loginForm.value.rememberMe ?? false,
    };

    this.authService.login(request).subscribe({
      next: (response: LoginResponse) => {
        this.isLoading.set(false);
        if (response.requires2FA) {
          sessionStorage.setItem(PENDING_2FA_TOKEN_KEY, response.verificationToken);
          this.router.navigate(['/auth/2fa']);
          return;
        }
        this.showSuccess.set(true);
        sessionStorage.setItem(LAUNCHER_ENTRY_KEY, 'true');
        this.navigationTimer = setTimeout(() => {
          void this.router.navigateByUrl(this.returnUrl);
          this.navigationTimer = null;
        }, 2200);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        if (err.status === 403 && msg === 'Email not verified') {
          sessionStorage.setItem(PENDING_VERIFICATION_EMAIL_KEY, request.usernameOrEmail);
          this.router.navigate(['/auth/verify-email']);
          return;
        }
        this.errorMessage.set(msg || 'Invalid credentials. Please try again.');
      },
    });
  }

  private doRegister(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const request: RegisterRequest = {
      username: this.registerForm.value.username ?? '',
      email: this.registerForm.value.email ?? '',
      password: this.registerForm.value.password ?? '',
      confirmPassword: this.registerForm.value.confirmPassword ?? '',
    };

    this.authService.register(request).subscribe({
      next: () => {
        this.isLoading.set(false);
        sessionStorage.setItem(PENDING_VERIFICATION_EMAIL_KEY, request.email);
        this.router.navigate(['/auth/verify-email']);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const msg = (err.error as { message?: string })?.message ?? '';
        this.errorMessage.set(msg || 'Registration failed. Please try again.');
      },
    });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  private triggerShake(): void {
    this.shake.set(false);
    // Small delay ensures the animation re-triggers if shake was already true.
    setTimeout(() => this.shake.set(true), 10);
    setTimeout(() => this.shake.set(false), 520);
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update((v) => !v);
  }

  openTermsModal(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.showTermsModal.set(true);
  }

  closeTermsModal(): void {
    this.showTermsModal.set(false);
  }

  private async loadTermsContent(): Promise<void> {
    try {
      const response = await fetch('/terms-and-conditions.md');
      this.termsContent.set(await response.text());
    } catch {
      this.termsContent.set('Terms and Conditions are currently unavailable.');
    }
  }

  strengthColor(index: number): string {
    const s = this.passwordStrength();
    if (index >= s) return 'rgba(255,255,255,0.08)';
    if (s === 1) return '#f43f5e';
    if (s === 2) return '#fb923c';
    if (s === 3) return '#eab308';
    return '#10b981';
  }

  get strengthLabel(): string {
    const labels = ['', 'AUTH.PASSWORD.WEAK', 'AUTH.PASSWORD.FAIR', 'AUTH.PASSWORD.GOOD', 'AUTH.PASSWORD.STRONG'];
    const key = labels[this.passwordStrength()] ?? '';
    return key ? this.translate.instant(key) : '';
  }

  // Form control accessors for template
  // ── Social login ─────────────────────────────────────────────────────────
  loginWithGoogle(): void {
    window.location.href = '/oauth2/authorization/google';
  }

  // Form control accessors for template
  get loginUsernameCtrl(): AbstractControl { return this.loginForm.get('usernameOrEmail')!; }
  get loginPasswordCtrl(): AbstractControl { return this.loginForm.get('password')!; }
  get regUsernameCtrl(): AbstractControl { return this.registerForm.get('username')!; }
  get regEmailCtrl(): AbstractControl { return this.registerForm.get('email')!; }
  get regPasswordCtrl(): AbstractControl { return this.registerForm.get('password')!; }
  get regConfirmCtrl(): AbstractControl { return this.registerForm.get('confirmPassword')!; }
  get regTermsCtrl(): AbstractControl { return this.registerForm.get('acceptTerms')!; }
}
