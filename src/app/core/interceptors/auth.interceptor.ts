import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

const PUBLIC_AUTH_PATHS = ['/api/v1/auth/login', '/api/v1/auth/register'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const isApiRequest = req.url.includes('/api/v1/');
  const isPublicAuth = PUBLIC_AUTH_PATHS.some((path) => req.url.includes(path));

  if (!isApiRequest || isPublicAuth) {
    return next(req);
  }

  const token = inject(AuthService).accessToken();
  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    }),
  );
};
