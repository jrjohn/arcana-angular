import { Route, Routes } from '@angular/router';
import { routes } from './app.routes';
import { HOME_ROUTES } from './presentation/features/home/home.routes';
import { USERS_ROUTES } from './presentation/features/users/users.routes';

/**
 * README claim "Lazy Loading & Code Splitting": every feature route is loaded
 * through a dynamic import (loadComponent / loadChildren), never an eager `component`.
 */
function leafRoutes(list: Routes): Route[] {
  return list.flatMap(r => [r, ...(r.children ? leafRoutes(r.children) : [])]);
}

describe('app routes lazy loading', () => {
  it('loads the shell and every feature module lazily', async () => {
    const shell = routes[0];
    expect(shell.component).toBeUndefined();
    expect(shell.loadComponent).toBeDefined();
    const layout = await (shell.loadComponent as () => Promise<unknown>)();
    expect(layout).toBeTruthy();

    const features = (shell.children ?? []).filter(r => r.loadChildren);
    expect(features.map(r => r.path)).toEqual(['home', 'users']);
    for (const f of features) {
      const children = (await (f.loadChildren as () => Promise<Routes>)()) as Routes;
      expect(children.length).toBeGreaterThan(0);
    }
  });

  it('feature routes use loadComponent, not eager components', async () => {
    for (const r of leafRoutes([...HOME_ROUTES, ...USERS_ROUTES])) {
      expect(r.component).withContext(`path ${r.path}`).toBeUndefined();
      expect(r.loadComponent).withContext(`path ${r.path}`).toBeDefined();
      const cmp = await (r.loadComponent as () => Promise<unknown>)();
      expect(cmp).withContext(`path ${r.path}`).toBeTruthy();
    }
  });
});
