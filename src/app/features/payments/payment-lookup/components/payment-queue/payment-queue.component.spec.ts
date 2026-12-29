import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { PagedPaymentsResponse } from '@ledger-lock/core/models';
import { PaymentQueueComponent } from './payment-queue.component';

describe('PaymentQueueComponent', () => {
  function setup(
    overrides: {
      queue?: PagedPaymentsResponse | null;
      loading?: boolean;
      error?: string | null;
    } = {},
  ) {
    const filterForm = new FormGroup({
      query: new FormControl(''),
      status: new FormControl(''),
      billerCode: new FormControl(''),
    });

    const fixture = TestBed.createComponent(PaymentQueueComponent);
    fixture.componentRef.setInput('filterForm', filterForm);
    fixture.componentRef.setInput('statusOptions', [{ value: '', label: 'All statuses' }]);
    fixture.componentRef.setInput('billerOptions', [{ value: '', label: 'All billers' }]);
    fixture.componentRef.setInput('queue', overrides.queue ?? null);
    fixture.componentRef.setInput('loading', overrides.loading ?? false);
    fixture.componentRef.setInput('error', overrides.error ?? null);
    fixture.detectChanges();
    return fixture;
  }

  it('renders payment rows, pagination, and emits selection, copy, and page events', () => {
    const item = {
      id: 'pay-1',
      paymentReference: 'LL-11111111-1111-1111-1111-111111111111',
      payerUserId: 'u-1',
      initiatedByUserId: 'u-1',
      billerCode: 'ELECTROCO',
      serviceCategory: 'ELECTRICITY' as const,
      customerIdentifier: '12345',
      billAmount: 100,
      serviceFee: 2.5,
      totalAmount: 102.5,
      status: 'COMPLETED' as const,
      createdAt: '2026-12-18T10:00:00Z',
      updatedAt: '2026-12-18T10:00:00Z',
    };

    const fixture = setup({
      queue: {
        items: [item],
        page: 0,
        size: 10,
        totalElements: 15,
        totalPages: 2,
      },
    });

    const selected: unknown[] = [];
    const copied: unknown[] = [];
    const pages: number[] = [];
    fixture.componentInstance.paymentSelected.subscribe((p) => selected.push(p));
    fixture.componentInstance.textCopied.subscribe((t) => copied.push(t));
    fixture.componentInstance.pageChanged.subscribe((p) => pages.push(p));

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    );
    buttons.find((b) => b.textContent?.includes('Inspect'))?.click();
    expect(selected).toEqual([item]);

    const copyBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Copy payment reference"]',
    ) as HTMLButtonElement;
    copyBtn.click();
    expect(copied).toEqual([{ value: item.paymentReference, label: 'Payment reference' }]);

    buttons.find((b) => b.textContent?.trim() === 'Next')?.click();
    expect(pages).toEqual([1]);
  });

  it('renders error alert with retry and loading skeleton', () => {
    const errFixture = setup({ error: 'Queue offline' });
    const retried: boolean[] = [];
    errFixture.componentInstance.retried.subscribe(() => retried.push(true));

    expect(errFixture.nativeElement.textContent).toContain('Queue offline');
    const retryBtn = Array.from(
      errFixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    expect(retried).toEqual([true]);

    const loadFixture = setup({ loading: true });
    expect(loadFixture.nativeElement.querySelectorAll('.animate-pulse').length).toBe(3);
  });
});
