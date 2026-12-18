import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'll-brand-logo',
  standalone: true,
  templateUrl: './brand-logo.component.html',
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
