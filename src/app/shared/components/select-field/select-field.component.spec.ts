import { TestBed } from '@angular/core/testing';
import { SelectFieldComponent } from './select-field.component';

describe('SelectFieldComponent', () => {
  it('renders options, selects values, and supports CVA and Escape/outside close', () => {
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

  it('filters options when searchable is true', () => {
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
