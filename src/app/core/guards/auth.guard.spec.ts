import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authGuard, guestGuard } from './auth.guard';

describe('authGuard & guestGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;

  function configure(
    isAuthenticated: boolean,
    ensureHydrated: () => Promise<void> = () => Promise.resolve(),
  ): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => isAuthenticated,
            ensureHydrated,
          },
        },
      ],
    });
  }

  it('allows authenticated users through authGuard and redirects unauthenticated users to /login', async () => {
    configure(true);
    expect(
      await TestBed.runInInjectionContext(() =>
        authGuard(dummyRoute, { url: '/wallet' } as RouterStateSnapshot),
      ),
    ).toBe(true);

    TestBed.resetTestingModule();
    configure(false);
    const redirect = await TestBed.runInInjectionContext(() =>
      authGuard(dummyRoute, { url: '/wallet' } as RouterStateSnapshot),
    );
    expect(redirect instanceof UrlTree).toBe(true);
    expect((redirect as UrlTree).toString()).toBe('/login?returnUrl=%2Fwallet');
  });

  it('allows guests through guestGuard and redirects authenticated users to /dashboard', async () => {
    configure(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        guestGuard(dummyRoute, { url: '/login' } as RouterStateSnapshot),
      ),
    ).toBe(true);

    TestBed.resetTestingModule();
    configure(true);
    const redirect = await TestBed.runInInjectionContext(() =>
      guestGuard(dummyRoute, { url: '/login' } as RouterStateSnapshot),
    );
    expect(redirect instanceof UrlTree).toBe(true);
    expect((redirect as UrlTree).toString()).toBe('/dashboard');
  });

  it('waits for pending session hydration before evaluating authGuard on refresh', async () => {
    let hydrated = false;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => hydrated,
            ensureHydrated: async () => {
              await Promise.resolve();
              hydrated = true;
            },
          },
        },
      ],
    });

    const result = await TestBed.runInInjectionContext(() =>
      authGuard(dummyRoute, { url: '/payments/pay' } as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });
});
