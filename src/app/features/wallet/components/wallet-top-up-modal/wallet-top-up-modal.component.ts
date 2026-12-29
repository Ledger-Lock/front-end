import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  CustomerPickerComponent,
  IconComponent,
  SelectFieldComponent,
  SelectOption,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-wallet-top-up-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SelectFieldComponent, CustomerPickerComponent, IconComponent],
  templateUrl: './wallet-top-up-modal.component.html',
})
export class WalletTopUpModalComponent {
  readonly open = input.required<boolean>();
  readonly form = input.required<FormGroup>();
  readonly isAgent = input.required<boolean>();
  readonly presets = input.required<readonly number[]>();
  readonly methodOptions = input.required<readonly SelectOption[]>();
  readonly submitting = input.required<boolean>();
  readonly error = input.required<string | null>();

  readonly submitted = output<void>();
  readonly closed = output<void>();
  readonly presetSelected = output<number>();
  readonly customerSelected = output<string>();

  protected get amountInvalid(): boolean {
    const ctrl = this.form().get('amount');
    return Boolean(ctrl?.touched && ctrl.invalid);
  }
}
