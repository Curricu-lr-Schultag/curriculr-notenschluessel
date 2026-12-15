import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBands, validateConfig } from '../src/logic/grade-engine.js';
import { getPreset, PRESETS } from '../src/presets/presets.js';

const IDS = ['nrw-abi-anlage4', 'nrw-zp10', 'nrw-zp10-tendenz', 'nrw-sek1-linear50', 'nrw-sek2-ef', 'nrw-zp10-teile-en'];
const pcts = (p) => p.config.thresholds.map((t) => t.minPercent);
const labels = (p) => p.config.thresholds.map((t) => t.label);
const deficits = (p) => p.config.thresholds.map((t) => t.isDeficit);
const TENDENZ = ['1+', '1', '1−', '2+', '2', '2−', '3+', '3', '3−', '4+', '4', '4−', '5+', '5', '5−', '6'];
const ABI = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 33, 27, 20, 0];

test('alle sechs Kennungen sind vorhanden, in dieser Reihenfolge', () => {
  assert.deepEqual(PRESETS.map((p) => p.id), IDS);
});

test('jede Vorlage hat Pflichtfelder und besteht Prüfung und Berechnung für 1 bis 200 Punkte', () => {
  for (const p of PRESETS) {
    assert.ok(['official', 'oriented', 'fachkonferenz', 'helper'].includes(p.status), p.id);
    assert.ok(p.name && p.statusLabel && p.source, p.id);
    assert.equal(p.checkedOn, '2026-12-15');
    assert.equal(validateConfig(p.config).ok, true, p.id);
    for (let maxPoints = 1; maxPoints <= 200; maxPoints += 1) {
      assert.doesNotThrow(() => computeBands({ ...p.config, maxPoints }), `${p.id} bei ${maxPoints}`);
    }
  }
});

test('Status und Kennzeichen-Texte exakt wie in der Spec-Tabelle', () => {
  const expected = {
    'nrw-abi-anlage4': ['official', 'Amtliche Vorgabe (Zentralabitur, Zuweisungstabelle der Bewertungsvorgaben)'],
    'nrw-zp10': ['oriented', 'Orientiert an amtlichen Eckwerten (45 % und 18 %, dazwischen linear)'],
    'nrw-zp10-tendenz': ['helper', 'Nicht-amtliche Hilfsskala'],
    'nrw-sek1-linear50': [
      'fachkonferenz',
      'Fachkonferenz-Standard (Grundsätze der Leistungsbewertung beschließt die Fachkonferenz, § 70 Abs. 4 SchulG)',
    ],
    'nrw-sek2-ef': ['fachkonferenz', 'Fachkonferenz-Standard, nicht amtlich'],
    'nrw-zp10-teile-en': ['helper', 'Nicht-amtliche Hilfsskala, „Modell bis Prüfungsjahr 2026“'],
  };
  for (const [id, [status, statusLabel]] of Object.entries(expected)) {
    assert.equal(getPreset(id).status, status, id);
    assert.equal(getPreset(id).statusLabel, statusLabel, id);
  }
});

test('nrw-abi-anlage4: 16 Stufen 15 bis 0 NP, Defizit ab 4 NP', () => {
  const p = getPreset('nrw-abi-anlage4');
  assert.deepEqual(pcts(p), ABI);
  assert.deepEqual(labels(p), Array.from({ length: 16 }, (_, i) => String(15 - i)));
  assert.deepEqual(deficits(p), ABI.map((_, i) => i >= 11));
  assert.equal(p.config.thresholds[11].label, '4');
  assert.equal(p.config.step, 1);
  assert.equal(p.config.roundingMode, 'ceil');
  assert.equal(p.config.maxPoints, 100);
});

test('nrw-zp10: Schwellen 87, 73, 59, 45, 18, 0', () => {
  const p = getPreset('nrw-zp10');
  assert.deepEqual(pcts(p), [87, 73, 59, 45, 18, 0]);
  assert.deepEqual(labels(p), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(deficits(p), [false, false, false, false, true, true]);
  assert.equal(p.config.roundingMode, 'ceil');
});

test('nrw-zp10-tendenz: 16 Stufen mit Tendenz', () => {
  const p = getPreset('nrw-zp10-tendenz');
  assert.deepEqual(pcts(p), [95.67, 91.33, 87, 82.33, 77.67, 73, 68.33, 63.67, 59, 54.33, 49.67, 45, 36, 27, 18, 0]);
  assert.deepEqual(labels(p), TENDENZ);
  assert.deepEqual(deficits(p), TENDENZ.map((_, i) => i >= 12));
});

test('nrw-sek1-linear50: Raster 0,5 und kaufmännisch runden', () => {
  const p = getPreset('nrw-sek1-linear50');
  assert.deepEqual(pcts(p), [87.5, 75, 62.5, 50, 25, 0]);
  assert.deepEqual(labels(p), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(deficits(p), [false, false, false, false, true, true]);
  assert.equal(p.config.step, 0.5);
  assert.equal(p.config.roundingMode, 'round');
});

test('nrw-sek2-ef: Abi-Prozente, Noten mit Tendenz, Defizit 5+ bis 6', () => {
  const p = getPreset('nrw-sek2-ef');
  assert.deepEqual(pcts(p), ABI);
  assert.deepEqual(labels(p), TENDENZ);
  assert.deepEqual(deficits(p), TENDENZ.map((_, i) => i >= 12));
  assert.equal(p.config.step, 1);
  assert.equal(p.config.roundingMode, 'ceil');
});

test('nrw-zp10-teile-en: Gewichte und Rohpunkte, ZP-10-Skala', () => {
  const p = getPreset('nrw-zp10-teile-en');
  assert.deepEqual(p.parts.map((x) => x.weight), [15, 15, 10, 25, 35]);
  assert.deepEqual(p.parts.map((x) => x.rawMax), [18, 20, 25, 30, 42]);
  assert.deepEqual(p.parts.map((x) => x.label), ['Teil 1', 'Teil 2', 'Teil 3', 'Teil 4', 'Teil 5']);
  assert.deepEqual(pcts(p), [87, 73, 59, 45, 18, 0]);
  assert.equal(p.config.maxPoints, 100);
  assert.equal(p.config.roundingMode, 'ceil');
  assert.match(p.note, /amtlich nicht belegt/);
});

test('note und source sprechen die Lehrkraft neutral an, nicht den Entwickler', () => {
  for (const p of PRESETS) {
    for (const text of [p.note ?? '', p.source]) {
      assert.doesNotMatch(text, /\b(Ihr\w*|Auftrag|Meine Entscheidung|ich|Ich)\b/, p.id);
    }
  }
});

test('getPreset: bekannte Kennung liefert das Objekt, unbekannte undefined', () => {
  assert.equal(getPreset('nrw-abi-anlage4'), PRESETS[0]);
  assert.equal(getPreset('gibt-es-nicht'), undefined);
});
