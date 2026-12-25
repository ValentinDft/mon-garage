import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import { form, FormField, FormRoot, min, required, schema } from '@angular/forms/signals';

import { FUEL_TYPE_LABELS, FUEL_TYPES } from '@core/constants/vehicle.constant';
import type { Vehicle, VehicleDraft } from '@core/models/vehicle.interface';
import { VehicleFailure } from '@core/models/vehicle-failure';
import { VehicleService } from '@core/services/vehicle.service';
import { BottomSheet } from '@shared/components/bottom-sheet/bottom-sheet';
import type { VehicleFormModel } from './interfaces/vehicle-form-model.interface';

/** Fallback when the failure does not come from Supabase. */
const UNEXPECTED_ERROR_MESSAGE = 'Une erreur inattendue est survenue. Réessayez.';

/** What an empty form holds; gasoline is the most common case in France. */
const EMPTY_FORM: VehicleFormModel = {
  make: '',
  model: '',
  licensePlate: '',
  fuelType: 'gasoline',
  purchaseDate: '',
  purchasePrice: null,
  purchaseKm: null,
  lastInspectionDate: '',
};

/**
 * Validation. Only make and model are required: a vehicle is worth creating
 * before its papers are at hand, and the rest can be filled in later. The two
 * lower bounds mirror the `CHECK` constraints of the table.
 */
const VEHICLE_SCHEMA = schema<VehicleFormModel>((path) => {
  required(path.make, { message: 'Renseignez la marque.' });
  required(path.model, { message: 'Renseignez le modèle.' });

  min(path.purchasePrice, 0, { message: 'Le prix d’achat ne peut pas être négatif.' });
  min(path.purchaseKm, 0, { message: 'Le kilométrage ne peut pas être négatif.' });
});

/**
 * Turns a blank field into the `null` the database expects, so an untouched
 * optional field never lands as an empty string.
 *
 * @param value Raw field value.
 * @returns The trimmed value, or `null` when it holds nothing.
 */
function blankToNull(value: string): string | null {
  const trimmed = value.trim();

  return trimmed.length === 0 ? null : trimmed;
}

/**
 * Fills the form from an existing vehicle, or empties it in creation mode.
 *
 * @param vehicle Vehicle being edited, `null` when creating one.
 * @returns The model the fields bind to.
 */
function toFormModel(vehicle: Vehicle | null): VehicleFormModel {
  if (vehicle === null) {
    return { ...EMPTY_FORM };
  }

  return {
    make: vehicle.make,
    model: vehicle.model,
    licensePlate: vehicle.licensePlate ?? '',
    fuelType: vehicle.fuelType,
    purchaseDate: vehicle.purchaseDate ?? '',
    purchasePrice: vehicle.purchasePrice,
    purchaseKm: vehicle.purchaseKm,
    lastInspectionDate: vehicle.lastInspectionDate ?? '',
  };
}

/**
 * Builds what the service writes, blanks turned into nulls.
 *
 * @param model Current form values.
 * @returns The payload to create or update a vehicle with.
 */
function toDraft(model: VehicleFormModel): VehicleDraft {
  return {
    make: model.make.trim(),
    model: model.model.trim(),
    licensePlate: blankToNull(model.licensePlate),
    fuelType: model.fuelType,
    purchaseDate: blankToNull(model.purchaseDate),
    purchasePrice: model.purchasePrice,
    purchaseKm: model.purchaseKm ?? 0,
    lastInspectionDate: blankToNull(model.lastInspectionDate),
  };
}

/**
 * Creates or edits a vehicle, in a bottom sheet on a phone and a centred modal
 * on a larger screen. One component for both modes: `vehicle` tells them apart.
 */
@Component({
  selector: 'app-vehicle-form',
  imports: [BottomSheet, FormField, FormRoot],
  templateUrl: './vehicle-form.html',
  styleUrl: './vehicle-form.scss',
})
export class VehicleForm {
  private readonly vehicleService = inject(VehicleService);

  /** Vehicle to edit; `null` opens the form on a blank vehicle. */
  public readonly vehicle = input<Vehicle | null>(null);

  /** Emitted once the vehicle is written, with what the service returned. */
  public readonly saved = output<Vehicle>();

  /** Emitted when the sheet is closed without saving. */
  public readonly dismissed = output<void>();

  /** Failure of the last attempt, shown at the top of the sheet. */
  protected readonly saveError = signal<string | null>(null);

  protected readonly fuelTypes = FUEL_TYPES;
  protected readonly fuelLabels = FUEL_TYPE_LABELS;

  protected readonly editing = computed(() => this.vehicle() !== null);

  // Rebuilt whenever the parent hands over another vehicle, and writable so
  // the fields can feed it back.
  private readonly model = linkedSignal(() => toFormModel(this.vehicle()));

  protected readonly vehicleForm = form(this.model, VEHICLE_SCHEMA, {
    submission: {
      action: async () => {
        this.saveError.set(null);

        const current = this.vehicle();
        const draft = toDraft(this.model());

        try {
          const vehicle =
            current === null
              ? await this.vehicleService.create(draft)
              : await this.vehicleService.update(current.id, draft);

          this.saved.emit(vehicle);
        } catch (error) {
          this.saveError.set(
            error instanceof VehicleFailure ? error.message : UNEXPECTED_ERROR_MESSAGE,
          );
        }
      },

      onInvalid: () => {
        this.saveError.set(null);
      },
    },
  });

  protected readonly makeError = computed(() => this.fieldError(this.vehicleForm.make));
  protected readonly modelError = computed(() => this.fieldError(this.vehicleForm.model));

  protected readonly purchasePriceError = computed(() =>
    this.fieldError(this.vehicleForm.purchasePrice),
  );

  protected readonly purchaseKmError = computed(() => this.fieldError(this.vehicleForm.purchaseKm));

  /**
   * First error message of a field once it has been visited — submitting marks
   * the whole form as visited, so an empty submit reveals them all.
   *
   * @param field Field to read the state of.
   * @returns The message to display, or `undefined` while there is none.
   */
  private fieldError(field: FieldTree<string> | FieldTree<number | null>): string | undefined {
    const state = field();

    return state.touched() && state.invalid() ? state.errors().at(0)?.message : undefined;
  }
}
