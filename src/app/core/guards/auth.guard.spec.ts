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

  function configure(isAuthenticated: boolean): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => isAuthenticated,
          },
        },
      ],
    });
  }

  it('allows authenticated users through authGuard and redirects unauthenticated users to /login', () => {
    configure(true);
    expect(
      TestBed.runInInjectionContext(() =>
        authGuard(dummyRoute, { url: '/wallet' } as RouterStateSnapshot),
      ),
    ).toBe(true);

    TestBed.resetTestingModule();
    configure(false);
    const redirect = TestBed.runInInjectionContext(() =>
      authGuard(dummyRoute, { url: '/wallet' } as RouterStateSnapshot),
    );
    expect(redirect instanceof UrlTree).toBe(true);
    expect((redirect as UrlTree).toString()).toBe('/login?returnUrl=%2Fwallet');
  });

  it('allows guests through guestGuard and redirects authenticated users to /dashboard', () => {
    configure(false);
    expect(
      TestBed.runInInjectionContext(() =>
        guestGuard(dummyRoute, { url: '/login' } as RouterStateSnapshot),
      ),
    ).toBe(true);

    TestBed.resetTestingModule();
    configure(true);
    const redirect = TestBed.runInInjectionContext(() =>
      guestGuard(dummyRoute, { url: '/login' } as RouterStateSnapshot),
    );
    expect(redirect instanceof UrlTree).toBe(true);
    expect((redirect as UrlTree).toString()).toBe('/dashboard');
  });
});
