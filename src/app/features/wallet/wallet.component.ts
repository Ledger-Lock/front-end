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
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';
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
import { CustomerPickerComponent } from '../../shared/components/customer-picker/customer-picker.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../shared/pipes/egp-currency.pipe';
import { ShortIdPipe, isLookupablePaymentRef } from '../../shared/pipes/short-id.pipe';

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
    RouterLink,
    PageHeaderComponent,
    SelectFieldComponent,
    CustomerPickerComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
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
  protected readonly dailyLimit = computed(() =>
    this.user()?.verificationLevel === 'VERIFIED' ? 30000 : 5000,
  );
  protected readonly isLookupableRef = isLookupablePaymentRef;
  protected readonly methodOptions = computed<readonly SelectOption[]>(() => {
    if (this.isAgent()) {
      return [{ value: 'AGENT_CASH', label: 'Agent Cash Deposit' }];
    }
    return [{ value: 'CARD_SIMULATED', label: 'Simulated Card' }];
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
    if (this.isAgent()) {
      this.topUpForm.controls.method.setValue('AGENT_CASH');
      this.topUpForm.controls.targetUserId.setValidators([Validators.required]);
      this.topUpForm.controls.targetUserId.updateValueAndValidity();
    }

    this.loadWallet();

    this.searchForm.controls.query.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((rawQuery) => {
        const q = rawQuery.trim();
        if (q === this.searchQuery()) {
          return;
        }
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { q: q || null, page: null },
          queryParamsHandling: 'merge',
        });
      });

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

  clearFilters(): void {
    this.searchForm.controls.query.setValue('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { type: null, q: null, page: null },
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
      queryParams: { modal: null, amount: null },
      queryParamsHandling: 'merge',
    });
  }

  selectPreset(amount: number): void {
    this.topUpForm.controls.amount.setValue(amount);
    this.topUpForm.controls.amount.markAsDirty();
  }

  onCustomerSelected(customerId: string): void {
    this.topUpForm.controls.targetUserId.setValue(customerId);
    this.topUpForm.controls.targetUserId.markAsDirty();
    this.topUpForm.controls.targetUserId.markAsTouched();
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
          this.topUpForm.reset({
            amount: 0,
            method: this.isAgent() ? 'AGENT_CASH' : 'CARD_SIMULATED',
            targetUserId: '',
          });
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
    const isModalOpen = params.get('modal') === 'top-up';
    this.isTopUpModalOpen.set(isModalOpen);

    if (isModalOpen) {
      const amountParam = params.get('amount');
      if (amountParam) {
        const parsedAmount = Number(amountParam);
        if (Number.isFinite(parsedAmount) && parsedAmount >= 1) {
          this.topUpForm.controls.amount.setValue(parsedAmount);
        }
      }
    }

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
