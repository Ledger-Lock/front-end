import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import {
  Observable,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  forkJoin,
  interval,
  of,
  switchMap,
  takeUntil,
} from 'rxjs';
import {
  BillerDto,
  NotificationView,
  PagedPaymentsResponse,
  PaymentStatus,
  PaymentSummary,
  PaymentView,
  normalizeHttpError,
} from '../../../core/models';
import {
  AuthService,
  CatalogApiService,
  PaymentApiService,
  ToastService,
} from '../../../core/services';
import { ConfirmReasonDialogComponent } from '../../../shared/components/confirm-reason-dialog/confirm-reason-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../../shared/pipes/egp-currency.pipe';
import { ShortIdPipe, formatCategoryLabel } from '../../../shared/pipes/short-id.pipe';

type DetailTab = 'history' | 'ledger' | 'notifications';
type RefundModalMode = 'refund-request' | 'refund-approve' | 'refund-reject';

interface DialogMeta {
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
}

const PAYMENT_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: '', label: 'All statuses' },
  { value: 'REFUND_REQUESTED', label: 'Refund Requested' },
  { value: 'UNKNOWN', label: 'Unknown (Pending Re-query)' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'SENT_TO_BILLER', label: 'Sent to Biller' },
  { value: 'FUNDS_HELD', label: 'Funds Held' },
  { value: 'INITIATED', label: 'Initiated' },
];

const DIALOG_META: Record<RefundModalMode, DialogMeta> = {
  'refund-request': {
    title: 'Request payment refund',
    description: 'Provide a clear reason for requesting a refund on this completed payment.',
    confirmLabel: 'Submit Request',
    destructive: false,
  },
  'refund-approve': {
    title: 'Approve refund request',
    description:
      'Approving credits the payer wallet and reverses any applicable fees or commissions.',
    confirmLabel: 'Approve Refund',
    destructive: false,
  },
  'refund-reject': {
    title: 'Reject refund request',
    description: 'Rejecting restores the payment to COMPLETED status and notifies the customer.',
    confirmLabel: 'Reject Refund',
    destructive: true,
  },
};

