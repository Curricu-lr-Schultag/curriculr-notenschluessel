import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSpiegel, serializeSpiegel, spiegelConfig } from '../src/logic/class-io.js';
import { summarize } from '../src/logic/class-stats.js';

const base = () => ({
  schemaVersion: '1.0',
  kind: 'notenspiegel',
  maxPoints: 45,
  presetId: 'nrw-zp10',
  scores: [45, 40, 30, 20, 8, 0],
});
const scale = () => ({ step: 0.5, roundingMode: 'round', minPercents: [90, 50, 0] });
const parse = (obj) => parseSpiegel(JSON.stringify(obj));
const rejected = (result, part) => {
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  if (part) assert.ok(result.error.includes(part), `„${result.error}“ enthält nicht „${part}“`);
  return result.error;
};

test('gültige Datei mit Vorlage und Punkten wird angenommen', () => {
  const r = parse(base());
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, base());
});

test('gültige Datei mit eigener Skala und Strichliste', () => {
  const d = { schemaVersion: '1.0', kind: 'notenspiegel', maxPoints: 20, scale: scale(), tally: [1, 2, 3] };
  const r = parse(d);
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, d);
});

test('BOM am Anfang ist erlaubt', () => {
  assert.equal(parseSpiegel('﻿' + JSON.stringify(base())).ok, true);
});

test('S2: Namensfeld wird abgelehnt', () => {
  rejected(parse({ ...base(), name: 'Max' }), '„name“');
});

test('S2: weitere freie Felder (Klasse, Fach, Kommentar) werden abgelehnt', () => {
  for (const key of ['klasse', 'subject', 'comment']) rejected(parse({ ...base(), [key]: 'x' }), `„${key}“`);
});

test('S2: Zeichenkette in scores wird abgelehnt', () => {
  rejected(parse({ ...base(), scores: ['12'] }), 'Zeichenketten sind in „scores“');
});

test('S2: Zeichenkette in tally, maxPoints und minPercents wird abgelehnt', () => {
  const t = { ...base(), presetId: 'nrw-zp10', scores: undefined, tally: ['1', 0, 0, 0, 0, 0] };
  rejected(parse(t), 'Zeichenketten sind in „tally“');
  rejected(parse({ ...base(), maxPoints: '45' }), 'Zeichenketten sind in „maxPoints“');
  const s = { ...base(), presetId: undefined, scale: { ...scale(), minPercents: ['90', 50, 0] } };
  rejected(parse(s), 'Zeichenketten sind in „minPercents“');
});

test('S2: Freitext statt Kennung oder Rundung wird abgelehnt', () => {
  rejected(parse({ ...base(), presetId: 'Klasse 9b' }), 'Skalen-Kennung');
  const s = { ...base(), presetId: undefined, scale: { ...scale(), roundingMode: 'Max' } };
  rejected(parse(s), 'Rundung');
  rejected(parse({ ...base(), kind: 'skala' }), '„kind“');
  rejected(parse({ ...base(), schemaVersion: '2.0' }), 'Schemaversion');
});

test('S2: 401 Einträge in scores werden abgelehnt, 400 sind erlaubt', () => {
  rejected(parse({ ...base(), scores: new Array(401).fill(10) }), '400');
  assert.equal(parse({ ...base(), scores: new Array(400).fill(10) }).ok, true);
});

test('S2: NaN als Text und als Zahlenliteral wird abgelehnt', () => {
  rejected(parse({ ...base(), scores: ['NaN'] }), 'Zeichenketten sind in „scores“');
  const text = JSON.stringify(base()).replace('[45', '[NaN');
  rejected(parseSpiegel(text), 'kein gültiges JSON');
});

test('S2: Wert über 200 Prozent wird abgelehnt, genau 200 Prozent nicht', () => {
  rejected(parse({ ...base(), scores: [91] }), '„scores“');
  assert.equal(parse({ ...base(), scores: [90] }).ok, true);
  rejected(parse({ ...base(), scores: [-1] }), '„scores“');
  rejected(parseSpiegel(JSON.stringify(base()).replace('[45', '[1e999')), '„scores“'); // wird zu Infinity
});

test('S2: __proto__, constructor und prototype werden abgelehnt', () => {
  rejected(parseSpiegel('{"__proto__":{"x":1},' + JSON.stringify(base()).slice(1)), '__proto__');
  rejected(parseSpiegel(JSON.stringify({ ...base(), scale: undefined }).replace('"scores"', '"constructor":1,"scores"')), 'constructor');
  const s = { ...base(), presetId: undefined, scale: scale() };
  const text = JSON.stringify(s).replace('"step"', '"prototype":1,"step"');
  rejected(parseSpiegel(text), 'prototype');
});

test('S2: scores und tally zugleich, oder keins von beiden, wird abgelehnt', () => {
  rejected(parse({ ...base(), tally: [1, 0, 0, 0, 0, 0] }), 'scores');
  const none = base();
  delete none.scores;
  rejected(parse(none), 'scores');
});

