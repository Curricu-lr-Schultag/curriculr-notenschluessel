import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTemplateJson, serializeTemplate } from '../src/logic/preset-io.js';

const base = () => ({
  schemaVersion: '1.0',
  name: 'Testskala',
  maxPoints: 100,
  step: 1,
  roundingMode: 'ceil',
  thresholds: [
    { label: '1', minPercent: 90 },
    { label: '2', minPercent: 50 },
    { label: '3', minPercent: 0, isDeficit: true },
  ],
});
const parse = (obj) => parseTemplateJson(JSON.stringify(obj));
const rejected = (result) => {
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.ok(result.error.length > 0);
  return result.error;
};

test('S1: HTML im Namen wird als Text angenommen', () => {
  const t = { ...base(), name: '<img src=x onerror=alert(1)>' };
  const r = parse(t);
  assert.equal(r.ok, true);
  assert.equal(r.template.name, '<img src=x onerror=alert(1)>');
});

test('S1: __proto__ auf Ebene 1 und in einer Stufe wird abgelehnt', () => {
  const top = JSON.stringify(base()).replace('{', '{"__proto__":{"x":1},');
  assert.match(rejected(parseTemplateJson(top)), /__proto__/);
  const nested = JSON.stringify(base()).replace('{"label":"1"', '{"__proto__":{"x":1},"label":"1"');
  assert.match(rejected(parseTemplateJson(nested)), /__proto__/);
  const deep = JSON.stringify(base()).replace('"name":', '"subject":{"a":{"constructor":1}},"name":');
  assert.match(rejected(parseTemplateJson(deep)), /constructor/);
  const proto = JSON.stringify(base()).replace('{"label":"2"', '{"prototype":1,"label":"2"');
  assert.match(rejected(parseTemplateJson(proto)), /prototype/);
});

test('fremde Schlüssel werden abgelehnt und benannt', () => {
  assert.match(rejected(parse({ ...base(), extra: 1 })), /extra/);
  const t = base();
  t.thresholds[1].color = 'red';
  assert.match(rejected(parse(t)), /color/);
});

test('schemaVersion muss 1.0 sein', () => {
  rejected(parse({ ...base(), schemaVersion: '2.0' }));
  const without = base();
  delete without.schemaVersion;
  rejected(parse(without));
});

test('minPercent: NaN, über 100, negativ, nicht fallend, letzte nicht 0', () => {
  const withPcts = (...pcts) => ({ ...base(), thresholds: pcts.map((p, i) => ({ label: String(i), minPercent: p })) });
  // 1e999 is valid JSON that parses to Infinity (NaN is not valid JSON at all)
  const inf = JSON.stringify(withPcts(90, 0)).replace('"minPercent":90', '"minPercent":1e999');
  assert.ok(inf.includes('1e999'));
  rejected(parseTemplateJson(inf));
  rejected(parse({ ...withPcts(90, 0), thresholds: [{ label: 'a', minPercent: null }, { label: 'b', minPercent: 0 }] }));
  rejected(parse(withPcts(101, 50, 0)));
  rejected(parse(withPcts(90, -5, 0)));
  rejected(parse(withPcts(90, 90, 0)));
  rejected(parse(withPcts(50, 70, 0)));
  rejected(parse(withPcts(90, 50)));
  assert.equal(parse(withPcts(100, 0)).ok, true);
});

test('Anzahl Stufen: 2 bis 20', () => {
  const n = (count) => ({
    ...base(),
    thresholds: Array.from({ length: count }, (_, i) => ({ label: String(i), minPercent: count - 1 - i })),
  });
  rejected(parse({ ...base(), thresholds: [{ label: 'a', minPercent: 0 }] }));
  assert.equal(parse(n(2)).ok, true);
  assert.equal(parse(n(20)).ok, true);
  rejected(parse(n(21)));
  rejected(parse({ ...base(), thresholds: 'x' }));
  rejected(parse({ ...base(), thresholds: [1, 2] }));
});

