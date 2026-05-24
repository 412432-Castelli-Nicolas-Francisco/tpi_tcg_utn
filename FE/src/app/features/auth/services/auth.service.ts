import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
  VerifyEmailRequest,
} from '../models/auth.models';

// Note: backend JWT payload only contains sub (userId).
// currentUser$ will be null until a /api/auth/me endpoint is available (future PASO).

export const ACCESS_TOKEN_KEY = 'codemon_access_token';
export const REFRESH_TOKEN_KEY = 'codemon_refresh_token';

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

  private readonly currentUserSubject = new BehaviorSubject<User | null>(
    this.loadUserFromToken()
  );

  readonly currentUser$: Observable<User | null> =
    this.currentUserSubject.asObservable();

  private loadUserFromToken(): User | null {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN_KEY);
      if (!token) return null;
      const parts = token.split('.');
      if (parts.length < 2) return null;
      const payload = JSON.parse(atob(parts[1]));
      if (payload.exp * 1000 < Date.now()) return null;
      return (payload.user as User) ?? null;
    } catch {
      return null;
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

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, request)
      .pipe(tap((response) => this.handleAuthResponse(response)));
  }

  // Backend POST /api/auth/register returns tokens (auto-login after register).
  register(request: RegisterRequest): Observable<RegisterResponse> {
    return this.http
      .post<RegisterResponse>(`${environment.apiUrl}/auth/register`, request)
      .pipe(tap((response) => this.handleAuthResponse(response)));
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

  private handleAuthResponse(response: AuthResponse | RegisterResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
    // Backend JWT only carries sub (userId) — no full User object.
    // currentUser$ will be populated when /api/auth/me is implemented.
    this.currentUserSubject.next(null);
  }
}
