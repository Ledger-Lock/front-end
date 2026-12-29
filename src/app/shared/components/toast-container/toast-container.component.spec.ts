import { TestBed } from '@angular/core/testing';
import { ToastService } from '@ledger-lock/core/services/toast.service';
import { ToastContainerComponent } from './toast-container.component';

describe('ToastContainerComponent', () => {
  it('renders toast items and dismisses via click or horizontal swipe', () => {
    const toastService = TestBed.inject(ToastService);
    toastService.clear();
    toastService.success('Top-up credited', 'EGP 250.00 added', 0);

    const fixture = TestBed.createComponent(ToastContainerComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Top-up credited');
    const dismissBtn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    dismissBtn.click();
    fixture.detectChanges();

    expect(toastService.toasts().length).toBe(0);

    toastService.info('Swipe me', 'Drag horizontally', 0);
    fixture.detectChanges();
    const toastCard = fixture.nativeElement.querySelector(
      '[aria-live="polite"] > div',
    ) as HTMLElement;
    toastCard.dispatchEvent(new PointerEvent('pointerdown', { clientX: 0, bubbles: true }));
    toastCard.dispatchEvent(new PointerEvent('pointermove', { clientX: 120, bubbles: true }));
    toastCard.dispatchEvent(new PointerEvent('pointerup', { clientX: 120, bubbles: true }));
    fixture.detectChanges();

    expect(toastService.toasts().length).toBe(0);
  });
});
