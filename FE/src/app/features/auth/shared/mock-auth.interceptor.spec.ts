import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { mockAuthInterceptor } from './mock-auth.interceptor';
import { environment } from '../../../../environments/environment';

describe('mockAuthInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let originalUseMocks: boolean;

  beforeEach(() => {
    originalUseMocks = environment.useMocks;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockAuthInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.useMocks = originalUseMocks;
    httpMock.verify();
  });

  describe('when useMocks is false', () => {
    it('passes requests through to the real handler', () => {
      environment.useMocks = false;
      http.get('/api/something').subscribe();
      httpMock.expectOne('/api/something').flush({});
    });
  });

  describe('when useMocks is true', () => {
    beforeEach(() => { environment.useMocks = true; });

    it('intercepts POST /api/auth/login and returns tokens', (done) => {
      http.post('/api/auth/login', { usernameOrEmail: 'ash', password: 'pw' }).subscribe(res => {
        expect((res as any).requires2FA).toBe(false);
        expect((res as any).accessToken).toBeTruthy();
        done();
      });
    });

    it('intercepts POST /api/auth/login with mock2fa and returns 2FA challenge', (done) => {
      http.post('/api/auth/login', { usernameOrEmail: 'mock2fa', password: 'pw' }).subscribe(res => {
        expect((res as any).requires2FA).toBe(true);
        expect((res as any).verificationToken).toBeTruthy();
        done();
      });
    });

    it('intercepts GET /api/users/me and returns mock user', (done) => {
      http.get('/api/users/me').subscribe(user => {
        expect((user as any).username).toBe('Hernan');
        done();
      });
    });

    it('intercepts GET /api/users/me/profile and returns profile', (done) => {
      http.get('/api/users/me/profile').subscribe(profile => {
        expect((profile as any).username).toBe('Hernan');
        expect((profile as any).recentGames).toBeTruthy();
        done();
      });
    });

    it('intercepts GET /api/users/{username} for public profile', (done) => {
      http.get('/api/users/misty').subscribe(profile => {
        expect((profile as any).username).toBe('misty');
        done();
      });
    });

    it('intercepts POST /api/auth/register and returns tokens', (done) => {
      http.post('/api/auth/register', { email: 'new@test.com' }).subscribe(res => {
        expect((res as any).accessToken).toBeTruthy();
        done();
      });
    });

    it('intercepts POST /api/auth/register with duplicate email and throws 409', (done) => {
      http.post('/api/auth/register', { email: 'duplicate@test.com' }).subscribe({
        error: err => {
          expect(err.status).toBe(409);
          done();
        },
      });
    });

    it('intercepts POST /api/auth/logout', (done) => {
      http.post('/api/auth/logout', {}).subscribe(() => done());
    });

    it('intercepts POST /api/auth/verify-email with correct code', (done) => {
      http.post('/api/auth/verify-email', { code: '123456' }).subscribe(res => {
        expect((res as any).message).toContain('verified');
        done();
      });
    });

    it('intercepts POST /api/auth/verify-email with wrong code and throws 400', (done) => {
      http.post('/api/auth/verify-email', { code: '000000' }).subscribe({
        error: err => {
          expect(err.status).toBe(400);
          done();
        },
      });
    });

    it('intercepts POST /api/auth/resend-verification', (done) => {
      http.post('/api/auth/resend-verification', {}).subscribe(res => {
        expect((res as any).message).toBeTruthy();
        done();
      });
    });

    it('intercepts POST /api/auth/refresh', (done) => {
      http.post('/api/auth/refresh', {}).subscribe(res => {
        expect((res as any).accessToken).toContain('_new');
        done();
      });
    });

    it('intercepts POST /api/auth/2fa/verify with correct code', (done) => {
      http.post('/api/auth/2fa/verify', {
        verificationToken: 'mock-verification-token-2fa',
        code: '123456',
      }).subscribe(res => {
        expect((res as any).accessToken).toBeTruthy();
        done();
      });
    });

    it('intercepts POST /api/auth/2fa/verify with wrong code and throws 401', (done) => {
      http.post('/api/auth/2fa/verify', {
        verificationToken: 'mock-verification-token-2fa',
        code: '000000',
      }).subscribe({
        error: err => {
          expect(err.status).toBe(401);
          done();
        },
      });
    });

    it('intercepts PATCH /api/users/me/username', (done) => {
      http.patch('/api/users/me/username', { username: 'newname' }).subscribe(() => done());
    });

    it('intercepts PATCH /api/users/me/avatar', (done) => {
      http.patch('/api/users/me/avatar', { avatarDataUrl: 'data:img' }).subscribe(() => done());
    });

    it('passes through unknown routes to real handler', () => {
      http.get('/api/unknown-route').subscribe();
      httpMock.expectOne('/api/unknown-route').flush({});
    });
  });
});
