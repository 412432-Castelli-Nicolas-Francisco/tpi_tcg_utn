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
    redirectTo: '/launcher/decks',
    pathMatch: 'full',
  },
  {
    path: 'collection',
    redirectTo: '/launcher/collection',
    pathMatch: 'full',
  },
];
