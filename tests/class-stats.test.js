import assert from 'node:assert/strict';
import test from 'node:test';
import { summarize } from '../src/logic/class-stats.js';
import { getPreset } from '../src/presets/presets.js';

const zp10 = () => ({ ...getPreset('nrw-zp10').config, maxPoints: 45 }); // bands 40/33/27/21/9/0
const SCORES = [45, 40, 30, 20, 8, 0];
const COUNTS = [2, 0, 1, 0, 1, 2];

test('summarize: ZP 10 mit Punkten', () => {
  const r = summarize(zp10(), { scores: SCORES });
  assert.equal(r.count, 6);
  assert.deepEqual(r.distribution.map((d) => d.count), COUNTS);
  assert.deepEqual(r.distribution.map((d) => d.label), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(r.distribution.map((d) => d.isDeficit), [false, false, false, false, true, true]);
  assert.equal(r.deficitCount, 3);
  assert.equal(r.deficitQuote, 0.5);
  assert.equal(r.deficitWarning, true);
  assert.ok(Math.abs(r.average - 22 / 6) < 1e-9);
});

test('summarize: Strichliste ergibt dasselbe wie Punkte', () => {
  assert.deepEqual(summarize(zp10(), { tally: COUNTS }), summarize(zp10(), { scores: SCORES }));
});

test('summarize: leere Liste', () => {
  const r = summarize(zp10(), { scores: [] });
  assert.equal(r.count, 0);
  assert.equal(r.average, null);
  assert.equal(r.deficitQuote, 0);
  assert.equal(r.deficitWarning, false);
  assert.deepEqual(r.distribution.map((d) => d.count), [0, 0, 0, 0, 0, 0]);
});

test('summarize: Warnung genau ab mehr als einem Drittel (ganzzahlig)', () => {
  assert.equal(summarize(zp10(), { tally: [2, 0, 0, 0, 1, 0] }).deficitWarning, false); // 1 von 3
  assert.equal(summarize(zp10(), { tally: [5, 0, 0, 0, 2, 0] }).deficitWarning, false); // 2 von 7
  assert.equal(summarize(zp10(), { tally: [4, 0, 0, 0, 2, 0] }).deficitWarning, false); // 2 von 6, genau ein Drittel
  assert.equal(summarize(zp10(), { tally: [3, 0, 0, 0, 2, 0] }).deficitWarning, true); // 2 von 5
});

test('summarize: Durchschnitt ist null bei nicht numerischen Stufen, aber nur wenn sie belegt sind', () => {
  const tendenz = { ...getPreset('nrw-zp10-tendenz').config, maxPoints: 100 };
  const n = tendenz.thresholds.length;
  const one = (i) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
  assert.equal(summarize(tendenz, { tally: one(0) }).average, null); // "1+"
  assert.equal(summarize(tendenz, { tally: one(1) }).average, 1); // "1" ist belegt, alle anderen leer
});

test('summarize: nicht erreichbare Stufen zählen 0', () => {
  const cfg = { maxPoints: 2, step: 1, roundingMode: 'ceil', thresholds: [
    { label: '1', minPercent: 90 }, { label: '2', minPercent: 80 }, { label: '3', minPercent: 0, isDeficit: true },
  ] };
  const r = summarize(cfg, { scores: [2, 1, 0] });
  assert.equal(r.distribution.length, 3);
  assert.equal(r.count, 3);
});

test('summarize: ungültige Eingaben werfen RangeError', () => {
  assert.throws(() => summarize(zp10(), { scores: [-1] }), RangeError);
  assert.throws(() => summarize(zp10(), { scores: [Infinity] }), RangeError);
  assert.throws(() => summarize(zp10(), { scores: [Number.NaN] }), RangeError);
  assert.throws(() => summarize(zp10(), { scores: ['3'] }), RangeError);
  assert.throws(() => summarize(zp10(), { tally: [1, 2] }), RangeError);
  assert.throws(() => summarize(zp10(), { tally: [1, 0, 0, 0, 0, -1] }), RangeError);
  assert.throws(() => summarize(zp10(), { tally: [1.5, 0, 0, 0, 0, 0] }), RangeError);
  assert.throws(() => summarize(zp10(), {}), RangeError);
});

test('summarize: Durchschnitt nur null, wenn eine belegte Stufe ein nicht numerisches Label hat', () => {
  const cfg = (labels) => ({
    maxPoints: 10,
    step: 1,
    roundingMode: 'ceil',
    thresholds: labels.map((label, i) => ({ label, minPercent: [90, 50, 0][i] })),
  });
  // leere Stufe "1+" ist egal, belegte Stufen "2" und "3" sind numerisch
  const a = summarize(cfg(['1+', '2', '3']), { tally: [0, 1, 1] });
  assert.equal(a.average, 2.5);
  // belegte Stufe "1+" ergibt null
  assert.equal(summarize(cfg(['1+', '2', '3']), { tally: [1, 1, 0] }).average, null);
});
