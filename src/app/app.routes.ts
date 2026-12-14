import type { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Connexion · MonGarage',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    // Every protected page is a child of the shell, so the guard and the
    // chrome are declared once. `/login` stays outside, hence rendered bare.
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/components/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        title: 'Tableau de bord · MonGarage',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'garage',
        title: 'Garage · MonGarage',
        loadComponent: () =>
          import('./features/garage/garage-list/garage-list').then((m) => m.GarageList),
      },
    ],
  },
];
