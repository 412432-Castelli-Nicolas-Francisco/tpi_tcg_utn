import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService, ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, REMEMBERED_USERNAME_KEY, SESSION_ID_KEY } from './auth.service';
import { AuthResponse, LoginResponse, LoginResponseChallenge, LoginResponseTokens, User } from './auth.models';

function buildMockToken(expOffset = 3600): string {
  const payload = btoa(
    JSON.stringify({ sub: '1', exp: Math.floor(Date.now() / 1000) + expOffset })
  );
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.sig`;
}

const MOCK_USER: User = {
  id: 1,
  username: 'hernan',
  email: 'hernan@codemon.com',
  avatarUrl: null,
  emailVerified: true,
  twoFactorEnabled: false,
  virtualCurrencyBalance: 500,
  skillRating: 1000,
  wins: 0,
  losses: 0,
  draws: 0,
  experienceTotal: 0,
  accountLevel: 1,
  league: 'BRONZE',
};

const MOCK_AUTH_RESPONSE: AuthResponse = {
  accessToken: buildMockToken(),
  refreshToken: 'refresh-token-123',
  expiresIn: 900000,
};

const MOCK_LOGIN_RESPONSE: LoginResponseTokens = {
  requires2FA: false,
  accessToken: buildMockToken(),
  refreshToken: 'refresh-token-123',
  expiresIn: 900000,
};

const MOCK_2FA_RESPONSE: LoginResponseChallenge = {
  requires2FA: true,
  verificationToken: 'tok-abc',
};

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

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
    httpMock.match(() => true);
    localStorage.clear();
    sessionStorage.clear();
  });

  // ── login_persiste_token_en_localStorage ─────────────────────────────────

  it('login_persiste_token_en_localStorage', fakeAsync(() => {
    // Given
    const loginCredentials = { usernameOrEmail: 'hernan', password: 'pass1234', rememberMe: false };

    // When
    let result: LoginResponse | undefined;
    service.login(loginCredentials).subscribe((r) => { result = r; });

    httpMock.expectOne('/api/auth/login').flush(MOCK_LOGIN_RESPONSE);
    httpMock.expectOne('/api/users/me').flush(MOCK_USER);
    tick();

    // Then
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).not.toBeNull();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-token-123');
    expect(result).toEqual(MOCK_LOGIN_RESPONSE);
  }));

  // ── login_popula_currentUser_con_datos_del_servidor ──────────────────────

  it('login_popula_currentUser_con_datos_del_servidor', fakeAsync(() => {
    // Given
    let currentUser: User | null | undefined;
    service.currentUser$.subscribe((u) => { currentUser = u; });

    // When
    service.login({ usernameOrEmail: 'hernan', password: 'pass1234', rememberMe: false }).subscribe();

    httpMock.expectOne('/api/auth/login').flush(MOCK_LOGIN_RESPONSE);
    httpMock.expectOne('/api/users/me').flush(MOCK_USER);
    tick();

    // Then
    expect(currentUser?.username).toBe('hernan');
    expect(currentUser?.id).toBe(1);
  }));

  // ── register_popula_currentUser_con_datos_del_servidor ───────────────────

  it('register_popula_currentUser_con_datos_del_servidor', fakeAsync(() => {
    // Given
    const registerBody = {
      message: 'User registered successfully',
      accessToken: buildMockToken(),
      refreshToken: 'refresh-register-456',
      expiresIn: 900000,
    };
    let currentUser: User | null | undefined;
    service.currentUser$.subscribe((u) => { currentUser = u; });

    // When
    service.register({
      username: 'hernan',
      email: 'hernan@codemon.com',
      password: 'pass1234',
      confirmPassword: 'pass1234',
    }).subscribe();

    httpMock.expectOne('/api/auth/register').flush(registerBody, { status: 201, statusText: 'Created' });
    httpMock.expectOne('/api/users/me').flush(MOCK_USER);
    tick();

    // Then
    expect(currentUser?.username).toBe('hernan');
    expect(localStorage.getItem(SESSION_ID_KEY)).not.toBeNull();
  }));

  it('storage_session_id_difiere_modal_hasta_que_documento_recupera_foco', () => {
    // Given
    service.setCurrentUser(MOCK_USER);
    let hasFocus = false;
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    spyOn(document, 'hasFocus').and.callFake(() => hasFocus);

    // When
    window.dispatchEvent(new StorageEvent('storage', {
      key: SESSION_ID_KEY,
      newValue: 'otra-sesion',
    }));

    // Then: no interrumpe mientras el usuario está en la barra de direcciones u otra pestaña
    expect(service.sessionDisplacedByTab()).toBeFalse();

    // When: al volver a esta pestaña, se muestra el desplazamiento pendiente
    hasFocus = true;
    window.dispatchEvent(new Event('focus'));

    // Then
    expect(service.sessionDisplacedByTab()).toBeTrue();
  });

  it('storage_session_id_muestra_modal_si_documento_esta_activo', () => {
    // Given
    service.setCurrentUser(MOCK_USER);
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    spyOn(document, 'hasFocus').and.returnValue(true);

    // When
    window.dispatchEvent(new StorageEvent('storage', {
      key: SESSION_ID_KEY,
      newValue: 'otra-sesion',
    }));

    // Then
    expect(service.sessionDisplacedByTab()).toBeTrue();
  });

  // ── login_mantiene_sesion_si_getMe_falla ─────────────────────────────────

  it('login_mantiene_sesion_si_getMe_falla', fakeAsync(() => {
    // Given
    let emittedError = false;
    let result: LoginResponse | undefined;
    service.login({ usernameOrEmail: 'hernan', password: 'pass1234', rememberMe: false }).subscribe({
      next: (r) => { result = r; },
      error: () => { emittedError = true; },
    });

    // When
    httpMock.expectOne('/api/auth/login').flush(MOCK_LOGIN_RESPONSE);
    httpMock.expectOne('/api/users/me').flush({ error: 'Internal Server Error' }, { status: 500, statusText: 'Internal Server Error' });
    tick();

    // Then — login completa exitosamente a pesar del error en getMe
    expect(emittedError).toBeFalse();
    expect(result).toEqual(MOCK_LOGIN_RESPONSE);
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).not.toBeNull();
  }));

  // ── getMe_hace_GET_a_users_me ────────────────────────────────────────────

  it('getMe_hace_GET_a_users_me', fakeAsync(() => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, buildMockToken());
    let result: User | undefined;

    // When
    service.getMe().subscribe((u) => { result = u; });

    const req = httpMock.expectOne('/api/users/me');
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_USER);
    tick();

    // Then
    expect(result?.username).toBe('hernan');
  }));

  // ── isAuthenticated_falso_con_token_expirado ──────────────────────────────

  it('isAuthenticated_falso_con_token_expirado', () => {
    // Given: token with exp in the past
    localStorage.setItem(ACCESS_TOKEN_KEY, buildMockToken(-100));

    // When / Then
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('isAuthenticated_verdadero_con_token_valido', () => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, buildMockToken(3600));

    // When / Then
    expect(service.isAuthenticated()).toBeTrue();
  });

  // ── rememberMe_true_guarda_username_aunque_requiera_2FA ──────────────────

  it('rememberMe_true_guarda_username_aunque_requiera_2FA', fakeAsync(() => {
    // Given
    const loginCredentials = { usernameOrEmail: 'otra-cuenta', password: 'pass1234', rememberMe: true };

    // When
    service.login(loginCredentials).subscribe();
    httpMock.expectOne('/api/auth/login').flush(MOCK_2FA_RESPONSE);
    tick();

    // Then — username guardado aunque el login no haya completado (2FA pendiente)
    expect(localStorage.getItem(REMEMBERED_USERNAME_KEY)).toBe('otra-cuenta');
  }));

  // ── rememberMe_false_limpia_username_aunque_requiera_2FA ─────────────────

  it('rememberMe_false_limpia_username_aunque_requiera_2FA', fakeAsync(() => {
    // Given — hay un username previo guardado
    localStorage.setItem(REMEMBERED_USERNAME_KEY, 'cuenta-anterior');
    const loginCredentials = { usernameOrEmail: 'otra-cuenta', password: 'pass1234', rememberMe: false };

    // When
    service.login(loginCredentials).subscribe();
    httpMock.expectOne('/api/auth/login').flush(MOCK_2FA_RESPONSE);
    tick();

    // Then — username previo eliminado aunque el login requiera 2FA
    expect(localStorage.getItem(REMEMBERED_USERNAME_KEY)).toBeNull();
  }));

  // ── rememberMe_cambia_cuenta_actualiza_username_guardado ─────────────────

  it('rememberMe_cambia_cuenta_actualiza_username_guardado', fakeAsync(() => {
    // Given — primera cuenta recordada
    localStorage.setItem(REMEMBERED_USERNAME_KEY, 'mi-email@codemon.com');

    // When — login con otra cuenta y rememberMe=true
    service.login({ usernameOrEmail: 'otra-cuenta', password: 'pass1234', rememberMe: true }).subscribe();
    httpMock.expectOne('/api/auth/login').flush(MOCK_LOGIN_RESPONSE);
    httpMock.expectOne('/api/users/me').flush(MOCK_USER);
    tick();

    // Then — username actualizado al de la nueva cuenta
    expect(localStorage.getItem(REMEMBERED_USERNAME_KEY)).toBe('otra-cuenta');
  }));

  // ── logout_limpia_localStorage_y_navega ──────────────────────────────────

  it('logout_limpia_localStorage_y_navega', fakeAsync(() => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, buildMockToken());
    localStorage.setItem(REFRESH_TOKEN_KEY, 'some-refresh-token');
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    // When
    service.logout();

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
