// A4 print: a dedicated print root is built just before window.print() and removed afterwards.
// The screen UI itself is never printed (print.css hides everything but #print-root while body[data-print] is set).
import { version } from '../../package.json';
import { h } from './dom.js';
import { icon } from './icons.js';
import { liveSlot } from './fields.js';
import { statusOf } from './config-bar.js';
import { MODE_TEXT, scaleName } from './grade-table.js';
import { checkConfig, definitionFor, fmt, fmtDate, fmtPoints } from './helpers.js';
import { getSpiegelSummary } from './tab-spiegel.js';
import { fmtPercent } from './spiegel-helpers.js';
import { ROWS_PER_COLUMN, spickzettelLayout, spickzettelPages, spickzettelRowCount, spickzettelRows } from '../logic/print-model.js';

const CONFIG_ERROR = 'Die Skala hat noch Fehler (siehe Reiter Skala)';
const TOO_MANY = 'Mehr als 400 Zeilen: bitte ein gröberes Punktraster wählen.';
const DISTRIBUTION_ERROR = 'Für den Druck muss der Notenspiegel vollständig und gültig sein.';
const COLUMNS = ['Note / NP', 'Definition oder Tendenz', 'Prozent', 'Punkte von bis', 'Intervallbreite', 'Status'];

const pad = (n) => String(n).padStart(2, '0');
const todayDe = () => {
  const d = new Date();
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
};
const th = (text) => h('th', { scope: 'col' }, text);

function header(state) {
  const { meta, config } = state;
  const status = statusOf(state);
  const parts = [
    meta.subject.trim() && `Fach: ${meta.subject.trim()}`,
    meta.group.trim() && `Klasse oder Kurs: ${meta.group.trim()}`,
    `Datum: ${fmtDate(meta.date) || todayDe()}`,
  ].filter(Boolean);
  return h('div', { class: 'cl-print-header print-header' },
    h('h1', { class: 'print-title' }, meta.title.trim() || 'Notenschlüssel'),
    h('p', { class: 'print-meta' }, parts.join(' · ')),
    h('p', { class: 'print-scale' },
      h('strong', null, `${scaleName(state)}, ${fmt(config.maxPoints)} Punkte, Raster ${fmt(config.step)}, ${MODE_TEXT[config.roundingMode]}`)),
    h('p', { class: 'print-scale' }, h('strong', null, 'Kennzeichen: '), status.text),
    status.preset ? h('p', { class: 'print-scale print-source' }, `Quelle: ${status.preset.source}`) : null);
}

const footer = () => h('p', { class: 'cl-print-footer print-footer' }, `Stand: ${todayDe()} · Curricu:lr Notenschlüssel ${version}`);

function gradeTable(config, bands) {
  const rows = bands.map((band, i) => {
    const range = band.unreachable ? '–' : `${fmtPoints(band.min, config.step)} bis ${fmtPoints(band.max, config.step)}`;
    const status = [band.isDeficit && 'Defizit', band.unreachable && 'bei dieser Punktzahl nicht erreichbar'].filter(Boolean).join(', ');
    return h('tr', { class: `cl-keep${band.unreachable ? ' print-row--unreachable' : ''}` },
      h('th', { scope: 'row' }, h('span', { class: 'print-val' }, band.label)),
      h('td', null, h('span', { class: 'print-val' }, definitionFor(config, i))),
      h('td', null, h('span', { class: 'print-val' }, `ab ${fmt(band.minPercent)} %`)),
      h('td', null, h('span', { class: 'print-val' }, range)),
      h('td', null, h('span', { class: 'print-val' }, band.unreachable ? '–' : String(band.width))),
      h('td', null, status));
  });
  return h('table', { class: 'print-table' },
    h('thead', null, h('tr', null, COLUMNS.map(th))),
    h('tbody', null, rows));
}

// Distribution only (count and share per band): single scores never get here.
function distributionBlock(summary) {
  const rows = summary.distribution.map((d) => h('tr', { class: 'cl-keep' },
    h('th', { scope: 'row' }, d.label),
    h('td', null, d.count),
    h('td', null, fmtPercent(d.count / summary.count)),
    h('td', null, d.isDeficit ? 'Defizit' : '')));
  return h('section', { class: 'cl-keep print-distribution' },
    h('h2', { class: 'print-subtitle' }, 'Verteilung (Notenspiegel)'),
    h('p', { class: 'print-meta' }, `Anzahl gesamt: ${summary.count}`),
    h('table', { class: 'print-table print-table--narrow' },
      h('thead', null, h('tr', null, th('Note'), th('Anzahl'), th('Anteil'), th('Hinweis'))),
      h('tbody', null, rows)));
}

