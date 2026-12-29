import { Component, HostListener, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '@ledger-lock/core/services';
import { BrandLogoComponent } from '@ledger-lock/shared';
import { IconComponent } from '@ledger-lock/shared';
import { StatusBadgeComponent } from '@ledger-lock/shared';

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
