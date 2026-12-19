import { inject, Service } from '@angular/core';

import { CURRENT_KM_VIEW } from '@core/constants/vehicle.constant';
import { toVehicleFailure } from '@core/models/vehicle-failure';
import { SupabaseService } from '@core/services/supabase.service';

/**
 * Reads the mileage the `vehicle_current_km` view derives. Split off from
 * `VehicleService` because it answers a different question: not what a vehicle
 * is, but how far it has gone — a value no column holds.
 */
@Service()
export class VehicleMileageService {
  private readonly supabase = inject(SupabaseService);

  /**
   * Reads the mileage of the whole garage in one query.
   *
   * @returns Current mileage per vehicle id, vehicles the view skipped absent.
   */
  public async forGarage(): Promise<Map<string, number>> {
    const { data, error } = await this.supabase.client.from(CURRENT_KM_VIEW).select('*');

    if (error) {
      throw toVehicleFailure(error);
    }

    const mileage = new Map<string, number>();

    for (const row of data ?? []) {
      if (row.vehicle_id !== null && row.current_km !== null) {
        mileage.set(row.vehicle_id, row.current_km);
      }
    }

    return mileage;
  }

  /**
   * Reads the mileage of a single vehicle.
   *
   * @param id Identifier of the vehicle.
   * @param fallback Mileage to use when the view answers nothing.
   * @returns The current mileage.
   */
  public async forVehicle(id: string, fallback: number): Promise<number> {
    const { data, error } = await this.supabase.client
      .from(CURRENT_KM_VIEW)
      .select('*')
      .eq('vehicle_id', id)
      .maybeSingle();

    if (error) {
      throw toVehicleFailure(error);
    }

    return data?.current_km ?? fallback;
  }
}
