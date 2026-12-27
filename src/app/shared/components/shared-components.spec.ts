import { TestBed } from '@angular/core/testing';
import {
  type Event as RouterEvent,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { Subject } from 'rxjs';
import { LoadingBarService } from '../../core/services/loading-bar.service';
import { ToastService } from '../../core/services/toast.service';
import { BrandLogoComponent } from './brand-logo/brand-logo.component';
import { EmptyStateComponent } from './empty-state/empty-state.component';
import { IconComponent, IconName } from './icon/icon.component';
import { PageHeaderComponent } from './page-header/page-header.component';
import { SelectFieldComponent } from './select-field/select-field.component';
import { StatusBadgeComponent } from './status-badge/status-badge.component';
import { ToastContainerComponent } from './toast-container/toast-container.component';
import { TopLoadingBarComponent } from './top-loading-bar/top-loading-bar.component';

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

  it('renders BrandLogoComponent with mark svg and Ledger Lock HTML text', () => {
    const fixture = TestBed.createComponent(BrandLogoComponent);
    fixture.detectChanges();
    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;
    expect(svg).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Ledger');
    expect(fixture.nativeElement.textContent).toContain('Lock');

    fixture.componentRef.setInput('size', 'md');
    fixture.detectChanges();
    expect(svg.getAttribute('class')).toContain('h-8');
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
      'arrow-left',
      'arrow-right',
      'log-out',
      'menu',
      'refresh',
      'copy',
      'eye',
      'eye-off',
    ];
    const fixture = TestBed.createComponent(IconComponent);
    for (const icon of icons) {
      fixture.componentRef.setInput('name', icon);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('svg')).toBeTruthy();
    }
  });

  it('renders TopLoadingBarComponent during router navigation and HTTP requests', () => {
    const events$ = new Subject<RouterEvent>();
    TestBed.overrideProvider(Router, {
      useValue: { events: events$.asObservable() },
    });

    const loadingBar = TestBed.inject(LoadingBarService);
    const fixture = TestBed.createComponent(TopLoadingBarComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    events$.next(new NavigationStart(1, '/dashboard'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeTruthy();

    events$.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    events$.next(new NavigationStart(2, '/pay'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeTruthy();

    events$.next(new NavigationCancel(2, '/pay', 'cancelled'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    events$.next(new NavigationStart(3, '/oops'));
    fixture.detectChanges();
    events$.next(new NavigationError(3, '/oops', new Error('failed')));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    loadingBar.startRequest();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeTruthy();
    loadingBar.endRequest();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();
  });

  it('renders SelectFieldComponent, selects options, and supports CVA and Escape/outside close', () => {
    const fixture = TestBed.createComponent(SelectFieldComponent);
    fixture.componentRef.setInput('options', [
      { value: 'CARD', label: 'Simulated Card' },
      { value: 'CASH', label: 'Agent Cash', description: 'Deposit via agent' },
    ]);
    fixture.componentRef.setInput('ariaLabel', 'Payment method');
    fixture.detectChanges();

    const changed: string[] = [];
    const sub = fixture.componentInstance.valueChange.subscribe((v) => changed.push(v));

    fixture.componentInstance.writeValue('CARD');
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector(
      'button[aria-label="Payment method"]',
    ) as HTMLButtonElement;
    expect(trigger.textContent).toContain('Simulated Card');

    trigger.click();
    fixture.detectChanges();
    const options = fixture.nativeElement.querySelectorAll(
      'button[role="menuitemradio"]',
    ) as NodeListOf<HTMLButtonElement>;
    expect(options.length).toBe(2);

    options[1].click();
    fixture.detectChanges();
    expect(changed).toEqual(['CASH']);
    expect(fixture.nativeElement.querySelector('[role="menu"]')).toBeNull();

    trigger.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="menu"]')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="menu"]')).toBeNull();

    trigger.click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="menu"]')).toBeNull();

    fixture.componentInstance.setDisabledState(true);
    fixture.detectChanges();
    expect(trigger.disabled).toBe(true);
    sub.unsubscribe();
  });

  it('filters options inside SelectFieldComponent when searchable is true', () => {
    const fixture = TestBed.createComponent(SelectFieldComponent);
    fixture.componentRef.setInput('searchable', true);
    fixture.componentRef.setInput('ariaLabel', 'Biller');
    fixture.componentRef.setInput('options', [
      { value: 'ELECTROCO', label: 'ElectroCo' },
      { value: 'AQUACO', label: 'AquaCo Water' },
    ]);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      'button[aria-label="Biller"]',
    ) as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      'input[aria-label="Filter dropdown options"]',
    ) as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    searchInput.value = 'aqua';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const filtered = fixture.nativeElement.querySelectorAll('button[role="menuitemradio"]');
    expect(filtered.length).toBe(1);
    expect(filtered[0].textContent).toContain('AquaCo Water');
  });
});
