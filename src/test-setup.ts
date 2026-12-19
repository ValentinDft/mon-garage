/**
 * Fills the gaps of jsdom, which the unit tests run on.
 *
 * `<dialog>` has no implementation there: `showModal()` and `close()` simply
 * do not exist, so any component built on the native dialog would blow up at
 * render time. The shim keeps just enough behaviour for the specs to drive it
 * — the `open` attribute and the `close` event — and nothing of the modality,
 * which only a real browser can give.
 */
const dialog = HTMLDialogElement.prototype as HTMLDialogElement & {
  showModal?: () => void;
  close?: () => void;
};

dialog.showModal ??= function showModal(this: HTMLDialogElement): void {
  this.setAttribute('open', '');
};

dialog.close ??= function close(this: HTMLDialogElement): void {
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};
