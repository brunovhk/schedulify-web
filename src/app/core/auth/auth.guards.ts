import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { NotificationService } from '../notifications/notification.service';
import { AuthService } from './auth.service';
import { DEFAULT_RETURN_URL } from './return-url';

export const authGuard: CanActivateFn = (_route, state) =>
  inject(AuthService).isAuthenticated() ||
  inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

export const guestGuard: CanActivateFn = () =>
  !inject(AuthService).isAuthenticated() || inject(Router).createUrlTree([DEFAULT_RETURN_URL]);

/** Management screens are for administrators; everyone else goes back to the dashboard. */
export const adminGuard: CanActivateFn = () => {
  if (inject(AuthService).isAdmin()) {
    return true;
  }

  inject(NotificationService).error('Only administrators can do that.');
  return inject(Router).createUrlTree([DEFAULT_RETURN_URL]);
};
