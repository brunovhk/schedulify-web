import { HttpInterceptorFn } from '@angular/common/http';
import { isApiRequest } from '../config/api.config';

export const credentialsInterceptor: HttpInterceptorFn = (request, next) =>
  next(
    isApiRequest(request.url)
      ? request.clone({ withCredentials: true, setHeaders: { Accept: 'application/json' } })
      : request,
  );
