import { Routes } from '@angular/router';
import { adminGuard } from '../../core/auth/auth.guards';

export const providersRoutes: Routes = [
  {
    path: '',
    title: 'Providers · Schedulify',
    loadComponent: () => import('./provider-list-page').then((m) => m.ProviderListPage),
  },
  {
    path: 'new',
    title: 'New provider · Schedulify',
    canActivate: [adminGuard],
    loadComponent: () => import('./provider-form-page').then((m) => m.ProviderFormPage),
  },
  {
    path: ':id/schedule',
    title: 'Working hours · Schedulify',
    loadComponent: () => import('./provider-schedule-page').then((m) => m.ProviderSchedulePage),
  },
  {
    path: ':id/edit',
    title: 'Edit provider · Schedulify',
    canActivate: [adminGuard],
    loadComponent: () => import('./provider-form-page').then((m) => m.ProviderFormPage),
  },
];
