// Configuration bar: preset, maximum points (with quick calculator), grid, rounding, print metadata.
import { h } from './dom.js';
import { icon } from './icons.js';
import { field, liveSlot, select, textInput } from './fields.js';
import { PRESETS, getPreset } from '../presets/presets.js';
import { dropTasks } from '../logic/calculators.js';
import { parseNumberDe } from '../logic/number-input.js';
import { checkMaxPoints, fmt, fmtDate, isUnchangedPreset } from './helpers.js';

const STATUS_ICON = { official: 'shieldCheck', oriented: 'compass', fachkonferenz: 'users', helper: 'wrench' };
const STEP_OPTIONS = [[1, '1 Punkt'], [0.5, '0,5 Punkte'], [0.25, '0,25 Punkte'], [0.1, '0,1 Punkte']];
const MODE_OPTIONS = [['ceil', 'Grenzen aufrunden'], ['round', 'Grenzen kaufmännisch runden'], ['floor', 'Grenzen abrunden']];
const META_FIELDS = [['title', 'Titel'], ['subject', 'Fach'], ['group', 'Klasse oder Kurs'], ['date', 'Datum']];

export function statusOf({ presetId, config }) {
  const preset = getPreset(presetId);
  if (preset && isUnchangedPreset(preset, config)) {
    return { key: presetId, icon: STATUS_ICON[preset.status], text: preset.statusLabel, preset, original: null };
  }
  if (preset) {
    return {
      key: `${presetId}*`, icon: 'pencil', preset, original: preset.statusLabel,
      text: `Angepasste Skala auf Grundlage von „${preset.name}“, nicht amtlich`,
    };
  }
  return { key: 'custom', icon: 'pencil', text: 'Eigene Skala, nicht amtlich', preset: null, original: null };
}

function statusNode(status) {
  const lines = [h('p', { class: 'app-status__line' }, icon(status.icon, 20), h('span', null, h('strong', null, 'Kennzeichen: '), status.text))];
  const { preset } = status;
  if (preset) {
    lines.push(h('details', { class: 'app-details' },
      h('summary', null, 'Quelle und Hinweise'),
      status.original ? h('p', null, `Ursprüngliches Kennzeichen der Vorlage: ${status.original}`) : null,
      preset.note ? h('p', null, preset.note) : null,
      h('p', null, `Quelle: ${preset.source}`),
      h('p', null, `Stand geprüft: ${fmtDate(preset.checkedOn)}`)));
  }
  return h('div', { class: 'app-scale-status' }, ...lines);
}

function quickCalculator(store) {
  const input = textInput({ inputmode: 'decimal', class: 'cl-input app-input--short' });
  const f = field({
    id: 'cfg-drop', label: 'Gestrichene Punkte', control: input,
    hint: 'Die Prozentskala bleibt gleich, nur die Maximalpunktzahl sinkt.',
  });
  const live = liveSlot();
  const describe = (invalid) => {
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    input.setAttribute('aria-describedby', invalid ? 'cfg-drop-live cfg-drop-hint' : 'cfg-drop-hint');
  };
  live.root.id = 'cfg-drop-live';
  const run = h('button', { type: 'button', class: 'cl-button cl-button--secondary' }, icon('minus'), 'Aufgabe streichen');
  let shownFor = null; // maxPoints the message refers to; a different value makes it stale
  const show = (kind, text) => {
    shownFor = store.get().config.maxPoints;
    live.say(kind, text);
  };
  store.subscribe(({ config }) => {
    if (config.maxPoints !== shownFor) live.clear();
  });
  const fail = (text) => {
    describe(true); // the text is in the live region next to the button
    show('error', text);
  };
  input.addEventListener('input', () => {
    if (parseNumberDe(input.value).kind === 'ok') describe(false);
  });
  run.addEventListener('click', () => {
    const { config } = store.get();
    describe(false);
    const parsed = parseNumberDe(input.value);
    if (parsed.kind !== 'ok' || !Number.isFinite(parsed.value)) return fail('Bitte die gestrichenen Punkte als Zahl eingeben, zum Beispiel 12 oder 7,5.');
    if (!Number.isFinite(config.maxPoints) || !(config.step > 0)) return fail('Die Maximalpunktzahl oder das Raster ist ungültig. Bitte zuerst korrigieren.');
    try {
      const next = dropTasks(config.maxPoints, parsed.value, config.step);
      const range = checkMaxPoints(next, config.step);
      if (range) return fail(range);
      store.set({ config: { ...config, maxPoints: next } });
      input.value = '';
      show('success', `Maximalpunktzahl von ${fmt(config.maxPoints)} auf ${fmt(next)} Punkte geändert.`);
    } catch (err) {
      fail(err instanceof RangeError ? err.message : 'Die Streichung ist nicht möglich.');
    }
  });
  return h('details', { class: 'app-details' }, h('summary', null, 'Aufgabe streichen (Schnellrechner)'),
    h('div', { class: 'app-inline' }, f.root, run), live.root);
}

