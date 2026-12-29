import { Component, inject, signal } from '@angular/core';
import { ToastService, ToastTone } from '@ledger-lock/core/services/toast.service';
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

const SWIPE_DISMISS_THRESHOLD_PX = 72;

@Component({
  selector: 'll-toast-container',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './toast-container.component.html',
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);

  private readonly draggingId = signal<number | null>(null);
  private readonly dragOffsetX = signal(0);
  private dragStartX = 0;

  protected toneBorder(tone: ToastTone): string {
    return TONE_BORDER[tone];
  }

  protected toneIcon(tone: ToastTone): IconName {
    return TONE_ICON[tone];
  }

  protected toastTransform(id: number): string {
    return this.draggingId() === id ? `translateX(${this.dragOffsetX()}px)` : 'translateX(0px)';
  }

  protected toastOpacity(id: number): number {
    if (this.draggingId() !== id) {
      return 1;
    }
    return Math.max(0.25, 1 - Math.abs(this.dragOffsetX()) / 180);
  }

  protected onPointerDown(id: number, event: PointerEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('button')) {
      return;
    }
    this.draggingId.set(id);
    this.dragStartX = event.clientX;
    this.dragOffsetX.set(0);
  }

  protected onPointerMove(id: number, event: PointerEvent): void {
    if (this.draggingId() !== id) {
      return;
    }
    this.dragOffsetX.set(event.clientX - this.dragStartX);
  }

  protected onPointerUp(id: number): void {
    if (this.draggingId() !== id) {
      return;
    }
    const delta = this.dragOffsetX();
    this.resetDrag();
    if (Math.abs(delta) >= SWIPE_DISMISS_THRESHOLD_PX) {
      this.toastService.dismiss(id);
    }
  }

  protected resetDrag(): void {
    this.draggingId.set(null);
    this.dragOffsetX.set(0);
  }
}
