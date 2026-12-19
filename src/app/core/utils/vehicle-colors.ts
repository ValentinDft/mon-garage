/**
 * Vehicle accent colours — the vertical bar on the left of every card.
 *
 * Handed out by index to tell the vehicles of a garage apart, never stored in
 * the database: the order of the list is enough. The values are duplicated
 * from `src/styles/_variables.scss` because they are set as an inline style
 * (the `--vehicle-accent` custom property), hence out of reach of SCSS.
 */
export const VEHICLE_ACCENT_COLORS = [
  '#2B3D2F', // vert atelier
  '#C1502E', // rouille
  '#8A8D91', // chrome
  '#A8763E', // cuir / bois
  '#6E7F6A', // sauge
  '#9C5B3C', // brique claire
] as const;

/**
 * Picks the accent colour of a vehicle, wrapping around once the list runs out.
 *
 * @param index Position of the vehicle in the garage list.
 * @returns The hex colour to set on `--vehicle-accent`.
 */
export function getVehicleColor(index: number): string {
  return VEHICLE_ACCENT_COLORS[index % VEHICLE_ACCENT_COLORS.length];
}
