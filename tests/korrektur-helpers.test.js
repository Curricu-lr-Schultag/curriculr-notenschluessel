import assert from 'node:assert/strict';
import test from 'node:test';
import { getPreset } from '../src/presets/presets.js';
import { parseNumberDe } from '../src/logic/number-input.js';
import { NOTICES } from '../src/logic/notices.js';
import { describeScore, describeScoreInput, simulateEf, simulateQ, BONUS_TEXT } from '../src/ui/korrektur-helpers.js';

const cfg = (id, maxPoints) => ({ ...structuredClone(getPreset(id).config), ...(maxPoints ? { maxPoints } : {}) });
const abi = cfg('nrw-abi-anlage4', 120);
const score = (config, text) => describeScore(config, parseNumberDe(text));

test('describeScore: leer und ungültig', () => {
  assert.deepEqual(score(abi, ''), { kind: 'empty' });
  assert.deepEqual(score(abi, 'abc'), { kind: 'invalid', text: 'Bitte eine Zahl eingeben' });
  assert.equal(score(abi, '9'.repeat(400)).kind, 'invalid');
});

test('describeScore: Skala mit Fehlern liefert Hinweis statt Ergebnis', () => {
  const broken = { ...abi, maxPoints: NaN };
  assert.deepEqual(score(broken, '85'), { kind: 'config', text: 'Die Skala hat noch Fehler (siehe Reiter Skala)' });
  assert.equal(score({}, '85').kind, 'config');
});

test('describeScore: Ergebnis mit Abstand zur nächstbesseren Stufe', () => {
  const r = score(abi, '85');
  assert.equal(r.kind, 'result');
  assert.equal(r.label, '10'); // 70 % = 84 bis 89 Punkte
  assert.equal(r.grade, '10 Notenpunkte');
  assert.equal(r.score, '85');
  assert.equal(r.maxPoints, '120');
  assert.equal(r.definition, 'gut');
  assert.equal(r.percent, '70,83');
  assert.equal(r.nextPoints, '5'); // 11 NP beginnt bei 90 Punkten
  assert.equal(r.isDeficit, false);
  assert.equal(r.precisionText, null);
  assert.equal(r.bonusText, null);
});

test('Punktzahl: Dezimaltrennzeichen erst nach Abschluss als Fehler melden', () => {
  assert.equal(describeScoreInput(abi, '8,', false).kind, 'empty');
  assert.equal(describeScoreInput(abi, '8,', true).kind, 'invalid');
  assert.equal(describeScoreInput(abi, '8,5', false).kind, 'result');
  assert.match(describeScoreInput(abi, '-8,5', true).text, /0 oder mehr/);
});

test('describeScore: Bonus und Raster', () => {
  const r = score(abi, '142,5');
  assert.equal(r.percent, '118,75');
  assert.equal(r.nextPoints, null);
  assert.equal(r.bonusText, BONUS_TEXT);
  assert.equal(r.precisionText, 'Der Punktwert liegt nicht im Raster von 1');
  assert.equal(score(cfg('nrw-sek1-linear50', 20), '7,25').precisionText, 'Der Punktwert liegt nicht im Raster von 0,5');
});

test('describeScore: 0-NP-Hinweis nur bei 16 Stufen und unterster Stufe oder 0 Punkten', () => {
  assert.match(score(abi, '0').zeroNotice, /nicht belegt/);
  assert.match(score(abi, '10').zeroNotice, /nicht belegt/); // unterste Stufe 0 NP
  assert.equal(score(abi, '100').zeroNotice, null);
  assert.equal(score(cfg('nrw-zp10', 100), '0').zeroNotice, null);
  assert.equal(score(cfg('nrw-zp10-tendenz', 100), '0').zeroNotice, null);
});

test('simulateQ: Abzug nicht unter 0', () => {
  assert.deepEqual(simulateQ('', 1), { kind: 'empty' });
  assert.deepEqual(simulateQ('5', 2), { kind: 'result', before: '5 NP', after: '3 NP' });
  assert.deepEqual(simulateQ('1', 2), { kind: 'result', before: '1 NP', after: '0 NP' });
  for (const t of ['16', '2,5', 'x']) {
    assert.deepEqual(simulateQ(t, 1), { kind: 'invalid', text: 'Bitte ganze Notenpunkte von 0 bis 15 eingeben' }, t);
  }
});

test('simulateEf: eine volle Stufe mit Tendenz, eine Zeile ohne', () => {
  const ef = cfg('nrw-sek2-ef');
  const labels = ef.thresholds.map((t) => t.label);
  assert.deepEqual(simulateEf(ef, String(labels.indexOf('3+'))), { kind: 'result', before: '3+', after: '4+', hasTendency: true });
  assert.equal(simulateEf(ef, String(labels.length - 1)).after, labels.at(-1));
  assert.deepEqual(simulateEf(cfg('nrw-zp10', 100), '2'), { kind: 'result', before: '3', after: '4', hasTendency: false });
  assert.deepEqual(simulateEf(ef, ''), { kind: 'empty' });
  assert.deepEqual(simulateEf(ef, '99'), { kind: 'empty' });
  assert.deepEqual(simulateEf(abi, '2'), { kind: 'result', before: '1−', after: '2−', hasTendency: true });
});

test('Sprachabzug-Text kommt aus NOTICES', () => {
  assert.ok(NOTICES.some((n) => n.id === 'sprachabzug' && /gehäuften Verstößen/.test(n.text)));
});
