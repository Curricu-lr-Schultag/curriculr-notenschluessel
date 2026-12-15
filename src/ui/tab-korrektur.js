// Tab "Korrektur": score to grade, plus the § 13 simulator. Scores are never stored (not in the store, not in browser storage).
import { h } from './dom.js';
import { icon } from './icons.js';
import { field, note, select, textInput } from './fields.js';
import { NOTICES } from '../logic/notices.js';
import { describeScoreInput, efScale, simulateEf, simulateQ } from './korrektur-helpers.js';

const SPRACHABZUG = NOTICES.find((n) => n.id === 'sprachabzug');

// Two persistent containers: results are announced politely (status), problems at once (alert).
function liveBox(id) {
  const status = h('div', { class: 'app-result', role: 'status' });
  const alert = h('div', { class: 'app-result', role: 'alert' });
  return { root: h('div', { class: 'app-live', id }, status, alert), status, alert };
}

const fact = (term, ...value) => [h('dt', null, term), h('dd', null, ...value)];

function resultNode(r) {
  const flag = r.isDeficit
    ? h('span', { class: 'app-flag app-flag--deficit' }, icon('alertTriangle', 14), 'Defizit')
    : h('span', { class: 'app-flag' }, icon('check', 14), 'Kein Defizit');
  return h('div', { class: 'app-status app-score' },
    h('p', { class: 'app-score__grade' }, r.grade, r.definition ? h('span', { class: 'app-score__def' }, ` ${r.definition}`) : null),
    h('dl', { class: 'app-facts' },
      fact('Erreichte Punkte', `${r.score} von ${r.maxPoints}`),
      fact('Prozent', `${r.percent} %`),
      fact('Bis zur nächstbesseren Stufe', r.nextPoints === null ? 'Beste Stufe erreicht'
        : `${r.nextPoints} Punkt${r.nextPoints === '1' ? '' : 'e'}`),
      fact('Defizit', flag)),
    r.bonusText ? note('info', r.bonusText) : null,
    r.precisionText ? note('warning', r.precisionText) : null,
    r.zeroNotice ? note('warning', r.zeroNotice) : null);
}

function scoreSection(store) {
  const input = textInput({ inputmode: 'decimal', class: 'cl-input app-input--short' });
  const f = field({ id: 'kor-score', label: 'Punktzahl', control: input, hint: 'Komma oder Punkt als Dezimalzeichen. Das Ergebnis erscheint beim Tippen.' });
  const live = liveBox('kor-score-live');
  const evaluate = (committed) => {
    const out = describeScoreInput(store.get().config, input.value, committed);
    const invalid = out.kind === 'invalid';
    live.status.replaceChildren(...(out.kind === 'result' ? [resultNode(out)] : out.kind === 'config' ? [note('warning', out.text)] : []));
    live.alert.replaceChildren(...(invalid ? [note('error', out.text)] : []));
    if (invalid) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'kor-score-live kor-score-hint');
    } else {
      input.removeAttribute('aria-invalid');
      input.setAttribute('aria-describedby', 'kor-score-hint');
    }
  };
  input.addEventListener('input', () => evaluate(false));
  input.addEventListener('blur', () => evaluate(true));
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    evaluate(true);
  });
  store.subscribe(() => evaluate(document.activeElement !== input));
  return h('section', { class: 'cl-card app-card' }, h('h2', { class: 'app-section-title' }, 'Punktzahl bewerten'), f.root, live.root);
}

const beforeAfter = (before, after) => h('div', { class: 'app-status app-score' },
  h('p', { class: 'app-score__line' }, h('span', null, 'Vorher: ', h('strong', null, before)), icon('arrowRight'), h('span', null, 'Nachher: ', h('strong', null, after))));

function simulatorSection(store) {
  const phase = select([['ef', 'Einführungsphase (EF)'], ['q', 'Qualifikationsphase (Q)']]);
  const phaseField = field({ id: 'kor-phase', label: 'Phase', control: phase });
  const np = textInput({ inputmode: 'numeric', class: 'cl-input app-input--short' });
  const npField = field({ id: 'kor-np', label: 'Notenpunkte', control: np, hint: '0 bis 15' });
  const amount = select([['1', '1 Notenpunkt'], ['2', '2 Notenpunkte']]);
  const amountField = field({ id: 'kor-amount', label: 'Abzug', control: amount });
  const row = select([['', 'Bitte wählen']]);
  const rowField = field({ id: 'kor-row', label: 'Note vor dem Abzug', control: row });
  const efHint = h('p', { class: 'cl-field__hint app-ef-hint', id: 'kor-ef-hint' });
  row.setAttribute('aria-describedby', 'kor-ef-hint');
  const qGroup = h('div', { class: 'app-inline', hidden: true }, npField.root, amountField.root);
  const efGroup = h('div', { class: 'app-panel-part' }, rowField.root, efHint);
  const live = liveBox('kor-sim-live');

  let rowKey = null;
  const syncRows = ({ config }) => {
    const compatible = efScale(config);
    efHint.textContent = compatible === config ? '' : 'Der EF-Simulator verwendet Noten mit Tendenz aus der EF-Vorlage.';
    efHint.hidden = compatible === config;
    const labels = compatible.thresholds.map((t) => t.label);
    const key = labels.join('|');
    if (key === rowKey) return;
    rowKey = key;
    row.replaceChildren(h('option', { value: '' }, 'Bitte wählen'), ...labels.map((l, i) => h('option', { value: i }, `Note ${l}`)));
  };
  const run = () => {
    const q = phase.value === 'q';
    qGroup.hidden = !q;
    efGroup.hidden = q;
    const out = q ? simulateQ(np.value, Number(amount.value)) : simulateEf(store.get().config, row.value);
    live.status.replaceChildren(...(out.kind === 'result'
      ? [q ? beforeAfter(out.before, out.after) : beforeAfter(`Note ${out.before}`, `Note ${out.after}`)] : []));
    live.alert.replaceChildren(...(out.kind === 'invalid' ? [note('error', out.text)] : []));
    if (out.kind === 'invalid') {
      np.setAttribute('aria-invalid', 'true');
      np.setAttribute('aria-describedby', 'kor-sim-live kor-np-hint');
    } else {
      np.removeAttribute('aria-invalid');
      np.setAttribute('aria-describedby', 'kor-np-hint');
    }
  };
  for (const el of [phase, amount, row]) el.addEventListener('change', run);
  np.addEventListener('input', run);
  np.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    run();
  });
  store.subscribe((state) => {
    syncRows(state);
    run();
  });
  syncRows(store.get());
  run();
  return h('section', { class: 'cl-card app-card' },
    h('h2', { class: 'app-section-title' }, 'Abzug bei Sprachverstößen (§ 13 APO-GOSt)'),
    phaseField.root, efGroup, qGroup, live.root,
    note('info', SPRACHABZUG.text));
}

export function render(container, store) {
  container.append(scoreSection(store), simulatorSection(store));
}
