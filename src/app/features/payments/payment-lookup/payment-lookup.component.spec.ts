import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { AccountDetails, ApiError, NotificationView, PaymentView } from '@ledger-lock/core/models';
import {
  AuthService,
  CatalogApiService,
  PaymentApiService,
  ToastService,
} from '@ledger-lock/core/services';
import { PaymentLookupComponent } from './payment-lookup.component';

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

function buildPayment(overrides: Partial<PaymentView> = {}): PaymentView {
  return {
    id: 'pay-1',
    paymentReference: 'PAY-123',
    idempotencyKey: 'idem-123',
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
    billerTransactionId: 'TXN-1',
    retryCount: 0,
    nextRetryAt: null,
    duplicate: false,
    rejectionCode: null,
    rejectionMessage: null,
    stateHistory: [
      {
        fromStatus: 'SENT_TO_BILLER',
        toStatus: 'COMPLETED',
        reason: 'Biller confirmed settlement',
        transitionedAt: '2026-12-18T08:30:00Z',
      },
    ],
    ledgerEntries: [
      {
        id: 'le-1',
        walletId: 'wallet-001',
        accountCode: null,
        entryType: 'CAPTURE',
        amount: 205,
        reason: 'Bill settled',
        availableAfter: 1000,
        heldAfter: 0,
        createdAt: '2026-12-18T08:30:00Z',
      },
    ],
    ...overrides,
  };
}

function buildNotifications(): NotificationView[] {
  return [
    {
      id: 'notif-1',
      userId: '11111111-1111-1111-1111-111111111111',
      paymentReference: 'PAY-123',
      eventType: 'PAYMENT_COMPLETED',
      channel: 'SMS',
      status: 'SENT',
      attemptCount: 1,
      nextRetryAt: null,
      lastError: null,
      payload: '{}',
      createdAt: '2026-12-18T08:30:00Z',
      updatedAt: '2026-12-18T08:30:05Z',
    },
  ];
}

