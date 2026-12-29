import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { PagedPaymentsResponse, PaymentSummary } from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  EmptyStateComponent,
  IconComponent,
  SelectFieldComponent,
  SelectOption,
  ShortIdPipe,
  StatusBadgeComponent,
  formatCategoryLabel,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-payment-queue',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
  ],
  templateUrl: './payment-queue.component.html',
})
export class PaymentQueueComponent {
  readonly filterForm = input.required<FormGroup>();
  readonly statusOptions = input.required<readonly SelectOption[]>();
  readonly billerOptions = input.required<readonly SelectOption[]>();
  readonly queue = input.required<PagedPaymentsResponse | null>();
  readonly loading = input.required<boolean>();
  readonly error = input.required<string | null>();

  readonly filtersApplied = output<void>();
  readonly filtersReset = output<void>();
  readonly retried = output<void>();
  readonly paymentSelected = output<PaymentSummary>();
  readonly textCopied = output<{ value: string; label: string }>();
  readonly pageChanged = output<number>();

  protected readonly formatCategory = formatCategoryLabel;
}
