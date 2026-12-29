import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { IconComponent } from '@ledger-lock/shared';

@Component({
  selector: 'll-service-form-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  templateUrl: './service-form-modal.component.html',
})
export class ServiceFormModalComponent {
  readonly open = input.required<boolean>();
  readonly targetBillerCode = input.required<string>();
  readonly form = input.required<FormGroup>();
  readonly submitting = input.required<boolean>();

  readonly submitted = output<void>();
  readonly closed = output<void>();
}
