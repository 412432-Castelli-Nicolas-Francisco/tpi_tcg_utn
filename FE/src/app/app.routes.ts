import { Routes } from '@angular/router';
import { PokedexPage } from './features/pokedex/pages/pokedex-page/pokedex-page';

export const routes: Routes = [
  {
    path: '',
    component: PokedexPage,
  },
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./features/auth/pages/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'auth/verify-email',
    loadComponent: () =>
      import(
        './features/auth/pages/verify-email/verify-email.component'
      ).then((m) => m.VerifyEmailComponent),
  },
  {
    path: 'decks',
    loadChildren: () => import('./features/decks/decks.routes').then(m => m.decksRoutes)
  },
  {
    path: 'collection',
    loadChildren: () => import('./features/collection/collection.routes').then(m => m.collectionRoutes)
  },
  {
    path: '**',
    redirectTo: '',
  },
];
