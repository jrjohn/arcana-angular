import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService, SIGNED_OUT_ROUTE } from '../services/auth.service';

/**
 * Authentication Guard
 * Protects routes that require authentication
 *
 * Usage:
 * {
 *   path: 'users',
 *   canActivate: [authGuard],
 *   component: UserListComponent
 * }
 */
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  // Keep the wanted URL, so that a login page can return to it
  return router.createUrlTree([SIGNED_OUT_ROUTE], {
    queryParams: { returnUrl: state.url },
  });
};
