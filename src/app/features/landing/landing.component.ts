import { Component, HostListener, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../core/services';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'll-landing',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent, IconComponent, StatusBadgeComponent],
  templateUrl: './landing.component.html',
})
export class LandingComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly authService = inject(AuthService);

  protected readonly mobileNavOpen = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('nav') === 'open')),
    { initialValue: false },
  );

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.mobileNavOpen()) {
      this.setMobileNav(false);
    }
  }

  toggleMobileNav(): void {
    this.setMobileNav(!this.mobileNavOpen());
  }

  setMobileNav(open: boolean): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { nav: open ? 'open' : null },
      queryParamsHandling: 'merge',
    });
  }
}
