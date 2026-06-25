import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { emailVerifiedGuard } from './email-verified.guard';
import { AuthService } from '../../features/auth/shared/auth.service';
import { User } from '../../features/auth/shared/auth.models';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

const VERIFIED_USER: User = {
  id: 1, username: 'ash', email: 'ash@test.com',
  emailVerified: true, twoFactorEnabled: false,
  virtualCurrencyBalance: 0, skillRating: 1000,
  wins: 0, losses: 0, draws: 0, experienceTotal: 0,
  accountLevel: 1, league: 'BRONZE', avatarUrl: null,
};

const UNVERIFIED_USER: User = { ...VERIFIED_USER, emailVerified: false };

function runGuard() {
  return TestBed.runInInjectionContext(() => emailVerifiedGuard({} as any, {} as any));
}

describe('emailVerifiedGuard', () => {
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['getCurrentUser', 'getMe', 'setCurrentUser']);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
      ],
    });
  });

  it('returns true when cached user is verified', (done) => {
    authServiceSpy.getCurrentUser.and.returnValue(VERIFIED_USER);

    (runGuard() as any).subscribe((result: any) => {
      expect(result).toBe(true);
      done();
    });
  });

  it('redirects to verify-email when cached user is NOT verified', (done) => {
    authServiceSpy.getCurrentUser.and.returnValue(UNVERIFIED_USER);

    (runGuard() as any).subscribe((result: any) => {
      const router = TestBed.inject(Router);
      expect(result).toEqual(router.createUrlTree(['/auth/verify-email']));
      done();
    });
  });

  it('fetches user from getMe when no cached user', (done) => {
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getMe.and.returnValue(of(VERIFIED_USER));
    authServiceSpy.setCurrentUser.and.stub();

    (runGuard() as any).subscribe((result: any) => {
      expect(result).toBe(true);
      expect(authServiceSpy.setCurrentUser).toHaveBeenCalledWith(VERIFIED_USER);
      done();
    });
  });

  it('redirects when fetched user is unverified', (done) => {
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getMe.and.returnValue(of(UNVERIFIED_USER));
    authServiceSpy.setCurrentUser.and.stub();

    (runGuard() as any).subscribe((result: any) => {
      const router = TestBed.inject(Router);
      expect(result).toEqual(router.createUrlTree(['/auth/verify-email']));
      done();
    });
  });

  it('returns true when getMe errors (null user => no redirect)', (done) => {
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getMe.and.returnValue(throwError(() => new Error('Network error')));

    (runGuard() as any).subscribe((result: any) => {
      expect(result).toBe(true);
      done();
    });
  });
});
