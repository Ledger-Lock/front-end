import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import {
  AccountDetails,
  ApiError,
  LedgerEntryResponse,
  WalletResponse,
  WalletTransactionsResponse,
} from '@ledger-lock/core/models';
import {
  AuthService,
  IdempotencyService,
  ToastService,
  WalletApiService,
} from '@ledger-lock/core/services';
import { WalletComponent } from './wallet.component';

function buildUser(overrides: Partial<AccountDetails> = {}): AccountDetails {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    role: 'CUSTOMER',
    verificationLevel: 'VERIFIED',
    active: true,
    manuallyBlocked: false,
    velocityBlockedUntil: null,
    fullName: 'Nadia Hassan',
    email: 'nadia@ledgerlock.app',
    phoneNumber: '+201001234567',
    ...overrides,
  };
}

function buildWallet(overrides: Partial<WalletResponse> = {}): WalletResponse {
  return {
    walletId: 'wallet-001',
    currency: 'EGP',
    availableBalance: 1250.5,
    heldBalance: 150,
    ...overrides,
  };
}

function buildLedgerResponse(
  overrides: Partial<WalletTransactionsResponse> = {},
): WalletTransactionsResponse {
  return {
    items: [
      {
        id: 'le-1',
        type: 'TOP_UP',
        amount: 500,
        paymentReference: 'TOPUP-REF-001',
        reason: 'Card top-up',
        availableAfter: 1250.5,
        heldAfter: 150,
        createdAt: '2026-12-18T08:00:00Z',
      },
    ],
    page: 0,
    size: 10,
    totalElements: 1,
    totalPages: 1,
    ...overrides,
  };
}

