import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CustomerLookupItem } from '@ledger-lock/core/models';
import { WalletApiService } from '@ledger-lock/core/services';
import { CustomerPickerComponent } from './customer-picker.component';

const MOCK_CUSTOMERS: CustomerLookupItem[] = [
  {
    id: '22222222-2222-2222-2222-222222222222',
    fullName: 'Nadia Hassan',
    email: 'nadia@ledgerlock.app',
    phoneNumber: '+201001234567',
    verificationLevel: 'VERIFIED',
    active: true,
  },
];

describe('CustomerPickerComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('searches customers by name or phone with debounce and emits selected customer ID', () => {
    vi.useFakeTimers();
    const searchCustomersSpy = vi.fn().mockReturnValue(of(MOCK_CUSTOMERS));

    TestBed.configureTestingModule({
      imports: [CustomerPickerComponent],
      providers: [{ provide: WalletApiService, useValue: { searchCustomers: searchCustomersSpy } }],
    });

    const fixture = TestBed.createComponent(CustomerPickerComponent);
    fixture.detectChanges();

    const emitted: string[] = [];
    const sub = fixture.componentInstance.customerSelected.subscribe((id) => emitted.push(id));

    const input = fixture.nativeElement.querySelector(
      'input[aria-label="Search customer"]',
    ) as HTMLInputElement;
    input.value = 'nadia';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect(searchCustomersSpy).toHaveBeenCalledWith('nadia');
    expect(fixture.nativeElement.textContent).toContain('Nadia Hassan');
    expect(fixture.nativeElement.textContent).toContain('+201001234567');

    const optionBtn = fixture.nativeElement.querySelector(
      'ul[aria-label="Matching customers"] button',
    ) as HTMLButtonElement;
    optionBtn.click();
    fixture.detectChanges();

    expect(emitted).toEqual(['22222222-2222-2222-2222-222222222222']);
    expect(fixture.nativeElement.textContent).toContain('Nadia Hassan');

    const clearBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Change selected customer"]',
    ) as HTMLButtonElement;
    clearBtn.click();
    fixture.detectChanges();
    expect(emitted).toEqual(['22222222-2222-2222-2222-222222222222', '']);
    sub.unsubscribe();
  });

  it('accepts a pasted UUID directly as fallback and handles API error gracefully', () => {
    vi.useFakeTimers();
    const searchCustomersSpy = vi
      .fn()
      .mockReturnValue(throwError(() => new Error('Network error')));

    TestBed.configureTestingModule({
      imports: [CustomerPickerComponent],
      providers: [{ provide: WalletApiService, useValue: { searchCustomers: searchCustomersSpy } }],
    });

    const fixture = TestBed.createComponent(CustomerPickerComponent);
    fixture.detectChanges();

    const emitted: string[] = [];
    const sub = fixture.componentInstance.customerSelected.subscribe((id) => emitted.push(id));

    const input = fixture.nativeElement.querySelector(
      'input[aria-label="Search customer"]',
    ) as HTMLInputElement;
    input.value = '33333333-3333-3333-3333-333333333333';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(emitted).toEqual(['33333333-3333-3333-3333-333333333333']);

    input.value = 'ab';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(300);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Network error');

    input.value = 'a';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    document.body.click();
    fixture.detectChanges();
    sub.unsubscribe();
  });
});
