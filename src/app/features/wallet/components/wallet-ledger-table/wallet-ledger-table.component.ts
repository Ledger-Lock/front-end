import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LedgerEntryType, WalletTransactionsResponse } from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  EmptyStateComponent,
  IconComponent,
  SelectFieldComponent,
  SelectOption,
  ShortIdPipe,
  StatusBadgeComponent,
  isLookupablePaymentRef,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-wallet-ledger-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
  ],
  templateUrl: './wallet-ledger-table.component.html',
})
export class WalletLedgerTableComponent {
  readonly searchForm = input.required<FormGroup>();
  readonly entryTypeOptions = input.required<readonly SelectOption[]>();
  readonly sortOptions = input.required<readonly SelectOption[]>();
  readonly typeFilter = input.required<LedgerEntryType | ''>();
  readonly searchQuery = input.required<string>();
  readonly sortOrder = input.required<'asc' | 'desc'>();
  readonly ledgerPage = input.required<WalletTransactionsResponse | null>();
  readonly loading = input.required<boolean>();
  readonly error = input.required<string | null>();
  readonly isBlocked = input.required<boolean>();

  readonly searchSubmitted = output<void>();
  readonly typeChanged = output<string>();
  readonly sortChanged = output<string>();
  readonly filtersCleared = output<void>();
  readonly retried = output<void>();
  readonly topUpRequested = output<void>();
  readonly pageChanged = output<number>();
  readonly referenceCopied = output<string>();

  protected readonly Math = Math;
  protected readonly isLookupableRef = isLookupablePaymentRef;
}
