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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { Observable, catchError, finalize, forkJoin, of } from 'rxjs';
import { NotificationView, PaymentView, normalizeHttpError } from '../../../core/models';
import { AuthService, PaymentApiService, ToastService } from '../../../core/services';
import { ConfirmReasonDialogComponent } from '../../../shared/components/confirm-reason-dialog/confirm-reason-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../../shared/pipes/egp-currency.pipe';

type DetailTab = 'history' | 'ledger' | 'notifications';
type RefundModalMode = 'refund-request' | 'refund-approve' | 'refund-reject';

interface DialogMeta {
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
}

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
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    ConfirmReasonDialogComponent,
    EgpCurrencyPipe,
  ],
  template: `
    <ll-page-header
      eyebrow="Payments"
      title="Payment Lookup"
      subtitle="Search by payment reference to inspect state transitions, ledger postings, notifications, and refunds."
    />

    <!-- Lookup Search Bar -->
    <form
      [formGroup]="searchForm"
      (ngSubmit)="search()"
      class="surface-stadium mb-8 flex flex-col gap-3 border border-dust-taupe/70 bg-lifted-cream p-5 sm:flex-row sm:items-center card-halo"
    >
      <div class="relative flex-1">
        <input
          aria-label="Payment reference"
          type="text"
          formControlName="reference"
          placeholder="Enter payment reference (e.g. PAY-20261218-001)"
          class="w-full rounded-[24px] border border-dust-taupe bg-white px-4 py-3 font-mono text-sm text-ink-black focus:border-ink-black focus:outline-none"
        />
      </div>
      <button
        type="submit"
        [disabled]="searchForm.invalid || loading()"
        class="btn-ink-pill min-h-11 px-6 text-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ll-icon name="search" [size]="16" />
        <span>Search</span>
      </button>
    </form>

    @if (error(); as errMsg) {
      <div
        role="alert"
        class="surface-stadium flex flex-col items-start justify-between gap-4 border border-rose-300 bg-rose-50 p-6 text-rose-950 sm:flex-row sm:items-center"
      >
        <div>
          <h2 class="font-semibold">Unable to load payment details</h2>
          <p class="mt-1 text-sm text-rose-900">{{ errMsg }}</p>
        </div>
        <button type="button" (click)="retry()" class="btn-outlined-pill min-h-11 px-4 text-sm">
          <ll-icon name="refresh" [size]="15" />
          <span>Retry</span>
        </button>
      </div>
    } @else if (loading()) {
      <div class="space-y-6">
        <div class="surface-stadium h-44 animate-pulse bg-lifted-cream p-8 card-halo"></div>
        <div class="surface-stadium h-64 animate-pulse bg-lifted-cream p-8 card-halo"></div>
      </div>
    } @else if (payment(); as p) {
      <!-- Payment Summary Card -->
      <section
        class="surface-stadium mb-8 border border-dust-taupe/70 bg-lifted-cream p-7 card-halo"
      >
        <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div class="flex flex-wrap items-center gap-3">
              <span class="eyebrow-label">{{ p.billerCode }} · {{ p.serviceCategory }}</span>
              <ll-status-badge [status]="p.status" />
            </div>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <h2 class="font-mono text-2xl font-medium tracking-[-0.02em] text-ink-black">
                {{ p.paymentReference }}
              </h2>
              <button
                type="button"
                (click)="copyText(p.paymentReference, 'Payment reference')"
                aria-label="Copy payment reference"
                class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-dust-taupe text-ink-black transition-colors hover:bg-canvas-cream"
              >
                <ll-icon name="copy" [size]="14" />
              </button>
            </div>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-granite">
              <span class="font-mono">Idempotency: {{ p.idempotencyKey }}</span>
              <button
                type="button"
                (click)="copyText(p.idempotencyKey, 'Idempotency key')"
                aria-label="Copy idempotency key"
                class="inline-flex h-6 w-6 items-center justify-center rounded-full text-granite transition-colors hover:bg-canvas-cream hover:text-ink-black"
              >
                <ll-icon name="copy" [size]="12" />
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            @if (canRequestRefund(p)) {
              <button
                type="button"
                (click)="openModal('refund-request')"
                class="btn-outlined-pill min-h-11 px-5 text-sm"
              >
                Request Refund
              </button>
            }
            @if (canReviewRefund(p)) {
              <button
                type="button"
                (click)="openModal('refund-approve')"
                class="btn-ink-pill min-h-11 px-5 text-sm"
              >
                Approve Refund
              </button>
              <button
                type="button"
                (click)="openModal('refund-reject')"
                class="btn-outlined-pill min-h-11 border-rose-700 px-5 text-sm text-rose-700"
              >
                Reject Refund
              </button>
            }
          </div>
        </div>

        <dl class="mt-6 grid gap-4 border-t border-dust-taupe/60 pt-5 sm:grid-cols-4">
          <div>
            <dt class="text-xs text-granite">Bill Amount</dt>
            <dd class="mt-1 text-lg font-medium text-ink-black tabular-nums">
              {{ p.billAmount | egpCurrency }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-granite">Service Fee</dt>
            <dd class="mt-1 text-lg font-medium text-ink-black tabular-nums">
              {{ p.serviceFee | egpCurrency }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-granite">Total Amount</dt>
            <dd class="mt-1 text-lg font-semibold text-ink-black tabular-nums">
              {{ p.totalAmount | egpCurrency }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-granite">Biller Txn ID</dt>
            <dd class="mt-1 truncate font-mono text-sm text-ink-black">
              {{ p.billerTransactionId ?? 'Pending' }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- URL-Synced Detail Tabs -->
      <div class="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Payment details">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'history'"
          (click)="selectTab('history')"
          class="min-h-10 rounded-full px-5 text-sm font-medium transition-colors"
          [class.bg-ink-black]="activeTab() === 'history'"
          [class.text-canvas-cream]="activeTab() === 'history'"
          [class.bg-lifted-cream]="activeTab() !== 'history'"
          [class.text-ink-black]="activeTab() !== 'history'"
        >
          State History ({{ p.stateHistory.length }})
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'ledger'"
          (click)="selectTab('ledger')"
          class="min-h-10 rounded-full px-5 text-sm font-medium transition-colors"
          [class.bg-ink-black]="activeTab() === 'ledger'"
          [class.text-canvas-cream]="activeTab() === 'ledger'"
          [class.bg-lifted-cream]="activeTab() !== 'ledger'"
          [class.text-ink-black]="activeTab() !== 'ledger'"
        >
          Ledger Entries ({{ p.ledgerEntries.length }})
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'notifications'"
          (click)="selectTab('notifications')"
          class="min-h-10 rounded-full px-5 text-sm font-medium transition-colors"
          [class.bg-ink-black]="activeTab() === 'notifications'"
          [class.text-canvas-cream]="activeTab() === 'notifications'"
          [class.bg-lifted-cream]="activeTab() !== 'notifications'"
          [class.text-ink-black]="activeTab() !== 'notifications'"
        >
          Notifications ({{ notifications().length }})
        </button>
      </div>

      @if (activeTab() === 'history') {
        <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-6 card-halo">
          @if (p.stateHistory.length === 0) {
            <p class="text-sm text-granite">No state transitions recorded yet.</p>
          } @else {
            <div class="space-y-4">
              @for (item of p.stateHistory; track item.transitionedAt + item.toStatus) {
                <div
                  class="flex flex-col justify-between gap-2 rounded-[18px] bg-canvas-cream/70 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      @if (item.fromStatus) {
                        <ll-status-badge [status]="item.fromStatus" />
                        <span class="text-xs text-granite">to</span>
                      }
                      <ll-status-badge [status]="item.toStatus" />
                    </div>
                    <p class="mt-1.5 text-sm text-ink-black">{{ item.reason }}</p>
                  </div>
                  <span class="text-xs text-granite whitespace-nowrap">
                    {{ item.transitionedAt | date: 'medium' }}
                  </span>
                </div>
              }
            </div>
          }
        </div>
      } @else if (activeTab() === 'ledger') {
        <div
          class="surface-stadium overflow-hidden border border-dust-taupe/70 bg-lifted-cream card-halo"
        >
          @if (p.ledgerEntries.length === 0) {
            <p class="p-6 text-sm text-granite">No ledger postings recorded for this payment.</p>
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full min-w-[640px] text-left text-sm">
                <thead
                  class="border-b border-dust-taupe/60 bg-canvas-cream/70 text-xs uppercase text-granite"
                >
                  <tr>
                    <th class="px-6 py-4 font-semibold">Entry Type</th>
                    <th class="px-6 py-4 font-semibold">Reason</th>
                    <th class="px-6 py-4 font-semibold">Amount</th>
                    <th class="px-6 py-4 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-dust-taupe/50">
                  @for (entry of p.ledgerEntries; track entry.id) {
                    <tr>
                      <td class="px-6 py-4 whitespace-nowrap">
                        <ll-status-badge [status]="entry.entryType" />
                      </td>
                      <td class="px-6 py-4 text-ink-black">{{ entry.reason }}</td>
                      <td
                        class="px-6 py-4 font-medium text-ink-black tabular-nums whitespace-nowrap"
                      >
                        {{ entry.amount | egpCurrency }}
                      </td>
                      <td class="px-6 py-4 text-xs text-granite whitespace-nowrap">
                        {{ entry.createdAt | date: 'medium' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      } @else {
        <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-6 card-halo">
          @if (notifications().length === 0) {
            <p class="text-sm text-granite">No notification deliveries logged for this payment.</p>
          } @else {
            <div class="space-y-3">
              @for (notif of notifications(); track notif.id) {
                <div
                  class="flex flex-col justify-between gap-2 rounded-[18px] bg-canvas-cream/70 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div class="flex flex-wrap items-center gap-3">
                    <span class="font-mono text-xs font-semibold text-ink-black">
                      {{ notif.channel }}
                    </span>
                    <ll-status-badge [status]="notif.status" />
                    <span class="text-xs text-granite"> Attempts: {{ notif.attemptCount }} </span>
                  </div>
                  <span class="text-xs text-granite">
                    {{ notif.updatedAt | date: 'medium' }}
                  </span>
                </div>
              }
            </div>
          }
        </div>
      }
    } @else {
      <ll-empty-state
        icon="search"
        title="Look up a payment"
        description="Enter a payment reference above to inspect its full state-machine timeline, ledger entries, and refund status."
      />
    }

    <ll-confirm-reason-dialog
      [open]="activeModal() !== null"
      [title]="dialogMeta()?.title ?? ''"
      [description]="dialogMeta()?.description ?? ''"
      [confirmLabel]="dialogMeta()?.confirmLabel ?? 'Confirm'"
      [destructive]="dialogMeta()?.destructive ?? false"
      [submitting]="refundSubmitting()"
      (confirmed)="submitRefundAction($event)"
      (cancelled)="closeModal()"
    />
  `,
})
export class PaymentLookupComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authService = inject(AuthService);

  protected readonly searchForm = this.fb.nonNullable.group({
    reference: ['', [Validators.required]],
  });

  protected readonly payment = signal<PaymentView | null>(null);
  protected readonly notifications = signal<NotificationView[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly activeTab = signal<DetailTab>('history');
  protected readonly activeModal = signal<RefundModalMode | null>(null);
  protected readonly refundSubmitting = signal(false);

  protected readonly dialogMeta = computed(() => {
    const mode = this.activeModal();
    return mode ? DIALOG_META[mode] : null;
  });

  private lastLoadedRef = '';

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  search(): void {
    if (this.searchForm.invalid) {
      return;
    }
    const ref = this.searchForm.controls.reference.value.trim();
    if (!ref) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ref },
      queryParamsHandling: 'merge',
    });
  }

  retry(): void {
    if (this.lastLoadedRef) {
      this.loadPayment(this.lastLoadedRef);
    }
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
      this.searchForm.controls.reference.setValue(ref);
      this.loadPayment(ref);
    }
  }

  private loadPayment(reference: string): void {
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
        },
        error: (err: unknown) => {
          this.payment.set(null);
          this.error.set(normalizeHttpError(err).message);
        },
      });
  }
}
