import type { PostgrestError } from '@supabase/supabase-js';

import {
  DEFAULT_VEHICLE_ERROR_MESSAGE,
  VEHICLE_ERROR_MESSAGES,
} from '@core/constants/vehicle.constant';

/** Vehicle operation failure already translated: `message` is displayable as is. */
export class VehicleFailure extends Error {
  constructor(
    message: string,
    readonly code: string | undefined,
  ) {
    super(message);
    this.name = 'VehicleFailure';
  }
}

/**
 * Translates a Postgres error into a displayable failure, so the screens never
 * see a raw PostgREST payload.
 *
 * @param error Raw error returned by PostgREST.
 * @returns The failure to hand over to the screen.
 */
export function toVehicleFailure(error: PostgrestError): VehicleFailure {
  return new VehicleFailure(
    VEHICLE_ERROR_MESSAGES[error.code] ?? DEFAULT_VEHICLE_ERROR_MESSAGE,
    error.code,
  );
}
