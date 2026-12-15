// Native <dialog> helpers: Esc closes, focus returns to the opener, no form submission.
import { h } from './dom.js';
import { icon } from './icons.js';

export function makeDialog(title, content, { labelledBy } = {}) {
  const dialog = h('dialog', { class: 'cl-dialog app-dialog cl-no-print', 'aria-labelledby': labelledBy });
  const close = h('button', { type: 'button', class: 'cl-button cl-button--secondary' }, 'Schließen');
  close.addEventListener('click', () => dialog.close());
  dialog.append(h('h2', { class: 'cl-dialog__title', id: labelledBy }, title), content, h('div', { class: 'cl-dialog__actions' }, close));
  return dialog;
}

// Confirmation with two buttons. Resolves true only for the confirm button.
export function confirmAction({ title, text, confirmLabel, confirmIcon = 'trash', confirmKind = 'danger' }) {
  return new Promise((resolve) => {
    const dialog = h('dialog', { class: 'cl-dialog app-dialog cl-no-print', 'aria-labelledby': 'confirm-title' });
    const cancel = h('button', { type: 'button', class: 'cl-button cl-button--secondary' }, 'Abbrechen');
    const ok = h('button', { type: 'button', class: `cl-button cl-button--${confirmKind}` }, icon(confirmIcon), confirmLabel);
    cancel.addEventListener('click', () => dialog.close('cancel'));
    ok.addEventListener('click', () => dialog.close('confirm'));
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'confirm');
      dialog.remove();
    });
    dialog.append(
      h('h2', { class: 'cl-dialog__title', id: 'confirm-title' }, title),
      h('p', null, text),
      h('div', { class: 'cl-dialog__actions' }, cancel, ok),
    );
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
  });
}
