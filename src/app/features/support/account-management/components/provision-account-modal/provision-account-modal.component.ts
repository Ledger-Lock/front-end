import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { IconComponent, SelectFieldComponent, SelectOption } from '@ledger-lock/shared';

export interface PasswordCheckItem {
  key: string;
  label: string;
  met: boolean;
}

@Component({
  selector: 'll-provision-account-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SelectFieldComponent, IconComponent],
  templateUrl: './provision-account-modal.component.html',
})
export class ProvisionAccountModalComponent {
  readonly open = input.required<boolean>();
  readonly form = input.required<FormGroup>();
  readonly roleOptions = input.required<readonly SelectOption[]>();
  readonly passwordChecks = input.required<readonly PasswordCheckItem[]>();
  readonly submitting = input.required<boolean>();
  readonly error = input.required<string | null>();
  readonly showPassword = input.required<boolean>();
  readonly showConfirmPassword = input.required<boolean>();

  readonly submitted = output<void>();
  readonly closed = output<void>();
  readonly passwordToggled = output<void>();
  readonly confirmPasswordToggled = output<void>();

  protected get confirmPasswordTouched(): boolean {
    return Boolean(this.form().get('confirmPassword')?.touched);
  }
}
