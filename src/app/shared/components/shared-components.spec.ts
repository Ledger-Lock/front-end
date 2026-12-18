import { TestBed } from '@angular/core/testing';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from './empty-state/empty-state.component';
import { IconComponent, IconName } from './icon/icon.component';
import { PageHeaderComponent } from './page-header/page-header.component';
import { StatusBadgeComponent } from './status-badge/status-badge.component';
import { ToastContainerComponent } from './toast-container/toast-container.component';

describe('Shared UI Kit Components', () => {
  it('renders StatusBadgeComponent with formatted label and semantic tone classes', () => {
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

  it('renders PageHeaderComponent and EmptyStateComponent inputs', () => {
    const headerFixture = TestBed.createComponent(PageHeaderComponent);
    headerFixture.componentRef.setInput('eyebrow', 'Wallet');
    headerFixture.componentRef.setInput('title', 'Ledger History');
    headerFixture.componentRef.setInput('subtitle', 'Immutable EGP entries');
    headerFixture.detectChanges();

    expect(headerFixture.nativeElement.textContent).toContain('Ledger History');
    expect(headerFixture.nativeElement.textContent).toContain('Immutable EGP entries');

    const emptyFixture = TestBed.createComponent(EmptyStateComponent);
    emptyFixture.componentRef.setInput('icon', 'receipt');
    emptyFixture.componentRef.setInput('title', 'No transactions');
    emptyFixture.componentRef.setInput('description', 'Top up to get started.');
    emptyFixture.detectChanges();

    expect(emptyFixture.nativeElement.textContent).toContain('No transactions');
    expect(emptyFixture.nativeElement.textContent).toContain('Top up to get started.');
  });

  it('renders ToastContainerComponent items and dismisses on click', () => {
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
  });

  it('renders IconComponent across supported icon names', () => {
    const icons: IconName[] = [
      'wallet',
      'receipt',
      'search',
      'shield',
      'users',
      'file-spreadsheet',
      'building',
      'plus',
      'check',
      'x',
      'alert',
      'clock',
      'arrow-right',
      'log-out',
      'menu',
      'refresh',
      'copy',
    ];
    const fixture = TestBed.createComponent(IconComponent);
    for (const icon of icons) {
      fixture.componentRef.setInput('name', icon);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('svg')).toBeTruthy();
    }
  });
});
