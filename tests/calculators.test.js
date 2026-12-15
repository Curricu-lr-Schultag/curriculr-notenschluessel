import assert from 'node:assert/strict';
import test from 'node:test';
import { deductGradeRow, deductNotePoints, dropTasks, weightedPercent } from '../src/logic/calculators.js';

test('dropTasks: neues Maximum, Fehler bei <= 0 oder falschem Raster', () => {
  assert.equal(dropTasks(120, 12, 1), 108);
  assert.equal(dropTasks(118, 0.5, 0.5), 117.5);
  assert.throws(() => dropTasks(10, 10, 1), RangeError);
  assert.throws(() => dropTasks(10, 12, 1), RangeError);
  assert.throws(() => dropTasks(118, 0.25, 1), RangeError);
});

const MAX = [18, 20, 25, 30, 42];
const W = [15, 15, 10, 25, 35];
const parts = (raws, weights = W) => raws.map((raw, i) => ({ raw, max: MAX[i], weight: weights[i] }));

test('weightedPercent: volle und halbe Punkte, Gewichtswarnung', () => {
  const full = weightedPercent(parts(MAX), 'none');
  assert.equal(full.percent, 100);
  assert.equal(full.weightSum, 100);
  assert.equal(full.weightWarning, false);
  assert.equal(weightedPercent(parts(MAX.map((m) => m / 2)), 'none').percent, 50);
  const bad = weightedPercent(parts(MAX, [15, 15, 10, 25, 25]), 'none');
  assert.equal(bad.weightSum, 90);
  assert.equal(bad.weightWarning, true);
});

test('weightedPercent: Rundung und Gleitkomma-Rauschen', () => {
  const one = (raw) => [{ raw, max: 100, weight: 100 }];
  assert.equal(weightedPercent(one(49.2), 'ceil').percent, 50);
  assert.equal(weightedPercent(one(49.2), 'floor').percent, 49);
  assert.equal(weightedPercent(one(49.5), 'round').percent, 50);
  assert.equal(weightedPercent(one(49.2), 'none').percent, 49.2);
  // 0.1 + 0.2 darf nicht zu 0.30000000000000004 und per ceil zu 1 werden
  const noise = [{ raw: 10, max: 100, weight: 100 }, { raw: 20, max: 100, weight: 0 }];
  assert.equal(weightedPercent(noise, 'ceil').percent, 10);
  assert.equal(weightedPercent([{ raw: 3, max: 10, weight: 100 }], 'ceil').percent, 30);
});

test('weightedPercent: max <= 0 wirft', () => {
  assert.throws(() => weightedPercent([{ raw: 1, max: 0, weight: 100 }], 'none'), RangeError);
});

test('deductNotePoints: nicht unter 0', () => {
  assert.equal(deductNotePoints(1, 2), 0);
  assert.equal(deductNotePoints(9, 2), 7);
  assert.equal(deductNotePoints(9, 1), 8);
});

test('deductGradeRow: 3 Zeilen mit Tendenz, sonst 1, nie über die letzte Zeile', () => {
  assert.equal(deductGradeRow(6, 16, true), 9);
  assert.equal(deductGradeRow(13, 16, true), 15);
  assert.equal(deductGradeRow(2, 6, false), 3);
  assert.equal(deductGradeRow(5, 6, false), 5);
});
