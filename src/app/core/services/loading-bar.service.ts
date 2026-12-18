import { Injectable, computed, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class LoadingBarService {
  private readonly activeRequests = signal(0);
  private readonly isNavigating = signal(false);

  readonly isLoading = computed(() => this.activeRequests() > 0 || this.isNavigating());

  startRequest(): void {
    this.activeRequests.update((count) => count + 1);
  }

  endRequest(): void {
    this.activeRequests.update((count) => Math.max(0, count - 1));
  }

  startNavigation(): void {
    this.isNavigating.set(true);
  }

  endNavigation(): void {
    this.isNavigating.set(false);
  }
}
