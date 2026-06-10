import { APP_INITIALIZER, ApplicationConfig, importProvidersFrom, inject, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { catchError, of, tap } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { provideIcons } from '@ng-icons/core';
import {
  heroHome,
  heroRectangleStack,
  heroCube,
  heroUsers,
  heroUserPlus,
  heroBell,
  heroBellAlert,
  heroUser,
  heroCog6Tooth,
  heroArrowRightStartOnRectangle,
  heroSparkles,
  heroClipboardDocumentList,
  heroGlobeAmericas,
  heroBolt,
  heroCreditCard,
  heroArrowTrendingUp,
  heroArchiveBox,
  heroPlay,
  heroSquare3Stack3d,
  heroLockClosed,
  heroEye,
  heroEyeSlash,
  heroEnvelope,
  heroCheck,
  heroMagnifyingGlass,
  heroMusicalNote,
  heroShieldCheck,
  heroChevronLeft,
  heroChevronRight,
  heroArrowRight,
  heroFire,
  heroCpuChip,
  heroTrophy,
  heroShoppingBag,
  heroXMark,
  heroUserGroup,
  heroUserMinus,
} from '@ng-icons/heroicons/outline';
import { lucideHandCoins, lucideBoxes } from '@ng-icons/lucide';

import { routes } from './app.routes';
import { jwtInterceptor } from './features/auth/shared/jwt.interceptor';
import { AuthService } from './features/auth/shared/auth.service';
import { SettingsService } from './shared/services/settings.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAnimations(),
    provideHttpClient(withInterceptors([jwtInterceptor])),
    provideIcons({
      heroHome,
      heroRectangleStack,
      heroCube,
      heroUsers,
      heroUserPlus,
      heroBell,
      heroBellAlert,
      heroUser,
      heroCog6Tooth,
      heroArrowRightStartOnRectangle,
      heroSparkles,
      heroClipboardDocumentList,
      heroGlobeAmericas,
      heroBolt,
      heroCreditCard,
      heroArrowTrendingUp,
      heroArchiveBox,
      heroPlay,
      heroSquare3Stack3d,
      heroLockClosed,
      heroEye,
      heroEyeSlash,
      heroEnvelope,
      heroCheck,
      heroMagnifyingGlass,
      heroMusicalNote,
      heroShieldCheck,
      heroChevronLeft,
      heroChevronRight,
      heroArrowRight,
      heroFire,
      heroCpuChip,
      heroTrophy,
      heroShoppingBag,
      heroXMark,
      heroUserGroup,
      heroUserMinus,
      lucideHandCoins,
      lucideBoxes,
    }),
    importProvidersFrom(
      TranslateModule.forRoot({
        defaultLanguage: 'es',
      })
    ),
    ...provideTranslateHttpLoader({
      prefix: './i18n/',
      suffix: '.json',
    }),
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
    {
      provide: APP_INITIALIZER,
      useFactory: () => {
        const settingsService = inject(SettingsService);
        const translate = inject(TranslateService);
        return () => translate.use(settingsService.language()).pipe(catchError(() => of(null)));
      },
      deps: [SettingsService, TranslateService],
      multi: true,
    },
  ]
};
