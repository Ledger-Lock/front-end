import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AccountDetails, PagedAccountsResponse } from '@ledger-lock/core/models';
import {
  EmptyStateComponent,
  IconComponent,
  SelectFieldComponent,
  SelectOption,
  ShortIdPipe,
  StatusBadgeComponent,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-account-directory',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    ShortIdPipe,
  ],
  templateUrl: './account-directory.component.html',
})
export class AccountDirectoryComponent {
  readonly filterForm = input.required<FormGroup>();
  readonly roleOptions = input.required<readonly SelectOption[]>();
  readonly directory = input.required<PagedAccountsResponse | null>();
  readonly loading = input.required<boolean>();
  readonly error = input.required<string | null>();

  readonly searched = output<void>();
  readonly filtersReset = output<void>();
  readonly retried = output<void>();
  readonly accountSelected = output<AccountDetails>();
  readonly userIdCopied = output<string>();
  readonly pageChanged = output<number>();
}
