import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AuthResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  User,
  VerifyEmailRequest,
} from './auth.models';

export const ACCESS_TOKEN_KEY = 'codemon_access_token';
export const REFRESH_TOKEN_KEY = 'codemon_refresh_token';
export const SESSION_ID_KEY = 'codemon_session_id';
export const REMEMBERED_USERNAME_KEY = 'codemon_remembered_username';
export const PENDING_VERIFICATION_EMAIL_KEY = 'codemon_pending_verification_email';
export const PENDING_2FA_TOKEN_KEY = 'codemon_pending_2fa_token';
export const PENDING_RESET_EMAIL_KEY = 'codemon_pending_reset_email';

export interface RegisterResponse {
  message: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly currentUserSubject = new BehaviorSubject<User | null>(null);

  readonly currentUser$: Observable<User | null> =
    this.currentUserSubject.asObservable();

  readonly sessionDisplacedByTab = signal(false);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event: StorageEvent) => {
        if (
          event.key === SESSION_ID_KEY &&
          event.newValue !== null &&
          this.getCurrentUser() !== null
        ) {
          this.sessionDisplacedByTab.set(true);
        }
      });
    }
  }

  isAuthenticated(): boolean {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN_KEY);
      if (!token) return false;
      const parts = token.split('.');
      if (parts.length < 2) return false;
      const payload = JSON.parse(atob(parts[1]));
      return payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  getMe(): Observable<User> {
    return this.http.get<User>(`${environment.apiUrl}/users/me`);
  }

  setCurrentUser(user: User | null): void {
    this.currentUserSubject.next(user);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.getValue();
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, request)
      .pipe(
        switchMap((r) => {
          if (request.rememberMe) {
            localStorage.setItem(REMEMBERED_USERNAME_KEY, request.usernameOrEmail);
          } else {
            localStorage.removeItem(REMEMBERED_USERNAME_KEY);
          }
          if (r.requires2FA) {
            return of(r);
          }
          localStorage.setItem(ACCESS_TOKEN_KEY, r.accessToken);
          localStorage.setItem(REFRESH_TOKEN_KEY, r.refreshToken);
          localStorage.setItem(SESSION_ID_KEY, crypto.randomUUID());
          return this.getMe().pipe(
            tap((user) => this.currentUserSubject.next(user)),
            catchError(() => of(null)),
            map(() => r)
          );
        })
      );
  }

  verify2FA(verificationToken: string, code: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/2fa/verify`, { verificationToken, code })
      .pipe(
        tap((r) => {
          localStorage.setItem(ACCESS_TOKEN_KEY, r.accessToken);
          localStorage.setItem(REFRESH_TOKEN_KEY, r.refreshToken);
          localStorage.setItem(SESSION_ID_KEY, crypto.randomUUID());
        }),
        switchMap((r) =>
          this.getMe().pipe(
            tap((user) => this.currentUserSubject.next(user)),
            catchError(() => of(null)),
            map(() => r)
          )
        )
      );
  }

  // Backend POST /api/auth/register returns tokens (auto-login after register).
  register(request: RegisterRequest): Observable<RegisterResponse> {
    return this.http
      .post<RegisterResponse>(`${environment.apiUrl}/auth/register`, request)
      .pipe(
        tap((r) => {
          localStorage.setItem(ACCESS_TOKEN_KEY, r.accessToken);
          localStorage.setItem(REFRESH_TOKEN_KEY, r.refreshToken);
        }),
        switchMap((r) =>
          this.getMe().pipe(
            tap((user) => this.currentUserSubject.next(user)),
            catchError(() => of(null)),
            map(() => r)
          )
        )
      );
  }

  refresh(): Observable<AuthResponse> {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/refresh`, { refreshToken })
      .pipe(
        tap((response) => {
          localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
          localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
        })
      );
  }

  verifyEmail(email: string, code: string): Observable<AuthResponse> {
    const request: VerifyEmailRequest = { email, code };
    return this.http.post<AuthResponse>(
      `${environment.apiUrl}/auth/verify-email`,
      request
    );
  }

  toggle2FA(enabled: boolean): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/users/me/2fa`, { enabled }).pipe(
      tap(() => {
        const current = this.currentUserSubject.getValue();
        if (current) {
          this.currentUserSubject.next({ ...current, twoFactorEnabled: enabled });
        }
      })
    );
  }

  resendCode(email: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiUrl}/auth/resend-code`,
      { email }
    );
  }

  verifyResetCode(email: string, code: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiUrl}/auth/verify-reset-code`,
      { email, code }
    );
  }

  forgotPassword(email: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiUrl}/auth/forgot-password`,
      { email }
    );
  }

  resetPassword(email: string, code: string, newPassword: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiUrl}/auth/reset-password`,
      { email, code, newPassword }
    );
  }

  getRememberedUsername(): string | null {
    return localStorage.getItem(REMEMBERED_USERNAME_KEY);
  }

  reinitializeSession(): void {
    this.getMe().pipe(
      tap(user => this.currentUserSubject.next(user)),
      catchError(() => of(null))
    ).subscribe();
    this.sessionDisplacedByTab.set(false);
    // Escribir nuevo session ID desplaza la otra pestaña que inició este evento
    localStorage.setItem(SESSION_ID_KEY, crypto.randomUUID());
  }

  dismissTabSession(): void {
    this.currentUserSubject.next(null);
    this.sessionDisplacedByTab.set(false);
    this.router.navigate(['/auth/login']);
  }

  forceLogout(reason: string): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    this.currentUserSubject.next(null);
    this.router.navigate(['/auth/login'], { queryParams: { reason } });
  }

  logout(): void {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken) {
      // Fire-and-forget: revoke refresh token in DB.
      this.http
        .post(`${environment.apiUrl}/auth/logout`, { refreshToken })
        .subscribe({ error: () => {} });
    }
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    this.currentUserSubject.next(null);
    this.router.navigate(['/auth/login']);
  }
}
