import { APP_INITIALIZER, ApplicationConfig, inject, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { catchError, of, tap } from 'rxjs';

import { routes } from './app.routes';
import { jwtInterceptor } from './features/auth/interceptors/jwt.interceptor';
import { mockAuthInterceptor } from './features/auth/interceptors/mock-auth.interceptor';
import { AuthService } from './features/auth/services/auth.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAnimations(),
    provideHttpClient(withInterceptors([jwtInterceptor, mockAuthInterceptor])),
    {
      provide: APP_INITIALIZER,
      useFactory: () => {
        const authService = inject(AuthService);
        return () =>
          authService.isAuthenticated()
            ? authService.getMe().pipe(
                tap((user) => authService.setCurrentUser(user)),
                catchError(() => of(null))
              )
            : of(null);
      },
      multi: true,
    },
  ]
};
