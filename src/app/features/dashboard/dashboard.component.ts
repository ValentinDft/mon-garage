import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';

/**
 * Tableau de bord — **provisoire**.
 *
 * Le vrai écran (section « À surveiller », cards véhicule, jauges de conso)
 * arrive en phase 2. En attendant, cette page donne un point d'atterrissage à
 * la connexion et de quoi vérifier le cycle complet : session restaurée au
 * rafraîchissement, redirection du guard, déconnexion.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly email = computed(() => this.authService.user()?.email ?? '');

  protected async signOut(): Promise<void> {
    // Un échec côté serveur ne doit pas retenir l'utilisateur sur une page
    // protégée : la session locale est purgée dans tous les cas.
    await this.authService.signOut().catch(() => undefined);
    await this.router.navigateByUrl('/login');
  }
}
