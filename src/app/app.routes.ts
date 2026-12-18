import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/landing/landing.component').then((m) => m.LandingComponent),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/app-shell/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'wallet',
        canActivate: [roleGuard('CUSTOMER', 'AGENT')],
        data: {
          eyebrow: 'Banking',
          title: 'Wallet & Top-Up',
          subtitle: 'Inspect your EGP balances, immutable ledger history, and top up funds.',
        },
        loadComponent: () =>
          import('./shared/components/section-placeholder/section-placeholder.component').then(
            (m) => m.SectionPlaceholderComponent,
          ),
      },
      {
        path: 'payments/pay',
        canActivate: [roleGuard('CUSTOMER', 'AGENT')],
        data: {
          eyebrow: 'Payments',
          title: 'Pay a Bill',
          subtitle: 'Inquire biller quotes and execute idempotent bill payments.',
        },
        loadComponent: () =>
          import('./shared/components/section-placeholder/section-placeholder.component').then(
            (m) => m.SectionPlaceholderComponent,
          ),
      },
      {
        path: 'payments/lookup',
        data: {
          eyebrow: 'Payments',
          title: 'Payment Lookup',
          subtitle: 'Search payment references, transition history, and refund workflows.',
        },
        loadComponent: () =>
          import('./shared/components/section-placeholder/section-placeholder.component').then(
            (m) => m.SectionPlaceholderComponent,
          ),
      },
      {
        path: 'support/accounts',
        canActivate: [roleGuard('SUPPORT', 'ADMIN')],
        data: {
          eyebrow: 'Operations',
          title: 'Account Management',
          subtitle: 'Manage customer verification, activation, and support compliance blocks.',
        },
        loadComponent: () =>
          import('./shared/components/section-placeholder/section-placeholder.component').then(
            (m) => m.SectionPlaceholderComponent,
          ),
      },
      {
        path: 'reconciliation',
        canActivate: [roleGuard('SUPPORT', 'ADMIN')],
        data: {
          eyebrow: 'Settlement',
          title: 'Biller Reconciliation',
          subtitle: 'Upload nightly settlement CSVs and inspect discrepancy reports.',
        },
        loadComponent: () =>
          import('./shared/components/section-placeholder/section-placeholder.component').then(
            (m) => m.SectionPlaceholderComponent,
          ),
      },
      {
        path: 'admin/billers',
        canActivate: [roleGuard('ADMIN')],
        data: {
          eyebrow: 'Administration',
          title: 'Biller Catalog',
          subtitle: 'Manage active billers, protocols, services, and dynamic field schemas.',
        },
        loadComponent: () =>
          import('./shared/components/section-placeholder/section-placeholder.component').then(
            (m) => m.SectionPlaceholderComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
