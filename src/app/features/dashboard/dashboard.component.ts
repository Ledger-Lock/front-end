import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import {
  LedgerEntryResponse,
  LedgerEntryType,
  WalletResponse,
  normalizeHttpError,
} from '../../core/models';
import { AuthService, ToastService, WalletApiService } from '../../core/services';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../shared/pipes/egp-currency.pipe';
import { ShortIdPipe, isLookupablePaymentRef } from '../../shared/pipes/short-id.pipe';

const CREDIT_ENTRY_TYPES = new Set<LedgerEntryType>(['TOP_UP', 'REFUND', 'AGENT_COMMISSION']);

@Component({
  selector: 'll-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    PageHeaderComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly walletApi = inject(WalletApiService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly user = this.authService.currentUser;
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly wallet = signal<WalletResponse | null>(null);
  protected readonly recentEntries = signal<LedgerEntryResponse[]>([]);

  protected readonly isOpsRole = computed(() => {
    const role = this.authService.userRole();
    return role === 'SUPPORT' || role === 'ADMIN';
  });

  protected readonly dailyLimit = computed(() =>
    this.user()?.verificationLevel === 'VERIFIED' ? 30000 : 5000,
  );

  ngOnInit(): void {
    if (!this.isOpsRole()) {
      this.loadCustomerSummary();
    }
  }

  protected loadCustomerSummary(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      wallet: this.walletApi.getMyWallet(),
      transactions: this.walletApi.getMyTransactions({ page: 0, size: 5, sort: 'desc' }),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ wallet, transactions }) => {
          this.wallet.set(wallet);
          this.recentEntries.set(transactions.items);
        },
        error: (err: unknown) => {
          this.errorMessage.set(normalizeHttpError(err).message);
        },
      });
  }

  protected readonly isLookupableRef = isLookupablePaymentRef;

  protected isCreditEntry(type: LedgerEntryType): boolean {
    return CREDIT_ENTRY_TYPES.has(type);
  }

  protected copyText(value: string, label: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value).then(
        () => this.toastService.success('Copied', `${label} copied to clipboard.`),
        () => this.toastService.info(label, value),
      );
      return;
    }
    this.toastService.info(label, value);
  }
}
