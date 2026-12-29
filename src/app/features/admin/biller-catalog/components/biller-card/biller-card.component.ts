import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BillerDto } from '@ledger-lock/core/models';
import { StatusBadgeComponent } from '@ledger-lock/shared';

@Component({
  selector: 'll-biller-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusBadgeComponent],
  templateUrl: './biller-card.component.html',
})
export class BillerCardComponent {
  readonly biller = input.required<BillerDto>();
  readonly toggling = input.required<boolean>();

  readonly editClicked = output<BillerDto>();
  readonly toggleClicked = output<BillerDto>();
  readonly addServiceClicked = output<string>();
}
