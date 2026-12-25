import { Component, computed, inject, signal } from '@angular/core';

import { VehicleFailure } from '@core/models/vehicle-failure';
import type { Vehicle } from '@core/models/vehicle.interface';
import { VehicleService } from '@core/services/vehicle.service';
import { VehicleCard } from '@features/garage/vehicle-card/vehicle-card';
import { VehicleForm } from '@features/garage/vehicle-form/vehicle-form';

/** Fallback when the failure does not come from Supabase. */
const UNEXPECTED_ERROR_MESSAGE = 'Une erreur inattendue est survenue. Réessayez.';

const LOADING_MESSAGE = 'Chargement du garage…';

/**
 * The garage: every vehicle of the user as a card, in a grid that goes from
 * one column on a phone to three on a desktop, and the form that adds or
 * edits one.
 */
@Component({
  selector: 'app-garage-list',
  imports: [VehicleCard, VehicleForm],
  templateUrl: './garage-list.html',
  styleUrl: './garage-list.scss',
})
export class GarageList {
  private readonly vehicleService = inject(VehicleService);

  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly loading = this.vehicleService.loading;

  /**
   * Content of the live region announcing the load. The region itself is in
   * the template at all times: a `role="status"` inserted along with its text
   * is never announced, since the screen reader has nothing to compare to.
   */
  protected readonly statusMessage = computed(() => (this.loading() ? LOADING_MESSAGE : ''));

  /**
   * Why the garage could not be read. Kept apart from the empty case: saying
   * « aucun véhicule » when the load failed would state something false.
   */
  protected readonly loadError = signal<string | null>(null);

  /** Vehicle the open form is editing; `null` means it creates one. */
  protected readonly editing = signal<Vehicle | null>(null);

  protected readonly formOpen = signal(false);

  constructor() {
    void this.load();
  }

  protected add(): void {
    this.editing.set(null);
    this.formOpen.set(true);
  }

  /**
   * Opens the form on an existing vehicle.
   *
   * @param vehicle Vehicle to edit.
   */
  protected edit(vehicle: Vehicle): void {
    this.editing.set(vehicle);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
  }

  /** Loads the garage, keeping the reason on screen when it fails. */
  protected async load(): Promise<void> {
    this.loadError.set(null);

    try {
      await this.vehicleService.list();
    } catch (error) {
      this.loadError.set(
        error instanceof VehicleFailure ? error.message : UNEXPECTED_ERROR_MESSAGE,
      );
    }
  }
}
