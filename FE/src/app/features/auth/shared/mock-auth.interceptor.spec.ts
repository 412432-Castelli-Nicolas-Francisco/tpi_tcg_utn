import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { mockAuthInterceptor } from './mock-auth.interceptor';
import { environment } from '../../../../environments/environment';

describe('MockAuthInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let originalUseMocks: boolean;

  beforeEach(() => {
    originalUseMocks = environment.useMocks;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockAuthInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.useMocks = originalUseMocks;
    httpMock.verify();
  });

  // ── MockAuthInterceptor.passthrough_si_useMocks_false ─────────────────────

  it('passthrough_si_useMocks_false', () => {
    // Given
    environment.useMocks = false;

    // When
    http.post('/api/auth/login', {}).subscribe();

    // Then: request should reach the real http backend (not mocked)
    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({ accessToken: 'real' });
  });

  // ── MockAuthInterceptor.responde_409_para_duplicate_test_com ──────────────

  it('responde_409_para_duplicate_test_com', (done) => {
    // Given
    environment.useMocks = true;

    // When
    http.post('/api/auth/register', { email: 'duplicate@test.com' }).subscribe({
      next: () => fail('Should have thrown'),
      error: (err) => {
        // Then
        expect(err.status).toBe(409);
        done();
      },
    });
  });

  it('responde_201_para_email_valido', (done) => {
    // Given
    environment.useMocks = true;

    // When
    http.post('/api/auth/register', { email: 'nuevo@codemon.com' }).subscribe({
      next: (res: unknown) => {
        // Then — backend now returns tokens on register (auto-login)
        expect((res as { accessToken: string }).accessToken).toBeTruthy();
        expect((res as { message: string }).message).toBeTruthy();
        done();
      },
    });
  });
});