test('S2: presetId und scale zugleich, oder keins von beiden, wird abgelehnt', () => {
  rejected(parse({ ...base(), scale: scale() }), 'presetId');
  const none = base();
  delete none.presetId;
  rejected(parse(none), 'presetId');
});

test('tally muss zur Stufenzahl passen und aus ganzen Zahlen 0 bis 400 bestehen', () => {
  const t = (tally) => ({ ...base(), scores: undefined, tally });
  rejected(parse(t([1, 2, 3])), 'tally');
  rejected(parse(t([1, 0, 0, 0, 0, 401])), 'tally');
  rejected(parse(t([1, 0, 0, 0, 0, -1])), 'tally');
  rejected(parse(t([1.5, 0, 0, 0, 0, 0])), 'tally');
  assert.equal(parse(t([400, 0, 0, 0, 0, 0])).ok, true);
});

test('scale wird streng geprüft', () => {
  const s = (over) => ({ ...base(), presetId: undefined, scale: { ...scale(), ...over } });
  rejected(parse(s({ minPercents: [90, 50] })), 'minPercents'); // letzte Stufe nicht 0
  rejected(parse(s({ minPercents: [50, 90, 0] })), 'minPercents'); // nicht fallend
  rejected(parse(s({ minPercents: [0] })), 'minPercents'); // zu kurz
  rejected(parse(s({ minPercents: [101, 50, 0] })), 'minPercents');
  rejected(parse(s({ minPercents: Array.from({ length: 21 }, (_, i) => 20 - i) })), 'minPercents');
  rejected(parse(s({ step: 0.3 })), 'Raster');
  rejected(parse(s({ extra: 1 })), '„extra“');
  rejected(parse({ ...base(), presetId: undefined, scale: 5 }), '„scale“');
});

test('maxPoints muss endlich und größer als 0 sein und zum Raster passen', () => {
  rejected(parse({ ...base(), maxPoints: 0 }), 'Maximalpunktzahl');
  rejected(parse({ ...base(), maxPoints: -5 }), 'Maximalpunktzahl');
  rejected(parse({ ...base(), maxPoints: 10.5, scores: [5] }), 'Raster'); // ZP 10 hat Raster 1
});

test('Größe: mehr als 64 KB (in Bytes) wird abgelehnt', () => {
  rejected(parseSpiegel(' '.repeat(65 * 1024) + JSON.stringify(base())), '64 KB');
  const umlauts = JSON.stringify({ ...base(), scores: [] }) + 'ä'.repeat(33 * 1024); // 33 K Zeichen, 66 K Bytes
  rejected(parseSpiegel(umlauts), '64 KB');
});

test('leere Datei, kein JSON, kein Objekt', () => {
  rejected(parseSpiegel(''), 'leer');
  rejected(parseSpiegel('   '), 'leer');
  rejected(parseSpiegel('{nicht json'), 'kein gültiges JSON');
  rejected(parseSpiegel('[]'), 'JSON-Objekt');
  rejected(parseSpiegel('null'), 'JSON-Objekt');
  rejected(parseSpiegel(undefined), 'leer');
});

test('10.000 verschachtelte Arrays werfen nicht und werden abgelehnt', () => {
  const deep = '['.repeat(10000) + ']'.repeat(10000);
  assert.doesNotThrow(() => parseSpiegel(deep));
  rejected(parseSpiegel(deep));
  const nested = `{"schemaVersion":"1.0","kind":"notenspiegel","maxPoints":45,"presetId":"nrw-zp10","scores":${deep}}`;
  assert.doesNotThrow(() => parseSpiegel(nested));
  rejected(parseSpiegel(nested), 'verschachtelt');
});

test('S3: Rundreise liefert dieselben Daten und dieselbe Verteilung', () => {
  const cases = [
    base(),
    { schemaVersion: '1.0', kind: 'notenspiegel', maxPoints: 20, scale: scale(), tally: [1, 2, 3] },
    { ...base(), scores: [] },
  ];
  for (const d of cases) {
    const r = parseSpiegel(serializeSpiegel(d));
    assert.equal(r.ok, true);
    assert.deepEqual(r.data, d);
    const input = d.scores ? { scores: d.scores } : { tally: d.tally };
    assert.deepEqual(summarize(spiegelConfig(r.data), input), summarize(spiegelConfig(d), input));
  }
});

test('serializeSpiegel schreibt in fester Reihenfolge und lässt Fremdfelder nicht durch', () => {
  const { scores, presetId, ...rest } = base();
  const shuffled = { scores, ...rest, presetId };
  assert.deepEqual(Object.keys(JSON.parse(serializeSpiegel(shuffled))), ['schemaVersion', 'kind', 'maxPoints', 'presetId', 'scores']);
  assert.throws(() => serializeSpiegel({ ...base(), name: 'Max' }), /„name“/);
});

