import { Routes } from '@angular/router';

export const appointmentsRoutes: Routes = [
  {
    path: '',
    title: 'Appointments · Schedulify',
    loadComponent: () => import('./appointment-list-page').then((m) => m.AppointmentListPage),
  },
  {
    path: 'new',
    title: 'New appointment · Schedulify',
    loadComponent: () => import('./appointment-form-page').then((m) => m.AppointmentFormPage),
  },
  {
    path: ':id/reschedule',
    title: 'Reschedule appointment · Schedulify',
    loadComponent: () => import('./reschedule-page').then((m) => m.ReschedulePage),
  },
];
