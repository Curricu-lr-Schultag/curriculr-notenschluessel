import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBands, decimalsOf, validateConfig } from '../src/logic/grade-engine.js';

const ABI_PCT = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 33, 27, 20, 0];
const ABI = ABI_PCT.map((minPercent, i) => ({ label: String(15 - i), minPercent }));
const ZP10 = [87, 73, 59, 45, 18, 0].map((minPercent, i) => ({
  label: String(i + 1),
  minPercent,
  isDeficit: i >= 4,
}));
const SIX = [87.5, 75, 62.5, 50, 25, 0].map((minPercent, i) => ({ label: String(i + 1), minPercent }));

const cfg = (maxPoints, thresholds, step = 1, roundingMode = 'ceil') => ({
  maxPoints,
  step,
  roundingMode,
  thresholds,
});
const mins = (config) => computeBands(config).map((b) => b.min);

test('decimalsOf', () => {
  assert.deepEqual([1, 0.5, 0.25, 0.1].map(decimalsOf), [0, 1, 2, 1]);
});

test('R1: Abi 120 Punkte, ceil', () => {
  const bands = computeBands(cfg(120, ABI));
  assert.deepEqual(bands.map((b) => b.min), [114, 108, 102, 96, 90, 84, 78, 72, 66, 60, 54, 48, 40, 33, 24, 0]);
  assert.equal(bands[0].max, 120);
  assert.equal(bands[9].max, 65);
  assert.equal(bands[15].max, 23);
  assert.equal(bands[0].width, 7);
  assert.equal(bands[0].isDeficit, false);
});

test('R2: Abi 150 Punkte', () => {
  assert.deepEqual(mins(cfg(150, ABI)).slice(0, 4), [143, 135, 128, 120]);
});

test('R3: Abi 12 Punkte, unerreichbare Stufen', () => {
  const bands = computeBands(cfg(12, ABI));
  for (const label of ['13', '10', '8', '5', '2']) {
    const b = bands.find((x) => x.label === label);
    assert.equal(b.unreachable, true, label);
    assert.equal(b.min, null);
    assert.equal(b.max, null);
    assert.equal(b.width, null);
  }
  for (let p = 0; p <= 12; p++) {
    const hits = bands.filter((b) => !b.unreachable && p >= b.min && p <= b.max);
    assert.equal(hits.length, 1, `Punktwert ${p}`);
  }
});

test('R4: ZP 10 mit 45 Punkten', () => {
  assert.deepEqual(mins(cfg(45, ZP10)), [40, 33, 27, 21, 9, 0]);
  assert.deepEqual(mins(cfg(45, ZP10, 1, 'round')), [39, 33, 27, 20, 8, 0]);
  assert.deepEqual(mins(cfg(45, ZP10, 0.5)), [39.5, 33, 27, 20.5, 8.5, 0]);
  assert.equal(computeBands(cfg(45, ZP10))[4].isDeficit, true);
});

test('R5: Abi 100 Punkte entspricht den Prozentwerten', () => {
  assert.deepEqual(mins(cfg(100, ABI)), ABI_PCT);
});

test('floor rundet ab', () => {
  assert.deepEqual(mins(cfg(45, ZP10, 1, 'floor')), [39, 32, 26, 20, 8, 0]);
});

test('validateConfig akzeptiert gültige Konfiguration', () => {
  assert.deepEqual(validateConfig(cfg(120, ABI)), { ok: true, errors: [] });
});

test('validateConfig lehnt ungültige Eingaben ab', () => {
  const bad = [
    cfg(0, ABI),
    cfg(NaN, ABI),
    cfg(Infinity, ABI),
    cfg(118.5, ABI),
    cfg(120, ABI, 0.3),
    cfg(120, ABI, 1, 'trunc'),
    cfg(120, [{ label: 'a', minPercent: 50 }, { label: 'b', minPercent: 50 }, { label: 'c', minPercent: 0 }]),
    cfg(120, [{ label: 'a', minPercent: 40 }, { label: 'b', minPercent: 60 }, { label: 'c', minPercent: 0 }]),
    cfg(120, [{ label: 'a', minPercent: 101 }, { label: 'c', minPercent: 0 }]),
    cfg(120, [{ label: 'a', minPercent: 90 }, { label: 'c', minPercent: 5 }]),
    cfg(120, []),
    cfg(120, [{ label: 'a', minPercent: NaN }, { label: 'c', minPercent: 0 }]),
  ];
  for (const c of bad) {
    const r = validateConfig(c);
    assert.equal(r.ok, false, JSON.stringify(c));
    assert.ok(r.errors.length > 0);
    assert.throws(() => computeBands(c), RangeError);
  }
});

test('Fehlermeldung nennt das Raster', () => {
  assert.deepEqual(validateConfig(cfg(118.5, ABI)).errors, ['118,5 Punkte brauchen das Raster 0,5']);
});

test('Schleife: Raster vollständig und überschneidungsfrei', () => {
  const scales = [ABI, ZP10, SIX];
  for (const step of [1, 0.5, 0.25, 0.1]) {
    const dec = decimalsOf(step);
    for (const roundingMode of ['ceil', 'round', 'floor']) {
      for (let maxPoints = 1; maxPoints <= 200; maxPoints++) {
        // 0.1 is not exactly representable, so only integers are used as maxPoints
        // here; they are multiples of every step in the list.
        for (const thresholds of scales) {
          const bands = computeBands(cfg(maxPoints, thresholds, step, roundingMode));
          const reachable = bands.filter((b) => !b.unreachable);
          const ctx = `${maxPoints} ${step} ${roundingMode} ${thresholds.length}`;
          for (const b of reachable) {
            assert.ok(b.min <= b.max, `min>max ${ctx}`);
            assert.equal(b.width, Math.round((b.max - b.min) / step) + 1, `width ${ctx}`);
          }
          const gridPoints = Math.round(maxPoints / step);
          const counts = new Array(gridPoints + 1).fill(0);
          for (const b of reachable) {
            const lo = Math.round(b.min / step);
            const hi = Math.round(b.max / step);
            for (let i = lo; i <= hi; i++) counts[i]++;
          }
          assert.ok(counts.every((c) => c === 1), `Lücke oder Überschneidung ${ctx}`);
          assert.equal(Number((gridPoints * step).toFixed(dec)), maxPoints);
        }
      }
    }
  }
});

test('Schleife: Vielfache von step, die keine ganzen Zahlen sind', () => {
  for (const step of [0.5, 0.25, 0.1]) {
    for (let i = 1; i <= 400; i++) {
      const maxPoints = Number((i * step).toFixed(decimalsOf(step)));
      const bands = computeBands(cfg(maxPoints, SIX, step, 'ceil'));
      const reachable = bands.filter((b) => !b.unreachable);
      const total = reachable.reduce((s, b) => s + b.width, 0);
      assert.equal(total, i + 1, `${maxPoints} ${step}`);
    }
  }
});
