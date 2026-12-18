import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AccountDetails } from '../models';
import { AuthService } from './auth.service';

const MOCK_CUSTOMER: AccountDetails = {
  id: '11111111-1111-1111-1111-111111111111',
  role: 'CUSTOMER',
  verificationLevel: 'BASIC',
  active: true,
  manuallyBlocked: false,
  velocityBlockedUntil: null,
  fullName: 'Eyad Sharkawy',
  email: 'eyad@example.com',
  phoneNumber: '+201001234567',
};

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('logs in, stores session, and hydrates currentUser profile', async () => {
    const loginPromise = firstValueFrom(
      service.login({ email: 'eyad@example.com', password: 'StrongPassword!1' }),
    );

    const loginReq = httpMock.expectOne('/api/v1/auth/login');
    expect(loginReq.request.method).toBe('POST');
    loginReq.flush({ accessToken: 'jwt-token-123', tokenType: 'Bearer', expiresIn: 3600 });

    const meReq = httpMock.expectOne('/api/v1/accounts/me');
    expect(meReq.request.method).toBe('GET');
    meReq.flush(MOCK_CUSTOMER);

    const details = await loginPromise;
    expect(details.email).toBe('eyad@example.com');
    expect(service.accessToken()).toBe('jwt-token-123');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.userRole()).toBe('CUSTOMER');
    expect(service.hasRole('CUSTOMER', 'AGENT')).toBe(true);
    expect(service.hasRole('ADMIN')).toBe(false);
    expect(localStorage.getItem('ledger_lock_session')).toContain('jwt-token-123');
  });

  it('clears expired stored session during hydrateSession without calling API', async () => {
    localStorage.setItem(
      'ledger_lock_session',
      JSON.stringify({ accessToken: 'expired-jwt', expiresAt: Date.now() - 1000 }),
    );

    await service.hydrateSession();

    expect(service.accessToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('ledger_lock_session')).toBeNull();
  });

  it('hydrates valid stored session on boot', async () => {
    localStorage.setItem(
      'ledger_lock_session',
      JSON.stringify({ accessToken: 'valid-jwt', expiresAt: Date.now() + 60_000 }),
    );

    const hydratePromise = service.hydrateSession();
    const meReq = httpMock.expectOne('/api/v1/accounts/me');
    meReq.flush({ ...MOCK_CUSTOMER, manuallyBlocked: true });

    await hydratePromise;

    expect(service.isAuthenticated()).toBe(true);
    expect(service.isBlocked()).toBe(true);
  });

  it('clears session and navigates to /login on logout', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    localStorage.setItem(
      'ledger_lock_session',
      JSON.stringify({ accessToken: 'valid-jwt', expiresAt: Date.now() + 60_000 }),
    );

    service.logout(true);

    expect(service.accessToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem('ledger_lock_session')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
