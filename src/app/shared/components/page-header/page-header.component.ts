import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  template: `
    <div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        @if (eyebrow()) {
          <span class="eyebrow-label">{{ eyebrow() }}</span>
        }
        <h1 class="mt-2 text-3xl font-medium tracking-[-0.02em] text-ink-black sm:text-h2">
          {{ title() }}
        </h1>
        @if (subtitle()) {
          <p class="mt-2 max-w-2xl text-body-paragraph text-granite">{{ subtitle() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <ng-content />
      </div>
    </div>
  `,
})
export class PageHeaderComponent {
  readonly eyebrow = input<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
