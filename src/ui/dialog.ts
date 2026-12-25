// The one dialog: native <dialog> with a top-right ✕; Esc and a backdrop click close it,
// and focus returns to whatever opened it. Removed from the page once closed.
import { h, icon } from './dom.ts';

let ids = 0;

export function openDialog(title: string, ...body: Node[]): HTMLDialogElement {
  const opener = document.activeElement;
  const id = `dlg-${++ids}`;
  const dialog = h(
    'dialog',
    { 'aria-labelledby': id },
    h(
      'div',
      { class: 'dh' },
      h('h2', { id }, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tutup', onclick: () => dialog.close() }, icon('x')),
    ),
    h('div', { class: 'db' }, ...body),
  );
  // The dialog has no padding, so a click whose target is the dialog itself is on the backdrop.
  // Both ends of the click must be there: a drag that starts inside and ends outside doesn't close.
  let downOnBackdrop = false;
  dialog.addEventListener('pointerdown', (e) => (downOnBackdrop = e.target === dialog));
  dialog.addEventListener('click', (e) => downOnBackdrop && e.target === dialog && dialog.close());
  // The Enter that opened the dialog, still held, must not press its ✕.
  dialog.addEventListener('keydown', (e) => e.repeat && e.key === 'Enter' && e.preventDefault());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
