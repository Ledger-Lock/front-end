import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ServiceCategory, ServiceDto } from '@ledger-lock/core/models';
import {
  EgpCurrencyPipe,
  IconComponent,
  SelectFieldComponent,
  SelectOption,
} from '@ledger-lock/shared';

@Component({
  selector: 'll-bill-inquiry-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SelectFieldComponent, IconComponent, EgpCurrencyPipe],
  templateUrl: './bill-inquiry-form.component.html',
})
export class BillInquiryFormComponent {
  readonly categoryPills =
    input.required<readonly { value: ServiceCategory | ''; label: string }[]>();
  readonly categoryFilter = input.required<ServiceCategory | ''>();
  readonly billerOptions = input.required<readonly SelectOption[]>();
  readonly serviceOptions = input.required<readonly SelectOption[]>();
  readonly selectedBillerCode = input.required<string>();
  readonly selectedServiceCode = input.required<string>();
  readonly selectedService = input.required<ServiceDto | null>();
  readonly categoryLabel = input.required<string>();
  readonly dynamicForm = input.required<FormGroup>();
  readonly inquiring = input.required<boolean>();
  readonly isBlocked = input.required<boolean>();
  readonly inquiryError = input.required<string | null>();

  readonly categorySelected = output<ServiceCategory | ''>();
  readonly billerChanged = output<string>();
  readonly serviceChanged = output<string>();
  readonly inquireSubmitted = output<void>();

  isFieldInvalid(name: string): boolean {
    const ctrl = this.dynamicForm().get(name);
    return Boolean(ctrl?.touched && ctrl.invalid);
  }
}
