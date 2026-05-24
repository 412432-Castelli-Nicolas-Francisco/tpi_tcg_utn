import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../features/auth/services/auth.service';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['isAuthenticated']);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
      ],
    });

    router = TestBed.inject(Router);
  });

  it('allows access when user is authenticated', () => {
    // Given
    authServiceSpy.isAuthenticated.and.returnValue(true);

    // When
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/launcher/play' } as never)
    );

    // Then
    expect(result).toBeTrue();
  });

  it('redirects to login with returnUrl when user is not authenticated', () => {
    // Given
    authServiceSpy.isAuthenticated.and.returnValue(false);

    // When
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/launcher/cards' } as never)
    );

    // Then
    expect(router.serializeUrl(result as ReturnType<Router['createUrlTree']>)).toBe(
      '/auth/login?returnUrl=%2Flauncher%2Fcards'
    );
  });
});
