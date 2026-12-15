import assert from 'node:assert/strict';
import test from 'node:test';
import { spickzettelLayout, spickzettelPages, spickzettelRowCount, spickzettelRows } from '../src/logic/print-model.js';
import { getPreset } from '../src/presets/presets.js';

const abi = (maxPoints) => ({ ...structuredClone(getPreset('nrw-abi-anlage4').config), maxPoints });
const zp10 = (maxPoints, step = 1) => ({ ...structuredClone(getPreset('nrw-zp10').config), maxPoints, step });

test('spickzettelRows: 120 Punkte, Raster 1 ergibt 121 Zeilen von 120 bis 0', () => {
  const rows = spickzettelRows(abi(120));
  assert.equal(rows.length, 121);
  assert.equal(rows[0].score, 120);
  assert.equal(rows[0].label, '15');
  assert.equal(rows[120].score, 0);
  assert.equal(rows[120].label, '0');
});

test('spickzettelRows: Raster 0,5 ohne Gleitkomma-Reste', () => {
  const rows = spickzettelRows(zp10(10, 0.5));
  assert.equal(rows.length, 21);
  assert.deepEqual(rows.slice(0, 3).map((r) => r.score), [10, 9.5, 9]);
  assert.equal(rows[20].score, 0);
});

test('spickzettelRows: Raster 0,1 liefert exakte Dezimalwerte, 1 Punkt funktioniert', () => {
  const rows = spickzettelRows(zp10(3, 0.1));
  assert.equal(rows.length, 31);
  assert.ok(rows.every((r) => Number.isInteger(Math.round(r.score * 10)) && Math.abs(r.score * 10 - Math.round(r.score * 10)) < 1e-12));
  assert.equal(rows[1].score, 2.9);
  const one = spickzettelRows(zp10(1));
  assert.deepEqual(one.map((r) => r.score), [1, 0]);
});

test('spickzettelRows: Note passt zur Grenze (ZP 10, 45 Punkte)', () => {
  const byScore = Object.fromEntries(spickzettelRows(zp10(45)).map((r) => [r.score, r.label]));
  assert.equal(byScore[45], '1');
  assert.equal(byScore[0], '6');
});

test('spickzettelRowCount ist billig und stimmt', () => {
  assert.equal(spickzettelRowCount(abi(120)), 121);
  const t0 = performance.now();
  assert.equal(spickzettelRowCount(zp10(10000, 0.1)), 100001);
  assert.ok(performance.now() - t0 < 50);
});

test('spickzettelLayout: Grenze 400, Spalten 2 bis 6 und monoton', () => {
  assert.equal(spickzettelLayout(401).tooMany, true);
  assert.equal(spickzettelLayout(400).tooMany, false);
  assert.equal(spickzettelLayout(100001).tooMany, true);
  assert.ok(spickzettelLayout(20).columns <= spickzettelLayout(300).columns);
  let last = 0;
  for (let n = 1; n <= 400; n += 1) {
    const { columns } = spickzettelLayout(n);
    assert.ok(columns >= 2 && columns <= 6 && columns >= last, `n=${n}`);
    last = columns;
  }
});

test('spickzettelPages: Reihenfolge, nichts verloren, nichts doppelt, letzte Seite teilweise', () => {
  const rows = Array.from({ length: 23 }, (_, i) => ({ score: 22 - i, label: 'x' }));
  const pages = spickzettelPages(rows, 2, 5);
  assert.equal(pages.length, 3); // 10 + 10 + 3
  assert.deepEqual(pages.map((p) => p.length), [2, 2, 1]);
  assert.deepEqual(pages[0][0].map((r) => r.score), [22, 21, 20, 19, 18]);
  assert.deepEqual(pages[0][1].map((r) => r.score), [17, 16, 15, 14, 13]);
  assert.equal(pages[2][0].length, 3);
  const flat = pages.flat(2).map((r) => r.score);
  assert.deepEqual(flat, rows.map((r) => r.score));
  assert.ok(pages.every((p) => p.every((c) => c.length <= 5)));
});

test('spickzettelPages: Standard 50 je Spalte, leere Liste ergibt keine Seite', () => {
  const rows = Array.from({ length: 121 }, (_, i) => ({ score: 120 - i, label: 'x' }));
  const pages = spickzettelPages(rows, 3);
  assert.equal(pages.length, 1);
  assert.deepEqual(pages[0].map((c) => c.length), [50, 50, 21]);
  assert.deepEqual(spickzettelPages([], 3), []);
});
