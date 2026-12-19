import type { ElementRef } from '@angular/core';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '@core/services/auth.service';
import { NAV_ITEMS } from '@shared/components/shell/constants/nav-items.constant';

const LOGIN_PATH = '/login';

/** Shown when no initial can be read from the email. */
const FALLBACK_INITIALS = '?';

/**
 * Top bar of the app: logo, navigation links from the tablet breakpoint up,
 * and an account menu that signs the user out.
 */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  host: {
    role: 'banner',

    // Global on purpose: a click anywhere outside the menu closes it, and so
    // does Escape from wherever focus sits.
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class Navbar {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  private readonly account = viewChild.required<ElementRef<HTMLElement>>('account');

  private readonly accountToggle =
    viewChild.required<ElementRef<HTMLButtonElement>>('accountToggle');

  protected readonly navItems = NAV_ITEMS;

  // A plain disclosure, not an ARIA menu: with a single action inside,
  // `aria-expanded` and a panel below the button say everything.
  protected readonly menuOpen = signal(false);

  protected readonly email = computed(() => this.authService.user()?.email ?? '');

  /**
   * Up to two initials read from the local part of the email, so
   * `julien.marchand@…` gives `JM`. The `username` of `profiles` would be the
   * right source, but no service reads that table before phase 2.
   */
  protected readonly initials = computed(() => {
    const local = this.email().split('@').at(0) ?? '';
    const words = local.split(/[^a-z0-9]+/i).filter((word) => word.length > 0);
    const letters = words.slice(0, 2).map((word) => word.charAt(0));

    return letters.join('').toUpperCase() || FALLBACK_INITIALS;
  });

  /** Opens or closes the account menu. */
  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  /**
   * Closes the account menu when a click landed outside of it. The click that
   * opened the menu bubbles up here too, hence the containment test.
   *
   * @param event Click captured on the document.
   */
  protected onDocumentClick(event: Event): void {
    if (!this.menuOpen()) {
      return;
    }

    const target = event.target;

    if (target instanceof Node && this.account().nativeElement.contains(target)) {
      return;
    }

    this.menuOpen.set(false);
  }

  /**
   * Closes the account menu and hands focus back to the avatar button, which
   * would otherwise fall back to the document body.
   */
  protected onEscape(): void {
    if (!this.menuOpen()) {
      return;
    }

    this.menuOpen.set(false);
    this.accountToggle().nativeElement.focus();
  }

  /**
   * Signs the user out and sends them to the login screen. A failure on the
   * server must not keep them on a protected page: the local session is
   * cleared either way.
   */
  protected async signOut(): Promise<void> {
    this.menuOpen.set(false);

    await this.authService.signOut().catch(() => undefined);
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
