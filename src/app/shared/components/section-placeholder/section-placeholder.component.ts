import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { PageHeaderComponent } from '../page-header/page-header.component';

@Component({
  selector: 'app-section-placeholder',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent, EmptyStateComponent],
  template: `
    <app-page-header
      [eyebrow]="meta().eyebrow"
      [title]="meta().title"
      [subtitle]="meta().subtitle"
    />
    <app-empty-state
      icon="clock"
      [title]="meta().title + ' is scheduled next'"
      description="This feature module will be added in the next Phase 4 PR."
    >
      <a routerLink="/dashboard" class="btn-ink-pill min-h-11">Back to Dashboard</a>
    </app-empty-state>
  `,
})
export class SectionPlaceholderComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly meta = toSignal(
    this.route.data.pipe(
      map((data) => ({
        eyebrow: (data['eyebrow'] as string | undefined) ?? 'Ledger Lock',
        title: (data['title'] as string | undefined) ?? 'Module',
        subtitle: (data['subtitle'] as string | undefined) ?? '',
      })),
    ),
    { initialValue: { eyebrow: 'Ledger Lock', title: 'Module', subtitle: '' } },
  );
}
