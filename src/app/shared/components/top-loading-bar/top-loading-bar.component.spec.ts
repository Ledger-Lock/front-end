import { TestBed } from '@angular/core/testing';
import {
  type Event as RouterEvent,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { LoadingBarService } from '@ledger-lock/core/services/loading-bar.service';
import { Subject } from 'rxjs';
import { TopLoadingBarComponent } from './top-loading-bar.component';

describe('TopLoadingBarComponent', () => {
  it('renders during router navigation and HTTP requests', () => {
    const events$ = new Subject<RouterEvent>();
    TestBed.overrideProvider(Router, {
      useValue: { events: events$.asObservable() },
    });

    const loadingBar = TestBed.inject(LoadingBarService);
    const fixture = TestBed.createComponent(TopLoadingBarComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    events$.next(new NavigationStart(1, '/dashboard'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeTruthy();

    events$.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    events$.next(new NavigationStart(2, '/pay'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeTruthy();

    events$.next(new NavigationCancel(2, '/pay', 'cancelled'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    events$.next(new NavigationStart(3, '/oops'));
    fixture.detectChanges();
    events$.next(new NavigationError(3, '/oops', new Error('failed')));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();

    loadingBar.startRequest();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeTruthy();
    loadingBar.endRequest();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="top-loading-bar"]')).toBeNull();
  });
});
