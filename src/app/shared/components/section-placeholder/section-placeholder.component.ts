import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { PageHeaderComponent } from '../page-header/page-header.component';

@Component({
  selector: 'll-section-placeholder',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent, EmptyStateComponent],
  templateUrl: './section-placeholder.component.html',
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
