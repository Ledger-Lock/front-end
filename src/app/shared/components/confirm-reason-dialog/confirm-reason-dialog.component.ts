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
  selector: 'app-confirm-reason-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-ink-black/45 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId"
      >
        <div class="surface-stadium w-full max-w-lg bg-lifted-cream p-7 card-halo">
          <div class="flex items-start justify-between gap-4">
            <div>
              <span class="eyebrow-label">Audit Reason Required</span>
              <h2
                [id]="titleId"
                class="mt-2 text-2xl font-medium tracking-[-0.02em] text-ink-black"
              >
                {{ title() }}
              </h2>
            </div>
            <button
              type="button"
              (click)="cancel()"
              aria-label="Close dialog"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-dust-taupe text-ink-black transition-colors hover:bg-canvas-cream"
            >
              <app-icon name="x" [size]="16" />
            </button>
          </div>

          @if (description()) {
            <p class="mt-2 text-sm text-granite">{{ description() }}</p>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-5">
            <label for="audit-reason-input" class="block text-sm font-medium text-ink-black">
              Reason
            </label>
            <textarea
              id="audit-reason-input"
              formControlName="reason"
              rows="3"
              [placeholder]="placeholder()"
              class="mt-2 w-full rounded-[20px] border border-dust-taupe bg-white px-4 py-3 text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
            ></textarea>

            <div class="mt-1.5 flex items-center justify-between text-xs text-slate-gray">
              @if (form.controls.reason.touched && form.controls.reason.invalid) {
                <span class="text-rose-700">
                  Please enter a non-blank reason (max 500 characters).
                </span>
              } @else {
                <span>Recorded in immutable audit logs.</span>
              }
              <span class="tabular-nums font-mono">
                {{ form.controls.reason.value.length }}/500
              </span>
            </div>

            <div class="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" (click)="cancel()" class="btn-outlined-pill">Cancel</button>
              <button
                type="submit"
                [disabled]="form.invalid || submitting()"
                class="btn-ink-pill disabled:cursor-not-allowed disabled:opacity-50"
                [class.bg-rose-700]="destructive()"
                [class.border-rose-700]="destructive()"
              >
                @if (submitting()) {
                  <span>Submitting...</span>
                } @else {
                  <span>{{ confirmLabel() }}</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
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
