import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { LoadingBarService } from '../../../core/services/loading-bar.service';

@Component({
  selector: 'app-top-loading-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isLoading()) {
      <div
        role="progressbar"
        aria-label="Page and network activity"
        aria-busy="true"
        class="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-black/5"
      >
        <div
          class="loading-bar-indeterminate h-full w-2/5 rounded-full bg-linear-to-r from-[var(--color-ledger-emerald-dark)] via-[var(--color-ledger-emerald)] to-[var(--color-ledger-pine)]"
        ></div>
      </div>
    }
  `,
})
export class TopLoadingBarComponent {
  private readonly loadingBar = inject(LoadingBarService);
  private readonly router = inject(Router);

  protected readonly isLoading = this.loadingBar.isLoading;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.loadingBar.startNavigation();
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.loadingBar.endNavigation();
      }
    });
  }
}