export function render(container, store, printSettings) {
  const preset = select([...PRESETS.map((p) => [p.id, p.name]), ['custom', 'Eigene Skala (nicht amtlich)']], { class: 'cl-select' });
  preset.querySelector('option[value="custom"]').disabled = true;
  const presetField = field({ id: 'cfg-preset', label: 'Vorlage', control: preset });
  const max = textInput({ inputmode: 'decimal', class: 'cl-input app-input--short' });
  const maxField = field({ id: 'cfg-max', label: 'Maximalpunktzahl', control: max, hint: '1 bis 10000, Komma erlaubt' });
  const step = select(STEP_OPTIONS);
  const stepField = field({ id: 'cfg-step', label: 'Punktraster', control: step });
  const mode = select(MODE_OPTIONS);
  const modeField = field({ id: 'cfg-mode', label: 'Rundung', control: mode });
  const status = h('div', { class: 'app-status-slot' });
  const metaInputs = Object.fromEntries(META_FIELDS.map(([key, label]) => [
    key,
    field({ id: `cfg-meta-${key}`, label, control: textInput({ maxlength: 80, ...(key === 'date' ? { type: 'date' } : {}) }) }),
  ]));

  preset.addEventListener('change', () => {
    const chosen = getPreset(preset.value);
    if (!chosen) return;
    const { config } = store.get();
    // Clone: editing must never mutate the built-in preset.
    store.set({ presetId: chosen.id, config: { ...structuredClone(chosen.config), maxPoints: Number.isFinite(config.maxPoints) ? config.maxPoints : 100 } });
  });
  max.addEventListener('input', () => {
    const parsed = parseNumberDe(max.value);
    store.set({ config: { ...store.get().config, maxPoints: parsed.kind === 'ok' ? parsed.value : NaN } });
  });
  step.addEventListener('change', () => store.set({ config: { ...store.get().config, step: Number(step.value) } }));
  mode.addEventListener('change', () => store.set({ config: { ...store.get().config, roundingMode: mode.value } }));
  for (const [key] of META_FIELDS) {
    metaInputs[key].control.addEventListener('input', () => {
      store.set({ meta: { ...store.get().meta, [key]: metaInputs[key].control.value } });
    });
  }

  container.append(
    h('div', { class: 'app-scale-fields' }, presetField.root, maxField.root),
    status,
    h('details', { class: 'app-details app-scale-more' },
      h('summary', null, 'Punktraster und Rundung'),
      h('div', { class: 'app-fields' }, stepField.root, modeField.root),
      quickCalculator(store)),
  );
  printSettings.append(
    h('details', { class: 'app-details app-print-settings' },
      h('summary', null, 'Angaben für den Druck (optional)'),
      h('div', { class: 'app-fields' }, ...META_FIELDS.map(([key]) => metaInputs[key].root)),
      h('p', { class: 'cl-field__hint' }, 'Bitte keine Namen von Schülerinnen und Schülern eintragen. Titel, Klasse oder Kurs und Datum bleiben nur im Arbeitsspeicher. Das Fach wird mit einer gespeicherten oder exportierten Vorlage abgelegt.')),
  );

  let lastStatusKey = null;
  const update = (state) => {
    const { config } = state;
    preset.value = getPreset(state.presetId) ? state.presetId : 'custom';
    step.value = String(config.step);
    mode.value = config.roundingMode;
    if (document.activeElement !== max && Number.isFinite(config.maxPoints)) max.value = fmt(config.maxPoints);
    const typed = parseNumberDe(max.value);
    maxField.setError(typed.kind === 'ok' ? checkMaxPoints(config.maxPoints, config.step) : 'Bitte eine Zahl eingeben, zum Beispiel 120 oder 118,5');
    for (const [key] of META_FIELDS) {
      if (document.activeElement !== metaInputs[key].control) metaInputs[key].control.value = state.meta[key];
    }
    const s = statusOf(state);
    if (s.key !== lastStatusKey) {
      lastStatusKey = s.key;
      status.replaceChildren(statusNode(s));
    }
  };
  store.subscribe(update);
  update(store.get());
}
