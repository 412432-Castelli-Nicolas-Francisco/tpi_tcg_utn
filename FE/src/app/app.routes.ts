import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { emailVerifiedGuard } from './shared/guards/email-verified.guard';
import { MainLayoutComponent } from './core/layouts/main-layout/main-layout.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/launcher/home',
    pathMatch: 'full',
  },
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'auth/register',
    loadComponent: () =>
      import('./features/auth/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'auth/forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent
      ),
  },
  {
    path: 'auth/reset-password',
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password.component').then(
        (m) => m.ResetPasswordComponent
      ),
  },
  {
    path: 'auth/verify-email',
    loadComponent: () =>
      import(
        './features/auth/verify-email/verify-email.component'
      ).then((m) => m.VerifyEmailComponent),
  },
  {
    path: 'auth/2fa',
    loadComponent: () =>
      import(
        './features/auth/two-factor/two-factor.component'
      ).then((m) => m.TwoFactorComponent),
  },
  {
    path: 'auth/callback',
    loadComponent: () =>
      import(
        './features/auth/oauth-callback/oauth-callback.component'
      ).then((m) => m.OAuthCallbackComponent),
  },
  {
    path: 'launcher',
    component: MainLayoutComponent,
    canActivate: [authGuard, emailVerifiedGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      {
        path: 'home',
        loadComponent: () =>
          import('./features/home/home.component').then(
            (m) => m.HomeComponent
          ),
      },
      {
        path: 'play',
        loadComponent: () =>
          import('./features/lobby/lobby-play/lobby-play.component')
            .then((m) => m.LobbyPlayComponent),
      },
      {
        path: 'cards',
        loadComponent: () =>
          import('./features/pokedex/cards/cards.component').then((m) => m.CardsComponent),
      },
      {
        path: 'shop',
        loadComponent: () =>
          import('./features/shop/shop/shop.component')
            .then((m) => m.ShopComponent),
      },
      {
        path: 'leaderboard',
        loadComponent: () =>
          import('./features/leaderboard/leaderboard/leaderboard.component')
            .then((m) => m.LeaderboardComponent),
      },

      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/profile/profile.component')
            .then((m) => m.ProfileComponent),
        loadChildren: () =>
          import('./features/profile/profile.routes').then((m) => m.profileRoutes),
      },
      {
        path: 'decks',
        loadChildren: () =>
          import('./features/decks/decks.routes').then((m) => m.decksRoutes),
      },
      {
        path: 'collection',
        loadChildren: () =>
          import('./features/collection/collection.routes').then((m) => m.collectionRoutes),
      },
    ],
  },
  {
    path: 'preview/arena',
    loadComponent: () =>
      import('./features/game/components/arena-stage/preview-arena.component').then(
        (m) => m.PreviewArenaComponent
      ),
  },
  {
    path: 'game/:id',
    canActivate: [authGuard, emailVerifiedGuard],
    loadComponent: () =>
        import('./features/game/game-board/game-board.component').then(
        (m) => m.GameBoardComponent
      ),
  },
  {
    path: '**',
    redirectTo: '/launcher/home',
  },
];
