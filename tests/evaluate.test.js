import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBands, evaluateScore } from '../src/logic/grade-engine.js';

const ZP10 = [87, 73, 59, 45, 18, 0].map((minPercent, i) => ({
  label: String(i + 1),
  minPercent,
  isDeficit: i >= 4,
}));
const cfg = { maxPoints: 45, step: 1, roundingMode: 'ceil', thresholds: ZP10 };

test('evaluateScore: ZP 10, Grenzwert 40 ist Note 1', () => {
  const r = evaluateScore(cfg, 40);
  assert.equal(r.label, '1');
  assert.equal(r.index, 0);
  assert.equal(r.isDeficit, false);
  assert.equal(r.isBonus, false);
  assert.equal(r.precisionWarning, false);
  assert.equal(r.pointsToNext, null);
  assert.equal(r.percent, 88.89);
});

test('evaluateScore: 39,5 liegt neben dem Raster, Wertung mit unrundem Wert', () => {
  const r = evaluateScore(cfg, 39.5);
  assert.equal(r.label, '2');
  assert.equal(r.precisionWarning, true);
});

test('evaluateScore: über Maximum ist beste Stufe mit Bonus', () => {
  const r = evaluateScore(cfg, 46);
  assert.equal(r.label, '1');
  assert.equal(r.isBonus, true);
  assert.ok(r.percent > 100);
});

test('evaluateScore: negative und nicht endliche Werte werfen', () => {
  assert.throws(() => evaluateScore(cfg, -1), RangeError);
  assert.throws(() => evaluateScore(cfg, NaN), RangeError);
  assert.throws(() => evaluateScore(cfg, Infinity), RangeError);
});

test('evaluateScore: pointsToNext für 30 ist 3', () => {
  const r = evaluateScore(cfg, 30);
  assert.equal(r.label, '3');
  assert.equal(r.pointsToNext, 3);
});

test('evaluateScore: 0 Punkte, Defizit, unterste Stufe', () => {
  const r = evaluateScore(cfg, 0);
  assert.equal(r.label, '6');
  assert.equal(r.isDeficit, true);
});

test('evaluateScore: unerreichbare Stufen werden übersprungen', () => {
  const abi = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 33, 27, 20, 0].map((minPercent, i) => ({
    label: String(15 - i),
    minPercent,
  }));
  const c = { maxPoints: 12, step: 1, roundingMode: 'ceil', thresholds: abi };
  const bands = computeBands(c);
  const r = evaluateScore(c, 12, bands);
  assert.equal(bands[r.index].unreachable, false);
  assert.equal(r.pointsToNext, null);
  assert.equal(evaluateScore(c, 0, bands).label, '0');
});

test('evaluateScore: Raster 0,1 ohne Gleitkommafehler', () => {
  const c = { maxPoints: 10, step: 0.1, roundingMode: 'round', thresholds: ZP10 };
  const r = evaluateScore(c, 0.3);
  assert.equal(r.precisionWarning, false);
});

test('evaluateScore: Gleitkommarauschen an der Stufengrenze ändert die Stufe nicht', () => {
  assert.equal(evaluateScore(cfg, 33 - 1e-12).label, evaluateScore(cfg, 33).label);
  assert.equal(evaluateScore(cfg, 33).label, '2');
});

test('evaluateScore: Wert zwischen unerreichbarer und nächster erreichbarer Stufe', () => {
  const abi = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 33, 27, 20, 0].map((minPercent, i) => ({
    label: String(15 - i),
    minPercent,
  }));
  const c = { maxPoints: 12, step: 1, roundingMode: 'ceil', thresholds: abi };
  // 13 NP ist unerreichbar: 10,5 gehört zu 12 NP, die nächste Stufe ist 14 NP (min 11)
  const r = evaluateScore(c, 10.5);
  assert.equal(r.label, '12');
  assert.equal(r.pointsToNext, 0.5);
  assert.equal(r.precisionWarning, true);
});
