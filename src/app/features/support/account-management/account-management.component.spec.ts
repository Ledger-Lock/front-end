import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import {
  AccountProfile,
  AccountRole,
  ApiError,
  WalletResponse,
  WalletTransactionsResponse,
} from '@ledger-lock/core/models';
import {
  AdminAccountsApiService,
  AuthService,
  ToastService,
  WalletApiService,
} from '@ledger-lock/core/services';
import { AccountManagementComponent } from './account-management.component';

function buildWallet(): WalletResponse {
  return {
    walletId: 'wallet-user-1',
    currency: 'EGP',
    availableBalance: 980.25,
    heldBalance: 40,
  };
}

function buildTransactions(): WalletTransactionsResponse {
  return {
    items: [
      {
        id: 'le-1',
        type: 'CAPTURE',
        amount: 120,
        paymentReference: 'PAY-100',
        reason: 'Electricity bill settled',
        availableAfter: 980.25,
        heldAfter: 40,
        createdAt: '2026-12-18T09:00:00Z',
      },
    ],
    page: 0,
    size: 10,
    totalElements: 1,
    totalPages: 1,
  };
}

function buildProfile(overrides: Partial<AccountProfile> = {}): AccountProfile {
  return {
    id: '22222222-2222-2222-2222-222222222222',
    role: 'CUSTOMER',
    verificationLevel: 'VERIFIED',
    active: true,
    manuallyBlocked: false,
    velocityBlockedUntil: null,
    ...overrides,
  };
}

