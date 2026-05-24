import { Routes } from '@angular/router';

export const decksRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/deck-list/deck-list.component').then(m => m.DeckListComponent)
  },
  {
    path: 'builder',
    loadComponent: () => import('./pages/deck-builder/deck-builder.component').then(m => m.DeckBuilderComponent)
  },
  {
    path: 'builder/:id',
    loadComponent: () => import('./pages/deck-builder/deck-builder.component').then(m => m.DeckBuilderComponent)
  }
];