function spickzettelColumn(rows) {
  return h('table', { class: 'print-table print-table--small' },
    h('thead', null, h('tr', null, th('Punkte'), th('Note'))),
    h('tbody', null, rows.map((r) => h('tr', { class: 'cl-keep' }, h('th', { scope: 'row' }, fmt(r.score)), h('td', null, r.label)))));
}

// Returns { root } or { error } (text for the live region). The guards live here, so no caller can skip them.
export function buildPrintRoot(mode, state, { spiegel = false } = {}) {
  const { config } = state;
  const { bands } = checkConfig(config);
  if (!bands) return { error: CONFIG_ERROR };
  const root = h('div', { id: 'print-root', class: 'cl-print-only' });
  if (mode === 'transparenz') {
    const summary = spiegel ? getSpiegelSummary(config) : null;
    if (spiegel && !summary) return { error: DISTRIBUTION_ERROR };
    root.append(h('div', { class: 'print-page' }, header(state), gradeTable(config, bands), summary ? distributionBlock(summary) : null, footer()));
    return { root };
  }
  const count = spickzettelRowCount(config);
  const { columns, tooMany } = spickzettelLayout(count);
  if (tooMany) return { error: TOO_MANY };
  const perColumn = Math.min(ROWS_PER_COLUMN, Math.ceil(count / columns)); // balanced columns on one page, more pages only when needed
  spickzettelPages(spickzettelRows(config), columns, perColumn).forEach((page, i) => {
    root.append(h('div', { class: 'print-page' },
      i === 0 ? header(state) : null,
      h('div', { class: 'print-columns' }, page.map(spickzettelColumn)),
      footer()));
  });
  return { root };
}

function printMode(mode, state, spiegel, live) {
  const built = buildPrintRoot(mode, state, { spiegel });
  if (built.error) {
    live.say('error', built.error);
    return;
  }
  live.clear();
  const { root } = built;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('afterprint', finish);
    root.remove();
    document.body.removeAttribute('data-print');
  };
  window.addEventListener('afterprint', finish);
  document.body.append(root);
  document.body.setAttribute('data-print', mode);
  try {
    window.print();
  } finally {
    finish(); // browsers that print synchronously may not fire afterprint
  }
}

export function render(container, store, settings) {
  const checkbox = h('input', { type: 'checkbox', id: 'print-spiegel', disabled: true, 'aria-describedby': 'print-spiegel-hint' });
  const checkRow = h('label', { class: 'app-radio', for: 'print-spiegel' }, checkbox, 'Verteilung des Notenspiegels mitdrucken');
  const hint = h('p', { class: 'cl-field__hint app-print-hint', id: 'print-spiegel-hint' });
  const live = liveSlot();
  const button = (mode, text) => {
    const b = h('button', { type: 'button', class: 'cl-button cl-button--secondary' }, icon('printer'), text);
    b.addEventListener('click', () => printMode(mode, store.get(), mode === 'transparenz' && checkbox.checked, live));
    return b;
  };
  const sheet = button('transparenz', 'Transparenzbogen drucken');
  sheet.id = 'print-transparenz';
  container.append(h('h2', { class: 'app-section-title' }, 'Drucken'), settings,
    h('div', { class: 'app-print-formats' },
      h('div', { class: 'app-print-format', role: 'group', 'aria-labelledby': sheet.id }, checkRow, hint, sheet),
      h('div', { class: 'app-print-format' }, button('spickzettel', 'Korrektur-Spickzettel drucken'))),
    live.root);
  store.subscribe(live.clear);
  return (available, needsCorrection) => {
    if (!available) checkbox.checked = false;
    checkbox.disabled = !available;
    hint.hidden = available;
    if (available) checkbox.removeAttribute('aria-describedby');
    else checkbox.setAttribute('aria-describedby', hint.id);
    const text = needsCorrection ? DISTRIBUTION_ERROR : 'Erfassen Sie zuerst Werte im Notenspiegel.';
    if (hint.textContent !== text) hint.textContent = text;
  };
}
