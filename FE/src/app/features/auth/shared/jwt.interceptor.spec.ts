import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { jwtInterceptor } from './jwt.interceptor';
import { AuthService, ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from './auth.service';

describe('JwtInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    localStorage.clear();

    authServiceSpy = jasmine.createSpyObj('AuthService', [
      'refresh',
      'logout',
    ]);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // ── JwtInterceptor.agrega_bearer_token_si_autenticado ────────────────────

  it('agrega_bearer_token_si_autenticado', () => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, 'test-access-token');

    // When
    http.get('/api/protected-resource').subscribe();

    // Then
    const req = httpMock.expectOne('/api/protected-resource');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    req.flush({});
  });

  // ── JwtInterceptor.no_agrega_token_en_rutas_publicas ─────────────────────

  it('no_agrega_token_en_rutas_publicas', () => {
    // Given: token is in localStorage
    localStorage.setItem(ACCESS_TOKEN_KEY, 'test-access-token');

    // When
    http.post('/api/auth/login', {}).subscribe();

    // Then: Authorization header should NOT be present
    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  // ── JwtInterceptor.reintenta_con_nuevo_token_tras_401_TOKEN_EXPIRED ───────

  it('reintenta_con_nuevo_token_tras_401_TOKEN_EXPIRED', fakeAsync(() => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, 'old-token');
    localStorage.setItem(REFRESH_TOKEN_KEY, 'old-refresh');
    authServiceSpy.refresh.and.returnValue(
      of({ accessToken: 'new-access-token', refreshToken: 'new-refresh', expiresIn: 900000 })
    );

    let responseData: unknown;
    http.get('/api/protected').subscribe((data) => {
      responseData = data;
    });

    // First request fails with TOKEN_EXPIRED
    const firstReq = httpMock.expectOne('/api/protected');
    expect(firstReq.request.headers.get('Authorization')).toBe('Bearer old-token');
    firstReq.flush(
      { error: 'TOKEN_EXPIRED' },
      { status: 401, statusText: 'Unauthorized' }
    );
    tick();

    // Then: second request with new token
    const retryReq = httpMock.expectOne('/api/protected');
    expect(retryReq.request.headers.get('Authorization')).toBe(
      'Bearer new-access-token'
    );
    retryReq.flush({ data: 'success' });
    tick();

    expect(responseData).toEqual({ data: 'success' });
  }));

  // ── JwtInterceptor.llama_logout_si_refresh_falla ─────────────────────────

  it('llama_logout_si_refresh_falla', fakeAsync(() => {
    // Given
    localStorage.setItem(ACCESS_TOKEN_KEY, 'old-token');
    localStorage.setItem(REFRESH_TOKEN_KEY, 'old-refresh');
    authServiceSpy.refresh.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({ status: 401, error: { error: 'INVALID_REFRESH_TOKEN' } })
      )
    );
    authServiceSpy.logout.and.stub();

    http.get('/api/protected').subscribe({ error: () => {} });

    // First request fails with TOKEN_EXPIRED
    const firstReq = httpMock.expectOne('/api/protected');
    firstReq.flush(
      { error: 'TOKEN_EXPIRED' },
      { status: 401, statusText: 'Unauthorized' }
    );
    tick();

    // Then: logout should have been called
    expect(authServiceSpy.logout).toHaveBeenCalled();
  }));
});
