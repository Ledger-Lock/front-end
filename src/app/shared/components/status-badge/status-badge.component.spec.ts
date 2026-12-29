import { TestBed } from '@angular/core/testing';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  it('renders formatted label and semantic tone classes', () => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', 'REFUND_REQUESTED');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('REFUND REQUESTED');
    expect(fixture.nativeElement.querySelector('span')?.className).toContain('bg-amber-100');

    fixture.componentRef.setInput('status', 'COMPLETED');
    fixture.componentRef.setInput('label', 'Settled');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('Settled');
    expect(fixture.nativeElement.querySelector('span')?.className).toContain('bg-ledger-emerald');
  });
});
