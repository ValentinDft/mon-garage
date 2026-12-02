import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

/** Racine de l'app, soit la destination que le login ouvre par défaut. */
const APP_ROOT = '/';

/**
 * Protège toutes les routes hors `/login` : sans session Supabase,
 * l'utilisateur est renvoyé vers l'écran de connexion.
 *
 * L'attente de `whenRestored()` est le cœur du guard. Au démarrage de la PWA,
 * le client Supabase relit la session du stockage local de façon asynchrone :
 * décider tout de suite déconnecterait l'utilisateur à chaque rafraîchissement
 * de page.
 *
 * Une page profonde part en `redirectTo` pour que le login puisse y ramener
 * une fois la session ouverte.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  await authService.whenRestored();

  if (authService.isAuthenticated()) {
    return true;
  }

  // Depuis la racine, `redirectTo` n'apporterait rien : c'est déjà là que le
  // login renvoie faute de destination. On garde l'URL propre.
  const options = state.url === APP_ROOT ? {} : { queryParams: { redirectTo: state.url } };

  return router.createUrlTree(['/login'], options);
};
