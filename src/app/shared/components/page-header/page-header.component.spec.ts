import { TestBed } from '@angular/core/testing';
import { PageHeaderComponent } from './page-header.component';

describe('PageHeaderComponent', () => {
  it('renders eyebrow, title, and subtitle inputs', () => {
    const headerFixture = TestBed.createComponent(PageHeaderComponent);
    headerFixture.componentRef.setInput('eyebrow', 'Wallet');
    headerFixture.componentRef.setInput('title', 'Ledger History');
    headerFixture.componentRef.setInput('subtitle', 'Immutable EGP entries');
    headerFixture.detectChanges();

    expect(headerFixture.nativeElement.textContent).toContain('Ledger History');
    expect(headerFixture.nativeElement.textContent).toContain('Immutable EGP entries');
  });
});
