import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import {
  AccountDetails,
  ApiError,
  BillerDto,
  PaymentInquiryResponse,
  PaymentView,
} from '@ledger-lock/core/models';
import {
  AuthService,
  CatalogApiService,
  IdempotencyService,
  PaymentApiService,
  ToastService,
  WalletApiService,
} from '@ledger-lock/core/services';
import { PayBillComponent } from './pay-bill.component';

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

function buildBillers(): BillerDto[] {
  return [
    {
      id: 'b-1',
      code: 'ELECTRO_CAIRO',
      name: 'Cairo Electricity',
      protocol: 'REST_JSON',
      active: true,
      services: [
        {
          code: 'PREPAID_RECHARGE',
          name: 'Prepaid Meter Recharge',
          minAmount: 10,
          maxAmount: 5000,
          active: true,
          fields: [
            {
              name: 'meterNumber',
              label: 'Meter Number',
              pattern: '^[0-9]{6,12}$',
              required: true,
            },
          ],
        },
      ],
    },
  ];
}

function buildQuote(): PaymentInquiryResponse {
  return {
    billerCode: 'ELECTRO_CAIRO',
    serviceCode: 'PREPAID_RECHARGE',
    billReference: 'BILL-9001',
    customerName: 'Nadia Hassan',
    billAmount: 200,
    serviceFee: 5,
    totalAmount: 205,
    currency: 'EGP',
  };
}

function buildPaymentView(): PaymentView {
  return {
    id: 'pay-1',
    paymentReference: 'PAY-REF-9001',
    idempotencyKey: 'pay-test-key-123',
    payerUserId: '11111111-1111-1111-1111-111111111111',
    initiatedByUserId: '11111111-1111-1111-1111-111111111111',
    billerCode: 'ELECTRO_CAIRO',
    serviceCategory: 'ELECTRICITY',
    customerIdentifier: '12345678',
    billAmount: 200,
    serviceFee: 5,
    totalAmount: 205,
    agentCommission: 0,
    status: 'COMPLETED',
    billerTransactionId: 'TXN-55',
    retryCount: 0,
    nextRetryAt: null,
    duplicate: false,
    rejectionCode: null,
    rejectionMessage: null,
    stateHistory: [],
    ledgerEntries: [],
  };
}

