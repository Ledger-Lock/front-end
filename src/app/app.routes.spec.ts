import { Route } from '@angular/router';
import { routes } from './app.routes';

async function collectLazyComponents(routeList: Route[]): Promise<unknown[]> {
  const loaded: unknown[] = [];
  for (const route of routeList) {
    if (route.loadComponent) {
      loaded.push(await route.loadComponent());
    }
    if (route.loadChildren) {
      const children = await route.loadChildren();
      if (Array.isArray(children)) {
        loaded.push(...(await collectLazyComponents(children)));
      }
    }
    if (route.children) {
      loaded.push(...(await collectLazyComponents(route.children)));
    }
  }
  return loaded;
}

describe('App Routes', () => {
  it('defines top-level public, auth, and shell routes with wildcard fallback', () => {
    const paths = routes.map((r) => r.path);
    expect(paths).toContain('');
    expect(paths).toContain('**');

    const shellRoute = routes.find(
      (r) => r.path === '' && Boolean(r.children?.some((c) => c.path === 'dashboard')),
    );
    expect(shellRoute?.children?.map((c) => c.path)).toEqual([
      'dashboard',
      'wallet',
      'payments',
      'support/accounts',
      'reconciliation',
      'admin',
    ]);
  });

  it('resolves all lazy-loaded components and child route modules', async () => {
    const loaded = await collectLazyComponents(routes);
    expect(loaded.length).toBeGreaterThanOrEqual(12);
    for (const cmp of loaded) {
      expect(cmp).toBeTruthy();
    }
  });
});
