import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AccountRole } from '../models';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = { url: '/admin/billers' } as RouterStateSnapshot;

  function configure(isAuthenticated: boolean, role: AccountRole | null): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => isAuthenticated,
            hasRole: (...roles: AccountRole[]) => role !== null && roles.includes(role),
            ensureHydrated: () => Promise.resolve(),
          },
        },
      ],
    });
  }

  it('allows navigation when user has an allowed role', async () => {
    configure(true, 'ADMIN');
    const result = await TestBed.runInInjectionContext(() =>
      roleGuard('ADMIN')(dummyRoute, dummyState),
    );
    expect(result).toBe(true);
  });

  it('redirects to /dashboard with warning toast when role is disallowed', async () => {
    configure(true, 'CUSTOMER');
    const toastService = TestBed.inject(ToastService);
    toastService.clear();

    const result = await TestBed.runInInjectionContext(() =>
      roleGuard('SUPPORT', 'ADMIN')(dummyRoute, dummyState),
    );
    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/dashboard');
    expect(toastService.toasts().length).toBe(1);
    toastService.clear();
  });

  it('redirects to /login with returnUrl when unauthenticated', async () => {
    configure(false, null);
    const result = await TestBed.runInInjectionContext(() =>
      roleGuard('ADMIN')(dummyRoute, dummyState),
    );
    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toContain('/login');
  });
});