describe('WalletComponent', () => {
  function setup(
    options: {
      user?: AccountDetails;
      initialParams?: Record<string, string>;
      getMyWallet?: () => ReturnType<WalletApiService['getMyWallet']>;
      getMyTransactions?: (
        ...args: Parameters<WalletApiService['getMyTransactions']>
      ) => ReturnType<WalletApiService['getMyTransactions']>;
      topUp?: (
        ...args: Parameters<WalletApiService['topUp']>
      ) => ReturnType<WalletApiService['topUp']>;
    } = {},
  ) {
    const userSignal = signal<AccountDetails | null>(options.user ?? buildUser());
    const isBlockedSignal = signal<boolean>(
      Boolean(options.user?.manuallyBlocked || options.user?.velocityBlockedUntil),
    );
    const queryParamSubject = new BehaviorSubject(convertToParamMap(options.initialParams ?? {}));

    const getMyWalletSpy = vi.fn(options.getMyWallet ?? (() => of(buildWallet())));
    const getMyTransactionsSpy = vi.fn(
      options.getMyTransactions ?? (() => of(buildLedgerResponse())),
    );
    const searchCustomersSpy = vi.fn(() =>
      of([
        {
          id: '22222222-2222-2222-2222-222222222222',
          fullName: 'Omar Ali',
          email: 'omar@ledgerlock.app',
          phoneNumber: '+201099887766',
          verificationLevel: 'VERIFIED' as const,
          active: true,
        },
      ]),
    );
    const topUpSpy = vi.fn(
      options.topUp ??
        (() =>
          of({
            id: 'le-new',
            type: 'TOP_UP',
            amount: 250,
            paymentReference: 'TOPUP-NEW',
            reason: 'Simulated card top-up',
            availableAfter: 1500.5,
            heldAfter: 150,
            createdAt: '2026-12-18T09:00:00Z',
          } satisfies LedgerEntryResponse)),
    );

    const toastSpy = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [WalletComponent],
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
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            userRole: () => userSignal()?.role ?? null,
            isBlocked: isBlockedSignal.asReadonly(),
          },
        },
        {
          provide: WalletApiService,
          useValue: {
            getMyWallet: getMyWalletSpy,
            getMyTransactions: getMyTransactionsSpy,
            topUp: topUpSpy,
            searchCustomers: searchCustomersSpy,
          },
        },
        {
          provide: IdempotencyService,
          useValue: {
            generateKey: (prefix = 'll') => `${prefix}-test-key-123`,
          },
        },
        {
          provide: ToastService,
          useValue: toastSpy,
        },
      ],
    });

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockImplementation((_commands, extras) => {
      if (extras?.queryParams) {
        const current = {
          ...queryParamSubject.value.keys.reduce<Record<string, string>>((acc, key) => {
            const val = queryParamSubject.value.get(key);
            if (val !== null) {
              acc[key] = val;
            }
            return acc;
          }, {}),
        };
        for (const [k, v] of Object.entries(extras.queryParams)) {
          if (v === null || v === undefined || v === '') {
            delete current[k];
          } else {
            current[k] = String(v);
          }
        }
        const nextMap = convertToParamMap(current);
        queryParamSubject.next(nextMap);
      }
      return Promise.resolve(true);
    });

    const fixture = TestBed.createComponent(WalletComponent);
    fixture.detectChanges();

    return {
      fixture,
      getMyWalletSpy,
      getMyTransactionsSpy,
      topUpSpy,
      toastSpy,
      navigateSpy,
      queryParamSubject,
    };
  }

  it('loads wallet balances and paginated ledger entries on init', () => {
    const { fixture, getMyWalletSpy, getMyTransactionsSpy } = setup();
    const text = fixture.nativeElement.textContent as string;

    expect(getMyWalletSpy).toHaveBeenCalledTimes(1);
    expect(getMyTransactionsSpy).toHaveBeenCalledWith({
      page: 0,
      size: 10,
      type: '',
      sort: 'desc',
    });
    expect(text).toContain('1,250.50');
    expect(text).toContain('150.00');
    expect(text).toContain('EGP 30,000.00');
    expect(text).toContain('TOPUP-REF-001');
  });

  it('shows error banners and retries when wallet or ledger fetch fails', () => {
    let failWallet = true;
    let failLedger = true;
    const { fixture, getMyWalletSpy, getMyTransactionsSpy } = setup({
      getMyWallet: () =>
        failWallet ? throwError(() => new ApiError(503, 'Wallet unavailable')) : of(buildWallet()),
      getMyTransactions: () =>
        failLedger
          ? throwError(() => new ApiError(503, 'Ledger unavailable'))
          : of(buildLedgerResponse()),
    });

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Wallet unavailable');
    expect(text).toContain('Ledger unavailable');

    failWallet = false;
    failLedger = false;

    const retryButtons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).filter((btn) => btn.textContent?.includes('Retry'));

    expect(retryButtons.length).toBe(2);
    retryButtons[0].click();
    retryButtons[1].click();
    fixture.detectChanges();

    expect(getMyWalletSpy).toHaveBeenCalledTimes(2);
    expect(getMyTransactionsSpy).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('1,250.50');
    expect(fixture.nativeElement.textContent).toContain('TOPUP-REF-001');
  });

  it('syncs type filter, sort order, and page changes with router query params', () => {
    const { fixture, getMyTransactionsSpy, navigateSpy } = setup({
      getMyTransactions: (q) =>
        of(
          buildLedgerResponse({
            page: q?.page ?? 0,
            totalElements: 25,
            totalPages: 3,
          }),
        ),
    });

    const typeTrigger = fixture.nativeElement.querySelector(
      'button[aria-label="Filter by entry type"]',
    ) as HTMLButtonElement;
    typeTrigger.click();
    fixture.detectChanges();
    const topUpOption = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button[role="menuitemradio"]',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((btn) => btn.textContent?.includes('TOP UP'));
    topUpOption?.click();
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalled();
    expect(getMyTransactionsSpy).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      type: 'TOP_UP',
      sort: 'desc',
    });

    const sortTrigger = fixture.nativeElement.querySelector(
      'button[aria-label="Sort ledger entries"]',
    ) as HTMLButtonElement;
    sortTrigger.click();
    fixture.detectChanges();
    const oldestOption = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button[role="menuitemradio"]',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((btn) => btn.textContent?.includes('Oldest first'));
    oldestOption?.click();
    fixture.detectChanges();

    expect(getMyTransactionsSpy).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      type: 'TOP_UP',
      sort: 'asc',
    });

    const nextPageBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((btn) => btn.textContent?.includes('Next'));
    nextPageBtn?.click();
    fixture.detectChanges();

    expect(getMyTransactionsSpy).toHaveBeenLastCalledWith({
      page: 1,
      size: 10,
      type: 'TOP_UP',
      sort: 'asc',
    });
  });

  it('opens URL-driven top-up modal, disables submit in flight, and refreshes wallet & ledger', () => {
    const topUpSubject = new Subject<LedgerEntryResponse>();
    const { fixture, getMyWalletSpy, getMyTransactionsSpy, topUpSpy, toastSpy } = setup({
      initialParams: { modal: 'top-up' },
      topUp: () => topUpSubject.asObservable(),
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();

    // Opening modal alone should only have triggered 1 initial ledger load
    expect(getMyTransactionsSpy).toHaveBeenCalledTimes(1);

    const presetBtn = Array.from(
      dialog.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((btn) => btn.textContent?.includes('250'));
    presetBtn?.click();
    fixture.detectChanges();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(false);
    submitBtn.click();
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(true);
    expect(topUpSpy).toHaveBeenCalledWith({
      amount: 250,
      method: 'CARD_SIMULATED',
      idempotencyKey: 'topup-test-key-123',
      targetUserId: null,
    });

    topUpSubject.next({
      id: 'le-2',
      type: 'TOP_UP',
      amount: 250,
      paymentReference: 'TOPUP-250',
      reason: 'Card top-up',
      availableAfter: 1500.5,
      heldAfter: 150,
      createdAt: '2026-12-18T09:05:00Z',
    });
    topUpSubject.complete();
    fixture.detectChanges();

    expect(toastSpy.success).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
    expect(getMyWalletSpy).toHaveBeenCalledTimes(2);
    expect(getMyTransactionsSpy).toHaveBeenCalledTimes(2);
  });

  it('defaults to AGENT_CASH and uses customer picker for AGENT users', () => {
    vi.useFakeTimers();
    const { fixture, topUpSpy } = setup({
      user: buildUser({ role: 'AGENT' }),
      initialParams: { modal: 'top-up' },
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    const customerInput = dialog.querySelector(
      'input[aria-label="Search customer"]',
    ) as HTMLInputElement;
    expect(customerInput).toBeTruthy();

    customerInput.value = 'omar';
    customerInput.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    const optionBtn = dialog.querySelector(
      'ul[aria-label="Matching customers"] button',
    ) as HTMLButtonElement;
    expect(optionBtn).toBeTruthy();
    optionBtn.click();
    fixture.detectChanges();

    const amountInput = dialog.querySelector('input[formControlName="amount"]') as HTMLInputElement;
    amountInput.value = '500';
    amountInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();

    expect(topUpSpy).toHaveBeenCalledWith({
      amount: 500,
      method: 'AGENT_CASH',
      idempotencyKey: 'topup-test-key-123',
      targetUserId: '22222222-2222-2222-2222-222222222222',
    });
    vi.useRealTimers();
  });

  it('disables Top Up button when account is blocked and copies IDs to clipboard', async () => {
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });

    const { fixture, toastSpy } = setup({
      user: buildUser({ manuallyBlocked: true }),
    });

    const topUpBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((btn) => btn.textContent?.includes('Top Up'));
    expect(topUpBtn?.disabled).toBe(true);

    const copyWalletBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Copy wallet ID"]',
    ) as HTMLButtonElement;
    copyWalletBtn.click();
    await Promise.resolve();
    expect(writeTextSpy).toHaveBeenCalledWith('wallet-001');
    expect(toastSpy.info).toHaveBeenCalled();

    const copyRefBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Copy payment reference TOPUP-REF-001"]',
    ) as HTMLButtonElement;
    copyRefBtn.click();
    await Promise.resolve();
    expect(writeTextSpy).toHaveBeenCalledWith('TOPUP-REF-001');
  });

  it('pre-fills top-up amount from ?modal=top-up&amount= query param', () => {
    const { fixture } = setup({
      initialParams: { modal: 'top-up', amount: '155.50' },
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();
    const amountInput = dialog.querySelector('input[formControlName="amount"]') as HTMLInputElement;
    expect(amountInput.value).toBe('155.5');
  });

  it('debounces live ledger search and clears active filters', () => {
    vi.useFakeTimers();
    const { fixture, getMyTransactionsSpy } = setup();

    const searchInput = fixture.nativeElement.querySelector(
      'input[aria-label="Search ledger by reference or reason"]',
    ) as HTMLInputElement;
    searchInput.value = 'refund';
    searchInput.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(350);
    fixture.detectChanges();

    expect(getMyTransactionsSpy).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      type: '',
      query: 'refund',
      sort: 'desc',
    });

    fixture.componentInstance['clearFilters']();
    fixture.detectChanges();
    expect(getMyTransactionsSpy).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      type: '',
      sort: 'desc',
    });

    vi.useRealTimers();
  });
});
