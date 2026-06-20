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
    data: { title: 'NAV.LOGIN' },
    loadComponent: () =>
      import('./features/auth/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'auth/register',
    data: { title: 'NAV.REGISTER' },
    loadComponent: () =>
      import('./features/auth/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'auth/forgot-password',
    data: { title: 'NAV.FORGOT_PASSWORD' },
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent
      ),
  },
  {
    path: 'auth/reset-password',
    data: { title: 'NAV.RESET_PASSWORD' },
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password.component').then(
        (m) => m.ResetPasswordComponent
      ),
  },
  {
    path: 'auth/verify-email',
    data: { title: 'NAV.VERIFY_EMAIL' },
    loadComponent: () =>
      import(
        './features/auth/verify-email/verify-email.component'
      ).then((m) => m.VerifyEmailComponent),
  },
  {
    path: 'auth/2fa',
    data: { title: 'NAV.TWO_FACTOR' },
    loadComponent: () =>
      import(
        './features/auth/two-factor/two-factor.component'
      ).then((m) => m.TwoFactorComponent),
  },
  {
    path: 'auth/callback',
    data: { title: 'NAV.OAUTH_CALLBACK' },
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
        data: { title: 'NAV.HOME' },
        loadComponent: () =>
          import('./features/home/home.component').then(
            (m) => m.HomeComponent
          ),
      },
      {
        path: 'play',
        data: { title: 'NAV.PLAY' },
        loadComponent: () =>
          import('./features/lobby/lobby-play/lobby-play.component')
            .then((m) => m.LobbyPlayComponent),
      },
      {
        path: 'cards',
        data: { title: 'NAV.CARDS', preload: true },
        loadComponent: () =>
          import('./features/pokedex/cards/cards.component').then((m) => m.CardsComponent),
      },
      {
        path: 'shop',
        data: { title: 'NAV.SHOP' },
        loadComponent: () =>
          import('./features/shop/shop/shop.component')
            .then((m) => m.ShopComponent),
      },
      {
        path: 'leaderboard',
        data: { title: 'NAV.LEADERBOARD' },
        loadComponent: () =>
          import('./features/leaderboard/pages/leaderboard/leaderboard.component')
.then(
            (m) => m.LeaderboardComponent
          ),
      },
      {
        path: 'profile',
        data: { title: 'NAV.PROFILE' },
        loadComponent: () =>
          import('./features/profile/profile/profile.component')
            .then((m) => m.ProfileComponent),
        loadChildren: () =>
          import('./features/profile/profile.routes').then((m) => m.profileRoutes),
      },
      {
        path: 'decks',
        data: { title: 'NAV.DECKS', preload: true },
        loadChildren: () =>
          import('./features/decks/decks.routes').then((m) => m.decksRoutes),
      },
      {
        path: 'collection',
        data: { title: 'NAV.COLLECTION', preload: true },
        loadChildren: () =>
          import('./features/collection/collection.routes').then((m) => m.collectionRoutes),
      },
    ],
  },
  {
    path: 'world',
    data: { title: 'NAV.WORLD' },
    canActivate: [authGuard, emailVerifiedGuard],
    loadComponent: () =>
      import('./features/world-3d/world-3d.component').then(
        (m) => m.World3dComponent
      ),
  },
  {
    path: 'preview/arena',
    data: { title: 'NAV.ARENA_PREVIEW' },
    loadComponent: () =>
      import('./features/game/components/arena-stage/preview-arena.component').then(
        (m) => m.PreviewArenaComponent
      ),
  },
  {
    path: 'game/:id',
    data: { title: 'NAV.MATCH' },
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
