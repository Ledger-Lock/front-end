import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AccountDetails,
  AccountProfile,
  WalletResponse,
  WalletTransactionsResponse,
} from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  EmptyStateComponent,
  IconComponent,
  ShortIdPipe,
  StatusBadgeComponent,
} from '@ledger-lock/shared';
import { LifecycleAction } from '../../account-management.types';

@Component({
  selector: 'll-account-inspector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
  ],
  templateUrl: './account-inspector.component.html',
})
export class AccountInspectorComponent {
  readonly wallet = input.required<WalletResponse>();
  readonly transactions = input.required<WalletTransactionsResponse | null>();
  readonly inspectedDetails = input.required<AccountDetails | null>();
  readonly displayProfile = input.required<AccountProfile | null>();
  readonly inspectedUserId = input.required<string>();
  readonly canUpgrade = input.required<boolean>();
  readonly canActivate = input.required<boolean>();
  readonly canDeactivate = input.required<boolean>();
  readonly canBlock = input.required<boolean>();
  readonly canUnblock = input.required<boolean>();

  readonly backClicked = output<void>();
  readonly idCopied = output<string>();
  readonly actionRequested = output<LifecycleAction>();
}
