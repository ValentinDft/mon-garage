import type { FuelType } from '@core/models/database.types';

/**
 * What the fields hold while they are being typed: every value present, blanks
 * kept as empty strings and numbers as `null`, so the inputs stay controlled.
 */
export interface VehicleFormModel {
  make: string;
  model: string;
  licensePlate: string;
  fuelType: FuelType;
  purchaseDate: string;
  purchasePrice: number | null;
  purchaseKm: number | null;
  lastInspectionDate: string;
}
