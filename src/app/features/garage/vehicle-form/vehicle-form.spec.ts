import { TestBed } from '@angular/core/testing';

import { createVehicleServiceMock, vehicleFixture } from '@core/mocks/vehicle.service.mock';
import { VehicleFailure } from '@core/models/vehicle-failure';
import type { Vehicle } from '@core/models/vehicle.interface';
import { VehicleService } from '@core/services/vehicle.service';
import { VehicleForm } from './vehicle-form';

async function setup(vehicle: Vehicle | null = null) {
  const mock = createVehicleServiceMock();

  TestBed.configureTestingModule({
    providers: [{ provide: VehicleService, useValue: mock.service }],
  });

  const fixture = TestBed.createComponent(VehicleForm);
  fixture.componentRef.setInput('vehicle', vehicle);

  const host = fixture.nativeElement as HTMLElement;
  const saved: Vehicle[] = [];
  fixture.componentInstance.saved.subscribe((value) => saved.push(value));

  // The fields only get their bindings on the first pass; interacting before
  // it would hit directives whose inputs are still unset.
  await fixture.whenStable();

  return {
    fixture,
    state: mock.state,
    saved,

    element: <T extends HTMLElement = HTMLElement>(selector: string) =>
      host.querySelector<T>(selector),

    async fill(selector: string, value: string): Promise<void> {
      const input = host.querySelector<HTMLInputElement | HTMLSelectElement>(selector);

      if (input === null) {
        throw new Error(`No field matching ${selector}`);
      }

      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));

      await fixture.whenStable();
    },

    async submit(): Promise<void> {
      host.querySelector('form')?.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    },

    async settle(): Promise<void> {
      await fixture.whenStable();
    },
  };
}

describe('VehicleForm', () => {
  it('creates a vehicle from what was typed, blanks turned into nulls', async () => {
    const { fill, submit, state, saved } = await setup();

    await fill('#vehicle-make', 'Renault');
    await fill('#vehicle-model', 'Clio IV');
    await fill('#vehicle-purchase-km', '78940');
    await submit();

    expect(state.created).toEqual([
      {
        make: 'Renault',
        model: 'Clio IV',
        licensePlate: null,
        fuelType: 'gasoline',
        purchaseDate: null,
        purchasePrice: null,
        purchaseKm: 78_940,
        lastInspectionDate: null,
      },
    ]);
    expect(saved).toHaveLength(1);
  });

  it('carries the inspection date through, since it seeds the CT reminder', async () => {
    const { fill, submit, state } = await setup();

    await fill('#vehicle-make', 'Renault');
    await fill('#vehicle-model', 'Clio IV');
    await fill('#vehicle-inspection', '2026-06-18');
    await submit();

    expect(state.created.at(0)?.lastInspectionDate).toBe('2026-06-18');
  });

  it('reveals the required fields on an empty submit, without writing anything', async () => {
    const { submit, element, state } = await setup();

    await submit();

    expect(element('#vehicle-make-error')?.textContent).toContain('Renseignez la marque.');
    expect(element('#vehicle-model-error')?.textContent).toContain('Renseignez le modèle.');
    expect(element('#vehicle-make')?.getAttribute('aria-invalid')).toBe('true');
    expect(state.created).toEqual([]);
  });

  it('turns down a negative mileage', async () => {
    const { fill, submit, element, state } = await setup();

    await fill('#vehicle-make', 'Renault');
    await fill('#vehicle-model', 'Clio IV');
    await fill('#vehicle-purchase-km', '-10');
    await submit();

    expect(element('#vehicle-purchase-km-error')?.textContent).toContain(
      'Le kilométrage ne peut pas être négatif.',
    );
    expect(state.created).toEqual([]);
  });

  it('fills the fields from the vehicle being edited', async () => {
    const { settle, element } = await setup(vehicleFixture());

    await settle();

    expect(element<HTMLInputElement>('#vehicle-make')?.value).toBe('Peugeot');
    expect(element<HTMLInputElement>('#vehicle-plate')?.value).toBe('AB-123-CD');
    expect(element<HTMLSelectElement>('#vehicle-fuel')?.value).toBe('diesel');
    expect(element<HTMLInputElement>('#vehicle-inspection')?.value).toBe('2026-06-18');
  });

  it('updates instead of creating when a vehicle was handed over', async () => {
    const { fill, submit, state } = await setup(vehicleFixture());

    await fill('#vehicle-model', '308 SW BlueHDi');
    await submit();

    expect(state.created).toEqual([]);
    expect(state.updated.at(0)?.id).toBe('v1');
    expect(state.updated.at(0)?.changes).toMatchObject({ model: '308 SW BlueHDi' });
  });

  it('shows the failure of the service and stays open', async () => {
    const { fill, submit, element, saved, state } = await setup();

    state.failure = new VehicleFailure('Ce véhicule ne fait pas partie de votre garage.', '42501');

    await fill('#vehicle-make', 'Renault');
    await fill('#vehicle-model', 'Clio IV');
    await submit();

    expect(element('[role="alert"]')).not.toBeNull();
    expect(saved).toEqual([]);
  });
});