@Component({
  selector: 'll-payment-lookup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    ConfirmReasonDialogComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
  ],
  templateUrl: './payment-lookup.component.html',
})
export class PaymentLookupComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly catalogApi = inject(CatalogApiService, { optional: true });
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authService = inject(AuthService);

  protected readonly statusOptions = PAYMENT_STATUS_OPTIONS;
  protected readonly formatCategory = formatCategoryLabel;
  protected readonly billers = signal<BillerDto[]>([]);
  protected readonly billerFilterOptions = computed<readonly SelectOption[]>(() => [
    { value: '', label: 'All billers' },
    ...this.billers().map((b) => ({ value: b.code, label: b.name, description: b.code })),
  ]);
  protected readonly isCustomerOrAgent = computed(() => {
    const role = this.authService.userRole();
    return role === 'CUSTOMER' || role === 'AGENT';
  });

  protected readonly queueFilterForm = this.fb.nonNullable.group({
    query: [''],
    status: ['' as PaymentStatus | ''],
    billerCode: [''],
  });

  protected readonly queue = signal<PagedPaymentsResponse | null>(null);
  protected readonly queueLoading = signal(false);
  protected readonly queueError = signal<string | null>(null);
  protected readonly queuePage = signal(0);

  protected readonly payment = signal<PaymentView | null>(null);
  protected readonly notifications = signal<NotificationView[]>([]);
  protected readonly loading = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly activeTab = signal<DetailTab>('history');
  protected readonly activeModal = signal<RefundModalMode | null>(null);
  protected readonly refundSubmitting = signal(false);

  protected readonly isPendingStatus = computed(() => {
    const status = this.payment()?.status;
    return status === 'UNKNOWN' || status === 'SENT_TO_BILLER' || status === 'FUNDS_HELD';
  });

  protected readonly failureReason = computed(() => {
    const p = this.payment();
    if (!p || (p.status !== 'REJECTED' && p.status !== 'FAILED')) {
      return null;
    }
    if (p.rejectionMessage) {
      return p.rejectionMessage;
    }
    const last = p.stateHistory[p.stateHistory.length - 1];
    return last?.reason ?? 'Payment could not be completed.';
  });

  protected readonly dialogMeta = computed(() => {
    const mode = this.activeModal();
    return mode ? DIALOG_META[mode] : null;
  });

  private lastLoadedRef = '';
  private lastQueueKey = '';
  private readonly stopPolling$ = new Subject<void>();

  ngOnInit(): void {
    if (this.catalogApi) {
      this.catalogApi
        .listActiveBillers()
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          catchError(() => of([] as BillerDto[])),
        )
        .subscribe((list) => this.billers.set(list));
    }

    this.queueFilterForm.controls.query.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((rawQuery) => {
        if (this.lastLoadedRef) {
          return;
        }
        const trimmed = rawQuery.trim();
        const currentQ = (this.route.snapshot.queryParamMap.get('q') ?? '').trim();
        if (trimmed === currentQ) {
          return;
        }
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { q: trimmed || null, qPage: null },
          queryParamsHandling: 'merge',
        });
      });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  searchForFailedRef(): void {
    const ref = this.lastLoadedRef;
    this.stopPolling$.next();
    this.lastLoadedRef = '';
    this.payment.set(null);
    this.notifications.set([]);
    this.error.set(null);
    this.queueFilterForm.controls.query.setValue(ref, { emitEvent: false });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ref: null, tab: null, modal: null, q: ref || null, qPage: null },
      queryParamsHandling: 'merge',
    });
  }

  applyQueueFilters(): void {
    const raw = this.queueFilterForm.getRawValue();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: raw.query.trim() || null,
        status: raw.status || null,
        billerCode: raw.billerCode.trim().toUpperCase() || null,
        qPage: null,
      },
      queryParamsHandling: 'merge',
    });
  }

  resetQueueFilters(): void {
    this.queueFilterForm.reset({ query: '', status: '', billerCode: '' });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: null, status: null, billerCode: null, qPage: null },
      queryParamsHandling: 'merge',
    });
  }

  selectQueuePayment(summary: PaymentSummary): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ref: summary.paymentReference },
      queryParamsHandling: 'merge',
    });
  }

  goToQueuePage(page: number): void {
    if (page < 0) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { qPage: page === 0 ? null : page },
      queryParamsHandling: 'merge',
    });
  }

  retry(): void {
    if (this.lastLoadedRef) {
      this.loadPayment(this.lastLoadedRef);
    }
  }

  refreshPayment(): void {
    const ref = this.payment()?.paymentReference ?? this.lastLoadedRef;
    if (!ref || this.refreshing()) {
      return;
    }
    this.refreshing.set(true);
    forkJoin({
      payment: this.paymentApi.getPaymentByReference(ref),
      notifications: this.paymentApi.listNotifications(ref).pipe(catchError(() => of([]))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.refreshing.set(false)),
      )
      .subscribe({
        next: ({ payment, notifications }) => {
          this.payment.set(payment);
          this.notifications.set(notifications);
          if (!this.isPendingStatus()) {
            this.stopPolling$.next();
          }
        },
        error: (err: unknown) =>
          this.toastService.error('Refresh failed', normalizeHttpError(err).message),
      });
  }

  clearSelection(): void {
    this.stopPolling$.next();
    this.lastLoadedRef = '';
    this.payment.set(null);
    this.notifications.set([]);
    this.error.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ref: null, tab: null, modal: null },
      queryParamsHandling: 'merge',
    });
  }

  selectTab(tab: DetailTab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'history' ? null : tab },
      queryParamsHandling: 'merge',
    });
  }

  openModal(mode: RefundModalMode): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: mode },
      queryParamsHandling: 'merge',
    });
  }

  closeModal(): void {
    if (this.refundSubmitting()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: null },
      queryParamsHandling: 'merge',
    });
  }

  canRequestRefund(p: PaymentView): boolean {
    const role = this.authService.userRole();
    return p.status === 'COMPLETED' && (role === 'CUSTOMER' || role === 'AGENT');
  }

  canReviewRefund(p: PaymentView): boolean {
    const role = this.authService.userRole();
    return p.status === 'REFUND_REQUESTED' && (role === 'SUPPORT' || role === 'ADMIN');
  }

  submitRefundAction(reason: string): void {
    const p = this.payment();
    const mode = this.activeModal();
    if (!p || !mode || this.refundSubmitting()) {
      return;
    }

    this.refundSubmitting.set(true);
    const request$ = this.buildRefundObservable(mode, p.paymentReference, reason);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.refundSubmitting.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.payment.set(updated);
          this.toastService.success('Payment updated', `Status is now ${updated.status}`);
          this.refundSubmitting.set(false);
          this.closeModal();
        },
        error: (err: unknown) =>
          this.toastService.error('Action failed', normalizeHttpError(err).message),
      });
  }

  copyText(value: string, label: string): void {
    if (!navigator.clipboard) {
      return;
    }
    void navigator.clipboard.writeText(value).then(() => {
      this.toastService.info(`${label} copied`, value);
    });
  }

  private buildRefundObservable(
    mode: RefundModalMode,
    reference: string,
    reason: string,
  ): Observable<PaymentView> {
    if (mode === 'refund-request') {
      return this.paymentApi.requestRefund(reference, reason);
    }
    if (mode === 'refund-approve') {
      return this.paymentApi.approveRefund(reference, reason);
    }
    return this.paymentApi.rejectRefund(reference, reason);
  }

  private applyQueryParams(params: ParamMap): void {
    const tabParam = params.get('tab');
    const nextTab: DetailTab =
      tabParam === 'ledger' || tabParam === 'notifications' ? tabParam : 'history';
    this.activeTab.set(nextTab);

    const modalParam = params.get('modal');
    const nextModal: RefundModalMode | null =
      modalParam === 'refund-request' ||
      modalParam === 'refund-approve' ||
      modalParam === 'refund-reject'
        ? modalParam
        : null;
    this.activeModal.set(nextModal);

    const ref = (params.get('ref') ?? '').trim();
    if (ref && ref !== this.lastLoadedRef) {
      this.lastLoadedRef = ref;
      this.loadPayment(ref);
    } else if (!ref && this.lastLoadedRef) {
      this.stopPolling$.next();
      this.lastLoadedRef = '';
      this.payment.set(null);
      this.notifications.set([]);
      this.error.set(null);
    }

    const q = (params.get('q') ?? '').trim();
    const statusParam = (params.get('status') ?? '').trim() as PaymentStatus | '';
    const billerCode = (params.get('billerCode') ?? '').trim().toUpperCase();
    const rawQPage = Number(params.get('qPage') ?? '0');
    const qPage = Number.isInteger(rawQPage) && rawQPage >= 0 ? rawQPage : 0;
    this.queuePage.set(qPage);
    this.queueFilterForm.patchValue(
      { query: q, status: statusParam, billerCode },
      { emitEvent: false },
    );

    const qKey = `${q}|${statusParam}|${billerCode}|${qPage}`;
    if (!ref && qKey !== this.lastQueueKey) {
      this.lastQueueKey = qKey;
      this.loadQueue(q, statusParam, billerCode, qPage);
    }
  }

  protected reloadQueue(): void {
    const raw = this.queueFilterForm.getRawValue();
    this.loadQueue(
      raw.query.trim(),
      raw.status,
      raw.billerCode.trim().toUpperCase(),
      this.queuePage(),
    );
  }

  private loadQueue(
    query: string,
    status: PaymentStatus | '',
    billerCode: string,
    page: number,
  ): void {
    this.queueLoading.set(true);
    this.queueError.set(null);
    this.paymentApi
      .listPayments({ query, status, billerCode, page, size: 10 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.queueLoading.set(false)),
      )
      .subscribe({
        next: (res) => this.queue.set(res),
        error: (err: unknown) => this.queueError.set(normalizeHttpError(err).message),
      });
  }

  private loadPayment(reference: string): void {
    this.stopPolling$.next();
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      payment: this.paymentApi.getPaymentByReference(reference),
      notifications: this.paymentApi.listNotifications(reference).pipe(catchError(() => of([]))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ payment, notifications }) => {
          this.payment.set(payment);
          this.notifications.set(notifications);
          if (this.isPendingStatus()) {
            this.startPolling(payment.paymentReference);
          }
        },
        error: (err: unknown) => {
          this.payment.set(null);
          this.error.set(normalizeHttpError(err).message);
        },
      });
  }

  private startPolling(reference: string): void {
    this.stopPolling$.next();
    interval(5000)
      .pipe(
        takeUntil(this.stopPolling$),
        takeUntilDestroyed(this.destroyRef),
        switchMap(() =>
          forkJoin({
            payment: this.paymentApi.getPaymentByReference(reference),
            notifications: this.paymentApi
              .listNotifications(reference)
              .pipe(catchError(() => of([]))),
          }).pipe(catchError(() => of(null))),
        ),
      )
      .subscribe((result) => {
        if (!result) {
          return;
        }
        this.payment.set(result.payment);
        this.notifications.set(result.notifications);
        if (!this.isPendingStatus()) {
          this.stopPolling$.next();
        }
      });
  }
}
