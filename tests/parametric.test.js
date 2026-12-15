import assert from 'node:assert/strict';
import test from 'node:test';
import { buildParametricScale, validateConfig } from '../src/logic/grade-engine.js';

const pcts = (t) => t.map((x) => x.minPercent);

test('buildParametricScale: Knick 6er reproduziert ZP 10', () => {
  const t = buildParametricScale({ system: '6', model: 'knick', topPct: 87, passPct: 45, failPct: 18 });
  assert.deepEqual(pcts(t), [87, 73, 59, 45, 18, 0]);
  assert.deepEqual(t.map((x) => x.label), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(t.map((x) => x.isDeficit), [false, false, false, false, true, true]);
});

test('buildParametricScale: linear 16er', () => {
  const t = buildParametricScale({ system: '16', model: 'linear', topPct: 100 });
  assert.equal(t.length, 16);
  assert.equal(t[0].label, '15');
  assert.equal(t[15].label, '0');
  assert.equal(t[0].minPercent, 100);
  assert.equal(t[15].minPercent, 0);
  assert.ok(pcts(t).every((p, i, a) => i === 0 || p < a[i - 1]));
  const deficit = (label) => t.find((x) => x.label === label).isDeficit;
  assert.deepEqual(['5', '4', '3', '0'].map(deficit), [false, true, true, true]);
  assert.equal(validateConfig({ maxPoints: 100, step: 1, roundingMode: 'ceil', thresholds: t }).ok, true);
});

test('buildParametricScale: linear 6er', () => {
  assert.deepEqual(pcts(buildParametricScale({ system: '6', model: 'linear', topPct: 100 })), [100, 80, 60, 40, 20, 0]);
});

test('buildParametricScale: Knick 16er hat die Anker', () => {
  const t = buildParametricScale({ system: '16', model: 'knick', topPct: 95, passPct: 45, failPct: 20 });
  assert.equal(t.length, 16);
  assert.deepEqual([t[0], t[10], t[14], t[15]].map((x) => x.minPercent), [95, 45, 20, 0]);
  assert.deepEqual([t[10], t[14]].map((x) => x.label), ['5', '1']);
});

test('buildParametricScale: nicht fallende Anker werfen', () => {
  assert.throws(() => buildParametricScale({ system: '6', model: 'knick', topPct: 87, passPct: 87, failPct: 18 }), RangeError);
  assert.throws(() => buildParametricScale({ system: '6', model: 'knick', topPct: 87, passPct: 45, failPct: 0 }), RangeError);
  assert.throws(() => buildParametricScale({ system: '6', model: 'linear', topPct: 0 }), RangeError);
  assert.throws(() => buildParametricScale({ system: '6', model: 'knick', topPct: 87 }), RangeError);
});
