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
    label: 'Lookup',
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
];

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    BrandLogoComponent,
    IconComponent,
    StatusBadgeComponent,
  ],
  template: `
    <div class="min-h-screen flex flex-col bg-canvas-cream text-ink-black">
      <header class="sticky top-4 z-30 mx-auto w-full max-w-7xl px-4 sm:px-6">
        <nav
          aria-label="Primary"
          class="floating-nav-pill flex items-center justify-between gap-4 px-5 py-3 md:px-8"
        >
          <div class="flex items-center gap-3">
            <button
              type="button"
              (click)="toggleMobileNav()"
              [attr.aria-expanded]="mobileNavOpen()"
              aria-label="Toggle navigation menu"
              class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-dust-taupe text-ink-black transition-colors hover:bg-canvas-cream lg:hidden"
            >
              <app-icon [name]="mobileNavOpen() ? 'x' : 'menu'" [size]="18" />
            </button>
            <a routerLink="/dashboard" aria-label="Ledger Lock dashboard" class="flex items-center">
              <app-brand-logo />
            </a>
          </div>

          <div class="hidden items-center gap-6 lg:flex">
            @for (item of navItems(); track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="text-ledger-emerald-dark font-semibold"
                class="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-black transition-opacity hover:opacity-70"
              >
                {{ item.label }}
              </a>
            }
          </div>

          <div class="flex items-center gap-3">
            @if (user(); as current) {
              <div class="hidden items-center gap-2 sm:flex">
                <span class="max-w-36 truncate text-sm font-medium text-ink-black">
                  {{ current.fullName }}
                </span>
                <app-status-badge [status]="current.role" />
                @if (current.role === 'CUSTOMER' || current.role === 'AGENT') {
                  <app-status-badge [status]="current.verificationLevel" />
                }
              </div>
            }
            <button
              type="button"
              (click)="logout()"
              class="btn-outlined-pill min-h-11 px-4 text-sm"
              aria-label="Sign out"
            >
              <app-icon name="log-out" [size]="16" />
              <span class="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </nav>

        @if (mobileNavOpen()) {
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            class="surface-stadium mt-3 border border-dust-taupe bg-lifted-cream p-5 card-halo lg:hidden"
          >
            <div class="flex flex-col gap-2">
              @for (item of navItems(); track item.path) {
                <a
                  [routerLink]="item.path"
                  (click)="setMobileNav(false)"
                  routerLinkActive="bg-canvas-cream font-semibold text-ledger-emerald-dark"
                  class="flex min-h-11 items-center gap-3 rounded-[20px] px-4 py-2.5 text-sm font-medium text-ink-black transition-colors hover:bg-canvas-cream"
                >
                  <app-icon [name]="item.icon" [size]="18" />
                  <span>{{ item.label }}</span>
                </a>
              }
            </div>
          </div>
        }
      </header>

      @if (authService.isBlocked()) {
        <div class="mx-auto mt-6 w-full max-w-7xl px-4 sm:px-6">
          <div
            role="alert"
            class="flex items-start gap-3 rounded-[24px] border border-rose-300 bg-rose-50 px-5 py-4 text-rose-950"
          >
            <app-icon name="alert" [size]="20" class="mt-0.5 text-rose-700" />
            <div class="text-sm">
              <div class="font-semibold">Account Temporarily Restricted</div>
              <p class="mt-0.5 text-rose-900">
                @if (user()?.manuallyBlocked) {
                  Your account has a manual compliance block applied by support. Outgoing payments
                  and top-ups are disabled until reviewed.
                } @else {
                  Velocity protection is active until {{ user()?.velocityBlockedUntil }}. Please
                  wait before initiating new payments.
                }
              </p>
            </div>
          </div>
        </div>
      }

      <main class="mx-auto min-h-svh w-full max-w-7xl flex-1 px-4 pt-8 pb-16 sm:px-6">
        <router-outlet />
      </main>

      <footer class="bg-ink-black px-6 pt-12 pb-14 text-white">
        <div class="mx-auto max-w-7xl">
          <div class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <h2 class="max-w-lg text-2xl font-medium tracking-[-0.02em] text-white sm:text-h2">
              Built for reliable digital payments.
            </h2>
            <div class="flex flex-wrap gap-6 text-footer-link text-white/80">
              @for (item of navItems(); track item.path) {
                <a [routerLink]="item.path" class="transition-colors hover:text-white">
                  {{ item.label }}
                </a>
              }
            </div>
          </div>
          <div
            class="mt-8 flex flex-col gap-3 border-t border-white/20 pt-6 text-footer-link text-white/60 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>&copy; 2026 Ledger Lock. All rights reserved.</span>
            <span>EGP Digital Wallet &amp; Bill Payments</span>
          </div>
        </div>
      </footer>
    </div>
  `,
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
