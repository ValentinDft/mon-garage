import { Component, computed, input, output } from '@angular/core';

import { FUEL_TYPE_LABELS } from '@core/constants/vehicle.constant';
import type { Vehicle } from '@core/models/vehicle.interface';
import { getVehicleColor } from '@core/utils/vehicle-colors';

/** Mileage reads as « 141 360 km », the grouping French expects. */
const KM_FORMAT = new Intl.NumberFormat('fr-FR');

/**
 * One vehicle of the garage, at a glance: accent bar, name, plate, fuel type
 * and current mileage. The maintenance badge and the consumption gauge the
 * design plans for land with the tickets that bring their data — fuel logs in
 * phase 3, reminders in phase 5.
 */
@Component({
  selector: 'app-vehicle-card',
  templateUrl: './vehicle-card.html',
  styleUrl: './vehicle-card.scss',
  host: {
    '[style.--vehicle-accent]': 'accent()',
  },
})
export class VehicleCard {
  /** Vehicle to display. */
  public readonly vehicle = input.required<Vehicle>();

  /** Position in the garage, which is what the accent colour is handed out by. */
  public readonly index = input.required<number>();

  /** Emitted when the user asks to edit this vehicle. */
  public readonly edit = output<Vehicle>();

  protected readonly accent = computed(() => getVehicleColor(this.index()));

  protected readonly name = computed(() => `${this.vehicle().make} ${this.vehicle().model}`);

  // Naming the vehicle is what tells the action of one card from the next.
  protected readonly editLabel = computed(() => `Modifier ${this.name()}`);

  protected readonly fuelLabel = computed(() => FUEL_TYPE_LABELS[this.vehicle().fuelType]);

  protected readonly currentKm = computed(() => KM_FORMAT.format(this.vehicle().currentKm));
}
