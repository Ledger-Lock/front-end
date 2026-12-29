import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReconciliationDiscrepancy, ReconciliationReportView } from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  SelectFieldComponent,
  SelectOption,
  StatusBadgeComponent,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-discrepancy-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SelectFieldComponent, StatusBadgeComponent, EgpCurrencyPipe],
  templateUrl: './discrepancy-table.component.html',
})
export class DiscrepancyTableComponent {
  readonly report = input.required<ReconciliationReportView>();
  readonly filteredDiscrepancies = input.required<readonly ReconciliationDiscrepancy[]>();
  readonly discrepancyQuery = input.required<string>();
  readonly discrepancyTypeFilter = input.required<string>();
  readonly discrepancyTypeOptions = input.required<readonly SelectOption[]>();

  readonly queryChanged = output<Event>();
  readonly typeChanged = output<string>();
}