describe('AccountManagementComponent', () => {
  function setup(
    options: {
      role?: AccountRole;
      initialParams?: Record<string, string>;
      getUserWallet?: (
        ...args: Parameters<WalletApiService['getUserWallet']>
      ) => ReturnType<WalletApiService['getUserWallet']>;
      getUserTransactions?: (
        ...args: Parameters<WalletApiService['getUserTransactions']>
      ) => ReturnType<WalletApiService['getUserTransactions']>;
      upgradeVerification?: (
        ...args: Parameters<AdminAccountsApiService['upgradeVerification']>
      ) => ReturnType<AdminAccountsApiService['upgradeVerification']>;
      block?: (
        ...args: Parameters<AdminAccountsApiService['block']>
      ) => ReturnType<AdminAccountsApiService['block']>;
    } = {},
  ) {
    const queryParamSubject = new BehaviorSubject(convertToParamMap(options.initialParams ?? {}));
    const getUserWalletSpy = vi.fn(options.getUserWallet ?? (() => of(buildWallet())));
    const getUserTransactionsSpy = vi.fn(
      options.getUserTransactions ?? (() => of(buildTransactions())),
    );
    const upgradeSpy = vi.fn(
      options.upgradeVerification ?? (() => of(buildProfile({ verificationLevel: 'VERIFIED' }))),
    );
    const blockSpy = vi.fn(options.block ?? (() => of(buildProfile({ manuallyBlocked: true }))));
    const activateSpy = vi.fn(() => of(buildProfile({ active: true })));
    const deactivateSpy = vi.fn(() => of(buildProfile({ active: false })));
    const unblockSpy = vi.fn(() => of(buildProfile({ manuallyBlocked: false })));
    const provisionSpy = vi.fn((req) =>
      of({
        id: '33333333-3333-3333-3333-333333333333',
        role: req.role,
        verificationLevel: 'VERIFIED' as const,
        active: true,
        manuallyBlocked: false,
        velocityBlockedUntil: null,
        fullName: req.fullName,
        email: req.email,
        phoneNumber: req.phoneNumber,
      }),
    );

    const toastSpy = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [AccountManagementComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamSubject.asObservable(),
            snapshot: { queryParamMap: queryParamSubject.value },
          },
        },
        {
          provide: WalletApiService,
          useValue: {
            getUserWallet: getUserWalletSpy,
            getUserTransactions: getUserTransactionsSpy,
          },
        },
        {
          provide: AuthService,
          useValue: {
            userRole: () => options.role ?? 'SUPPORT',
          },
        },
        {
          provide: AdminAccountsApiService,
          useValue: {
            getAccount: vi.fn().mockReturnValue(
              of({
                id: '22222222-2222-2222-2222-222222222222',
                role: 'CUSTOMER',
                verificationLevel: 'BASIC',
                active: true,
                manuallyBlocked: false,
                velocityBlockedUntil: null,
                fullName: 'Test Customer',
                email: 'test@example.com',
                phoneNumber: '+201000000000',
              }),
            ),
            upgradeVerification: upgradeSpy,
            activate: activateSpy,
            deactivate: deactivateSpy,
            block: blockSpy,
            unblock: unblockSpy,
            provisionAccount: provisionSpy,
            searchAccounts: vi
              .fn()
              .mockReturnValue(
                of({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }),
              ),
          },
        },
        {
          provide: ToastService,
          useValue: toastSpy,
        },
      ],
    });

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockImplementation((_commands, extras) => {
      if (extras?.queryParams) {
        const current = queryParamSubject.value.keys.reduce<Record<string, string>>((acc, key) => {
          const val = queryParamSubject.value.get(key);
          if (val !== null) {
            acc[key] = val;
          }
          return acc;
        }, {});
        for (const [k, v] of Object.entries(extras.queryParams)) {
          if (v === null || v === undefined || v === '') {
            delete current[k];
          } else {
            current[k] = String(v);
          }
        }
        queryParamSubject.next(convertToParamMap(current));
      }
      return Promise.resolve(true);
    });

    const fixture = TestBed.createComponent(AccountManagementComponent);
    fixture.detectChanges();

    return {
      fixture,
      getUserWalletSpy,
      getUserTransactionsSpy,
      upgradeSpy,
      blockSpy,
      provisionSpy,
      toastSpy,
    };
  }

  it('loads user wallet and ledger from ?userId= and retries on error', () => {
    let shouldFail = true;
    const { fixture, getUserWalletSpy, getUserTransactionsSpy } = setup({
      initialParams: { userId: '22222222-2222-2222-2222-222222222222' },
      getUserWallet: () =>
        shouldFail ? throwError(() => new ApiError(404, 'Account not found')) : of(buildWallet()),
    });

    expect(fixture.nativeElement.textContent).toContain('Account not found');
    shouldFail = false;

    const retryBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    fixture.detectChanges();

    expect(getUserWalletSpy).toHaveBeenCalledTimes(2);
    expect(getUserTransactionsSpy).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('980.25');
    expect(fixture.nativeElement.textContent).toContain('PAY-100');
  });

  it('executes upgrade verification and block actions via ConfirmReasonDialog', () => {
    const { fixture, upgradeSpy, blockSpy, toastSpy } = setup({
      initialParams: { userId: '22222222-2222-2222-2222-222222222222' },
    });

    const upgradeBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Upgrade to VERIFIED'));
    upgradeBtn?.click();
    fixture.detectChanges();

    const reasonInput = fixture.nativeElement.querySelector(
      '#audit-reason-input',
    ) as HTMLTextAreaElement;
    reasonInput.value = 'KYC national ID verified';
    reasonInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const confirmBtn = fixture.nativeElement.querySelector(
      'dialog button[type="submit"]',
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    expect(upgradeSpy).toHaveBeenCalledWith(
      '22222222-2222-2222-2222-222222222222',
      'KYC national ID verified',
    );
    expect(toastSpy.success).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('VERIFIED');

    const blockBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Block Account'));
    blockBtn?.click();
    fixture.detectChanges();

    const blockReasonInput = fixture.nativeElement.querySelector(
      '#audit-reason-input',
    ) as HTMLTextAreaElement;
    blockReasonInput.value = 'Suspicious velocity pattern';
    blockReasonInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const blockConfirmBtn = fixture.nativeElement.querySelector(
      'dialog button[type="submit"]',
    ) as HTMLButtonElement;
    blockConfirmBtn.click();
    fixture.detectChanges();

    expect(blockSpy).toHaveBeenCalledWith(
      '22222222-2222-2222-2222-222222222222',
      'Suspicious velocity pattern',
    );
    expect(fixture.nativeElement.textContent).toContain('BLOCKED');
  });

  it('hides Block Account and Unblock Account buttons for ADMIN users', () => {
    const { fixture } = setup({
      role: 'ADMIN',
      initialParams: { userId: '22222222-2222-2222-2222-222222222222' },
    });

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Upgrade to VERIFIED');
    expect(text).not.toContain('Activate');
    expect(text).toContain('Deactivate');
    expect(text).not.toContain('Block Account');
    expect(text).not.toContain('Unblock Account');
  });

  it('allows ADMIN to provision a new SUPPORT account via ?modal=provision', () => {
    const { fixture, provisionSpy, toastSpy } = setup({
      role: 'ADMIN',
      initialParams: { modal: 'provision' },
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();

    const setInput = (selector: string, value: string) => {
      const el = dialog.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
      el.value = value;
      el.dispatchEvent(new Event('input'));
    };

    setInput('#prov-first-name', 'Sara');
    setInput('#prov-last-name', 'Support');
    setInput('#prov-email', 'sara@ledgerlock.dev');
    setInput('#prov-phone', '+201001112233');
    setInput('#prov-password', 'StrongPass!2026');
    setInput('#prov-confirm-password', 'StrongPass!2026');
    setInput('#prov-reason', 'Onboarded support analyst');
    fixture.detectChanges();

    expect(dialog.querySelector('ul[aria-label="Password requirements"]')).toBeTruthy();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();

    expect(provisionSpy).toHaveBeenCalledWith({
      fullName: 'Sara Support',
      email: 'sara@ledgerlock.dev',
      phoneNumber: '+201001112233',
      password: 'StrongPass!2026',
      role: 'SUPPORT',
      reason: 'Onboarded support analyst',
    });
    expect(toastSpy.success).toHaveBeenCalled();
  });

  it('filters, paginates, and resets the user directory', () => {
    const { fixture } = setup({ role: 'SUPPORT' });

    fixture.componentInstance['directoryFilterForm'].setValue({
      query: 'alice',
      role: 'CUSTOMER',
    });
    fixture.componentInstance['searchDirectory']();
    fixture.componentInstance['goToDirectoryPage'](1);
    fixture.componentInstance['resetDirectoryFilters']();
    fixture.componentInstance['selectDirectoryAccount']({
      id: 'user-dir-1',
      role: 'CUSTOMER',
      verificationLevel: 'BASIC',
      active: true,
      manuallyBlocked: false,
      velocityBlockedUntil: null,
      fullName: 'Alice',
      email: 'alice@example.com',
      phoneNumber: '+201000000000',
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['inspectedUserId']()).toBe('user-dir-1');
  });

  it('returns to account directory when Back to directory is clicked', () => {
    const { fixture } = setup({
      role: 'SUPPORT',
      initialParams: { userId: '22222222-2222-2222-2222-222222222222' },
    });

    const backBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Back to directory'));
    expect(backBtn).toBeTruthy();

    backBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['inspectedUserId']()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Search Accounts');
  });

  it('debounces live directory search and copies user UUID', async () => {
    vi.useFakeTimers();
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });

    const { fixture } = setup({ role: 'SUPPORT' });

    const dirInput = fixture.nativeElement.querySelector('#dir-query') as HTMLInputElement;
    dirInput.value = 'nadia';
    dirInput.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(350);
    fixture.detectChanges();

    fixture.componentInstance['copyUserId']('11111111-1111-1111-1111-111111111111');
    await Promise.resolve();
    expect(writeTextSpy).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111');

    vi.useRealTimers();
  });
});
