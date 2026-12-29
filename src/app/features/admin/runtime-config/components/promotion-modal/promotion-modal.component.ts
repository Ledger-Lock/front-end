import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { IconComponent, SelectFieldComponent, SelectOption } from '@ledger-lock/shared';

@Component({
  selector: 'll-promotion-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SelectFieldComponent, IconComponent],
  templateUrl: './promotion-modal.component.html',
})
export class PromotionModalComponent {
  readonly open = input.required<boolean>();
  readonly editing = input.required<boolean>();
  readonly form = input.required<FormGroup>();
  readonly billerOptions = input.required<readonly SelectOption[]>();
  readonly submitting = input.required<boolean>();
  readonly error = input.required<string | null>();

  readonly submitted = output<void>();
  readonly closed = output<void>();
}
