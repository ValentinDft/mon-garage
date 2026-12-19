import { Component, computed, inject } from '@angular/core';

import { AuthService } from '@core/services/auth.service';

/**
 * Dashboard — **placeholder**. The real screen (the « À surveiller » section,
 * vehicle cards, consumption gauges) comes in phase 2; this page only gives
 * the sign-in somewhere to land and shows that the session was restored.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly authService = inject(AuthService);

  protected readonly email = computed(() => this.authService.user()?.email ?? '');
}
