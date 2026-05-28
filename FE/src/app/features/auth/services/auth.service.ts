import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
  VerifyEmailRequest,
} from '../models/auth.models';

export const ACCESS_TOKEN_KEY = 'codemon_access_token';
export const REFRESH_TOKEN_KEY = 'codemon_refresh_token';
export const REMEMBERED_USERNAME_KEY = 'codemon_remembered_username';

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

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, request)
      .pipe(
        tap((r) => {
          localStorage.setItem(ACCESS_TOKEN_KEY, r.accessToken);
          localStorage.setItem(REFRESH_TOKEN_KEY, r.refreshToken);
          if (request.rememberMe) {
            localStorage.setItem(REMEMBERED_USERNAME_KEY, request.usernameOrEmail);
          } else {
            localStorage.removeItem(REMEMBERED_USERNAME_KEY);
          }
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

  // Backend does not yet have this endpoint — kept for future PASO.
  verifyEmail(code: string): Observable<{ message: string }> {
    const request: VerifyEmailRequest = { code };
    return this.http.post<{ message: string }>(
      `${environment.apiUrl}/auth/verify-email`,
      request
    );
  }

  // Backend does not yet have this endpoint — kept for future PASO.
  resendCode(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${environment.apiUrl}/auth/resend-verification`,
      {}
    );
  }

  getRememberedUsername(): string | null {
    return localStorage.getItem(REMEMBERED_USERNAME_KEY);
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
