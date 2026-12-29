import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NotificationView, PaymentView } from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  IconComponent,
  ShortIdPipe,
  StatusBadgeComponent,
  formatCategoryLabel,
} from '@ledger-lock/shared';
import { DetailTab, RefundModalMode } from '../../payment-lookup.types';

@Component({
  selector: 'll-payment-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, StatusBadgeComponent, IconComponent, EgpCurrencyPipe, ShortIdPipe],
  templateUrl: './payment-detail.component.html',
})
export class PaymentDetailComponent {
  readonly payment = input.required<PaymentView>();
  readonly notifications = input.required<NotificationView[]>();
  readonly activeTab = input.required<DetailTab>();
  readonly isPendingStatus = input.required<boolean>();
  readonly refreshing = input.required<boolean>();
  readonly failureReason = input.required<string | null>();
  readonly canRequestRefund = input.required<boolean>();
  readonly canReviewRefund = input.required<boolean>();

  readonly backClicked = output<void>();
  readonly refreshClicked = output<void>();
  readonly tabSelected = output<DetailTab>();
  readonly modalRequested = output<RefundModalMode>();
  readonly textCopied = output<{ value: string; label: string }>();

  protected readonly formatCategory = formatCategoryLabel;
}
