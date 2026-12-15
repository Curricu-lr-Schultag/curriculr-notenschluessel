// Scale editor: percent fields per row plus the knick generator. Validates live with icon, text and aria-invalid.
import { h } from './dom.js';
import { icon } from './icons.js';
import { field, liveSlot, note, select, textInput } from './fields.js';
import { buildParametricScale } from '../logic/grade-engine.js';
import { parseNumberDe } from '../logic/number-input.js';
import { checkConfig, fmt, rowIssues } from './helpers.js';

function generator(store) {
  const system = select([['6', '6 Noten (1 bis 6)'], ['16', '16 Stufen (15 bis 0 Notenpunkte)']]);
  const model = select([['knick', 'Knickmodell (drei Anker)'], ['linear', 'Linear']]);
  const fields = {
    topPct: field({ id: 'gen-top', label: 'Beste Stufe ab (%)', control: textInput({ inputmode: 'decimal', value: '87', class: 'cl-input app-input--short' }) }),
    passPct: field({ id: 'gen-pass', label: 'Bestehensgrenze ab (%)', control: textInput({ inputmode: 'decimal', value: '45', class: 'cl-input app-input--short' }), hint: 'Note 4 bzw. 5 Notenpunkte' }),
    failPct: field({ id: 'gen-fail', label: 'Untere Knickgrenze ab (%)', control: textInput({ inputmode: 'decimal', value: '18', class: 'cl-input app-input--short' }), hint: 'Note 5 bzw. 1 Notenpunkt' }),
  };
  const live = liveSlot();
  const run = h('button', { type: 'button', class: 'cl-button cl-button--secondary' }, icon('sliders'), 'Skala erzeugen');
  const systemField = field({ id: 'gen-system', label: 'System', control: system });
  const modelField = field({ id: 'gen-model', label: 'Modell', control: model });

  model.addEventListener('change', () => {
    const linear = model.value === 'linear';
    fields.passPct.control.disabled = linear;
    fields.failPct.control.disabled = linear;
  });

  run.addEventListener('click', () => {
    const linear = model.value === 'linear';
    const values = {};
    let bad = false;
    for (const [key, f] of Object.entries(fields)) {
      f.setError(null);
      if (linear && key !== 'topPct') continue;
      const parsed = parseNumberDe(f.control.value);
      if (parsed.kind !== 'ok' || parsed.value <= 0 || parsed.value > 100) {
        f.setError('Bitte eine Prozentzahl über 0 bis 100 eingeben');
        bad = true;
      } else values[key] = parsed.value;
    }
    if (bad) return live.say('error', 'Bitte die markierten Felder korrigieren.');
    try {
      const thresholds = buildParametricScale({ system: system.value, model: model.value, ...values });
      const { config } = store.get();
      store.set({ presetId: 'custom', config: { ...config, thresholds } });
      live.say('success', `Skala mit ${thresholds.length} Stufen erzeugt. Sie ist eine eigene Skala und nicht amtlich.`);
    } catch (err) {
      live.say('error', err instanceof RangeError ? err.message : 'Die Skala konnte nicht erzeugt werden.');
    }
  });

  return h('details', { class: 'app-details' }, h('summary', null, 'Eigene Skala aus Grenzwerten'),
    h('p', { class: 'cl-field__hint' }, 'Erzeugt eine Skala aus wenigen Eckwerten. Beispiel: 87 / 45 / 18 im 6er-System ergibt 87, 73, 59, 45, 18, 0.'),
    h('div', { class: 'app-fields' }, systemField.root, modelField.root, fields.topPct.root, fields.passPct.root, fields.failPct.root),
    h('div', { class: 'app-inline' }, run), live.root);
}

function rowsTable() {
  const body = h('tbody');
  const table = h('table', { class: 'app-table app-table--edit' },
    h('caption', null, 'Stufen der Skala, von der besten zur schlechtesten'),
    h('thead', null, h('tr', null,
      h('th', { scope: 'col' }, 'Bezeichnung'), h('th', { scope: 'col' }, 'Mindestprozent'),
      h('th', { scope: 'col' }, 'Defizit'), h('th', { scope: 'col' }, 'Prüfung'))),
    body);
  return { table, body };
}

export function render(container, store) {
  const { table, body } = rowsTable();
  const summary = h('div', { class: 'app-result', role: 'alert' });
  container.append(generator(store),
    h('div', { class: 'app-scroll', role: 'region', tabindex: 0, 'aria-label': 'Stufen der Skala, bei Bedarf scrollbar' }, table), summary);

  let lastSummary = '';
  let rowRefs = [];
  let shown = null; // thresholds the rows currently show; our own edits keep the rows, so focus stays in the field

  const read = () => rowRefs.map((r) => {
    const parsed = parseNumberDe(r.percent.value);
    return { label: r.label.value, minPercent: parsed.kind === 'ok' ? parsed.value : NaN, isDeficit: r.deficit.checked };
  });
  const write = () => {
    const { config } = store.get();
    shown = read();
    store.set({ config: { ...config, thresholds: shown } });
  };

  function build(config) {
    rowRefs = config.thresholds.map((t, i) => {
      const n = i + 1;
      const label = textInput({ value: t.label, maxlength: 60, 'aria-label': `Bezeichnung Stufe ${n}`, class: 'cl-input app-input--tiny' });
      const percent = textInput({ value: fmt(t.minPercent), inputmode: 'decimal', 'aria-label': `Mindestprozent Stufe ${n}`, class: 'cl-input app-input--tiny' });
      const deficit = h('input', { type: 'checkbox', 'aria-label': `Stufe ${n} ist ein Defizit`, ...(t.isDeficit ? { checked: true } : {}) });
      const issue = h('td', { class: 'app-issue', id: `issue-${n}` });
      for (const el of [label, percent, deficit]) el.addEventListener(el === deficit ? 'change' : 'input', write);
      body.append(h('tr', null, h('th', { scope: 'row' }, label), h('td', null, percent), h('td', null, deficit), issue));
      return { label, percent, deficit, issue };
    });
  }

  function validate(config) {
    const issues = rowIssues(config.thresholds);
    rowRefs.forEach((r, i) => {
      const mine = issues.filter((x) => x.index === i);
      for (const [field, el] of [['label', r.label], ['percent', r.percent]]) {
        const hit = mine.find((x) => x.field === field);
        if (hit) {
          el.setAttribute('aria-invalid', 'true');
          el.setAttribute('aria-describedby', r.issue.id);
        } else {
          el.removeAttribute('aria-invalid');
          el.removeAttribute('aria-describedby');
        }
      }
      r.issue.replaceChildren(...mine.slice(0, 1).map((x) => h('span', { class: 'app-issue__text' }, icon('alertTriangle', 14), x.text)));
    });
    const { errors } = checkConfig(config);
    const scaleErrors = errors.filter((e) => /Schwellen|Stufe|Skala/.test(e));
    const message = scaleErrors.join('|');
    if (message !== lastSummary) { // only on change, so a live region does not repeat itself on every keystroke
      lastSummary = message;
      summary.replaceChildren(...scaleErrors.map((e) => note('error', e)));
    }
  }

  const update = ({ config }) => {
    if (config.thresholds !== shown) {
      shown = config.thresholds;
      body.replaceChildren();
      build(config);
    }
    validate(config);
  };
  store.subscribe(update);
  update(store.get());
}
