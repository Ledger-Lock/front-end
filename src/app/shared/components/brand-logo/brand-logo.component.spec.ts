import { TestBed } from '@angular/core/testing';
import { BrandLogoComponent } from './brand-logo.component';

describe('BrandLogoComponent', () => {
  it('renders mark svg and Ledger Lock HTML text', () => {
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
});
