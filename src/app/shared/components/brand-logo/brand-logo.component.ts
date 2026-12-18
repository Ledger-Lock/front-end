import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  template: `
    <span class="inline-flex items-center gap-2 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="16 16 88 102"
        aria-hidden="true"
        [class]="markClass()"
      >
        <path
          d="M40 62V44a20 20 0 0 1 40 0v18"
          fill="none"
          stroke="var(--color-ledger-emerald)"
          stroke-width="10"
          stroke-linecap="round"
        />
        <rect x="20" y="56" width="80" height="58" rx="16" fill="var(--color-ledger-pine)" />
        <rect
          x="36"
          y="76"
          width="30"
          height="18"
          rx="9"
          fill="none"
          stroke="var(--color-white)"
          stroke-width="5"
        />
        <rect
          x="54"
          y="76"
          width="30"
          height="18"
          rx="9"
          fill="none"
          stroke="var(--color-ledger-emerald)"
          stroke-width="5"
        />
      </svg>
      <span [class]="textClass()">
        <span class="text-ledger-pine">Ledger</span>
        <span class="text-ledger-emerald-dark">Lock</span>
      </span>
    </span>
  `,
})
export class BrandLogoComponent {
  readonly size = input<'sm' | 'md'>('sm');

  protected readonly markClass = computed(() =>
    this.size() === 'md' ? 'h-8 w-auto shrink-0' : 'h-7 w-auto shrink-0',
  );

  protected readonly textClass = computed(() =>
    this.size() === 'md'
      ? 'inline-flex translate-y-[3.5px] items-center gap-1.5 text-2xl font-semibold leading-none tracking-[-0.02em]'
      : 'inline-flex translate-y-[2.5px] items-center gap-1 text-lg font-semibold leading-none tracking-[-0.02em]',
  );
}
