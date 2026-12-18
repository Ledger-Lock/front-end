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
  selector: 'll-wallet',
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
  templateUrl: './wallet.component.html',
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
  protected readonly searchQuery = signal('');
  protected readonly sortOrder = signal<'asc' | 'desc'>('desc');
  protected readonly currentPage = signal(0);
  protected readonly isTopUpModalOpen = signal(false);

  protected readonly searchForm = this.fb.nonNullable.group({
    query: [''],
  });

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
        ...(this.searchQuery() ? { query: this.searchQuery() } : {}),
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

  onSearchSubmit(): void {
    const q = this.searchForm.controls.query.value.trim();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: q || null, page: null },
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
    const nextQuery = (params.get('q') ?? '').trim();
    const nextSort: 'asc' | 'desc' = params.get('sort') === 'asc' ? 'asc' : 'desc';
    const parsedPage = Number.parseInt(params.get('page') ?? '0', 10);
    const nextPage = Number.isNaN(parsedPage) || parsedPage < 0 ? 0 : parsedPage;

    this.typeFilter.set(nextType);
    this.searchQuery.set(nextQuery);
    this.searchForm.controls.query.setValue(nextQuery, { emitEvent: false });
    this.sortOrder.set(nextSort);
    this.currentPage.set(nextPage);

    const queryKey = `${nextType}|${nextQuery}|${nextSort}|${nextPage}`;
    if (queryKey !== this.lastLedgerQueryKey) {
      this.lastLedgerQueryKey = queryKey;
      this.loadTransactions();
    }
  }
}
