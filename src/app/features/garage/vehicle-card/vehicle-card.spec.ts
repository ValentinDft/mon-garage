import { TestBed } from '@angular/core/testing';

import { vehicleFixture } from '@core/mocks/vehicle.service.mock';
import type { Vehicle } from '@core/models/vehicle.interface';
import { VehicleCard } from './vehicle-card';

/** `Intl` groups with narrow no-break spaces, which no assertion can type. */
function normalize(text: string): string {
  return text.replace(/[\u202f\u00a0]/g, ' ');
}

async function setup(vehicle: Vehicle = vehicleFixture(), index = 0) {
  const fixture = TestBed.createComponent(VehicleCard);

  fixture.componentRef.setInput('vehicle', vehicle);
  fixture.componentRef.setInput('index', index);

  const host = fixture.nativeElement as HTMLElement;
  const edited: Vehicle[] = [];

  fixture.componentInstance.edit.subscribe((value) => edited.push(value));

  await fixture.whenStable();

  return {
    edited,
    element: (selector: string) => host.querySelector<HTMLElement>(selector),
    text: () => normalize(host.textContent ?? ''),

    async click(selector: string): Promise<void> {
      host.querySelector<HTMLElement>(selector)?.click();
      await fixture.whenStable();
    },
  };
}

describe('VehicleCard', () => {
  it('shows what identifies the vehicle', async () => {
    const { text } = await setup();

    expect(text()).toContain('Peugeot 308 SW');
    expect(text()).toContain('AB-123-CD');
    expect(text()).toContain('Diesel');
  });

  it('groups the mileage the way French reads it', async () => {
    const { text } = await setup(vehicleFixture({ currentKm: 141_360 }));

    expect(text()).toContain('141 360 km');
  });

  it('leaves out the plate of a vehicle that has none', async () => {
    const { element } = await setup(vehicleFixture({ licensePlate: null }));

    expect(element('.vehicle-card__plate')).toBeNull();
  });

  it('names the vehicle in the edit action, so two cards are told apart', async () => {
    const { element } = await setup();

    expect(element('.vehicle-card__edit')?.getAttribute('aria-label')).toBe(
      'Modifier Peugeot 308 SW',
    );
  });

  it('asks the parent to edit the vehicle it displays', async () => {
    const vehicle = vehicleFixture({ id: 'v2' });
    const { click, edited } = await setup(vehicle);

    await click('.vehicle-card__edit');

    expect(edited).toEqual([vehicle]);
  });
});
