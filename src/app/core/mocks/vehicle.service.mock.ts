import { signal } from '@angular/core';

import type { Vehicle, VehicleChanges, VehicleDraft } from '@core/models/vehicle.interface';
import type { VehicleService } from '@core/services/vehicle.service';

/** What a spec can read back from, or force on, the double. */
export interface VehicleServiceMockState {
  /** Drafts handed to `create()`, in order. */
  created: VehicleDraft[];

  /** Pairs handed to `update()`, in order. */
  updated: { id: string; changes: VehicleChanges }[];

  /** Ids handed to `delete()`, in order. */
  deleted: string[];

  /** What `create()` and `update()` resolve with. */
  saved: Vehicle;

  /** Set to make `create()` and `update()` reject with it. */
  failure: Error | null;
}

/** Double of `VehicleService` and the state that drives it. */
export interface VehicleServiceMock {
  service: VehicleService;
  state: VehicleServiceMockState;
}

/** A vehicle shaped just enough for the screens that display one. */
export function vehicleFixture(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'v1',
    userId: 'user-1',
    make: 'Peugeot',
    model: '308 SW',
    licensePlate: 'AB-123-CD',
    fuelType: 'diesel',
    purchaseDate: '2021-04-18',
    purchasePrice: 15_400,
    purchaseKm: 92_000,
    lastInspectionDate: '2026-06-18',
    createdAt: '2026-01-02T10:00:00Z',
    currentKm: 141_360,
    ...overrides,
  };
}

/**
 * Builds a double of `VehicleService` for component specs, so a screen can be
 * driven without a Supabase client behind it.
 *
 * @param vehicles Garage the double starts with.
 * @returns The double, to provide for `VehicleService`, and its state.
 */
export function createVehicleServiceMock(vehicles: Vehicle[] = []): VehicleServiceMock {
  const state: VehicleServiceMockState = {
    created: [],
    updated: [],
    deleted: [],
    saved: vehicleFixture(),
    failure: null,
  };

  const store = signal<Vehicle[]>(vehicles);

  const service = {
    vehicles: store.asReadonly(),
    loading: signal(false).asReadonly(),
    list: () => Promise.resolve(),
    getById: (id: string) => Promise.resolve(store().find((v) => v.id === id) ?? null),

    create: async (draft: VehicleDraft): Promise<Vehicle> => {
      state.created.push(draft);

      if (state.failure !== null) {
        throw state.failure;
      }

      return state.saved;
    },

    update: async (id: string, changes: VehicleChanges): Promise<Vehicle> => {
      state.updated.push({ id, changes });

      if (state.failure !== null) {
        throw state.failure;
      }

      return state.saved;
    },

    delete: async (id: string): Promise<void> => {
      state.deleted.push(id);
    },
  } as unknown as VehicleService;

  return { service, state };
}
