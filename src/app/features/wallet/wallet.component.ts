import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  LedgerEntryType,
  TopUpMethod,
  WalletResponse,
  WalletTransactionsResponse,
  normalizeHttpError,
} from '../../core/models';
import {
  AuthService,
  IdempotencyService,
  ToastService,
  WalletApiService,
} from '../../core/services';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../shared/pipes/egp-currency.pipe';

const LEDGER_ENTRY_TYPES: readonly LedgerEntryType[] = [
  'TOP_UP',
  'HOLD',
  'RELEASE',
  'CAPTURE',
  'FEE_REVENUE',
  'AGENT_COMMISSION',
  'COMMISSION_REVERSAL',
  'COMMISSION_RECOVERY',
  'REFUND',
];

const TOP_UP_PRESETS: readonly number[] = [100, 250, 500, 1000];
const PAGE_SIZE = 10;

@Component({
  selector: 'app-wallet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    PageHeaderComponent,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
  ],
  template: `
    <app-page-header
      eyebrow="Banking"
      title="Wallet &amp; Top-Up"
      subtitle="Inspect your EGP balances, immutable ledger movements, and fund your account."
    >
      @if (wallet(); as w) {
        <button
          type="button"
          (click)="copyText(w.walletId, 'Wallet ID')"
          class="btn-outlined-pill min-h-11 px-4 text-xs font-mono"
          aria-label="Copy wallet ID"
        >
          <app-icon name="copy" [size]="14" />
          <span>Copy Wallet ID</span>
        </button>
      }
      <button
        type="button"
        (click)="openTopUpModal()"
        [disabled]="authService.isBlocked()"
        class="btn-ink-pill min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <app-icon name="plus" [size]="16" />
        <span>Top Up</span>
      </button>
    </app-page-header>

    <!-- Wallet Balance Summary -->
    @if (walletError(); as wErr) {
      <div
        role="alert"
        class="surface-stadium mb-8 flex flex-col items-start justify-between gap-4 border border-rose-300 bg-rose-50 p-6 text-rose-950 sm:flex-row sm:items-center"
      >
        <div>
          <h2 class="font-semibold">Unable to load wallet balances</h2>
          <p class="mt-1 text-sm text-rose-900">{{ wErr }}</p>
        </div>
        <button
          type="button"
          (click)="loadWallet()"
          class="btn-outlined-pill min-h-11 px-4 text-sm"
        >
          <app-icon name="refresh" [size]="15" />
          <span>Retry</span>
        </button>
      </div>
    } @else {
      <section class="mb-10 grid gap-6 md:grid-cols-3">
        <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7 card-halo">
          <span class="eyebrow-label">Available Balance</span>
          @if (walletLoading()) {
            <div class="mt-4 h-9 w-44 animate-pulse rounded-lg bg-dust-taupe/50"></div>
          } @else {
            <div class="mt-3 text-3xl font-medium tracking-[-0.02em] text-ink-black tabular-nums">
              {{ wallet()?.availableBalance ?? 0 | egpCurrency }}
            </div>
          }
          <p class="mt-2 text-xs text-granite">Immediately spendable for bill payments.</p>
        </div>

        <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7 card-halo">
          <span class="eyebrow-label">Held Balance</span>
          @if (walletLoading()) {
            <div class="mt-4 h-9 w-36 animate-pulse rounded-lg bg-dust-taupe/50"></div>
          } @else {
            <div class="mt-3 text-3xl font-medium tracking-[-0.02em] text-ink-black tabular-nums">
              {{ wallet()?.heldBalance ?? 0 | egpCurrency }}
            </div>
          }
          <p class="mt-2 text-xs text-granite">Reserved while biller settlements finalize.</p>
        </div>

        <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7 card-halo">
          <div class="flex items-center justify-between gap-2">
            <span class="eyebrow-label">Wallet Profile</span>
            @if (user(); as current) {
              <app-status-badge [status]="current.verificationLevel" />
            }
          </div>
          @if (walletLoading()) {
            <div class="mt-4 h-7 w-40 animate-pulse rounded-lg bg-dust-taupe/50"></div>
          } @else {
            <div class="mt-3 truncate font-mono text-sm font-medium text-ink-black">
              {{ wallet()?.walletId ?? '—' }}
            </div>
          }
          <p class="mt-2 text-xs text-granite">
            Currency: {{ wallet()?.currency ?? 'EGP' }} · Append-only ledger
          </p>
        </div>
      </section>
    }

    <!-- Immutable Ledger History -->
    <section>
      <div class="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-xl font-medium tracking-[-0.01em] text-ink-black">Ledger History</h2>
          <p class="mt-0.5 text-sm text-granite">
            Every balance movement is recorded as an immutable ledger entry.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="w-52">
            <app-select-field
              ariaLabel="Filter by entry type"
              [options]="entryTypeOptions"
              [value]="typeFilter()"
              (valueChange)="onTypeChange($event)"
            />
          </div>

          <div class="w-44">
            <app-select-field
              ariaLabel="Sort ledger entries"
              [options]="sortOptions"
              [value]="sortOrder()"
              (valueChange)="onSortChange($event)"
            />
          </div>
        </div>
      </div>

      @if (ledgerError(); as lErr) {
        <div
          role="alert"
          class="surface-stadium flex flex-col items-start justify-between gap-4 border border-rose-300 bg-rose-50 p-6 text-rose-950 sm:flex-row sm:items-center"
        >
          <div>
            <h3 class="font-semibold">Unable to load ledger history</h3>
            <p class="mt-1 text-sm text-rose-900">{{ lErr }}</p>
          </div>
          <button
            type="button"
            (click)="loadTransactions()"
            class="btn-outlined-pill min-h-11 px-4 text-sm"
          >
            <app-icon name="refresh" [size]="15" />
            <span>Retry</span>
          </button>
        </div>
      } @else if (ledgerLoading()) {
        <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-6 card-halo">
          <div class="space-y-4">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="h-12 animate-pulse rounded-2xl bg-dust-taupe/40"></div>
            }
          </div>
        </div>
      } @else if (ledgerPage(); as pageData) {
        @if (pageData.items.length === 0) {
          <app-empty-state
            icon="receipt"
            title="No ledger entries found"
            description="Adjust your entry type filter or top up your wallet to create your first ledger movement."
          >
            <button
              type="button"
              (click)="openTopUpModal()"
              [disabled]="authService.isBlocked()"
              class="btn-ink-pill min-h-11"
            >
              Top Up Wallet
            </button>
          </app-empty-state>
        } @else {
          <div
            class="surface-stadium overflow-hidden border border-dust-taupe/70 bg-lifted-cream card-halo"
          >
            <div class="overflow-x-auto">
              <table class="w-full min-w-[720px] text-left text-sm">
                <thead
                  class="border-b border-dust-taupe/60 bg-canvas-cream/70 text-xs uppercase text-granite"
                >
                  <tr>
                    <th class="px-6 py-4 font-semibold">Type</th>
                    <th class="px-6 py-4 font-semibold">Reason &amp; Reference</th>
                    <th class="px-6 py-4 font-semibold">Amount</th>
                    <th class="px-6 py-4 font-semibold">Balance After</th>
                    <th class="px-6 py-4 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-dust-taupe/50">
                  @for (entry of pageData.items; track entry.id) {
                    <tr class="transition-colors hover:bg-canvas-cream/40">
                      <td class="px-6 py-4 whitespace-nowrap">
                        <app-status-badge [status]="entry.type" />
                      </td>
                      <td class="px-6 py-4">
                        <div class="font-medium text-ink-black">{{ entry.reason }}</div>
                        <div class="mt-1 flex items-center gap-1.5 font-mono text-xs text-granite">
                          <span>{{ entry.paymentReference }}</span>
                          <button
                            type="button"
                            (click)="copyText(entry.paymentReference, 'Payment reference')"
                            [attr.aria-label]="'Copy payment reference ' + entry.paymentReference"
                            class="inline-flex h-6 w-6 items-center justify-center rounded-full text-granite transition-colors hover:bg-canvas-cream hover:text-ink-black"
                          >
                            <app-icon name="copy" [size]="12" />
                          </button>
                        </div>
                      </td>
                      <td
                        class="px-6 py-4 font-medium text-ink-black tabular-nums whitespace-nowrap"
                      >
                        {{ entry.amount | egpCurrency }}
                      </td>
                      <td class="px-6 py-4 text-xs text-granite tabular-nums whitespace-nowrap">
                        <div>Avail: {{ entry.availableAfter | egpCurrency }}</div>
                        <div class="mt-0.5">Held: {{ entry.heldAfter | egpCurrency }}</div>
                      </td>
                      <td class="px-6 py-4 text-xs text-granite whitespace-nowrap">
                        {{ entry.createdAt | date: 'medium' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <div
              class="flex flex-col items-center justify-between gap-3 border-t border-dust-taupe/60 bg-canvas-cream/40 px-6 py-4 text-xs text-granite sm:flex-row"
            >
              <span>
                Page {{ pageData.page + 1 }} of {{ Math.max(1, pageData.totalPages) }} ·
                {{ pageData.totalElements }} total entries
              </span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="goToPage(pageData.page - 1)"
                  [disabled]="pageData.page <= 0"
                  class="btn-outlined-pill min-h-9 px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Previous
                </button>
                <button
                  type="button"
                  (click)="goToPage(pageData.page + 1)"
                  [disabled]="pageData.page + 1 >= pageData.totalPages"
                  class="btn-outlined-pill min-h-9 px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        }
      }
    </section>

    <!-- URL-Driven Top-Up Modal (?modal=top-up) -->
    @if (isTopUpModalOpen()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <button
          type="button"
          aria-label="Close top-up dialog"
          (click)="closeTopUpModal()"
          [disabled]="topUpSubmitting()"
          class="fixed inset-0 bg-ink-black/45 backdrop-blur-[2px]"
        ></button>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="topup-modal-title"
          class="surface-stadium relative z-10 w-full max-w-lg border border-dust-taupe bg-lifted-cream p-7 card-halo"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <span class="eyebrow-label">Wallet Funding</span>
              <h2
                id="topup-modal-title"
                class="mt-2 text-2xl font-medium tracking-[-0.02em] text-ink-black"
              >
                Top up EGP wallet
              </h2>
            </div>
            <button
              type="button"
              (click)="closeTopUpModal()"
              [disabled]="topUpSubmitting()"
              aria-label="Close top-up dialog"
              class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-dust-taupe text-ink-black transition-colors hover:bg-canvas-cream disabled:opacity-50"
            >
              <app-icon name="x" [size]="18" />
            </button>
          </div>

          @if (topUpError(); as tErr) {
            <div
              role="alert"
              class="mt-5 rounded-[18px] border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-950"
            >
              {{ tErr }}
            </div>
          }

          <form [formGroup]="topUpForm" (ngSubmit)="submitTopUp()" class="mt-6 space-y-5">
            <div>
              <span class="block text-sm font-medium text-ink-black">Quick amounts</span>
              <div class="mt-2 flex flex-wrap gap-2">
                @for (preset of presets; track preset) {
                  <button
                    type="button"
                    (click)="selectPreset(preset)"
                    class="rounded-full border border-dust-taupe bg-white px-4 py-1.5 text-sm font-medium text-ink-black transition-colors hover:border-ink-black"
                  >
                    EGP {{ preset }}
                  </button>
                }
              </div>
            </div>

            <div>
              <label for="topup-amount" class="block text-sm font-medium text-ink-black">
                Amount (EGP)
              </label>
              <input
                id="topup-amount"
                type="number"
                step="0.01"
                min="1"
                formControlName="amount"
                placeholder="e.g. 250.00"
                class="mt-2 w-full rounded-[24px] border border-dust-taupe bg-white px-4 py-3 text-sm text-ink-black tabular-nums focus:border-ink-black focus:outline-none"
              />
              @if (topUpForm.controls.amount.touched && topUpForm.controls.amount.invalid) {
                <p class="mt-1.5 text-xs text-rose-700">Enter an amount of at least EGP 1.00.</p>
              }
            </div>

            <div>
              <label for="topup-method" class="block text-sm font-medium text-ink-black">
                Funding method
              </label>
              <div class="mt-2">
                <app-select-field
                  inputId="topup-method"
                  ariaLabel="Funding method"
                  formControlName="method"
                  [options]="methodOptions()"
                />
              </div>
            </div>

            @if (isAgent() && topUpForm.controls.method.value === 'AGENT_CASH') {
              <div>
                <label for="topup-target-user" class="block text-sm font-medium text-ink-black">
                  Target customer UUID (optional)
                </label>
                <input
                  id="topup-target-user"
                  type="text"
                  formControlName="targetUserId"
                  placeholder="Leave blank to fund your own agent wallet"
                  class="mt-2 w-full rounded-[24px] border border-dust-taupe bg-white px-4 py-3 font-mono text-sm text-ink-black focus:border-ink-black focus:outline-none"
                />
              </div>
            }

            <div class="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                (click)="closeTopUpModal()"
                [disabled]="topUpSubmitting()"
                class="btn-outlined-pill min-h-11 px-5 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                [disabled]="topUpForm.invalid || topUpSubmitting()"
                class="btn-ink-pill min-h-11 px-6 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                @if (topUpSubmitting()) {
                  <span>Processing...</span>
                } @else {
                  <span>Confirm Top Up</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class WalletComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly walletApi = inject(WalletApiService);
  private readonly idempotency = inject(IdempotencyService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authService = inject(AuthService);

  protected readonly Math = Math;
  protected readonly presets = TOP_UP_PRESETS;

  protected readonly entryTypeOptions: readonly SelectOption[] = [
    { value: '', label: 'All entry types' },
    ...LEDGER_ENTRY_TYPES.map((entryType) => ({
      value: entryType,
      label: entryType.replaceAll('_', ' '),
    })),
  ];

  protected readonly sortOptions: readonly SelectOption[] = [
    { value: 'desc', label: 'Newest first' },
    { value: 'asc', label: 'Oldest first' },
  ];

  protected readonly user = this.authService.currentUser;
  protected readonly isAgent = computed(() => this.authService.userRole() === 'AGENT');
  protected readonly methodOptions = computed<readonly SelectOption[]>(() => {
    const base: SelectOption[] = [{ value: 'CARD_SIMULATED', label: 'Simulated Card' }];
    if (this.isAgent()) {
      base.push({ value: 'AGENT_CASH', label: 'Agent Cash Deposit' });
    }
    return base;
  });

  protected readonly wallet = signal<WalletResponse | null>(null);
  protected readonly walletLoading = signal(true);
  protected readonly walletError = signal<string | null>(null);

  protected readonly ledgerPage = signal<WalletTransactionsResponse | null>(null);
  protected readonly ledgerLoading = signal(true);
  protected readonly ledgerError = signal<string | null>(null);

  protected readonly typeFilter = signal<LedgerEntryType | ''>('');
  protected readonly sortOrder = signal<'asc' | 'desc'>('desc');
  protected readonly currentPage = signal(0);
  protected readonly isTopUpModalOpen = signal(false);

  protected readonly topUpSubmitting = signal(false);
  protected readonly topUpError = signal<string | null>(null);

  private lastLedgerQueryKey: string | null = null;

  protected readonly topUpForm = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(1)]],
    method: ['CARD_SIMULATED' as TopUpMethod, [Validators.required]],
    targetUserId: [''],
  });

  ngOnInit(): void {
    this.loadWallet();

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isTopUpModalOpen() && !this.topUpSubmitting()) {
      this.closeTopUpModal();
    }
  }

  loadWallet(): void {
    this.walletLoading.set(true);
    this.walletError.set(null);

    this.walletApi
      .getMyWallet()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.walletLoading.set(false)),
      )
      .subscribe({
        next: (data) => this.wallet.set(data),
        error: (err: unknown) => this.walletError.set(normalizeHttpError(err).message),
      });
  }

  loadTransactions(): void {
    this.ledgerLoading.set(true);
    this.ledgerError.set(null);

    this.walletApi
      .getMyTransactions({
        page: this.currentPage(),
        size: PAGE_SIZE,
        type: this.typeFilter(),
        sort: this.sortOrder(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ledgerLoading.set(false)),
      )
      .subscribe({
        next: (data) => this.ledgerPage.set(data),
        error: (err: unknown) => this.ledgerError.set(normalizeHttpError(err).message),
      });
  }

  onTypeChange(value: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { type: value || null, page: null },
      queryParamsHandling: 'merge',
    });
  }

  onSortChange(value: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { sort: value === 'desc' ? null : value, page: null },
      queryParamsHandling: 'merge',
    });
  }

  goToPage(page: number): void {
    if (page < 0) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: page === 0 ? null : page },
      queryParamsHandling: 'merge',
    });
  }

  openTopUpModal(): void {
    if (this.authService.isBlocked()) {
      return;
    }
    this.topUpError.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'top-up' },
      queryParamsHandling: 'merge',
    });
  }

  closeTopUpModal(): void {
    if (this.topUpSubmitting()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: null },
      queryParamsHandling: 'merge',
    });
  }

  selectPreset(amount: number): void {
    this.topUpForm.controls.amount.setValue(amount);
    this.topUpForm.controls.amount.markAsDirty();
  }

  submitTopUp(): void {
    if (this.topUpForm.invalid || this.topUpSubmitting()) {
      return;
    }

    this.topUpSubmitting.set(true);
    this.topUpError.set(null);

    const raw = this.topUpForm.getRawValue();
    const target = raw.targetUserId.trim();

    this.walletApi
      .topUp({
        amount: Number(raw.amount),
        method: raw.method,
        idempotencyKey: this.idempotency.generateKey('topup'),
        targetUserId: raw.method === 'AGENT_CASH' && target ? target : null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.topUpSubmitting.set(false)),
      )
      .subscribe({
        next: (entry) => {
          this.toastService.success(
            'Wallet topped up',
            `Added EGP ${entry.amount.toFixed(2)} (${entry.paymentReference})`,
          );
          this.topUpForm.reset({ amount: 0, method: 'CARD_SIMULATED', targetUserId: '' });
          this.topUpSubmitting.set(false);
          this.closeTopUpModal();
          this.loadWallet();
          this.loadTransactions();
        },
        error: (err: unknown) => {
          this.topUpError.set(normalizeHttpError(err).message);
        },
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

  private applyQueryParams(params: ParamMap): void {
    this.isTopUpModalOpen.set(params.get('modal') === 'top-up');

    const rawType = params.get('type') ?? '';
    const nextType = LEDGER_ENTRY_TYPES.includes(rawType as LedgerEntryType)
      ? (rawType as LedgerEntryType)
      : '';
    const nextSort: 'asc' | 'desc' = params.get('sort') === 'asc' ? 'asc' : 'desc';
    const parsedPage = Number.parseInt(params.get('page') ?? '0', 10);
    const nextPage = Number.isNaN(parsedPage) || parsedPage < 0 ? 0 : parsedPage;

    this.typeFilter.set(nextType);
    this.sortOrder.set(nextSort);
    this.currentPage.set(nextPage);

    const queryKey = `${nextType}|${nextSort}|${nextPage}`;
    if (queryKey !== this.lastLedgerQueryKey) {
      this.lastLedgerQueryKey = queryKey;
      this.loadTransactions();
    }
  }
}
