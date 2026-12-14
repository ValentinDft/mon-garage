import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { BottomNav } from './bottom-nav';

/** Stands in for the routed pages: the tab bar only needs them to exist. */
@Component({ template: '' })
class BlankPage {}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: BlankPage },
        { path: 'garage', component: BlankPage },
        { path: 'garage/:id', component: BlankPage },
      ]),
    ],
  });

  const fixture = TestBed.createComponent(BottomNav);
  const router = TestBed.inject(Router);
  const host = fixture.nativeElement as HTMLElement;

  return {
    router,

    tabs: () => [...host.querySelectorAll<HTMLElement>('.bottom-nav__tab')],

    activeTab: () => host.querySelector<HTMLElement>('[aria-current="page"]'),

    async goTo(url: string): Promise<void> {
      await router.navigateByUrl(url);
      await fixture.whenStable();
    },

    async click(index: number): Promise<void> {
      host.querySelectorAll<HTMLElement>('.bottom-nav__tab')[index]?.click();
      await fixture.whenStable();
    },
  };
}

describe('BottomNav', () => {
  it('marks the tab of the current page', async () => {
    const { goTo, activeTab } = setup();

    await goTo('/garage');

    expect(activeTab()?.textContent).toContain('Garage');
  });

  it('keeps the garage tab marked on a vehicle page', async () => {
    const { goTo, activeTab } = setup();

    await goTo('/garage/42');

    expect(activeTab()?.textContent).toContain('Garage');
  });

  it('marks the dashboard tab on the root only', async () => {
    const { goTo, activeTab } = setup();

    await goTo('/');
    expect(activeTab()?.textContent).toContain('Bord');

    await goTo('/garage');
    expect(activeTab()?.textContent).not.toContain('Bord');
  });

  it('navigates to the tab target when pressed', async () => {
    const { goTo, click, router } = setup();

    await goTo('/');
    await click(1);

    await vi.waitFor(() => {
      expect(router.url).toBe('/garage');
    });
  });

  it('labels every tab', async () => {
    const { goTo, tabs } = setup();

    await goTo('/');

    expect(tabs().map((tab) => tab.textContent?.trim())).toEqual(['Bord', 'Garage']);
  });
});
