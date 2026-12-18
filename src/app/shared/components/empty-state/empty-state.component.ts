import { Component, input } from '@angular/core';
import { IconComponent, IconName } from '../icon/icon.component';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div
      class="surface-stadium flex flex-col items-center justify-center border border-dust-taupe/70 bg-lifted-cream px-6 py-12 text-center"
    >
      <div
        class="flex h-12 w-12 items-center justify-center rounded-full bg-canvas-cream text-ink-black"
      >
        <app-icon [name]="icon()" [size]="22" />
      </div>
      <h2 class="mt-4 text-lg font-medium tracking-[-0.01em] text-ink-black">{{ title() }}</h2>
      @if (description()) {
        <p class="mt-1.5 max-w-md text-sm text-granite">{{ description() }}</p>
      }
      <div class="mt-6">
        <ng-content />
      </div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('search');
  readonly title = input.required<string>();
  readonly description = input<string>();
}
