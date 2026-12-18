import { Component, input } from '@angular/core';

export type IconName =
  | 'wallet'
  | 'receipt'
  | 'search'
  | 'shield'
  | 'users'
  | 'file-spreadsheet'
  | 'building'
  | 'plus'
  | 'check'
  | 'x'
  | 'alert'
  | 'clock'
  | 'arrow-left'
  | 'arrow-right'
  | 'log-out'
  | 'menu'
  | 'refresh'
  | 'copy'
  | 'eye'
  | 'eye-off';

@Component({
  selector: 'll-icon',
  standalone: true,
  templateUrl: './icon.component.html',
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(18);
}
