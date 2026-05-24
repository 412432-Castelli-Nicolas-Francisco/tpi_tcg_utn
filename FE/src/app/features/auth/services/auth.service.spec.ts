import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService, ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from './auth.service';
import { AuthResponse } from '../models/auth.models';

// Note: AuthResponse no longer contains user — backend returns { accessToken, refreshToken, expiresIn }

function buildMockToken(expOffset = 3600): string {
  const payload = btoa(
    JSON.stringify({ sub: '1', exp: Math.floor(Date.now() / 1000) + expOffset })
  );
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.sig`;
}


describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AuthService,
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // ── AuthService.login_persiste_token_en_localStorage ─────────────────────

  it('login_persiste_token_en_localStorage', fakeAsync(() => {
    // Given
    const mockResponse: AuthResponse = {
      accessToken: buildMockToken(),
      refreshToken: 'refresh-token-123',
      expiresIn: 900000,
    };

    // When
    let result: AuthResponse | undefined;
    service.login({ usernameOrEmail: 'hernan', password: 'pass1234', rememberMe: false }).subscribe((r) => {
      result = r;
    });

    const req = httpMock.expectOne('/api/auth/login');
    req.flush(mockResponse);
    tick();

    // Then
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).not.toBeNull();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-token-123');
    expect(result).toEqual(mockResponse);
  }));

  // ── AuthService.isAuthenticated_falso_con_token_expirado ──────────────────

  it('isAuthenticated_falso_con_token_expirado', () => {
    // Given: token with exp in the past
    const expiredToken = buildMockToken(-100);
    localStorage.setItem(ACCESS_TOKEN_KEY, expiredToken);

    // When / Then
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('isAuthenticated_verdadero_con_token_valido', () => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, buildMockToken(3600));

    // When / Then
    expect(service.isAuthenticated()).toBeTrue();
  });

  // ── AuthService.logout_limpia_localStorage_y_navega ──────────────────────

  it('logout_limpia_localStorage_y_navega', fakeAsync(() => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, buildMockToken());
    localStorage.setItem(REFRESH_TOKEN_KEY, 'some-refresh-token');
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    // When
    service.logout();

    // Flush the fire-and-forget POST /api/auth/logout request
    const req = httpMock.expectOne('/api/auth/logout');
    expect(req.request.method).toBe('POST');
    req.flush(null);
    tick();

    // Then
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  }));
});
