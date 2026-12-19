import { inject, Service, signal } from '@angular/core';

import {
  NO_SESSION_MESSAGE,
  VEHICLES_ORDER_COLUMN,
  VEHICLES_TABLE,
} from '@core/constants/vehicle.constant';
import type { Tables } from '@core/models/database.types';
import { toVehicleFailure, VehicleFailure } from '@core/models/vehicle-failure';
import type { Vehicle, VehicleChanges, VehicleDraft } from '@core/models/vehicle.interface';
import { AuthService } from '@core/services/auth.service';
import { SupabaseService } from '@core/services/supabase.service';
import { VehicleMileageService } from '@core/services/vehicle-mileage.service';
import { toCamelCase, toSnakeCase } from '@core/utils/case-mapper';

/**
 * The garage: the vehicles of the signed-in user and the CRUD around them.
 *
 * `vehicles` is the single source of truth screens read; the mutations keep it
 * in step rather than making every screen reload. Mileage comes from
 * `VehicleMileageService` and is carried on the domain object, so no screen
 * has to know it is derived.
 *
 * Like `AuthService`, the methods throw a `VehicleFailure` rather than
 * Supabase's raw error, so screens only display `message`.
 */
@Service()
export class VehicleService {
  private readonly supabase = inject(SupabaseService);
  private readonly authService = inject(AuthService);
  private readonly mileage = inject(VehicleMileageService);

  private readonly _vehicles = signal<Vehicle[]>([]);

  /** Garage of the signed-in user, in creation order. */
  public readonly vehicles = this._vehicles.asReadonly();

  private readonly _loading = signal(false);

  /** `true` while `list()` is in flight, for the skeletons of the garage page. */
  public readonly loading = this._loading.asReadonly();

  /**
   * Loads the whole garage into `vehicles`. RLS does the filtering, so no
   * `user_id` clause is needed here.
   */
  public async list(): Promise<void> {
    this._loading.set(true);

    try {
      const { data, error } = await this.supabase.client
        .from(VEHICLES_TABLE)
        .select('*')
        .order(VEHICLES_ORDER_COLUMN);

      if (error) {
        throw toVehicleFailure(error);
      }

      const mileage = await this.mileage.forGarage();

      this._vehicles.set(
        (data ?? []).map((row) => this.toVehicle(row, mileage.get(row.id) ?? row.purchase_km)),
      );
    } finally {
      this._loading.set(false);
    }
  }

  /**
   * Reads one vehicle, whether or not the garage has been loaded — a detail
   * page reached by a deep link has an empty store.
   *
   * @param id Identifier of the vehicle.
   * @returns The vehicle, or `null` when it does not exist or is not the user's.
   */
  public async getById(id: string): Promise<Vehicle | null> {
    const { data, error } = await this.supabase.client
      .from(VEHICLES_TABLE)
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw toVehicleFailure(error);
    }

    if (data === null) {
      return null;
    }

    return this.toVehicle(data, await this.mileage.forVehicle(id, data.purchase_km));
  }

  /**
   * Adds a vehicle to the garage. `user_id` comes from the session, and the
   * RLS `WITH CHECK` refuses anything else.
   *
   * @param draft Fields captured by the form.
   * @returns The created vehicle, already in `vehicles`.
   */
  public async create(draft: VehicleDraft): Promise<Vehicle> {
    const userId = this.authService.user()?.id;

    if (userId === undefined) {
      throw new VehicleFailure(NO_SESSION_MESSAGE, undefined);
    }

    const { data, error } = await this.supabase.client
      .from(VEHICLES_TABLE)
      .insert({ ...toSnakeCase(draft), user_id: userId })
      .select('*')
      .single();

    if (error) {
      throw toVehicleFailure(error);
    }

    // A brand new vehicle has no fuel log and no maintenance record, so the
    // view would answer its purchase mileage — no need to ask.
    const vehicle = this.toVehicle(data, data.purchase_km);

    this._vehicles.update((vehicles) => [...vehicles, vehicle]);

    return vehicle;
  }

  /**
   * Edits a vehicle. Mileage is read back rather than kept: lowering
   * `purchaseKm` can lower the derived value too.
   *
   * @param id Identifier of the vehicle.
   * @param changes Fields to overwrite.
   * @returns The updated vehicle, already in `vehicles`.
   */
  public async update(id: string, changes: VehicleChanges): Promise<Vehicle> {
    const { data, error } = await this.supabase.client
      .from(VEHICLES_TABLE)
      .update(toSnakeCase(changes))
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw toVehicleFailure(error);
    }

    const vehicle = this.toVehicle(data, await this.mileage.forVehicle(id, data.purchase_km));

    this._vehicles.update((vehicles) =>
      vehicles.map((current) => (current.id === id ? vehicle : current)),
    );

    return vehicle;
  }

  /**
   * Removes a vehicle. Every child table cascades, the mandatory inspection
   * reminder included.
   *
   * @param id Identifier of the vehicle.
   */
  public async delete(id: string): Promise<void> {
    const { error } = await this.supabase.client.from(VEHICLES_TABLE).delete().eq('id', id);

    if (error) {
      throw toVehicleFailure(error);
    }

    this._vehicles.update((vehicles) => vehicles.filter((vehicle) => vehicle.id !== id));
  }

  /**
   * Turns a database row into the domain object, mileage attached.
   *
   * @param row Row as Postgres returned it.
   * @param currentKm Mileage derived from the view.
   * @returns The vehicle the screens handle.
   */
  private toVehicle(row: Tables<'vehicles'>, currentKm: number): Vehicle {
    return { ...toCamelCase(row), currentKm };
  }
}
