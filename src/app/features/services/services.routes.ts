import { Routes } from '@angular/router';
import { adminGuard } from '../../core/auth/auth.guards';

export const servicesRoutes: Routes = [
  {
    path: '',
    title: 'Services · Schedulify',
    loadComponent: () => import('./service-list-page').then((m) => m.ServiceListPage),
  },
  {
    path: 'new',
    title: 'New service · Schedulify',
    canActivate: [adminGuard],
    loadComponent: () => import('./service-form-page').then((m) => m.ServiceFormPage),
  },
  {
    path: ':id/edit',
    title: 'Edit service · Schedulify',
    canActivate: [adminGuard],
    loadComponent: () => import('./service-form-page').then((m) => m.ServiceFormPage),
  },
];
