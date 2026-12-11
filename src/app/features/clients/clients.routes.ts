import { Routes } from '@angular/router';

export const clientsRoutes: Routes = [
  {
    path: '',
    title: 'Clients · Schedulify',
    loadComponent: () => import('./client-list-page').then((m) => m.ClientListPage),
  },
  {
    path: 'new',
    title: 'New client · Schedulify',
    loadComponent: () => import('./client-form-page').then((m) => m.ClientFormPage),
  },
  {
    path: ':id',
    title: 'Client · Schedulify',
    loadComponent: () => import('./client-detail-page').then((m) => m.ClientDetailPage),
  },
  {
    path: ':id/edit',
    title: 'Edit client · Schedulify',
    loadComponent: () => import('./client-form-page').then((m) => m.ClientFormPage),
  },
];
