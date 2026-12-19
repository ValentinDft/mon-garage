import type { Tables, TablesInsert } from '@core/models/database.types';
import type { Camelized } from '@core/utils/case-mapper';

/**
 * A vehicle as the app handles it: the row, plus the mileage the
 * `vehicle_current_km` view derives — never a stored column.
 */
export type Vehicle = Camelized<Tables<'vehicles'>> & { currentKm: number };

/** What the forms hand over to create a vehicle; the rest is set by the service or the database. */
export type VehicleDraft = Omit<Camelized<TablesInsert<'vehicles'>>, 'id' | 'userId' | 'createdAt'>;

/** What an edit may change — every field of a draft, all optional. */
export type VehicleChanges = Partial<VehicleDraft>;
