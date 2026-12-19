import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from '@core/services/auth.service';

/** Root of the app, which is also where the login lands by default. */
const APP_ROOT = '/';

/**
 * Protects every route but `/login`: without a Supabase session the user is
 * sent back to the sign-in screen, with the page they asked for carried along
 * in `redirectTo`.
 *
 * Awaiting `whenRestored()` is the heart of it. On PWA start-up the Supabase
 * client reads the session back from local storage asynchronously: deciding
 * right away would sign the user out on every page refresh.
 *
 * @param _route Activated route snapshot, unused.
 * @param state Router state, read for the requested URL.
 * @returns `true`, or the URL tree of the login screen.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  await authService.whenRestored();

  if (authService.isAuthenticated()) {
    return true;
  }

  // From the root, `redirectTo` would add nothing: that is already where the
  // login sends users without a destination. Keeps the URL clean.
  const options = state.url === APP_ROOT ? {} : { queryParams: { redirectTo: state.url } };

  return router.createUrlTree(['/login'], options);
};
