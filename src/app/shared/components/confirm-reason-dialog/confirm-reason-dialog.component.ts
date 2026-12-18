import { Component, HostListener, effect, inject, input, output } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { IconComponent } from '../icon/icon.component';

function nonBlankValidator(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value.trim().length > 0 ? null : { blank: true };
}

@Component({
  selector: 'll-confirm-reason-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  templateUrl: './confirm-reason-dialog.component.html',
})
export class ConfirmReasonDialogComponent {
  private readonly fb = inject(FormBuilder);

  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly placeholder = input<string>('Enter a clear audit reason...');
  readonly confirmLabel = input<string>('Confirm');
  readonly destructive = input<boolean>(false);
  readonly submitting = input<boolean>(false);

  readonly confirmed = output<string>();
  readonly cancelled = output<void>();

  protected readonly titleId = 'confirm-reason-dialog-title';
  protected readonly form = this.fb.nonNullable.group({
    reason: ['', [Validators.required, nonBlankValidator, Validators.maxLength(500)]],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.form.reset({ reason: '' });
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open() && !this.submitting()) {
      this.cancel();
    }
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.confirmed.emit(this.form.controls.reason.value.trim());
  }

  protected cancel(): void {
    this.cancelled.emit();
  }
}
