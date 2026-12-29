import { Routes } from '@angular/router';
import { authGuard } from '@ledger-lock/core/guards/auth.guard';
import { roleGuard } from '@ledger-lock/core/guards/role.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/landing/landing.component').then((m) => m.LandingComponent),
  },
  ...AUTH_ROUTES,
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
        path: 'payments',
        loadChildren: () =>
          import('./features/payments/payments.routes').then((m) => m.PAYMENTS_ROUTES),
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
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
