import { Routes } from '@angular/router';

export const collectionRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/collection-stats/collection-stats.component').then(m => m.CollectionStatsComponent)
  }
];
