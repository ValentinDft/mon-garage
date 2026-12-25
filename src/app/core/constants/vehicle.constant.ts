import type { FuelType } from '@core/models/database.types';

export const VEHICLES_TABLE = 'vehicles';
export const CURRENT_KM_VIEW = 'vehicle_current_km';

/** Garage order, which also drives the accent colour of every card. */
export const VEHICLES_ORDER_COLUMN = 'created_at';

/** Fuel types as the user reads them, wherever a vehicle is displayed. */
export const FUEL_TYPE_LABELS: Record<FuelType, string> = {
  gasoline: 'Essence',
  diesel: 'Diesel',
};

/** The same types in the order the form offers them, gasoline first — the most common in France. */
export const FUEL_TYPES: readonly FuelType[] = ['gasoline', 'diesel'];

/**
 * Messages shown to the user, keyed by Postgres error code. `42501` is what
 * RLS answers when a row would land outside the signed-in user's garage.
 */
export const VEHICLE_ERROR_MESSAGES: Record<string, string | undefined> = {
  '23502': 'Il manque une information obligatoire sur ce véhicule.',
  '23503': 'Ce véhicule n’existe plus.',
  '23514': 'Une valeur saisie est hors des bornes autorisées.',
  '42501': 'Ce véhicule ne fait pas partie de votre garage.',
};

/** Fallback covering network failures and untranslated codes. */
export const DEFAULT_VEHICLE_ERROR_MESSAGE = 'Une erreur est survenue. Réessayez dans un instant.';

/** Raised when no session is open, which the guard should already have prevented. */
export const NO_SESSION_MESSAGE = 'Votre session a expiré. Reconnectez-vous.';
