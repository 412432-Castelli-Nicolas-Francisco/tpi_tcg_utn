import { APP_INITIALIZER, ApplicationConfig, ErrorHandler, Injectable, inject, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { PreloadingStrategy, Route, provideRouter, withPreloading } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { Observable, catchError, of, tap } from 'rxjs';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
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
  heroShoppingCart,
  heroXMark,
  heroUserGroup,
  heroUserMinus,
  heroCheckCircle,
  heroExclamationTriangle,
  heroChatBubbleLeftRight,
  heroPaperAirplane,
  heroBars3,
  heroChevronDown,
} from '@ng-icons/heroicons/outline';
import { lucideHandCoins, lucideBoxes } from '@ng-icons/lucide';

import { routes } from './app.routes';

const SETTINGS_STORAGE_KEY = 'codemon_settings';

function getInitialLanguage(): 'es' | 'en' {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return 'es';
    const parsed = JSON.parse(raw) as { language?: string };
    return parsed.language === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

/**
 * Preloads only routes flagged with `data: { preload: true }`. Keeps heavy
 * routes (game-board, shop) out of the initial background-download burst.
 */
@Injectable({ providedIn: 'root' })
class SelectivePreloadStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['preload'] ? load() : of(null);
  }
}
import { jwtInterceptor } from './features/auth/shared/jwt.interceptor';
import { AuthService } from './features/auth/shared/auth.service';
import { SettingsService } from './shared/services/settings.service';
import { languageInterceptor } from './shared/interceptors/language.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withPreloading(SelectivePreloadStrategy)),
    provideAnimations(),
    provideHttpClient(withInterceptors([jwtInterceptor, languageInterceptor])),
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
      heroShoppingCart,
      heroXMark,
      heroUserGroup,
      heroUserMinus,
      heroCheckCircle,
      heroExclamationTriangle,
      heroChatBubbleLeftRight,
      heroPaperAirplane,
      heroBars3,
      heroChevronDown,
      lucideHandCoins,
      lucideBoxes,
    }),
    provideTranslateService({
      lang: getInitialLanguage(),
      fallbackLang: 'es',
    }),
    ...provideTranslateHttpLoader({
      prefix: './i18n/',
      suffix: '.json',
    }),
    {
      provide: ErrorHandler,
      useValue: {
        handleError(error: unknown): void {
          const err = error as Record<string, unknown> & Record<symbol, unknown> & { message?: string };
          console.error('[AngularError] message:', err.message);
          console.error('[AngularError] ownKeys:', Object.getOwnPropertyNames(err));
          console.error('[AngularError] symbolKeys:', Object.getOwnPropertySymbols(err).map(s => s.toString()));
          for (const key of Object.getOwnPropertyNames(err)) {
            console.error(`[AngularError] ${key}:`, err[key]);
          }
          for (const sym of Object.getOwnPropertySymbols(err)) {
            console.error(`[AngularError] Symbol(${sym.toString()}):`, err[sym]);
          }
        },
      },
    },
    {
      provide: APP_INITIALIZER,
      useFactory: () => {
        const authService = inject(AuthService);
        return () =>
          authService.isAuthenticated()
            ? authService.getMe().pipe(
                tap((user) => {
                  authService.setCurrentUser(user);
                  authService.adoptOrClaimSession();
                }),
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
