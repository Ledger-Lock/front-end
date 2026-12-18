import { Component, inject } from '@angular/core';
import { ToastService, ToastTone } from '../../../core/services/toast.service';
import { IconComponent, IconName } from '../icon/icon.component';

const TONE_BORDER: Record<ToastTone, string> = {
  success: 'border-ledger-emerald/60',
  error: 'border-rose-400',
  warning: 'border-amber-400',
  info: 'border-link-blue/40',
};

const TONE_ICON: Record<ToastTone, IconName> = {
  success: 'check',
  error: 'alert',
  warning: 'alert',
  info: 'clock',
};

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div
      aria-live="polite"
      class="pointer-events-none fixed top-5 right-5 z-50 flex w-full max-w-sm flex-col gap-3"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex items-start gap-3 rounded-[20px] border bg-lifted-cream p-4 text-ink-black card-halo"
          [class]="toneBorder(toast.tone)"
        >
          <app-icon [name]="toneIcon(toast.tone)" [size]="18" class="mt-0.5 text-ink-black" />
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-ink-black">{{ toast.title }}</div>
            @if (toast.message) {
              <p class="mt-0.5 text-xs text-granite">{{ toast.message }}</p>
            }
          </div>
          <button
            type="button"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Dismiss notification"
            class="rounded-full p-1 text-slate-gray transition-colors hover:bg-canvas-cream hover:text-ink-black"
          >
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);

  protected toneBorder(tone: ToastTone): string {
    return TONE_BORDER[tone];
  }

  protected toneIcon(tone: ToastTone): IconName {
    return TONE_ICON[tone];
  }
}