describe('PayBillComponent', () => {
  function setup(
    options: {
      user?: AccountDetails;
      initialParams?: Record<string, string>;
      listActiveBillers?: () => ReturnType<CatalogApiService['listActiveBillers']>;
      inquire?: (
        ...args: Parameters<PaymentApiService['inquire']>
      ) => ReturnType<PaymentApiService['inquire']>;
      executePayment?: (
        ...args: Parameters<PaymentApiService['executePayment']>
      ) => ReturnType<PaymentApiService['executePayment']>;
      availableBalance?: number;
    } = {},
  ) {
    const userSignal = signal<AccountDetails | null>(options.user ?? buildUser());
    const isBlockedSignal = signal<boolean>(
      Boolean(options.user?.manuallyBlocked || options.user?.velocityBlockedUntil),
    );
    const queryParamSubject = new BehaviorSubject(convertToParamMap(options.initialParams ?? {}));

    const listActiveBillersSpy = vi.fn(options.listActiveBillers ?? (() => of(buildBillers())));
    const inquireSpy = vi.fn(options.inquire ?? (() => of(buildQuote())));
    const executePaymentSpy = vi.fn(options.executePayment ?? (() => of(buildPaymentView())));
    const getMyWalletSpy = vi.fn(() =>
      of({
        walletId: 'w-1',
        currency: 'EGP',
        availableBalance: options.availableBalance ?? 1000,
        heldBalance: 0,
      }),
    );
    const toastSpy = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [PayBillComponent],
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
          provide: CatalogApiService,
          useValue: { listActiveBillers: listActiveBillersSpy },
        },
        {
          provide: PaymentApiService,
          useValue: { inquire: inquireSpy, executePayment: executePaymentSpy },
        },
        {
          provide: WalletApiService,
          useValue: {
            getMyWallet: getMyWalletSpy,
            searchCustomers: vi.fn(() => of([])),
          },
        },
        {
          provide: IdempotencyService,
          useValue: { generateKey: (prefix = 'll') => `${prefix}-test-key-123` },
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

    const fixture = TestBed.createComponent(PayBillComponent);
    fixture.detectChanges();

    return {
      fixture,
      listActiveBillersSpy,
      inquireSpy,
      executePaymentSpy,
      toastSpy,
      navigateSpy,
    };
  }

  it('loads active billers and renders dynamic service fields', () => {
    const { fixture, listActiveBillersSpy } = setup();
    expect(listActiveBillersSpy).toHaveBeenCalledTimes(1);

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    expect(meterInput).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Cairo Electricity');
  });

  it('shows error banner and retries when catalog fetch fails', () => {
    let shouldFail = true;
    const { fixture, listActiveBillersSpy } = setup({
      listActiveBillers: () =>
        shouldFail ? throwError(() => new ApiError(503, 'Catalog offline')) : of(buildBillers()),
    });

    expect(fixture.nativeElement.textContent).toContain('Catalog offline');
    shouldFail = false;

    const retryBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    fixture.detectChanges();

    expect(listActiveBillersSpy).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('#field-meterNumber')).toBeTruthy();
  });

  it('inquires bill quote and executes payment with idempotency key', () => {
    const paySubject = new Subject<PaymentView>();
    const { fixture, inquireSpy, executePaymentSpy, toastSpy, navigateSpy } = setup({
      executePayment: () => paySubject.asObservable(),
    });

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    meterInput.value = '12345678';
    meterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const inquireBtn = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(inquireBtn.disabled).toBe(false);
    inquireBtn.click();
    fixture.detectChanges();

    expect(inquireSpy).toHaveBeenCalledWith(
      {
        billerCode: 'ELECTRO_CAIRO',
        serviceCode: 'PREPAID_RECHARGE',
        fields: { meterNumber: '12345678' },
      },
      false,
    );

    expect(fixture.nativeElement.textContent).toContain('200.00');
    expect(fixture.nativeElement.textContent).toContain('5.00');
    expect(fixture.nativeElement.textContent).toContain('205.00');

    const payBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Pay Now')) as HTMLButtonElement;
    expect(payBtn).toBeTruthy();
    payBtn.click();
    fixture.detectChanges();

    expect(payBtn.disabled).toBe(true);
    expect(executePaymentSpy).toHaveBeenCalledWith(
      {
        idempotencyKey: 'pay-test-key-123',
        payerUserId: '11111111-1111-1111-1111-111111111111',
        billerCode: 'ELECTRO_CAIRO',
        serviceCategory: 'ELECTRICITY',
        billAmount: 200,
        customerIdentifier: 'BILL-9001',
        fields: { meterNumber: '12345678' },
      },
      'pay-test-key-123',
    );

    paySubject.next(buildPaymentView());
    paySubject.complete();
    fixture.detectChanges();

    expect(toastSpy.success).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/payments/lookup'], {
      queryParams: { ref: 'PAY-REF-9001' },
    });
  });

  it('disables inquiry and payment actions when account is blocked', () => {
    const { fixture } = setup({
      user: buildUser({ manuallyBlocked: true }),
    });

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    meterInput.value = '12345678';
    meterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const inquireBtn = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(inquireBtn.disabled).toBe(true);
  });

  it('renders read-only WATER category badge when selecting AquaCo water biller', () => {
    const { fixture } = setup({
      listActiveBillers: () =>
        of([
          {
            id: 'b-aqua',
            code: 'AQUACO',
            name: 'AquaCo',
            protocol: 'SOAP_XML',
            active: true,
            services: [
              {
                code: 'WATER_BILL',
                name: 'Water bill',
                minAmount: 5,
                maxAmount: 10000,
                active: true,
                fields: [{ name: 'customerNumber', label: 'Customer number', required: true }],
              },
            ],
          },
        ]),
    });

    expect(
      fixture.nativeElement.querySelector('button[aria-label="Select service category"]'),
    ).toBeNull();

    const categoryBadge = fixture.nativeElement.querySelector(
      '[data-testid="service-category-badge"]',
    ) as HTMLElement;
    expect(categoryBadge.textContent).toContain('Water');
  });

  it('shows proactive insufficient balance warning and top-up link when quote exceeds available balance', () => {
    const { fixture } = setup({ availableBalance: 50 });

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    meterInput.value = '12345678';
    meterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const inquireBtn = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    inquireBtn.click();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Insufficient available balance');
    expect(text).toContain('Top Up EGP 155.00');

    const payBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Pay Now')) as HTMLButtonElement;
    expect(payBtn.disabled).toBe(true);
  });

  it('shows friendly rejection message and top-up CTA when executePayment returns 422 INSUFFICIENT_FUNDS', () => {
    const { fixture } = setup({
      availableBalance: 500,
      executePayment: () =>
        throwError(
          () =>
            new ApiError(
              422,
              'Your available wallet balance is too low to cover this payment and its service fee.',
              { errorCode: 'INSUFFICIENT_FUNDS' },
            ),
        ),
    });

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    meterInput.value = '12345678';
    meterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const payBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Pay Now')) as HTMLButtonElement;
    payBtn.click();
    fixture.detectChanges();

    const alertText = fixture.nativeElement.querySelector('[role="alert"]')?.textContent ?? '';
    expect(alertText).toContain('too low');
    expect(fixture.nativeElement.textContent).toContain('Top Up Wallet');
  });

  it('requires agent to select a customer via customer picker before paying', () => {
    const { fixture } = setup({
      user: buildUser({ role: 'AGENT' }),
    });

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    meterInput.value = '12345678';
    meterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('input[aria-label="Search customer"]')).toBeTruthy();

    const payBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Pay Now')) as HTMLButtonElement;
    expect(payBtn.disabled).toBe(true);
  });

  it('filters billers by category pill and handles 200 REJECTED payment replay', () => {
    const { fixture } = setup({
      availableBalance: 500,
      executePayment: () =>
        of({
          ...buildPaymentView(),
          status: 'REJECTED',
          rejectionCode: 'DAILY_LIMIT_EXCEEDED',
          rejectionMessage: 'Daily limit reached',
        }),
    });

    fixture.componentInstance['selectCategoryFilter']('ELECTRICITY');
    fixture.detectChanges();
    expect(fixture.componentInstance['filteredBillers']().length).toBe(1);

    const meterInput = fixture.nativeElement.querySelector(
      '#field-meterNumber',
    ) as HTMLInputElement;
    meterInput.value = '12345678';
    meterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const payBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Pay Now')) as HTMLButtonElement;
    payBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Daily limit reached');
  });
});
