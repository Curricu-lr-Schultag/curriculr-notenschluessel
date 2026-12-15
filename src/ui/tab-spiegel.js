// Tab "Notenspiegel": grades (data class 2). They live only in the module variable `memory` below and in files the user saves.
// Never put them into the store, storage.js, localStorage, sessionStorage, IndexedDB, cookies or the URL.
import { h, svg } from './dom.js';
import { icon } from './icons.js';
import { confirmAction } from './dialog.js';
import { download } from './download.js';
import { field, liveSlot, note, textInput } from './fields.js';
import { fmt, usesNotePoints } from './helpers.js';
import { NOTICES } from '../logic/notices.js';
import { MAX_BYTES } from '../logic/preset-io.js';
import { parseSpiegel, serializeSpiegel, spiegelConfig } from '../logic/class-io.js';
import {
  evaluateSpiegel, fmtAverage, fmtPercent, MAX_ENTRIES, printableSpiegel, rangeLabel, scoresToText, spiegelFileName, spiegelFromState, stepTallyText,
} from './spiegel-helpers.js';

const NOTICE = (id) => NOTICES.find((n) => n.id === id).text;
const SAVE_WARNING = 'Die Datei enthält Noten. Speichern Sie sie nur auf Schul-Infrastruktur (z. B. IServ-Laufwerk) oder auf einem genehmigten Gerät.';
const CONFIG_ERROR = 'Die Skala hat noch Fehler (siehe Reiter Skala)';
const MAX_LISTED = 10;
const TALLY_KEY_STEPS = new Map([['+', 1], ['ArrowUp', 1], ['-', -1], ['−', -1], ['ArrowDown', -1]]);

// The only place where scores exist: lost when the page closes, unless the user saves a file.
const memory = { mode: 'tally', scoreText: '', tallyText: [], tallyScale: null };

// Summary for the print view (Task 11): the distribution only, never single scores. null without data.
export function getSpiegelSummary(config) {
  return printableSpiegel(evaluateSpiegel(config, memory));
}

const hasTally = () => memory.tallyText.some((t) => !/^0*$/.test(t.trim()));
const hasData = () => memory.scoreText.trim() !== '' || hasTally();
const button = (iconName, text, kind = 'secondary') => h('button', { type: 'button', class: `cl-button cl-button--${kind}` }, icon(iconName), text);
const labelOf = (t, i) => (typeof t.label === 'string' && t.label.trim() !== '' ? t.label : `Stufe ${i + 1}`);

function bar(share, isDeficit) {
  return svg('svg', { class: 'app-bar', width: '100%', height: 10, 'aria-hidden': 'true', focusable: 'false' },
    svg('rect', { width: '100%', height: 10, rx: 2, class: 'app-bar-track' }),
    share > 0 ? svg('rect', { width: `${share * 100}%`, height: 10, rx: 2,
      class: `cl-chart__bar${isDeficit ? ' cl-chart__bar--deficit' : ''}` }) : null);
}

function resultTable(summary, gradeUnit, showAll) {
  const rows = summary.distribution.map((d) => {
    const share = d.count / summary.count;
    return h('tr', { hidden: !showAll && d.count === 0, 'data-unoccupied': d.count === 0 ? '' : null },
      h('th', { scope: 'row' }, d.label, d.isDeficit
        ? h('span', { class: 'app-spiegel-deficit' }, icon('alertTriangle', 14), 'Defizit') : null),
      h('td', null, d.count),
      h('td', null, h('div', { class: 'app-bar-cell' }, bar(share, d.isDeficit), h('span', null, fmtPercent(share)))));
  });
  return h('table', { id: 'spg-distribution-table', class: 'app-table app-table--spiegel', 'aria-labelledby': 'spg-distribution-title' },
    h('thead', null, h('tr', null, h('th', { scope: 'col', 'aria-label': gradeUnit }, gradeUnit === 'Notenpunkte' ? 'NP' : gradeUnit), h('th', { scope: 'col' }, 'Anzahl'),
      h('th', { scope: 'col', 'aria-label': 'Anteil an allen Arbeiten' }, 'Anteil'))),
    h('tbody', null, rows));
}

