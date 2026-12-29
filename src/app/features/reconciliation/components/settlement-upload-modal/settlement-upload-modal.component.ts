import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { IconComponent, SelectFieldComponent, SelectOption } from '@ledger-lock/shared';

@Component({
  selector: 'll-settlement-upload-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SelectFieldComponent, IconComponent],
  templateUrl: './settlement-upload-modal.component.html',
})
export class SettlementUploadModalComponent {
  readonly open = input.required<boolean>();
  readonly form = input.required<FormGroup>();
  readonly billerOptions = input.required<readonly SelectOption[]>();
  readonly selectedFileName = input.required<string | null>();
  readonly uploading = input.required<boolean>();
  readonly error = input.required<string | null>();

  readonly submitted = output<void>();
  readonly closed = output<void>();
  readonly fileSelected = output<Event>();
}
