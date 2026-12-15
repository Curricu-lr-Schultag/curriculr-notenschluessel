import assert from 'node:assert/strict';
import test from 'node:test';
import { NOTICES, ZERO_POINT_SOURCE, zeroPointNotice } from '../src/logic/notices.js';
import { buildParametricScale } from '../src/logic/grade-engine.js';
import { getPreset } from '../src/presets/presets.js';

const cfg = (id) => getPreset(id).config;
const TEACHER_GUARD = /\b(Ihr\w*|Auftrag|Meine Entscheidung|ich|Ich)\b/;

test('zeroPointNotice: nur bei Notenpunkte-Skalen mit 16 Stufen (R6)', () => {
  const text = zeroPointNotice(cfg('nrw-abi-anlage4'));
  assert.equal(typeof text, 'string');
  assert.match(text, /nicht belegt/);
  assert.match(text, /Stand prüfen/);
  assert.equal(zeroPointNotice(cfg('nrw-zp10')), null);
  assert.equal(zeroPointNotice(cfg('nrw-zp10-tendenz')), null);
  assert.equal(zeroPointNotice(cfg('nrw-sek2-ef')), null);
  const scale = (system) => ({ thresholds: buildParametricScale({ system, model: 'linear', topPct: 90, passPct: 0, failPct: 0 }) });
  assert.equal(zeroPointNotice(scale('6')), null);
  assert.match(zeroPointNotice(scale('16')), /nicht belegt/);
});

test('zeroPointNotice: Wortlaut', () => {
  assert.equal(
    zeroPointNotice(cfg('nrw-abi-anlage4')),
    '0 Notenpunkte bedeuten ungenügend. In der gymnasialen Oberstufe gilt ein mit null Punkten abgeschlossener Kurs als nicht belegt und ist nicht anrechenbar (§ 6 Abs. 7 und § 28 Abs. 1 APO-GOSt). Stand prüfen.',
  );
});

test('NOTICES: sechs Einträge mit Kennung, Titel, Text, Quelle und „Stand prüfen“', () => {
  assert.deepEqual(NOTICES.map((n) => n.id), ['vera', 'kursabschlussnote', 'nachteilsausgleich', 'sprachabzug', 'defizit-quote', 'private-geraete']);
  for (const n of NOTICES) {
    assert.ok(n.title && n.text && n.source, n.id);
    assert.match(n.text, /Stand prüfen/, n.id);
  }
  const by = Object.fromEntries(NOTICES.map((n) => [n.id, n]));
  assert.match(by['defizit-quote'].text, /Bei mehr als einem Drittel Defiziten empfiehlt sich, Aufgabenstellung und Bewertung zu prüfen und nach schulinterner Regelung Rücksprache zu halten\./);
  assert.match(by.sprachabzug.text, /gehäufte/);
  assert.match(by.nachteilsausgleich.text, /§ 13 Abs\. 7/);
});

test('Hinweistexte sprechen die Lehrkraft neutral an, nicht den Entwickler', () => {
  const texts = [zeroPointNotice(cfg('nrw-abi-anlage4')), ...NOTICES.flatMap((n) => [n.title, n.text, n.source])];
  for (const t of texts) assert.doesNotMatch(t, TEACHER_GUARD);
});

test('ZERO_POINT_SOURCE: Fundstelle mit Adresse der APO-GOSt', () => {
  assert.match(ZERO_POINT_SOURCE, /§ 6 Abs\. 7 und § 28 Abs\. 1/);
  assert.match(ZERO_POINT_SOURCE, /^APO-GOSt .*https:\/\/recht\.nrw\.de\/lrgv\/rechtsverordnung\/01082025-/);
});