function facts(summary, gradeUnit) {
  const item = (term, value, detail) => h('div', null, h('dt', null, term), h('dd', null, value), detail ? h('dd', { class: 'app-metric-detail' }, detail) : null);
  return h('dl', { class: 'app-spiegel-metrics' },
    item('Arbeiten', summary.count),
    item('Durchschnitt', fmtAverage(summary.average), summary.average === null ? 'Kein Zahlenwert' : gradeUnit),
    item('Defizitquote', fmtPercent(summary.deficitQuote), `${summary.deficitCount} von ${summary.count}`));
}

function invalidLinesNote(lines, maxPoints) {
  const shown = lines.slice(0, MAX_LISTED).map((n) => h('li', null, `Zeile ${n}: ungültig`));
  const more = lines.length > MAX_LISTED ? h('li', null, `und ${lines.length - MAX_LISTED} weitere`) : null;
  return h('div', { class: 'app-note app-note--error' }, icon('alertTriangle'), h('div', null,
    h('span', null, `Diese Zeilen zählen nicht mit. Erlaubt sind Zahlen von 0 bis ${fmt(2 * maxPoints)}.`),
    h('ul', { class: 'app-invalid-list' }, ...shown, more)));
}

export function render(container, store, onDistributionChange) {
  const radios = [['tally', 'Strichliste'], ['scores', 'Punkteliste']].map(([value, text]) => {
    const input = h('input', { type: 'radio', name: 'spg-mode', value, checked: value === memory.mode });
    input.addEventListener('change', () => {
      memory.mode = value;
      actions.clear();
      syncMode();
      refresh();
    });
    return { input, label: h('label', { class: 'app-radio' }, input, text) };
  });
  const tallyGrid = h('div', { class: 'app-tally' });
  const tallyPanel = h('div', { class: 'app-panel-part' },
    h('p', { class: 'cl-field__hint', id: 'spg-tally-hint' },
      'Anzahl je Stufe (0 bis 400). Mit + / − oder Pfeil hoch / runter zählen. Enter wechselt zum nächsten Feld.'), tallyGrid);
  const area = h('textarea', { class: 'cl-textarea app-textarea', rows: 7, maxlength: 12000, spellcheck: 'false', autocomplete: 'off' });
  const areaField = field({ id: 'spg-scores', label: 'Punkte, eine Zahl pro Zeile', control: area, hint: 'Bis zu 400 Werte. Komma oder Punkt ist erlaubt. Bitte keine Namen eintragen.' });
  const rangeText = h('p', { class: 'app-range' });
  const scoresPanel = h('div', { class: 'app-panel-part', hidden: true }, areaField.root, rangeText);

  const restoreScale = button('sliders', 'Skala der Strichliste wiederherstellen');
  const newTally = button('trash', 'Neue Strichliste beginnen', 'quiet');
  const tallyConflict = h('div', { class: 'app-panel-part', hidden: true },
    note('warning', 'Die Strichliste gehört zur vorherigen Skala. Stellen Sie diese Skala wieder her oder beginnen Sie eine neue Strichliste.'),
    h('div', { class: 'app-actions' }, restoreScale, newTally));
  const actions = liveSlot();
  const alertBox = h('div', { class: 'app-result cl-no-print', role: 'alert', id: 'spg-alert' });
  const statusBox = h('div', { class: 'app-result', role: 'status' });
  const announcement = h('span', { class: 'app-sr-only', role: 'status' });
  const table = h('div', { class: 'app-table-slot' });
  const resultTitle = h('h2', { id: 'spg-result', class: 'app-section-title', tabindex: -1 }, 'Auswertung');
  const jump = h('a', { class: 'app-spiegel-jump', href: '#spg-result', hidden: true }, 'Zur Auswertung');
  jump.addEventListener('click', (event) => {
    event.preventDefault();
    resultTitle.focus();
    resultTitle.scrollIntoView({ block: 'start' });
  });
  const distribution = h('div', { class: 'app-panel-part', hidden: true });
  const distributionBody = h('div');
  const showZeros = h('button', { type: 'button', class: 'cl-button cl-button--quiet',
    'aria-pressed': 'false', 'aria-controls': 'spg-distribution-table' }, 'Alle Stufen anzeigen');
  let showAll = false;
  showZeros.addEventListener('click', () => {
    showAll = !showAll;
    showZeros.setAttribute('aria-pressed', String(showAll));
    for (const row of distributionBody.querySelectorAll('[data-unoccupied]')) row.hidden = !showAll;
  });
  distribution.append(h('div', { class: 'app-table-heading' },
    h('h3', { id: 'spg-distribution-title', class: 'app-distribution-title' }, 'Notenverteilung'), showZeros), distributionBody);

  const clearBtn = button('trash', 'Notenspiegel leeren', 'quiet');
  const saveBtn = button('save', 'Als Datei speichern');
  const loadBtn = button('upload', 'Datei laden');
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Notenspiegel-Datei auswählen' });

  let tallyKey = null;
  let tallyInputs = [];
  function syncTally(config) {
    const thresholds = Array.isArray(config.thresholds) ? config.thresholds : [];
    const key = JSON.stringify(thresholds.map(labelOf));
    if (key === tallyKey) return;
    tallyKey = key;
    tallyInputs = thresholds.map((t, i) => {
      const input = textInput({ inputmode: 'numeric', class: 'cl-input app-input--tiny', maxlength: 3, value: memory.tallyText[i] ?? '0' });
      input.addEventListener('focus', () => {
        if (input.value === '0') input.select();
      });
      const updateCount = () => {
        memory.tallyText[i] = input.value;
        if (hasTally()) {
          const { config, presetId } = store.get();
          memory.tallyScale ??= { config: structuredClone(config), presetId };
        } else {
          memory.tallyScale = null;
        }
        actions.clear();
        refresh();
      };
      input.addEventListener('input', updateCount);
      input.addEventListener('keydown', (event) => {
        if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.key === 'Enter' && input.getAttribute('aria-invalid') !== 'true') {
          const next = tallyInputs[i + 1]?.input;
          next?.focus();
          next?.select();
          return;
        }
        const step = TALLY_KEY_STEPS.get(event.key);
        if (step === undefined) return;
        event.preventDefault();
        const value = stepTallyText(input.value, step);
        if (value === null || value === input.value) return;
        input.value = value;
        updateCount();
      });
      return { input, root: field({ id: `spg-tally-${i}`, label: labelOf(t, i), control: input }).root };
    });
    tallyGrid.replaceChildren(...tallyInputs.map((x) => x.root));
    for (const { input } of tallyInputs) input.setAttribute('aria-describedby', 'spg-tally-hint');
  }

  function syncMode() {
    tallyPanel.hidden = memory.mode !== 'tally';
    scoresPanel.hidden = memory.mode !== 'scores';
    for (const r of radios) r.input.checked = r.input.value === memory.mode;
  }

  function resetTally() {
    memory.tallyText = [];
    memory.tallyScale = null;
    tallyKey = null;
  }

  restoreScale.addEventListener('click', () => {
    store.set(memory.tallyScale);
    tallyInputs[0]?.input.focus();
    actions.say('success', 'Die Skala der Strichliste wurde wiederhergestellt.');
  });
  newTally.addEventListener('click', async () => {
    const ok = await confirmAction({
      title: 'Neue Strichliste beginnen',
      text: 'Die bisherigen Striche werden gelöscht. Die Punkteliste bleibt erhalten.',
      confirmLabel: 'Strichliste ersetzen',
    });
    if (!ok) return;
    resetTally();
    syncAll();
    tallyInputs[0]?.input.focus();
  });

  const shown = { alert: null, status: null };
  const setBox = (box, key, build) => {
    if (shown[box === alertBox ? 'alert' : 'status'] === key) return;
    shown[box === alertBox ? 'alert' : 'status'] = key;
    box.replaceChildren(...build());
  };
  const invalid = (el, on, describedBy) => {
    if (on) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
    el.setAttribute('aria-describedby', on ? `spg-alert ${describedBy}` : describedBy);
  };

  function refresh() {
    const { config } = store.get();
    const result = evaluateSpiegel(config, memory);
    const blocked = result.kind === 'tally-scale';
    syncTally(memory.tallyScale?.config ?? config);
    tallyPanel.hidden = memory.mode !== 'tally' || blocked;
    tallyConflict.hidden = !blocked;
    for (const { input } of tallyInputs) input.disabled = result.kind === 'config';
    const lines = result.invalidLines ?? [];
    const maxPoints = config.maxPoints;
    const badTally = result.invalidTally ?? [];
    tallyInputs.forEach((x, i) => invalid(x.input, badTally.includes(i), 'spg-tally-hint'));
    invalid(area, lines.length > 0 || result.tooMany === true, 'spg-scores-hint');
    rangeText.textContent = result.summary ? rangeLabel(result.summary.count) : '';
    rangeText.hidden = !result.summary;

    const alertKey = `${result.kind}|${result.tooMany}|${lines}|${badTally}|${maxPoints}`;
    setBox(alertBox, alertKey, () => {
      if (result.kind === 'config') return [note('error', CONFIG_ERROR)];
      if (result.tooMany) return [note('error', `Es sind höchstens ${MAX_ENTRIES} Werte möglich. Bitte die Liste kürzen, dann erscheint das Ergebnis.`)];
      if (badTally.length) {
        const names = badTally.map((i) => `„${labelOf(config.thresholds[i], i)}“`).join(', ');
        return [note('error', `Bitte bei ${names} eine ganze Zahl von 0 bis ${MAX_ENTRIES} eingeben.`)];
      }
      return lines.length ? [invalidLinesNote(lines, maxPoints)] : [];
    });

    const summary = result.summary;
    const partial = lines.length === 1 ? '1 ungültige Zeile fehlt' : `${lines.length} ungültige Zeilen fehlen`;
    jump.hidden = !summary;
    const spoken = summary ? `${lines.length ? 'Teilauswertung. ' : ''}${summary.count} Arbeiten. Defizitquote ${fmtPercent(summary.deficitQuote)}.` : '';
    if (announcement.textContent !== spoken) announcement.textContent = spoken;
    setBox(statusBox, summary ? `${JSON.stringify(summary)}|${lines.length}` : 'none', () => (summary
      ? [lines.length ? note('warning', `Teilauswertung: ${partial} in der Verteilung.`) : null,
        summary.deficitWarning ? note('info', NOTICE('defizit-quote')) : null].filter(Boolean)
      : []));
    const gradeUnit = usesNotePoints(config) ? 'Notenpunkte' : 'Note';
    table.replaceChildren(summary ? facts(summary, gradeUnit)
      : h('p', { class: 'cl-empty' }, result.kind === 'empty' && !lines.length ? 'Erfassen Sie Werte, um die Verteilung zu sehen.' : 'Es gibt noch kein Ergebnis.'));
    distribution.hidden = !summary;
    if (summary) {
      showZeros.hidden = summary.distribution.every((row) => row.count > 0);
      distributionBody.replaceChildren(resultTable(summary, gradeUnit, showAll));
    } else {
      distributionBody.replaceChildren();
    }
    onDistributionChange(Boolean(printableSpiegel(result)), lines.length > 0 || !['empty', 'result'].includes(result.kind));
  }

  const syncAll = () => {
    syncMode();
    area.value = memory.scoreText;
    refresh();
  };

  area.addEventListener('input', () => {
    memory.scoreText = area.value;
    actions.clear();
    refresh();
  });

  clearBtn.addEventListener('click', async () => {
    if (!hasData()) return actions.say('success', 'Der Notenspiegel ist bereits leer.');
    const ok = await confirmAction({
      title: 'Notenspiegel leeren',
      text: 'Alle eingegebenen Werte werden aus dem Arbeitsspeicher gelöscht, in der Strichliste und in der Punkteliste. Eine bereits gespeicherte Datei bleibt erhalten.',
      confirmLabel: 'Notenspiegel leeren',
    });
    if (!ok) return;
    memory.scoreText = '';
    resetTally();
    syncAll();
    actions.say('success', 'Der Notenspiegel wurde geleert.');
  });

  saveBtn.addEventListener('click', async () => {
    const { presetId, config } = store.get();
    const result = evaluateSpiegel(config, memory);
    if (result.kind === 'tally-scale') return actions.say('error', 'Bitte zuerst die Skala der Strichliste wiederherstellen.');
    if (result.kind === 'config') return actions.say('error', `${CONFIG_ERROR}.`);
    if (result.kind === 'error') return actions.say('error', 'Bitte zuerst die markierten Eingaben korrigieren.');
    if (result.kind === 'empty' && (result.invalidLines ?? []).length === 0) return actions.say('error', 'Es gibt noch keine Werte zum Speichern.');
    if (result.kind === 'empty' || result.invalidLines.length) return actions.say('error', 'Bitte zuerst die ungültigen Zeilen korrigieren oder löschen. Sie stünden sonst nicht in der Datei.');
    let text;
    try {
      text = serializeSpiegel(spiegelFromState({ config, presetId, mode: memory.mode, ...result.input }));
    } catch (err) {
      return actions.say('error', err instanceof RangeError ? err.message : 'Die Datei konnte nicht erstellt werden.');
    }
    const ok = await confirmAction({ title: 'Notenspiegel speichern', text: SAVE_WARNING, confirmLabel: 'Speichern', confirmIcon: 'save', confirmKind: 'primary' });
    if (!ok) return;
    const fileName = spiegelFileName(new Date());
    download(fileName, text);
    actions.say('success', `Die Datei ${fileName} wurde erstellt. Bitte legen Sie sie nur auf Schul-Infrastruktur oder einem genehmigten Gerät ab.`);
  });

  loadBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) return actions.say('error', 'Die Datei wurde nicht geladen: Sie ist größer als 64 KB.');
    if (hasData()) {
      const ok = await confirmAction({ title: 'Datei laden', text: 'Beim Laden werden die aktuellen Eingaben und die aktuelle Skala ersetzt. Fortfahren?', confirmLabel: 'Laden', confirmIcon: 'upload', confirmKind: 'primary' });
      if (!ok) return;
    }
    const reader = new FileReader();
    reader.addEventListener('error', () => actions.say('error', 'Die Datei konnte nicht gelesen werden.'));
    reader.addEventListener('load', () => {
      const parsed = parseSpiegel(String(reader.result));
      if (!parsed.ok) return actions.say('error', `Die Datei wurde nicht geladen: ${parsed.error}.`);
      const file = parsed.data;
      const config = structuredClone(spiegelConfig(file));
      memory.mode = file.scores ? 'scores' : 'tally';
      memory.scoreText = file.scores ? scoresToText(file.scores) : '';
      resetTally();
      const presetId = file.presetId ?? 'custom';
      memory.tallyText = file.tally ? file.tally.map(String) : [];
      if (hasTally()) memory.tallyScale = { config, presetId };
      store.set({ presetId, config });
      syncAll();
      actions.say('success', 'Notenspiegel geladen');
    });
    reader.readAsText(file, 'utf-8');
  });

  store.subscribe(refresh);

  container.classList.add('app-spiegel-workspace');
  container.append(
    h('section', { class: 'cl-card app-card app-spiegel-input cl-no-print' },
      h('div', { class: 'app-table-heading' }, h('h2', { class: 'app-section-title' }, 'Notenspiegel'), jump),
      h('fieldset', { class: 'app-fieldset' }, h('legend', null, 'Eingabeart'), h('div', { class: 'app-radios' }, ...radios.map((r) => r.label))),
      tallyPanel, tallyConflict, scoresPanel, alertBox, announcement,
      h('div', { class: 'app-actions app-spiegel-actions' }, saveBtn, loadBtn, clearBtn, fileInput),
      actions.root,
      h('p', { class: 'app-range' }, 'Beim Schließen gehen die Eingaben verloren. Zum Aufbewahren speichern Sie eine Datei.'),
      h('details', { class: 'app-details app-spiegel-privacy' }, h('summary', null, 'Datenschutz und private Geräte'),
        h('p', null, 'Die Noten bleiben im Arbeitsspeicher und werden nicht übertragen.'),
        h('p', null, NOTICE('private-geraete')))),
    h('section', { class: 'cl-card app-card app-spiegel-result' }, resultTitle, table, statusBox, distribution));
  syncAll();
}
