// Shared form pieces: a labelled field with hint and inline error, and an icon + text note.
import { h } from './dom.js';
import { icon } from './icons.js';

const NOTE_ICON = { info: 'info', warning: 'alertTriangle', error: 'alertTriangle', success: 'check' };

// Error and warning notes always carry an icon and text, never colour alone.
export function note(kind, text, attrs = {}) {
  return h('div', { class: `app-note app-note--${kind}`, ...attrs }, icon(NOTE_ICON[kind]), h('span', null, text));
}

export function field({ id, label, control, hint }) {
  control.setAttribute('id', id);
  const error = h('div', { class: 'cl-field__error app-field-error', id: `${id}-error`, hidden: true });
  const hintEl = hint ? h('div', { class: 'cl-field__hint', id: `${id}-hint` }, hint) : null;
  if (hintEl) control.setAttribute('aria-describedby', `${id}-hint`);
  const root = h('div', { class: 'cl-field' }, h('label', { for: id }, label), control, hintEl, error);
  return {
    root,
    control,
    setError(text) {
      error.hidden = !text;
      error.replaceChildren(...(text ? [icon('alertTriangle', 14), h('span', null, text)] : []));
      if (text) {
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', `${id}-error${hintEl ? ` ${id}-hint` : ''}`);
      } else {
        control.removeAttribute('aria-invalid');
        if (hintEl) control.setAttribute('aria-describedby', `${id}-hint`);
        else control.removeAttribute('aria-describedby');
      }
    },
  };
}

// Two persistent live regions (status and alert): messages are inserted into them, so screen readers announce reliably.
export function liveSlot(attrs = {}) {
  const status = h('div', { class: 'app-result', role: 'status' });
  const alert = h('div', { class: 'app-result', role: 'alert' });
  return {
    root: h('div', { class: 'app-live', ...attrs }, status, alert),
    say(kind, text) {
      const error = kind === 'error';
      (error ? status : alert).replaceChildren();
      (error ? alert : status).replaceChildren(note(kind, text));
    },
    clear() {
      status.replaceChildren();
      alert.replaceChildren();
    },
  };
}

export const select = (options, attrs = {}) =>
  h('select', { class: 'cl-select', ...attrs }, options.map(([value, text]) => h('option', { value }, text)));

export const textInput = (attrs = {}) => h('input', { class: 'cl-input', type: 'text', autocomplete: 'off', ...attrs });
