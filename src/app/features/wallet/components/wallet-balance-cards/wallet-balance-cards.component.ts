import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { WalletResponse } from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  IconComponent,
  ShortIdPipe,
  StatusBadgeComponent,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-wallet-balance-cards',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusBadgeComponent, IconComponent, EgpCurrencyPipe, ShortIdPipe],
  templateUrl: './wallet-balance-cards.component.html',
})
export class WalletBalanceCardsComponent {
  readonly wallet = input.required<WalletResponse | null>();
  readonly loading = input.required<boolean>();
  readonly error = input.required<string | null>();
  readonly dailyLimit = input.required<number>();
  readonly verificationLevel = input.required<string | null>();

  readonly retried = output<void>();
  readonly walletIdCopied = output<string>();
}
