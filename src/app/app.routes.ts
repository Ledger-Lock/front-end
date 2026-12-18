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
        loadComponent: () =>
          import('./features/wallet/wallet.component').then((m) => m.WalletComponent),
      },
      {
        path: 'payments/pay',
        canActivate: [roleGuard('CUSTOMER', 'AGENT')],
        loadComponent: () =>
          import('./features/payments/pay-bill/pay-bill.component').then((m) => m.PayBillComponent),
      },
      {
        path: 'payments/lookup',
        loadComponent: () =>
          import('./features/payments/payment-lookup/payment-lookup.component').then(
            (m) => m.PaymentLookupComponent,
          ),
      },
      {
        path: 'support/accounts',
        canActivate: [roleGuard('SUPPORT', 'ADMIN')],
        loadComponent: () =>
          import('./features/support/account-management/account-management.component').then(
            (m) => m.AccountManagementComponent,
          ),
      },
      {
        path: 'reconciliation',
        canActivate: [roleGuard('SUPPORT', 'ADMIN')],
        loadComponent: () =>
          import('./features/reconciliation/reconciliation.component').then(
            (m) => m.ReconciliationComponent,
          ),
      },
      {
        path: 'admin/billers',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/biller-catalog/biller-catalog.component').then(
            (m) => m.BillerCatalogComponent,
          ),
      },
      {
        path: 'admin/daily-totals',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/daily-totals/daily-totals.component').then(
            (m) => m.DailyTotalsComponent,
          ),
      },
      {
        path: 'admin/config',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/runtime-config/runtime-config.component').then(
            (m) => m.RuntimeConfigComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
