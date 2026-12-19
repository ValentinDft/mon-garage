import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BottomSheet } from './bottom-sheet';

@Component({
  imports: [BottomSheet],
  template: `
    <app-bottom-sheet heading="Ajouter un véhicule" (dismissed)="dismissals = dismissals + 1">
      <p id="projected">Contenu de la sheet</p>
    </app-bottom-sheet>
  `,
})
class HostPage {
  dismissals = 0;
}

async function setup() {
  const fixture = TestBed.createComponent(HostPage);
  const host = fixture.nativeElement as HTMLElement;

  await fixture.whenStable();

  return {
    fixture,
    page: fixture.componentInstance,
    dialog: host.querySelector('dialog') as HTMLDialogElement,
    element: (selector: string) => host.querySelector<HTMLElement>(selector),

    async settle(): Promise<void> {
      await fixture.whenStable();
    },
  };
}

describe('BottomSheet', () => {
  it('opens itself as a modal and names itself after its heading', async () => {
    const { dialog, element } = await setup();

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(element('#bottom-sheet-heading')?.textContent).toContain('Ajouter un véhicule');
    expect(dialog.getAttribute('aria-labelledby')).toBe('bottom-sheet-heading');
  });

  it('shows what the parent projected into it', async () => {
    const { element } = await setup();

    expect(element('#projected')?.textContent).toContain('Contenu de la sheet');
  });

  it('dismisses on the close button', async () => {
    const { element, page, settle } = await setup();

    element('.bottom-sheet__close')?.click();
    await settle();

    expect(page.dismissals).toBe(1);
  });

  it('leaves the backdrop dismissal to the platform', async () => {
    const { dialog } = await setup();

    // `closedby` is what makes a tap outside close the sheet; jsdom has no
    // dialog behaviour to exercise it, so the attribute is what we can check.
    expect(dialog.getAttribute('closedby')).toBe('any');
  });
});