test('serializeSpiegel wirft RangeError bei ungültigen Daten', () => {
  assert.throws(() => serializeSpiegel({ ...base(), scores: ['x'] }), RangeError);
  assert.throws(() => serializeSpiegel({ ...base(), scores: new Array(401).fill(1) }), RangeError);
  assert.throws(() => serializeSpiegel({ ...base(), presetId: 'unbekannt' }), RangeError);
  assert.throws(() => serializeSpiegel(null), RangeError);
});

test('spiegelConfig: Vorlage mit eigener Maximalpunktzahl, Skala mit Stufe-Bezeichnungen', () => {
  const c = spiegelConfig(base());
  assert.equal(c.maxPoints, 45);
  assert.equal(c.thresholds.length, 6);
  const s = spiegelConfig({ ...base(), presetId: undefined, scale: scale(), maxPoints: 20 });
  assert.deepEqual(s.thresholds.map((t) => t.label), ['Stufe 1', 'Stufe 2', 'Stufe 3']);
  assert.equal(s.step, 0.5);
  assert.equal(s.roundingMode, 'round');
});

test('Quelltext berührt keinen Browser-Speicher', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const f of ['class-io.js', 'class-stats.js']) {
    const src = await readFile(new URL(`../src/logic/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB/i);
  }
});

test('serializeSpiegel wirft bei Listen mit Lücken (sparse arrays)', () => {
  assert.throws(() => serializeSpiegel({ ...base(), scores: [1, , 2] }), /„scores“/); // eslint-disable-line no-sparse-arrays
  const t = { ...base(), scores: undefined, tally: [1, 0, 0, 0, 0, ,] }; // eslint-disable-line no-sparse-arrays
  assert.throws(() => serializeSpiegel(t), /„tally“/);
  const s = { ...base(), presetId: undefined, scale: { ...scale(), minPercents: [90, , 0] } }; // eslint-disable-line no-sparse-arrays
  assert.throws(() => serializeSpiegel(s), /„minPercents“/);
  const d = { ...base(), presetId: undefined, scale: { ...scale(), deficits: [false, , true] } }; // eslint-disable-line no-sparse-arrays
  assert.throws(() => serializeSpiegel(d), /„deficits“/);
});

const custom = () => ({
  schemaVersion: '1.0',
  kind: 'notenspiegel',
  maxPoints: 20,
  scale: { ...scale(), deficits: [false, false, true] },
  scores: [20, 15, 10, 4, 3, 1],
});

test('scale.deficits: Rundreise behält Defizitzahl und Warnung', () => {
  const d = custom();
  const r = parseSpiegel(serializeSpiegel(d));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, d);
  const before = summarize(spiegelConfig(d), { scores: d.scores });
  const after = summarize(spiegelConfig(r.data), { scores: r.data.scores });
  assert.equal(before.deficitCount, 3);
  assert.equal(before.deficitWarning, true);
  assert.deepEqual(after, before);
  assert.deepEqual(spiegelConfig(d).thresholds.map((t) => t.isDeficit), [false, false, true]);
});

test('scale ohne deficits: alle Stufen sind keine Defizite', () => {
  const d = { ...custom(), scale: scale() };
  assert.deepEqual(spiegelConfig(d).thresholds.map((t) => t.isDeficit), [false, false, false]);
  assert.equal(parseSpiegel(serializeSpiegel(d)).ok, true);
});

test('scale.deficits wird streng geprüft', () => {
  const c = (deficits) => ({ ...custom(), scale: { ...scale(), deficits } });
  rejected(parse(c([false, true])), 'genau eine Angabe je Stufe');
  rejected(parse(c([false, true, false, true])), 'genau eine Angabe je Stufe');
  rejected(parse(c('ja')), 'genau eine Angabe je Stufe');
  rejected(parse(c([false, 'ja', true])), 'Zeichenketten sind in „deficits“');
  rejected(parse(c([false, 1, true])), 'wahr oder falsch');
  rejected(parse(c([false, null, true])), 'wahr oder falsch');
  rejected(parse({ ...base(), deficits: [false] }), 'Unbekannter Schlüssel „deficits“');
});

test('maxPoints: höchstens 10000 wie in der Oberfläche, mindestens 1', () => {
  assert.equal(parse({ ...base(), maxPoints: 10000, scores: [5] }).ok, true);
  assert.equal(parse({ ...base(), maxPoints: 1, scores: [1] }).ok, true);
  const text = 'Die Maximalpunktzahl muss zwischen 1 und 10000 liegen';
  assert.equal(rejected(parse({ ...base(), maxPoints: 10001, scores: [5] })), text);
  assert.equal(rejected(parse({ ...base(), maxPoints: 1e9, scores: [5] })), text);
  assert.equal(rejected(parse({ ...base(), maxPoints: 0.5, scores: [0] })), text);
  assert.throws(() => serializeSpiegel({ ...base(), maxPoints: 10001, scores: [5] }), { message: text });
});
