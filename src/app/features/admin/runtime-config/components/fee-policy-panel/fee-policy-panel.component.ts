import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'll-fee-policy-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './fee-policy-panel.component.html',
})
export class FeePolicyPanelComponent {
  readonly form = input.required<FormGroup>();
  readonly updatedAt = input.required<string | null>();
  readonly agentRatePercent = input.required<string>();
  readonly mobileRatePercent = input.required<string>();
  readonly saving = input.required<boolean>();

  readonly saved = output<void>();
}
