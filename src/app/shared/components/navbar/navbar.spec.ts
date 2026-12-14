import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { createAuthServiceMock } from '../../../core/mocks/auth.service.mock';
import { AuthService } from '../../../core/services/auth.service';
import { Navbar } from './navbar';

/** Stands in for the routed pages: the navbar only needs them to exist. */
@Component({ template: '' })
class BlankPage {}

function setup(email = 'julien.marchand@example.com') {
  const auth = createAuthServiceMock(email);

  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: BlankPage },
        { path: 'garage', component: BlankPage },
        { path: 'login', component: BlankPage },
      ]),
      { provide: AuthService, useValue: auth.service },
    ],
  });

  const fixture = TestBed.createComponent(Navbar);
  const router = TestBed.inject(Router);
  const host = fixture.nativeElement as HTMLElement;

  return {
    auth,
    router,

    element: (selector: string) => host.querySelector<HTMLElement>(selector),

    async goTo(url: string): Promise<void> {
      await router.navigateByUrl(url);
      await fixture.whenStable();
    },

    async click(selector: string): Promise<void> {
      host.querySelector<HTMLElement>(selector)?.click();
      await fixture.whenStable();
    },

    async openAccountMenu(): Promise<void> {
      host.querySelector<HTMLElement>('.navbar__account-toggle')?.click();
      await fixture.whenStable();
    },

    async settle(): Promise<void> {
      await fixture.whenStable();
    },
  };
}

describe('Navbar', () => {
  it('marks the link of the current page', async () => {
    const { goTo, element } = setup();

    await goTo('/garage');

    expect(element('[aria-current="page"]')?.textContent?.trim()).toBe('Garage');
  });

  it('builds the avatar initials from the email', async () => {
    const { settle, element } = setup('julien.marchand@example.com');

    await settle();

    expect(element('.navbar__avatar')?.textContent).toBe('JM');
  });

  it('falls back to a single mark when the email holds no initial', async () => {
    const { settle, element } = setup('');

    await settle();

    expect(element('.navbar__avatar')?.textContent).toBe('?');
  });

  it('hides the account menu until the avatar is pressed', async () => {
    const { settle, element, openAccountMenu } = setup();

    await settle();
    expect(element('.navbar__menu')).toBeNull();
    expect(element('.navbar__account-toggle')?.getAttribute('aria-expanded')).toBe('false');

    await openAccountMenu();

    expect(element('.navbar__menu')).not.toBeNull();
    expect(element('.navbar__account-toggle')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('signs the user out from the account menu', async () => {
    const { auth, router, openAccountMenu, click } = setup();

    await openAccountMenu();
    await click('.navbar__signout');

    await vi.waitFor(() => {
      expect(router.url).toBe('/login');
    });

    expect(auth.state.signOutCalls).toBe(1);
  });

  it('leaves the protected page even when signing out fails server-side', async () => {
    const { auth, router, openAccountMenu, click } = setup();

    // A session already invalid on the server rejects; the local one is
    // cleared anyway, so the user must not be left on a protected page.
    auth.state.signOutRejects = true;

    await openAccountMenu();
    await click('.navbar__signout');

    await vi.waitFor(() => {
      expect(router.url).toBe('/login');
    });
  });

  it('closes the account menu on Escape', async () => {
    const { element, openAccountMenu, settle } = setup();

    await openAccountMenu();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();

    expect(element('.navbar__menu')).toBeNull();
    expect(document.activeElement).toBe(element('.navbar__account-toggle'));
  });

  it('closes the account menu on a click outside', async () => {
    const { element, openAccountMenu, settle } = setup();

    await openAccountMenu();

    document.body.click();
    await settle();

    expect(element('.navbar__menu')).toBeNull();
  });

  it('keeps the account menu open while clicking inside it', async () => {
    const { element, openAccountMenu, settle } = setup();

    await openAccountMenu();

    element('.navbar__menu-email')?.click();
    await settle();

    expect(element('.navbar__menu')).not.toBeNull();
  });
});
