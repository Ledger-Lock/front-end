import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PaymentInquiryResponse } from '@ledger-lock/core/models';
import {
  CustomerPickerComponent,
  EgpCurrencyPipe,
  EmptyStateComponent,
  IconComponent,
  ShortIdPipe,
  StatusBadgeComponent,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-bill-quote-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    CustomerPickerComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
  ],
  templateUrl: './bill-quote-summary.component.html',
})
export class BillQuoteSummaryComponent {
  readonly quote = input.required<PaymentInquiryResponse | null>();
  readonly isAgent = input.required<boolean>();
  readonly agentPayerUserId = input.required<string>();
  readonly shortfallAmount = input.required<string | null>();
  readonly payError = input.required<string | null>();
  readonly hasInsufficientFundsError = input.required<boolean>();
  readonly paying = input.required<boolean>();
  readonly isBlocked = input.required<boolean>();
  readonly idempotencyKey = input.required<string>();

  readonly agentCustomerSelected = output<string>();
  readonly payClicked = output<void>();
  readonly idempotencyKeyCopied = output<void>();
}
