import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AccountRole } from '../models';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

export function roleGuard(...allowedRoles: AccountRole[]): CanActivateFn {
  return async (_route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const toastService = inject(ToastService);

    await authService.ensureHydrated?.();

    if (!authService.isAuthenticated()) {
      return router.createUrlTree(['/login'], {
        queryParams: state.url && state.url !== '/' ? { returnUrl: state.url } : undefined,
      });
    }

    if (authService.hasRole(...allowedRoles)) {
      return true;
    }

    toastService.warning('Access restricted', 'You do not have permission to view this page.');
    return router.createUrlTree(['/dashboard']);
  };
}
