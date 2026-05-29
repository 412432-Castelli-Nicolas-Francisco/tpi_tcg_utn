import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AuthService } from '../../features/auth/services/auth.service';

export const emailVerifiedGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const cached = authService.getCurrentUser();
  const user$ = cached !== null
    ? of(cached)
    : authService.getMe().pipe(
        map((u) => { authService.setCurrentUser(u); return u; }),
        catchError(() => of(null))
      );

  return user$.pipe(
    map((user) => {
      if (user && !user.emailVerified) {
        return router.createUrlTree(['/auth/verify-email']);
      }
      return true;
    })
  );
};