test('Textlängen und Typen', () => {
  assert.equal(parse({ ...base(), name: 'a'.repeat(80) }).ok, true);
  rejected(parse({ ...base(), name: 'a'.repeat(81) }));
  rejected(parse({ ...base(), name: '' }));
  rejected(parse({ ...base(), name: 5 }));
  assert.equal(parse({ ...base(), subject: 'Chemie' }).template.subject, 'Chemie');
  rejected(parse({ ...base(), subject: 'a'.repeat(81) }));
  rejected(parse({ ...base(), subject: 5 }));
  const t = base();
  t.thresholds[0].label = 'x'.repeat(41);
  rejected(parse(t));
  t.thresholds[0].label = '';
  rejected(parse(t));
  t.thresholds[0].label = 1;
  rejected(parse(t));
  const d = base();
  d.thresholds[0].isDeficit = 'ja';
  rejected(parse(d));
});

test('maxPoints, step, roundingMode laufen durch validateConfig', () => {
  rejected(parse({ ...base(), maxPoints: 0 }));
  rejected(parse({ ...base(), maxPoints: '100' }));
  rejected(parse({ ...base(), step: 0.3 }));
  rejected(parse({ ...base(), roundingMode: 'up' }));
  rejected(parse({ ...base(), maxPoints: 10.5, step: 1 }));
});

test('leere Eingabe, kaputtes JSON, falsche Wurzel, zu groß', () => {
  rejected(parseTemplateJson(''));
  rejected(parseTemplateJson('{'));
  rejected(parseTemplateJson('[]'));
  rejected(parseTemplateJson('null'));
  rejected(parseTemplateJson(undefined));
  const big = JSON.stringify({ ...base(), subject: 'a'.repeat(65 * 1024) });
  assert.match(rejected(parseTemplateJson(big)), /64 KB/);
  // size counts UTF-8 bytes, not characters
  const wide = JSON.stringify({ ...base(), subject: 'ä'.repeat(33 * 1024) });
  assert.ok(wide.length < 64 * 1024);
  assert.match(rejected(parseTemplateJson(wide)), /64 KB/);
});

test('BOM und Umlaute', () => {
  const text = `${String.fromCharCode(0xfeff)}${JSON.stringify({ ...base(), name: 'Fächer Übung', subject: 'Größe ß' })}`;
  const r = parseTemplateJson(text);
  assert.equal(r.ok, true);
  assert.equal(r.template.name, 'Fächer Übung');
  assert.equal(r.template.subject, 'Größe ß');
});

test('Rundreise: parse(serialize(t)) liefert t', () => {
  const t = { ...base(), subject: 'Chemie' };
  const text = serializeTemplate(t);
  assert.ok(text.includes('\n  "name"'));
  assert.deepEqual(parseTemplateJson(text), { ok: true, template: t });
  const plain = base();
  assert.deepEqual(parseTemplateJson(serializeTemplate(plain)).template, plain);
});

test('serializeTemplate schreibt nur erlaubte Felder in fester Reihenfolge', () => {
  const dirty = { ...base(), scores: [1, 2], extra: 'x' };
  dirty.thresholds = dirty.thresholds.map((t) => ({ ...t, color: 'red' }));
  const out = JSON.parse(serializeTemplate(dirty));
  assert.deepEqual(Object.keys(out), ['schemaVersion', 'name', 'maxPoints', 'step', 'roundingMode', 'thresholds']);
  assert.deepEqual(Object.keys(out.thresholds[2]), ['label', 'minPercent', 'isDeficit']);
});

test('Name und Bezeichnung nur aus Leerzeichen werden abgelehnt', () => {
  rejected(parse({ ...base(), name: '   ' }));
  const t = base();
  t.thresholds[0].label = ' \t ';
  rejected(parse(t));
});

test('extrem tiefe Verschachtelung wird abgelehnt, ohne zu werfen', () => {
  const arrays = `{"name":${'['.repeat(10000)}${']'.repeat(10000)}}`;
  assert.match(rejected(parseTemplateJson(arrays)), /verschachtelt/);
  const objects = `{"name":${'{"a":'.repeat(10000)}1${'}'.repeat(10000)}}`;
  assert.match(rejected(parseTemplateJson(objects)), /verschachtelt/);
  assert.equal(parse({ ...base(), subject: '' }).ok, true);
});
