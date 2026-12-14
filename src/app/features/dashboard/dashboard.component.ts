import { Component, computed, inject } from '@angular/core';

import { AuthService } from '../../core/services/auth.service';

/**
 * Tableau de bord — **provisoire**.
 *
 * Le vrai écran (section « À surveiller », cards véhicule, jauges de conso)
 * arrive en phase 2. En attendant, cette page donne un point d'atterrissage à
 * la connexion et de quoi vérifier que la session est bien restaurée au
 * rafraîchissement. La déconnexion, elle, est passée dans la navbar (MG-10).
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly authService = inject(AuthService);

  protected readonly email = computed(() => this.authService.user()?.email ?? '');
}
