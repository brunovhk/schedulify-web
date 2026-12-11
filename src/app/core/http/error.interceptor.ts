import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { apiUrl, isApiRequest } from '../config/api.config';
import { NotificationService } from '../notifications/notification.service';

const STATUS = { Unauthorized: 401, Forbidden: 403, TooManyRequests: 429 } as const;

/**
 * Handles failures that are the same everywhere. The error is always rethrown, so that
 * callers can react too, for instance by showing `422` messages in a form.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiRequest(request.url)) {
    return next(request);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const notifications = inject(NotificationService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        // A `401` while restoring the session only means "signed out"; guards handle that.
        if (error.status === STATUS.Unauthorized && request.url !== apiUrl('/auth/me')) {
          auth.clearSession();
          void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
        }

        const message = describe(error);
        if (message !== null) {
          notifications.error(message);
        }
      }

      return throwError(() => error);
    }),
  );
};

function describe(error: HttpErrorResponse): string | null {
  if (error.status === STATUS.Forbidden) {
    return 'You do not have permission to perform this action.';
  }

  if (error.status === STATUS.TooManyRequests) {
    const seconds = Number(error.headers.get('Retry-After'));

    return seconds > 0
      ? `Too many attempts. Try again in ${String(seconds)} seconds.`
      : 'Too many attempts. Try again later.';
  }

  // Status 0 means that no response arrived at all.
  return error.status === 0 || error.status >= 500
    ? 'The service is unavailable. Please try again in a moment.'
    : null;
}
