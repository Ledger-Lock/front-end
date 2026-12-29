import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'billers',
    loadComponent: () =>
      import('./biller-catalog/biller-catalog.component').then((m) => m.BillerCatalogComponent),
  },
  {
    path: 'daily-totals',
    loadComponent: () =>
      import('./daily-totals/daily-totals.component').then((m) => m.DailyTotalsComponent),
  },
  {
    path: 'config',
    loadComponent: () =>
      import('./runtime-config/runtime-config.component').then((m) => m.RuntimeConfigComponent),
  },
];
