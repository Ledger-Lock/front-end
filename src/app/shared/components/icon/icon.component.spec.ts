import { TestBed } from '@angular/core/testing';
import { IconComponent, IconName } from './icon.component';

describe('IconComponent', () => {
  it('renders svg across all supported icon names', () => {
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
});
