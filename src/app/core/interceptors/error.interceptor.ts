import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { normalizeHttpError } from '../models';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const toastService = inject(ToastService);

  return next(req).pipe(
    catchError((error: unknown) => {
      const apiError = normalizeHttpError(error);

      if (apiError.status === 401 && !req.url.includes('/api/v1/auth/login')) {
        if (authService.accessToken() !== null) {
          toastService.warning('Session expired', 'Please sign in again to continue.');
        }
        authService.logout(true);
      }

      return throwError(() => apiError);
    }),
  );
};
