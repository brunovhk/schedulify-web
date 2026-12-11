import { Routes } from '@angular/router';

export const authRoutes: Routes = [
  {
    path: '',
    title: 'Sign in · Schedulify',
    loadComponent: () => import('./login-page').then((m) => m.LoginPage),
  },
];