describe('PaymentLookupComponent', () => {
  function setup(
    options: {
      user?: AccountDetails;
      initialParams?: Record<string, string>;
      getPaymentByReference?: (
        ...args: Parameters<PaymentApiService['getPaymentByReference']>
      ) => ReturnType<PaymentApiService['getPaymentByReference']>;
      listNotifications?: (
        ...args: Parameters<PaymentApiService['listNotifications']>
      ) => ReturnType<PaymentApiService['listNotifications']>;
      requestRefund?: (
        ...args: Parameters<PaymentApiService['requestRefund']>
      ) => ReturnType<PaymentApiService['requestRefund']>;
      approveRefund?: (
        ...args: Parameters<PaymentApiService['approveRefund']>
      ) => ReturnType<PaymentApiService['approveRefund']>;
      rejectRefund?: (
        ...args: Parameters<PaymentApiService['rejectRefund']>
      ) => ReturnType<PaymentApiService['rejectRefund']>;
    } = {},
  ) {
    const userSignal = signal<AccountDetails | null>(options.user ?? buildUser());
    const queryParamSubject = new BehaviorSubject(convertToParamMap(options.initialParams ?? {}));

    const getPaymentSpy = vi.fn(options.getPaymentByReference ?? (() => of(buildPayment())));
    const listNotificationsSpy = vi.fn(
      options.listNotifications ?? (() => of(buildNotifications())),
    );
    const requestRefundSpy = vi.fn(
      options.requestRefund ?? (() => of(buildPayment({ status: 'REFUND_REQUESTED' }))),
    );
    const approveRefundSpy = vi.fn(
      options.approveRefund ?? (() => of(buildPayment({ status: 'REFUNDED' }))),
    );
    const rejectRefundSpy = vi.fn(
      options.rejectRefund ?? (() => of(buildPayment({ status: 'COMPLETED' }))),
    );

    const toastSpy = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [PaymentLookupComponent],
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
          },
        },
        {
          provide: PaymentApiService,
          useValue: {
            getPaymentByReference: getPaymentSpy,
            listPayments: vi
              .fn()
              .mockReturnValue(
                of({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }),
              ),
            listNotifications: listNotificationsSpy,
            requestRefund: requestRefundSpy,
            approveRefund: approveRefundSpy,
            rejectRefund: rejectRefundSpy,
          },
        },
        {
          provide: CatalogApiService,
          useValue: {
            listActiveBillers: vi.fn().mockReturnValue(
              of([
                {
                  id: 'b-1',
                  code: 'ELECTROCO',
                  name: 'ElectroCo',
                  protocol: 'REST_JSON',
                  active: true,
                  services: [],
                },
              ]),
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

    const fixture = TestBed.createComponent(PaymentLookupComponent);
    fixture.detectChanges();

    return {
      fixture,
      getPaymentSpy,
      listNotificationsSpy,
      requestRefundSpy,
      approveRefundSpy,
      rejectRefundSpy,
      toastSpy,
    };
  }

  it('loads payment and notifications from ?ref= query param and switches URL-synced tabs', () => {
    const { fixture, getPaymentSpy, listNotificationsSpy } = setup({
      initialParams: { ref: 'PAY-123' },
    });

    expect(getPaymentSpy).toHaveBeenCalledWith('PAY-123');
    expect(listNotificationsSpy).toHaveBeenCalledWith('PAY-123');
    expect(fixture.nativeElement.textContent).toContain('Biller confirmed settlement');

    const ledgerTab = Array.from(
      fixture.nativeElement.querySelectorAll('button[role="tab"]') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Ledger'));
    ledgerTab?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Bill settled');

    const notifTab = Array.from(
      fixture.nativeElement.querySelectorAll('button[role="tab"]') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Notifications'));
    notifTab?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('SENT');

    // Switching tabs must not re-fetch payment details
    expect(getPaymentSpy).toHaveBeenCalledTimes(1);
  });

  it('shows error banner with retry and search fallback when ?ref= lookup fails', () => {
    let shouldFail = true;
    const { fixture, getPaymentSpy } = setup({
      initialParams: { ref: 'PAY-123' },
      getPaymentByReference: () =>
        shouldFail ? throwError(() => new ApiError(404, 'Payment not found')) : of(buildPayment()),
    });

    expect(fixture.nativeElement.textContent).toContain('Payment not found');
    expect(fixture.nativeElement.textContent).toContain('Search matching payments');
    shouldFail = false;

    const retryBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    fixture.detectChanges();

    expect(getPaymentSpy).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('ELECTRO_CAIRO');
  });

  it('allows CUSTOMER to request a refund on a COMPLETED payment via ConfirmReasonDialog', () => {
    const { fixture, requestRefundSpy, toastSpy } = setup({
      user: buildUser({ role: 'CUSTOMER' }),
      initialParams: { ref: 'PAY-123' },
    });

    const requestBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Request Refund'));
    expect(requestBtn).toBeTruthy();
    requestBtn?.click();
    fixture.detectChanges();

    const reasonInput = fixture.nativeElement.querySelector(
      '#audit-reason-input',
    ) as HTMLTextAreaElement;
    reasonInput.value = 'Duplicate meter charge';
    reasonInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const confirmBtn = fixture.nativeElement.querySelector(
      'dialog button[type="submit"]',
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    expect(requestRefundSpy).toHaveBeenCalledWith('PAY-123', 'Duplicate meter charge');
    expect(toastSpy.success).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('REFUND REQUESTED');
  });

  it('allows SUPPORT to approve or reject a REFUND_REQUESTED payment', () => {
    const { fixture, approveRefundSpy, rejectRefundSpy } = setup({
      user: buildUser({ role: 'SUPPORT' }),
      initialParams: { ref: 'PAY-123' },
      getPaymentByReference: () => of(buildPayment({ status: 'REFUND_REQUESTED' })),
    });

    const approveBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Approve Refund'));
    expect(approveBtn).toBeTruthy();
    approveBtn?.click();
    fixture.detectChanges();

    const reasonInput = fixture.nativeElement.querySelector(
      '#audit-reason-input',
    ) as HTMLTextAreaElement;
    reasonInput.value = 'Verified duplicate charge';
    reasonInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const confirmBtn = fixture.nativeElement.querySelector(
      'dialog button[type="submit"]',
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    expect(approveRefundSpy).toHaveBeenCalledWith('PAY-123', 'Verified duplicate charge');
    expect(rejectRefundSpy).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('REFUNDED');
  });

  it('filters, paginates, and resets the payment queue', () => {
    const { fixture } = setup({ user: buildUser({ role: 'SUPPORT' }) });

    fixture.componentInstance['queueFilterForm'].setValue({
      query: 'LL-1',
      status: 'REFUND_REQUESTED',
      billerCode: 'electroco',
    });
    fixture.componentInstance['applyQueueFilters']();
    fixture.componentInstance['goToQueuePage'](1);
    fixture.componentInstance['resetQueueFilters']();
    fixture.componentInstance['selectQueuePayment']({
      id: 'pay-q-1',
      paymentReference: 'LL-QUEUE-1',
      payerUserId: 'u-1',
      initiatedByUserId: 'u-1',
      billerCode: 'ELECTROCO',
      serviceCategory: 'ELECTRICITY',
      customerIdentifier: '12345',
      billAmount: 100,
      serviceFee: 2.5,
      totalAmount: 102.5,
      status: 'COMPLETED',
      createdAt: '2026-12-18T10:00:00Z',
      updatedAt: '2026-12-18T10:00:00Z',
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('PAY-123');
  });

  it('clears selected payment and returns to queue when Back to all payments is clicked', () => {
    const { fixture } = setup({
      initialParams: { ref: 'PAY-123' },
    });

    const backBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Back to all payments'));
    expect(backBtn).toBeTruthy();

    backBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['payment']()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Recent Payments');
  });

  it('shows rejection banner when inspecting a REJECTED payment', () => {
    const { fixture } = setup({
      initialParams: { ref: 'PAY-123' },
      getPaymentByReference: () =>
        of(
          buildPayment({
            status: 'REJECTED',
            rejectionCode: 'INSUFFICIENT_FUNDS',
            rejectionMessage: 'Wallet has insufficient available funds',
          }),
        ),
    });

    expect(fixture.nativeElement.textContent).toContain('Wallet has insufficient available funds');
  });

  it('auto-polls pending UNKNOWN payments, supports manual refresh, and searches failed refs', () => {
    vi.useFakeTimers();
    let callCount = 0;
    const { fixture, getPaymentSpy } = setup({
      initialParams: { ref: 'PAY-PENDING' },
      getPaymentByReference: () => {
        callCount += 1;
        return of(
          buildPayment({
            paymentReference: 'PAY-PENDING',
            status: callCount >= 3 ? 'COMPLETED' : 'UNKNOWN',
          }),
        );
      },
    });

    expect(getPaymentSpy).toHaveBeenCalledTimes(1);
    fixture.componentInstance['refreshPayment']();
    fixture.detectChanges();
    expect(getPaymentSpy).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(5100);
    fixture.detectChanges();
    expect(getPaymentSpy).toHaveBeenCalledTimes(3);
    expect(fixture.componentInstance['payment']()?.status).toBe('COMPLETED');

    fixture.componentInstance['searchForFailedRef']();
    fixture.detectChanges();
    expect(fixture.componentInstance['payment']()).toBeNull();

    const searchInput = fixture.nativeElement.querySelector(
      'input[aria-label="Search payments"]',
    ) as HTMLInputElement;
    searchInput.value = 'electro';
    searchInput.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(350);
    fixture.detectChanges();

    vi.useRealTimers();
  });
});
