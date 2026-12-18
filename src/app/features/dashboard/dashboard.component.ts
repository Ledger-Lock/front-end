import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { LedgerEntryResponse, WalletResponse, normalizeHttpError } from '../../core/models';
import { AuthService, ToastService, WalletApiService } from '../../core/services';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../shared/pipes/egp-currency.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    PageHeaderComponent,
    EgpCurrencyPipe,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  template: `
    <app-page-header
      [eyebrow]="isOpsRole() ? 'Operations Hub' : 'Account Overview'"
      [title]="'Welcome, ' + (user()?.fullName ?? 'User')"
      [subtitle]="
        isOpsRole()
          ? 'Inspect payments, manage customer account lifecycles, and reconcile biller settlements.'
          : 'Track your available balance, daily payment limits, and recent account activity.'
      "
    >
      @if (user(); as current) {
        <button
          type="button"
          (click)="copyUserId(current.id)"
          class="btn-outlined-pill min-h-11 px-4 text-xs font-mono"
          aria-label="Copy account UUID"
        >
          <app-icon name="copy" [size]="14" />
          <span>Copy ID</span>
        </button>
      }
      @if (!isOpsRole()) {
        <a routerLink="/wallet" [queryParams]="{ modal: 'top-up' }" class="btn-ink-pill min-h-11">
          <app-icon name="plus" [size]="16" />
          <span>Top Up</span>
        </a>
      }
    </app-page-header>

    @if (isOpsRole()) {
      <section class="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <a
          routerLink="/payments/lookup"
          class="surface-stadium group border border-dust-taupe/70 bg-lifted-cream p-7 transition-transform hover:-translate-y-0.5 card-halo"
        >
          <span class="eyebrow-label">Payments</span>
          <h2 class="mt-3 text-xl font-medium tracking-[-0.01em] text-ink-black">
            Payment Lookup &amp; Refunds
          </h2>
          <p class="mt-2 text-sm text-granite">
            Inspect payment references, state-machine history, ledger postings, and refund requests.
          </p>
          <span class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-black">
            <span>Open Lookup</span>
            <app-icon name="arrow-right" [size]="15" />
          </span>
        </a>

        <a
          routerLink="/support/accounts"
          class="surface-stadium group border border-dust-taupe/70 bg-lifted-cream p-7 transition-transform hover:-translate-y-0.5 card-halo"
        >
          <span class="eyebrow-label">Lifecycle</span>
          <h2 class="mt-3 text-xl font-medium tracking-[-0.01em] text-ink-black">
            Account Management
          </h2>
          <p class="mt-2 text-sm text-granite">
            Upgrade verification tiers, activate or deactivate accounts, and review wallet ledgers.
          </p>
          <span class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-black">
            <span>Manage Accounts</span>
            <app-icon name="arrow-right" [size]="15" />
          </span>
        </a>

        <a
          routerLink="/reconciliation"
          class="surface-stadium group border border-dust-taupe/70 bg-lifted-cream p-7 transition-transform hover:-translate-y-0.5 card-halo"
        >
          <span class="eyebrow-label">Settlement</span>
          <h2 class="mt-3 text-xl font-medium tracking-[-0.01em] text-ink-black">
            Biller Reconciliation
          </h2>
          <p class="mt-2 text-sm text-granite">
            Upload nightly biller settlement CSVs and inspect flagged amount or status mismatches.
          </p>
          <span class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-black">
            <span>Open Reconciliation</span>
            <app-icon name="arrow-right" [size]="15" />
          </span>
        </a>

        @if (user()?.role === 'ADMIN') {
          <a
            routerLink="/admin/billers"
            class="surface-stadium group border border-dust-taupe/70 bg-lifted-cream p-7 transition-transform hover:-translate-y-0.5 card-halo"
          >
            <span class="eyebrow-label">Administration</span>
            <h2 class="mt-3 text-xl font-medium tracking-[-0.01em] text-ink-black">
              Biller Catalog &amp; Services
            </h2>
            <p class="mt-2 text-sm text-granite">
              Configure active billers, communication protocols, amount bounds, and dynamic fields.
            </p>
            <span class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-black">
              <span>Configure Catalog</span>
              <app-icon name="arrow-right" [size]="15" />
            </span>
          </a>
        }
      </section>
    } @else {
      @if (errorMessage()) {
        <div
          role="alert"
          class="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-rose-300 bg-rose-50 px-5 py-4 text-sm text-rose-900"
        >
          <div class="flex items-center gap-2.5">
            <app-icon name="alert" [size]="18" class="text-rose-700" />
            <span>{{ errorMessage() }}</span>
          </div>
          <button
            type="button"
            (click)="loadCustomerSummary()"
            [disabled]="loading()"
            class="btn-outlined-pill min-h-11 px-4 text-xs disabled:opacity-50"
          >
            <app-icon name="refresh" [size]="14" />
            <span>Retry</span>
          </button>
        </div>
      }

      <section class="grid gap-5 md:grid-cols-3">
        <div class="surface-stadium bg-lifted-cream p-7 card-halo">
          <span class="eyebrow-label">Available Balance</span>
          @if (loading()) {
            <div class="mt-4 h-9 w-40 animate-pulse rounded-full bg-dust-taupe/50"></div>
          } @else {
            <div class="tabular-nums mt-3 font-mono text-3xl font-medium text-ink-black">
              {{ wallet()?.availableBalance | egpCurrency }}
            </div>
          }
          <p class="mt-2 text-xs text-granite">Ready for instant bill payments</p>
        </div>

        <div class="surface-stadium bg-lifted-cream p-7 card-halo">
          <span class="eyebrow-label">Held Funds</span>
          @if (loading()) {
            <div class="mt-4 h-9 w-36 animate-pulse rounded-full bg-dust-taupe/50"></div>
          } @else {
            <div class="tabular-nums mt-3 font-mono text-3xl font-medium text-charcoal">
              {{ wallet()?.heldBalance | egpCurrency }}
            </div>
          }
          <p class="mt-2 text-xs text-granite">Reserved for in-flight biller settlements</p>
        </div>

        <div class="surface-stadium bg-lifted-cream p-7 card-halo">
          <span class="eyebrow-label">Daily Payment Limit</span>
          <div class="tabular-nums mt-3 font-mono text-3xl font-medium text-ink-black">
            {{ dailyLimit() | egpCurrency }}
          </div>
          <div class="mt-2 flex items-center gap-2 text-xs text-granite">
            <span>Tier:</span>
            <app-status-badge [status]="user()?.verificationLevel ?? 'BASIC'" />
          </div>
        </div>
      </section>

      <section class="mt-8 grid gap-4 sm:grid-cols-3">
        <a
          routerLink="/wallet"
          [queryParams]="{ modal: 'top-up' }"
          class="flex min-h-11 items-center justify-between rounded-[24px] border border-dust-taupe/80 bg-white px-5 py-4 text-sm font-medium text-ink-black transition-colors hover:bg-lifted-cream"
        >
          <span>{{ user()?.role === 'AGENT' ? 'Agent Cash Top-Up' : 'Top Up Wallet' }}</span>
          <app-icon name="arrow-right" [size]="16" />
        </a>
        <a
          routerLink="/payments/pay"
          class="flex min-h-11 items-center justify-between rounded-[24px] border border-dust-taupe/80 bg-white px-5 py-4 text-sm font-medium text-ink-black transition-colors hover:bg-lifted-cream"
        >
          <span>Pay a Utility Bill</span>
          <app-icon name="arrow-right" [size]="16" />
        </a>
        <a
          routerLink="/payments/lookup"
          class="flex min-h-11 items-center justify-between rounded-[24px] border border-dust-taupe/80 bg-white px-5 py-4 text-sm font-medium text-ink-black transition-colors hover:bg-lifted-cream"
        >
          <span>Lookup Payment Reference</span>
          <app-icon name="arrow-right" [size]="16" />
        </a>
      </section>

      <section class="mt-10">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-xl font-medium tracking-[-0.01em] text-ink-black">
            Recent Ledger Movements
          </h2>
          <a routerLink="/wallet" class="text-sm font-medium text-link-blue hover:underline">
            View full ledger
          </a>
        </div>

        @if (loading()) {
          <div class="surface-stadium bg-lifted-cream p-6">
            <div class="space-y-3">
              <div class="h-10 animate-pulse rounded-[20px] bg-dust-taupe/40"></div>
              <div class="h-10 animate-pulse rounded-[20px] bg-dust-taupe/40"></div>
              <div class="h-10 animate-pulse rounded-[20px] bg-dust-taupe/40"></div>
            </div>
          </div>
        } @else if (recentEntries().length === 0) {
          <app-empty-state
            icon="receipt"
            title="No ledger movements yet"
            description="Add funds or pay a bill to see your transaction history here."
          >
            <a routerLink="/wallet" [queryParams]="{ modal: 'top-up' }" class="btn-ink-pill">
              Top Up Wallet
            </a>
          </app-empty-state>
        } @else {
          <div class="surface-stadium overflow-hidden border border-dust-taupe/70 bg-lifted-cream">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[640px] text-left text-sm">
                <thead
                  class="border-b border-dust-taupe/60 bg-canvas-cream/70 text-xs uppercase text-slate-gray"
                >
                  <tr>
                    <th class="px-5 py-3.5 font-semibold">Type</th>
                    <th class="px-5 py-3.5 font-semibold">Reference</th>
                    <th class="px-5 py-3.5 font-semibold">Reason</th>
                    <th class="px-5 py-3.5 text-right font-semibold">Amount</th>
                    <th class="px-5 py-3.5 text-right font-semibold">Available After</th>
                    <th class="px-5 py-3.5 text-right font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-dust-taupe/50">
                  @for (entry of recentEntries(); track entry.id) {
                    <tr class="transition-colors hover:bg-white/70">
                      <td class="px-5 py-3.5">
                        <app-status-badge [status]="entry.type" />
                      </td>
                      <td class="px-5 py-3.5 font-mono text-xs text-ink-black">
                        {{ entry.paymentReference }}
                      </td>
                      <td class="px-5 py-3.5 text-granite">{{ entry.reason }}</td>
                      <td
                        class="tabular-nums px-5 py-3.5 text-right font-mono font-medium text-ink-black"
                      >
                        {{ entry.amount | egpCurrency }}
                      </td>
                      <td class="tabular-nums px-5 py-3.5 text-right font-mono text-charcoal">
                        {{ entry.availableAfter | egpCurrency }}
                      </td>
                      <td class="px-5 py-3.5 text-right text-xs text-slate-gray">
                        {{ entry.createdAt | date: 'short' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </section>
    }
  `,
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

  protected copyUserId(userId: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(userId).then(
        () => this.toastService.success('Copied', 'Account UUID copied to clipboard.'),
        () => this.toastService.info('Account UUID', userId),
      );
      return;
    }
    this.toastService.info('Account UUID', userId);
  }
}
