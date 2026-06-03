import { Routes } from '@angular/router';

export const profileRoutes: Routes = [
  {
    path: '',
    redirectTo: 'info',
    pathMatch: 'full',
  },
  {
    path: 'info',
    loadComponent: () =>
      import('./profile-info/profile-info.component').then((m) => m.ProfileInfoComponent),
  },
  {
    path: 'decks',
    loadChildren: () => import('../decks/decks.routes').then((m) => m.decksRoutes),
  },
  {
    path: 'collection',
    loadChildren: () =>
      import('../collection/collection.routes').then((m) => m.collectionRoutes),
  },
];
