import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { IconComponent, SelectFieldComponent, SelectOption } from '@ledger-lock/shared';

@Component({
  selector: 'll-biller-form-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SelectFieldComponent, IconComponent],
  templateUrl: './biller-form-modal.component.html',
})
export class BillerFormModalComponent {
  readonly mode = input.required<'create-biller' | 'edit-biller' | 'add-service' | null>();
  readonly form = input.required<FormGroup>();
  readonly protocolOptions = input.required<readonly SelectOption[]>();
  readonly submitting = input.required<boolean>();

  readonly submitted = output<void>();
  readonly closed = output<void>();
}
