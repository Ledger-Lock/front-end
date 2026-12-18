import { TestBed } from '@angular/core/testing';
import { ConfirmReasonDialogComponent } from './confirm-reason-dialog.component';

describe('ConfirmReasonDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmReasonDialogComponent],
    }).compileComponents();
  });

  it('rejects whitespace-only reasons and emits trimmed reason on valid submit', () => {
    const fixture = TestBed.createComponent(ConfirmReasonDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('title', 'Approve Refund');
    fixture.detectChanges();

    const emitted: string[] = [];
    fixture.componentInstance.confirmed.subscribe((value) => emitted.push(value));

    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;

    textarea.value = '   ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    expect(emitted).toEqual([]);

    textarea.value = '  Verified duplicate charge  ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));

    expect(emitted).toEqual(['Verified duplicate charge']);
  });
});
