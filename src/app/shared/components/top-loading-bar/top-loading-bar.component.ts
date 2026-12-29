import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { LoadingBarService } from '@ledger-lock/core/services/loading-bar.service';

@Component({
  selector: 'll-top-loading-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './top-loading-bar.component.html',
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
