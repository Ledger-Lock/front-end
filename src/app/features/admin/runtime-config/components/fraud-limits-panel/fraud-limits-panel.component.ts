import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'll-fraud-limits-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './fraud-limits-panel.component.html',
})
export class FraudLimitsPanelComponent {
  readonly form = input.required<FormGroup>();
  readonly updatedAt = input.required<string | null>();
  readonly saving = input.required<boolean>();

  readonly saved = output<void>();
}
