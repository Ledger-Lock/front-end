import { Component, HostListener, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { map } from 'rxjs';
import { AccountRole } from '../../core/models';
import { AuthService } from '../../core/services';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { IconComponent, IconName } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  roles: AccountRole[];
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'wallet',
    roles: ['CUSTOMER', 'AGENT', 'SUPPORT', 'ADMIN'],
  },
  {
    label: 'Wallet',
    path: '/wallet',
    icon: 'wallet',
    roles: ['CUSTOMER', 'AGENT'],
  },
  {
    label: 'Pay Bill',
    path: '/payments/pay',
    icon: 'receipt',
    roles: ['CUSTOMER', 'AGENT'],
  },
  {
    label: 'Payments',
    path: '/payments/lookup',
    icon: 'search',
    roles: ['CUSTOMER', 'AGENT', 'SUPPORT', 'ADMIN'],
  },
  {
    label: 'Accounts',
    path: '/support/accounts',
    icon: 'users',
    roles: ['SUPPORT', 'ADMIN'],
  },
  {
    label: 'Reconciliation',
    path: '/reconciliation',
    icon: 'file-spreadsheet',
    roles: ['SUPPORT', 'ADMIN'],
  },
  {
    label: 'Billers',
    path: '/admin/billers',
    icon: 'building',
    roles: ['ADMIN'],
  },
  {
    label: 'Daily Totals',
    path: '/admin/daily-totals',
    icon: 'file-spreadsheet',
    roles: ['ADMIN'],
  },
  {
    label: 'Runtime Config',
    path: '/admin/config',
    icon: 'shield',
    roles: ['ADMIN'],
  },
];

@Component({
  selector: 'll-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    BrandLogoComponent,
    IconComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './app-shell.component.html',
})
export class AppShellComponent {
  protected readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly user = this.authService.currentUser;

  protected readonly navItems = computed(() => {
    const role = this.authService.userRole();
    if (!role) {
      return [];
    }
    return ALL_NAV_ITEMS.filter((item) => item.roles.includes(role));
  });

  protected readonly mobileNavOpen = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('nav') === 'open')),
    { initialValue: false },
  );

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.mobileNavOpen()) {
      this.setMobileNav(false);
    }
  }

  protected toggleMobileNav(): void {
    this.setMobileNav(!this.mobileNavOpen());
  }

  protected setMobileNav(open: boolean): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { nav: open ? 'open' : null },
      queryParamsHandling: 'merge',
    });
  }

  protected logout(): void {
    this.authService.logout(true);
  }
}
