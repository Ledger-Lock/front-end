import { Routes } from '@angular/router';
import { roleGuard } from '@ledger-lock/core/guards/role.guard';

export const PAYMENTS_ROUTES: Routes = [
  {
    path: 'pay',
    canActivate: [roleGuard('CUSTOMER', 'AGENT')],
    loadComponent: () => import('./pay-bill/pay-bill.component').then((m) => m.PayBillComponent),
  },
  {
    path: 'lookup',
    loadComponent: () =>
      import('./payment-lookup/payment-lookup.component').then((m) => m.PaymentLookupComponent),
  },
];
