import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { NAV_ITEMS } from '@shared/components/shell/constants/nav-items.constant';

/**
 * Tab bar fixed to the bottom of the screen, on phones only: a media query
 * hides it from the tablet breakpoint up, where the navbar takes over.
 */
@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './bottom-nav.html',
  styleUrl: './bottom-nav.scss',
  host: {
    role: 'navigation',
    'aria-label': 'Navigation principale',
  },
})
export class BottomNav {
  protected readonly navItems = NAV_ITEMS;
}
