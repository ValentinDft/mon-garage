import type { ElementRef } from '@angular/core';
import { afterNextRender, Component, input, output, viewChild } from '@angular/core';

/**
 * Shell every form of the app opens into: a sheet rising from the bottom on a
 * phone, a centred modal from the tablet breakpoint up.
 *
 * Built on the native `<dialog>`, which brings the focus trap, Escape and the
 * backdrop for free — a hand-rolled panel would have to re-implement all three
 * and would get them subtly wrong. `closedby="any"` adds the dismissal on a
 * backdrop tap, and simply does nothing where the browser is too old for it.
 */
@Component({
  selector: 'app-bottom-sheet',
  templateUrl: './bottom-sheet.html',
  styleUrl: './bottom-sheet.scss',
})
export class BottomSheet {
  /** Title of the sheet, and the accessible name of the dialog. */
  public readonly heading = input.required<string>();

  /** Emitted on Escape, on a backdrop click and on the close button. */
  public readonly dismissed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    // `showModal()` is what makes the rest of the page inert and traps focus;
    // rendering the element alone would leave it closed.
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  /** Closes the dialog, which in turn notifies the parent through `close`. */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /**
   * Relays the native `close` event, whatever triggered it — Escape, the
   * close button and the backdrop all land here.
   */
  protected onClose(): void {
    this.dismissed.emit();
  }
}
