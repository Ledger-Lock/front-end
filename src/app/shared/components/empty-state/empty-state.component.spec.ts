import { TestBed } from '@angular/core/testing';
import { EmptyStateComponent } from './empty-state.component';

describe('EmptyStateComponent', () => {
  it('renders icon, title, and description inputs', () => {
    const emptyFixture = TestBed.createComponent(EmptyStateComponent);
    emptyFixture.componentRef.setInput('icon', 'receipt');
    emptyFixture.componentRef.setInput('title', 'No transactions');
    emptyFixture.componentRef.setInput('description', 'Top up to get started.');
    emptyFixture.detectChanges();

    expect(emptyFixture.nativeElement.textContent).toContain('No transactions');
    expect(emptyFixture.nativeElement.textContent).toContain('Top up to get started.');
  });
});
