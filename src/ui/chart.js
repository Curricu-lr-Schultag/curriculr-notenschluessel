// Bar chart (inline SVG): one bar per grade along the percent axis. The grade table is the text alternative.
import { h, svg } from './dom.js';
import { checkConfig, fmt, fmtPoints, KNICK_PERCENT } from './helpers.js';
import { scaleName } from './grade-table.js';

const LEFT = 56;
const CHAR = 7.5; // Approximate width of a 12 px label character.
const ROW = 22;
const TOP = 22;
const text = (attrs, content) => svg('text', attrs, content);

export function chartMarkers(config, presetId, bands) {
  const out = [];
  const reachable = bands.filter((band) => !band.unreachable);
  const firstDeficit = reachable.findIndex((band) => band.isDeficit);
  if (firstDeficit > 0 && reachable.slice(firstDeficit).every((band) => band.isDeficit)) {
    const points = reachable[firstDeficit - 1].min;
    const percent = fmt(Math.round(points / config.maxPoints * 1000) / 10);
    const unit = points === 1 ? 'Punkt' : 'Punkte';
    out.push({ points, label: `Bestehensgrenze: ${fmt(points)} ${unit} (${percent} %)`, cls: 'cl-chart__mark--pass' });
  }
  const knick = KNICK_PERCENT[presetId];
  const knickPoints = knick / 100 * config.maxPoints;
  if (knick !== undefined && config.thresholds.some((t) => t.minPercent === knick)
    && !out.some((m) => Math.abs(m.points - knickPoints) < 1e-9)) {
    out.push({ points: knickPoints, label: `Knick der Vorlage: ${fmt(knick)} %`, cls: 'cl-chart__mark--knick' });
  }
  return out;
}

function drawChart(state, bands, width) {
  const { config } = state;
  const valueText = (band) => band.min === band.max ? fmtPoints(band.min, config.step)
    : `${fmtPoints(band.min, config.step)}–${fmtPoints(band.max, config.step)}`;
  const valueWidth = Math.max(34, CHAR * Math.max(0, ...bands.filter((b) => !b.unreachable).map((b) => valueText(b).length)));
  const showValues = width - LEFT - 24 - valueWidth >= 150;
  const plot = Math.max(0, width - LEFT - 24 - (showValues ? valueWidth : 0));
  const x = (points) => LEFT + (plot * points) / config.maxPoints;
  const height = TOP + ROW * bands.length + 26;
  const axisY = TOP + ROW * bands.length;
  const root = svg('svg', { class: 'cl-chart', viewBox: `0 0 ${width} ${height}`, role: 'img',
    'aria-labelledby': 'chart-title', 'aria-describedby': 'chart-desc' },
    svg('title', { id: 'chart-title' }, `Balkendiagramm: ${scaleName(state)}`),
    svg('desc', { id: 'chart-desc' }, `Erreichbare Punktintervalle bei ${fmt(config.maxPoints)} Maximalpunkten, auf einer Achse von 0 bis 100 Prozent. Die genauen Werte stehen in der Notentabelle.`));
  if (showValues) {
    root.append(text({ class: 'cl-chart__text cl-chart__text--axis', x: LEFT + plot + 12, y: 12 }, 'Punkte'));
  }
  const tickStep = plot >= 225 ? 20 : plot >= 145 ? 25 : 50;
  for (let p = 0; p <= 100; p += tickStep) {
    const tickX = x(config.maxPoints * p / 100);
    root.append(svg('line', { class: 'cl-chart__grid', x1: tickX, x2: tickX, y1: TOP - 4, y2: axisY }),
      text({ class: 'cl-chart__text cl-chart__text--axis', x: tickX, y: axisY + 16, 'text-anchor': 'middle' }, `${p} %`));
  }
  const guides = chartMarkers(config, state.presetId, bands);
  for (const marker of guides) {
    root.append(svg('line', { class: `cl-chart__mark ${marker.cls}`, x1: x(marker.points), x2: x(marker.points), y1: TOP - 4, y2: axisY }));
  }
  bands.forEach((band, i) => {
    const y = TOP + ROW * i;
    const label = band.label.length > 6 ? `${band.label.slice(0, 5)}…` : band.label;
    root.append(text({ class: 'cl-chart__text', x: LEFT - 8, y: y + 15, 'text-anchor': 'end' }, label));
    if (band.unreachable) {
      root.append(text({ class: 'cl-chart__text cl-chart__text--muted', x: x(0) + 4, y: y + 15 }, 'nicht erreichbar'));
      return;
    }
    const cls = `cl-chart__bar${band.isDeficit ? ' cl-chart__bar--deficit' : ''}`;
    const length = x(band.max) - x(band.min);
    root.append(length < 2
      ? svg('circle', { class: cls, cx: (x(band.min) + x(band.max)) / 2, cy: y + ROW / 2, r: 3 })
      : svg('rect', { class: cls, x: x(band.min), y: y + 3, width: length, height: ROW - 6, rx: 2 }));
    if (showValues) root.append(text({ class: 'cl-chart__text cl-chart__text--value', x: LEFT + plot + 12, y: y + 15 }, valueText(band)));
  });
  const legendItem = (label, shape) => h('li', null, svg('svg', { width: 24, height: 12, 'aria-hidden': 'true', focusable: 'false' }, shape), label);
  const legend = h('ul', { class: 'app-chart-legend' },
    guides.map(({ label, cls }) => legendItem(label, svg('line', { class: `cl-chart__mark ${cls}`, x1: 1, x2: 23, y1: 6, y2: 6 }))),
    bands.some((band) => band.isDeficit && !band.unreachable)
      ? legendItem('Defizit', svg('rect', { class: 'cl-chart__bar cl-chart__bar--deficit', x: 1, y: 1, width: 22, height: 10, rx: 1 })) : null);
  return h('figure', { class: 'app-scale-figure' }, root,
    h('figcaption', null, 'Erreichbare Punkte je Stufe als Anteil der Maximalpunktzahl.', legend));
}

export function render(container, store) {
  const slot = h('div', { class: 'app-chart' });
  container.append(h('h2', { class: 'app-section-title' }, 'Punktgrenzen im Diagramm'), slot);
  let width = 0;
  const update = () => {
    const state = store.get();
    const { bands } = checkConfig(state.config);
    slot.replaceChildren(bands ? drawChart(state, bands, width || 320)
      : h('p', { class: 'cl-field__hint' }, 'Kein Diagramm, solange die Skala nicht berechnet werden kann.'));
  };
  store.subscribe(update);
  new ResizeObserver(([entry]) => {
    const next = Math.floor(entry.contentRect.width);
    if (next === 0 || next === width) return;
    width = next;
    requestAnimationFrame(update);
  }).observe(slot);
  update();
}
