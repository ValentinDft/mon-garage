import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { createAuthServiceMock } from '../../../core/mocks/auth.service.mock';
import { AuthService } from '../../../core/services/auth.service';
import { Shell } from './shell';

@Component({ template: 'Contenu de la page' })
class TestPage {}

function setup() {
  const auth = createAuthServiceMock();

  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '', component: TestPage }]),
      { provide: AuthService, useValue: auth.service },
    ],
  });

  const fixture = TestBed.createComponent(Shell);
  const router = TestBed.inject(Router);
  const host = fixture.nativeElement as HTMLElement;

  return {
    async goTo(url: string): Promise<void> {
      await router.navigateByUrl(url);
      await fixture.whenStable();
    },

    element: (selector: string) => host.querySelector<HTMLElement>(selector),
  };
}

describe('Shell', () => {
  it('renders the routed page inside the main region', async () => {
    const { goTo, element } = setup();

    await goTo('/');

    expect(element('main')?.textContent).toContain('Contenu de la page');
  });

  it('mounts both navigations around the page', async () => {
    const { goTo, element } = setup();

    await goTo('/');

    // Both are always in the DOM: which one shows is a media query.
    expect(element('app-navbar')?.getAttribute('role')).toBe('banner');
    expect(element('app-bottom-nav')?.getAttribute('role')).toBe('navigation');
    expect(element('app-bottom-nav')?.getAttribute('aria-label')).toBe('Navigation principale');
  });
});
