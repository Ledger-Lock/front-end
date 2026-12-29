import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountDetails } from '@ledger-lock/core/models';
import { AuthService } from '@ledger-lock/core/services';
import { AppShellComponent } from './app-shell.component';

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

describe('AppShellComponent', () => {
  it('renders customer navigation links and triggers logout', () => {
    const logoutSpy = vi.fn();
    const userSignal = signal<AccountDetails | null>(buildUser({ role: 'CUSTOMER' }));

    TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            userRole: () => userSignal()?.role ?? null,
            isBlocked: () => false,
            logout: logoutSpy,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Dashboard');
    expect(text).toContain('Wallet');
    expect(text).toContain('Pay Bill');
    expect(text).toContain('Payments');
    expect(text).not.toContain('Reconciliation');
    expect(text).not.toContain('Billers');

    const signOutBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Sign out"]',
    ) as HTMLButtonElement;
    signOutBtn.click();
    expect(logoutSpy).toHaveBeenCalledWith(true);
  });

  it('renders admin links and blocked warning banner when account is restricted', () => {
    const userSignal = signal<AccountDetails | null>(
      buildUser({ role: 'ADMIN', manuallyBlocked: true }),
    );

    TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            userRole: () => userSignal()?.role ?? null,
            isBlocked: () => true,
            logout: vi.fn(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Accounts');
    expect(text).toContain('Reconciliation');
    expect(text).toContain('Billers');
    expect(text).not.toContain('Pay Bill');
    expect(text).toContain('Account Temporarily Restricted');
  });
});
