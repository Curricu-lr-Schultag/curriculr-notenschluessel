// Grade table: the text alternative to the chart. Unreachable rows are grey, struck through and say so in words.
import { h } from './dom.js';
import { icon } from './icons.js';
import { note } from './fields.js';
import { getPreset } from '../presets/presets.js';
import { checkConfig, definitionFor, fmt, fmtPoints } from './helpers.js';

const UNREACHABLE_TEXT = 'bei dieser Punktzahl nicht erreichbar';
const COLUMNS = ['Note / NP', 'Punkteintervall', 'Definition oder Tendenz', 'Prozent', 'Intervallbreite', 'Status'];
export const MODE_TEXT = { ceil: 'Grenzen aufgerundet', round: 'Grenzen kaufmännisch gerundet', floor: 'Grenzen abgerundet' };

export const scaleName = (state) => getPreset(state.presetId)?.name ?? 'Eigene Skala';

function flags(band) {
  const parts = [];
  if (band.isDeficit) parts.push(h('span', { class: 'app-flag app-flag--deficit' }, icon('alertTriangle', 14), 'Defizit'));
  if (band.unreachable) parts.push(h('span', { class: 'app-flag' }, icon('info', 14), UNREACHABLE_TEXT));
  return parts;
}

function rowFor(config, band, i) {
  const range = band.unreachable ? '–' : `${fmtPoints(band.min, config.step)} bis ${fmtPoints(band.max, config.step)}`;
  const val = (text) => h('span', { class: 'app-val' }, text);
  const extra = (column, ...content) => h('td', { role: 'cell', class: 'app-grade-extra', 'data-label': COLUMNS[column] }, ...content);
  return h('tr', { role: 'row', class: band.unreachable ? 'app-row--unreachable' : null },
    h('th', { role: 'rowheader', scope: 'row' }, val(band.label)),
    h('td', { role: 'cell', class: 'app-grade-range' }, val(range),
      h('span', { class: 'app-grade-summary' }, ...flags(band))),
    extra(2, val(definitionFor(config, i))),
    extra(3, val(`ab ${fmt(band.minPercent)} %`)),
    extra(4, val(band.unreachable ? '–' : String(band.width))),
    extra(5, ...flags(band)));
}

export function render(container, store) {
  const slot = h('div', { id: 'scale-grade-table', class: 'app-scroll', role: 'region', 'aria-label': 'Notentabelle' });
  const toggle = h('button', { type: 'button', class: 'cl-button cl-button--quiet app-grade-toggle',
    'aria-controls': slot.id, 'aria-pressed': 'false' }, 'Zusatzangaben anzeigen');
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-pressed', String(slot.classList.toggle('app-grades-expanded')));
  });
  container.append(h('div', { class: 'app-table-heading' },
    h('h2', { class: 'app-section-title' }, 'Notentabelle'), toggle), slot);
  const update = (state) => {
    const { config } = state;
    const { errors, bands } = checkConfig(config);
    toggle.hidden = !bands;
    if (!bands) {
      slot.replaceChildren(note('error', `Die Tabelle kann nicht berechnet werden. ${errors.join('. ')}.`));
      return;
    }
    const caption = `${scaleName(state)}, ${fmt(config.maxPoints)} Punkte, Raster ${fmt(config.step)}, ${MODE_TEXT[config.roundingMode]}`;
    slot.replaceChildren(h('table', { role: 'table', class: 'app-table app-table--grades' },
      h('caption', null, caption),
      h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' },
        COLUMNS.map((c, i) => h('th', { role: 'columnheader', scope: 'col', class: i > 1 ? 'app-grade-extra' : null }, c)))),
      h('tbody', { role: 'rowgroup' }, bands.map((band, i) => rowFor(config, band, i)))));
  };
  store.subscribe(update);
  update(store.get());
}
