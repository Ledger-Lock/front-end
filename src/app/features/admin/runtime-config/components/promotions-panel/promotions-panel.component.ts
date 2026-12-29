import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PromotionView } from '@ledger-lock/core/models';
import { EmptyStateComponent, IconComponent, StatusBadgeComponent } from '@ledger-lock/shared';

@Component({
  selector: 'll-promotions-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, StatusBadgeComponent, EmptyStateComponent, IconComponent],
  templateUrl: './promotions-panel.component.html',
})
export class PromotionsPanelComponent {
  readonly promotions = input.required<PromotionView[]>();

  readonly createRequested = output<void>();
  readonly editRequested = output<PromotionView>();
  readonly deleteRequested = output<PromotionView>();
}
