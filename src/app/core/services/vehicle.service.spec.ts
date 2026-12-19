import { TestBed } from '@angular/core/testing';

import { createAuthServiceMock } from '@core/mocks/auth.service.mock';
import type { SupabaseServiceMockState } from '@core/mocks/supabase.service.mock';
import { createSupabaseServiceMock, errorResponse } from '@core/mocks/supabase.service.mock';
import { VehicleFailure } from '@core/models/vehicle-failure';
import { AuthService } from '@core/services/auth.service';
import { SupabaseService } from '@core/services/supabase.service';
import { VehicleService } from './vehicle.service';

const PEUGEOT = {
  id: 'v1',
  user_id: 'user-1',
  make: 'Peugeot',
  model: '308 SW',
  license_plate: 'AB-123-CD',
  fuel_type: 'diesel',
  purchase_date: '2021-04-18',
  purchase_price: 15400,
  purchase_km: 92000,
  last_inspection_date: '2026-06-18',
  created_at: '2026-01-02T10:00:00Z',
};

const CLIO = { ...PEUGEOT, id: 'v2', make: 'Renault', model: 'Clio IV', purchase_km: 70000 };

function setup(signedIn = true) {
  const supabase = createSupabaseServiceMock();
  const auth = createAuthServiceMock(signedIn ? 'valentin@example.com' : null);

  TestBed.configureTestingModule({
    providers: [
      { provide: SupabaseService, useValue: supabase.service },
      { provide: AuthService, useValue: auth.service },
    ],
  });

  return { service: TestBed.inject(VehicleService), state: supabase.state };
}

/** Rows the `vehicle_current_km` view answers with. */
function mileage(...rows: { vehicle_id: string; current_km: number }[]) {
  return { data: rows, error: null };
}

function stepsOf(state: SupabaseServiceMockState, table: string) {
  return state.queries.filter((query) => query.table === table).map((query) => query.steps);
}

describe('VehicleService', () => {
  describe('list', () => {
    it('loads the garage with the mileage derived by the view', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [PEUGEOT, CLIO], error: null });
      state.respondWith(
        'vehicle_current_km',
        mileage(
          { vehicle_id: 'v1', current_km: 141_360 },
          { vehicle_id: 'v2', current_km: 78_940 },
        ),
      );

      await service.list();

      expect(service.vehicles().map((vehicle) => [vehicle.make, vehicle.currentKm])).toEqual([
        ['Peugeot', 141_360],
        ['Renault', 78_940],
      ]);
    });

    it('maps the columns to camelCase', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [PEUGEOT], error: null });
      state.respondWith('vehicle_current_km', mileage({ vehicle_id: 'v1', current_km: 141_360 }));

      await service.list();

      expect(service.vehicles().at(0)).toMatchObject({
        licensePlate: 'AB-123-CD',
        fuelType: 'diesel',
        purchaseKm: 92_000,
        lastInspectionDate: '2026-06-18',
      });
    });

    it('falls back to the purchase mileage when the view knows nothing', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [PEUGEOT], error: null });
      state.respondWith('vehicle_current_km', mileage());

      await service.list();

      expect(service.vehicles().at(0)?.currentKm).toBe(92_000);
    });

    it('reads the garage in creation order, so the accent colours stay put', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [], error: null });

      await service.list();

      expect(stepsOf(state, 'vehicles').at(0)).toEqual([
        { method: 'select', args: ['*'] },
        { method: 'order', args: ['created_at'] },
      ]);
    });

    it('turns an RLS refusal into a displayable failure', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', errorResponse('42501'));

      const failure = await service.list().catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(VehicleFailure);
      expect((failure as VehicleFailure).message).toBe(
        'Ce véhicule ne fait pas partie de votre garage.',
      );
    });

    it('falls back to a generic message for an unknown code', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', errorResponse('08006'));

      await expect(service.list()).rejects.toThrow(
        'Une erreur est survenue. Réessayez dans un instant.',
      );
    });

    it('clears the loading flag even when the query fails', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', errorResponse('42501'));

      await service.list().catch(() => undefined);

      expect(service.loading()).toBe(false);
    });
  });

  describe('getById', () => {
    it('reads a vehicle the store never loaded', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: PEUGEOT, error: null });
      state.respondWith('vehicle_current_km', { data: { current_km: 141_360 }, error: null });

      const vehicle = await service.getById('v1');

      expect(vehicle).toMatchObject({ make: 'Peugeot', currentKm: 141_360 });
      expect(service.vehicles()).toEqual([]);
    });

    it('answers null for a vehicle that is not the user’s', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: null, error: null });

      await expect(service.getById('v9')).resolves.toBeNull();
    });
  });

  describe('create', () => {
    it('stamps the signed-in user and appends to the garage', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: { ...CLIO, id: 'v3' }, error: null });

      const created = await service.create({
        make: 'Renault',
        model: 'Clio IV',
        purchaseKm: 70_000,
      });

      const insert = stepsOf(state, 'vehicles').at(0)?.at(0);
      expect(insert).toEqual({
        method: 'insert',
        args: [{ make: 'Renault', model: 'Clio IV', purchase_km: 70_000, user_id: 'user-1' }],
      });
      expect(created.currentKm).toBe(70_000);
      expect(service.vehicles()).toHaveLength(1);
    });

    it('refuses to insert without a session rather than let RLS reject it', async () => {
      const { service, state } = setup(false);

      await expect(service.create({ make: 'Renault', model: 'Clio IV' })).rejects.toThrow(
        'Votre session a expiré. Reconnectez-vous.',
      );
      expect(state.queries).toEqual([]);
    });
  });

  describe('update', () => {
    it('replaces the vehicle in the garage and re-reads its mileage', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [PEUGEOT], error: null });
      state.respondWith('vehicle_current_km', mileage({ vehicle_id: 'v1', current_km: 141_360 }));
      await service.list();

      state.respondWith('vehicles', { data: { ...PEUGEOT, model: '308 SW BlueHDi' }, error: null });
      state.respondWith('vehicle_current_km', { data: { current_km: 142_010 }, error: null });

      await service.update('v1', { model: '308 SW BlueHDi' });

      expect(service.vehicles()).toHaveLength(1);
      expect(service.vehicles().at(0)).toMatchObject({
        model: '308 SW BlueHDi',
        currentKm: 142_010,
      });
    });
  });

  describe('delete', () => {
    it('drops the vehicle from the garage', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [PEUGEOT, CLIO], error: null });
      state.respondWith('vehicle_current_km', mileage());
      await service.list();

      await service.delete('v1');

      expect(service.vehicles().map((vehicle) => vehicle.id)).toEqual(['v2']);
    });

    it('keeps the garage untouched when the delete fails', async () => {
      const { service, state } = setup();
      state.respondWith('vehicles', { data: [PEUGEOT], error: null });
      state.respondWith('vehicle_current_km', mileage());
      await service.list();

      state.respondWith('vehicles', errorResponse('42501'));

      await expect(service.delete('v1')).rejects.toThrow(VehicleFailure);
      expect(service.vehicles()).toHaveLength(1);
    });
  });
});
