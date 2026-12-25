import { TestBed } from '@angular/core/testing';

import { createVehicleServiceMock, vehicleFixture } from '@core/mocks/vehicle.service.mock';
import { VehicleFailure } from '@core/models/vehicle-failure';
import type { Vehicle } from '@core/models/vehicle.interface';
import { VehicleService } from '@core/services/vehicle.service';
import { GarageList } from './garage-list';

async function setup(options: { vehicles?: Vehicle[]; listFails?: boolean } = {}) {
  const mock = createVehicleServiceMock(options.vehicles ?? []);

  if (options.listFails === true) {
    const failing = mock.service as unknown as { list: () => Promise<void> };
    failing.list = () =>
      Promise.reject(
        new VehicleFailure('Ce véhicule ne fait pas partie de votre garage.', '42501'),
      );
  }

  TestBed.configureTestingModule({
    providers: [{ provide: VehicleService, useValue: mock.service }],
  });

  const fixture = TestBed.createComponent(GarageList);
  const host = fixture.nativeElement as HTMLElement;

  await fixture.whenStable();

  return {
    element: <T extends HTMLElement = HTMLElement>(selector: string) =>
      host.querySelector<T>(selector),
    elements: (selector: string) => Array.from(host.querySelectorAll<HTMLElement>(selector)),
    text: () => host.textContent ?? '',

    async click(selector: string): Promise<void> {
      host.querySelector<HTMLElement>(selector)?.click();
      await fixture.whenStable();
    },

    async fill(selector: string, value: string): Promise<void> {
      const input = host.querySelector<HTMLInputElement>(selector);

      if (input === null) {
        throw new Error(`No field matching ${selector}`);
      }

      input.value = value;
      input.dispatchEvent(new Event('input'));

      await fixture.whenStable();
    },
  };
}

describe('GarageList', () => {
  it('says the garage is empty only when it really is', async () => {
    const { text } = await setup();

    expect(text()).toContain('Votre garage est vide');
  });

  it('shows why the garage could not be read instead of claiming it is empty', async () => {
    const { element, text } = await setup({ listFails: true });

    expect(element('[role="alert"]')?.textContent).toContain(
      'Ce véhicule ne fait pas partie de votre garage.',
    );
    expect(text()).not.toContain('Votre garage est vide');
  });

  it('lays out one card per vehicle of the garage', async () => {
    const { elements, text } = await setup({
      vehicles: [vehicleFixture(), vehicleFixture({ id: 'v2', make: 'Renault', model: 'Clio IV' })],
    });

    expect(elements('app-vehicle-card')).toHaveLength(2);
    expect(text()).toContain('Peugeot 308 SW');
    expect(text()).toContain('Renault Clio IV');
  });

  it('offers to add a vehicle from the empty garage', async () => {
    const { element, click } = await setup();

    await click('.garage-list__empty-add');

    expect(element('app-vehicle-form')).not.toBeNull();
  });

  it('offers to add another vehicle next to the existing ones', async () => {
    const { element, click } = await setup({ vehicles: [vehicleFixture()] });

    expect(element('app-vehicle-form')).toBeNull();

    await click('.garage-list__add');

    expect(element('app-vehicle-form')).not.toBeNull();
  });

  it('opens the form on the vehicle whose card asked for it', async () => {
    const { element, click } = await setup({ vehicles: [vehicleFixture()] });

    await click('.vehicle-card__edit');

    expect(element('app-vehicle-form')?.textContent).toContain('Modifier le véhicule');
    expect(element<HTMLInputElement>('#vehicle-make')?.value).toBe('Peugeot');
  });

  it('closes the form once a vehicle was saved', async () => {
    const { element, click, fill } = await setup();

    await click('.garage-list__empty-add');
    await fill('#vehicle-make', 'Renault');
    await fill('#vehicle-model', 'Clio IV');
    await click('.vehicle-form__submit');

    expect(element('app-vehicle-form')).toBeNull();
  });

  it('keeps the form open while it is invalid', async () => {
    const { element, click } = await setup();

    await click('.garage-list__empty-add');
    await click('.vehicle-form__submit');

    expect(element('app-vehicle-form')).not.toBeNull();
  });
});
