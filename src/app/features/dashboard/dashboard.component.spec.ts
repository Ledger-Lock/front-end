import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AccountDetails, ApiError } from '@ledger-lock/core/models';
import { AuthService, WalletApiService } from '@ledger-lock/core/services';
import { DashboardComponent } from './dashboard.component';

function buildUser(overrides: Partial<AccountDetails> = {}): AccountDetails {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    role: 'CUSTOMER',
    verificationLevel: 'BASIC',
    active: true,
    manuallyBlocked: false,
    velocityBlockedUntil: null,
    fullName: 'Eyad Sharkawy',
    email: 'eyad@example.com',
    phoneNumber: '+201001234567',
    ...overrides,
  };
}

describe('DashboardComponent', () => {
  it('loads customer wallet balances and recent ledger entries', () => {
    const userSignal = signal<AccountDetails | null>(buildUser({ verificationLevel: 'VERIFIED' }));

    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            userRole: () => userSignal()?.role ?? null,
          },
        },
        {
          provide: WalletApiService,
          useValue: {
            getMyWallet: () =>
              of({
                walletId: 'w-1',
                currency: 'EGP',
                availableBalance: 450.5,
                heldBalance: 50,
              }),
            getMyTransactions: () =>
              of({
                items: [
                  {
                    id: 'le-1',
                    type: 'TOP_UP',
                    amount: 500,
                    paymentReference: 'TOPUP:abc',
                    reason: 'Card top-up',
                    availableAfter: 500,
                    heldAfter: 0,
                    createdAt: '2026-12-18T00:00:00Z',
                  },
                ],
                page: 0,
                size: 5,
                totalElements: 1,
                totalPages: 1,
              }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('EGP 450.50');
    expect(text).toContain('EGP 50.00');
    expect(text).toContain('EGP 30,000.00');
    expect(text).toContain('Top-Up #abc');
  });

  it('shows error banner with retry when wallet fetch fails', () => {
    const userSignal = signal<AccountDetails | null>(buildUser());

    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            userRole: () => userSignal()?.role ?? null,
          },
        },
        {
          provide: WalletApiService,
          useValue: {
            getMyWallet: () => throwError(() => new ApiError(500, 'Wallet unavailable')),
            getMyTransactions: () =>
              of({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'Wallet unavailable',
    );
  });

  it('renders operational hub cards for ADMIN without calling wallet API', () => {
    const getMyWalletSpy = vi.fn();
    const userSignal = signal<AccountDetails | null>(buildUser({ role: 'ADMIN' }));

    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            userRole: () => userSignal()?.role ?? null,
          },
        },
        {
          provide: WalletApiService,
          useValue: { getMyWallet: getMyWalletSpy },
        },
      ],
    });

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(getMyWalletSpy).not.toHaveBeenCalled();
    expect(text).toContain('Payment Lookup');
    expect(text).toContain('Account Management');
    expect(text).toContain('Biller Reconciliation');
    expect(text).toContain('Biller Catalog');
    expect(text).toContain('Daily Financial Totals');
    expect(text).toContain('Runtime Configuration');
  });
});
