import assert from 'node:assert/strict';
import test from 'node:test';
import { createStorage } from '../src/storage.js';

const TEMPLATES = 'curriculr-notenschluessel:templates';
const SETTINGS = 'curriculr-notenschluessel:settings';
const DEFAULTS = { presetId: 'nrw-abi-anlage4', maxPoints: 100, step: 1, roundingMode: 'ceil', theme: 'auto' };

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  const written = [];
  return {
    data,
    written,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => {
      written.push(k);
      data.set(k, String(v));
    },
    removeItem: (k) => data.delete(k),
  };
}
const tpl = (name, extra = {}) => ({
  schemaVersion: '1.0',
  name,
  maxPoints: 100,
  step: 1,
  roundingMode: 'ceil',
  thresholds: [{ label: '1', minPercent: 50 }, { label: '2', minPercent: 0, isDeficit: true }],
  ...extra,
});

test('beschädigter Inhalt gibt Standardwerte, ohne Wurf und ohne Konsolenausgabe', () => {
  const calls = [];
  const saved = {};
  for (const m of ['log', 'warn', 'error', 'info', 'debug']) {
    saved[m] = console[m];
    console[m] = (...a) => calls.push(a);
  }
  try {
    for (const junk of ['kaputt', '[1,2]', '{', '"x"', 'null', '42']) {
      const s = createStorage(memory({ [TEMPLATES]: junk, [SETTINGS]: junk }));
      assert.deepEqual(s.loadTemplates(), []);
      assert.deepEqual(s.loadSettings(), DEFAULTS);
    }
  } finally {
    Object.assign(console, saved);
  }
  assert.deepEqual(calls, []);
});

test('Backend, das beim Lesen wirft, bringt load* nicht zum Absturz', () => {
  const boom = () => {
    throw new Error('gesperrt');
  };
  const s = createStorage({ getItem: boom, setItem: boom, removeItem: boom });
  assert.deepEqual(s.loadTemplates(), []);
  assert.deepEqual(s.loadSettings(), DEFAULTS);
  assert.throws(() => s.saveSettings(DEFAULTS), /gesperrt/);
});

test('ohne window und ohne Backend: Standardwerte', () => {
  const s = createStorage();
  assert.deepEqual(s.loadTemplates(), []);
  assert.deepEqual(s.loadSettings(), DEFAULTS);
});

test('Vorlagen: speichern, gleicher Name ersetzt, löschen', () => {
  const b = memory();
  const s = createStorage(b);
  s.saveTemplate(tpl('A'));
  s.saveTemplate(tpl('B'));
  s.saveTemplate(tpl('A', { maxPoints: 50 }));
  const list = s.loadTemplates();
  assert.deepEqual(list.map((t) => t.name), ['A', 'B']);
  assert.equal(list[0].maxPoints, 50);
  s.deleteTemplate('A');
  assert.deepEqual(s.loadTemplates().map((t) => t.name), ['B']);
  assert.deepEqual([...new Set(b.written)], [TEMPLATES]);
});

test('Vorlagen: ungültige gespeicherte Einträge werden verworfen', () => {
  const stored = [tpl('ok'), { name: 'x' }, tpl('fremd', { extra: 1 }), 5, null, tpl('proto')];
  const raw = JSON.stringify(stored).replace('"name":"proto"', '"__proto__":{"a":1},"name":"proto"');
  const s = createStorage(memory({ [TEMPLATES]: raw }));
  assert.deepEqual(s.loadTemplates().map((t) => t.name), ['ok']);
});

test('Vorlagen: höchstens 50, danach RangeError; Ersetzen bleibt möglich', () => {
  const s = createStorage(memory());
  for (let i = 0; i < 50; i += 1) s.saveTemplate(tpl(`V${i}`));
  assert.throws(() => s.saveTemplate(tpl('zu viel')), (e) => e instanceof RangeError && /50/.test(e.message));
  s.saveTemplate(tpl('V3', { maxPoints: 20 }));
  assert.equal(s.loadTemplates().length, 50);
});

test('Vorlagen: ungültige Vorlage wird nicht gespeichert', () => {
  const s = createStorage(memory());
  assert.throws(() => s.saveTemplate({ name: 'x' }), RangeError);
  assert.deepEqual(s.loadTemplates(), []);
});

test('Einstellungen: Standardwerte, Rundreise, nur gültige Felder übernommen', () => {
  const b = memory();
  const s = createStorage(b);
  assert.deepEqual(s.loadSettings(), DEFAULTS);
  const mine = { presetId: 'nrw-zp10', maxPoints: 45, step: 0.5, roundingMode: 'round', theme: 'dark' };
  s.saveSettings(mine);
  assert.deepEqual(s.loadSettings(), mine);
  b.data.set(SETTINGS, JSON.stringify({ presetId: 7, maxPoints: -3, step: 0.3, roundingMode: 'up', theme: 'dark', x: 1 }));
  assert.deepEqual(s.loadSettings(), { ...DEFAULTS, theme: 'dark' });
});

test('Einstellungen: scores und andere Felder werden nie gespeichert', () => {
  const b = memory();
  const s = createStorage(b);
  s.saveSettings({ ...DEFAULTS, scores: [1, 2], name: 'Anna' });
  assert.deepEqual(Object.keys(JSON.parse(b.data.get(SETTINGS))).sort(), ['maxPoints', 'presetId', 'roundingMode', 'step', 'theme']);
  assert.ok(!b.data.get(SETTINGS).includes('scores'));
  s.saveTemplate(tpl('A'));
  assert.deepEqual([...new Set(b.written)].sort(), [SETTINGS, TEMPLATES].sort());
});

test('clearAll entfernt beide Schlüssel', () => {
  const b = memory({ [TEMPLATES]: '[]', [SETTINGS]: '{}', fremd: 'bleibt' });
  createStorage(b).clearAll();
  assert.equal(b.data.has(TEMPLATES), false);
  assert.equal(b.data.has(SETTINGS), false);
  assert.equal(b.data.get('fremd'), 'bleibt');
});

test('tief verschachtelter gespeicherter Inhalt ergibt [] ohne Wurf', () => {
  const deep = `[{"name":${'['.repeat(10000)}${']'.repeat(10000)}}]`;
  const deepObj = `[{"name":${'{"a":'.repeat(10000)}1${'}'.repeat(10000)}}]`;
  for (const raw of [deep, deepObj]) {
    assert.deepEqual(createStorage(memory({ [TEMPLATES]: raw })).loadTemplates(), []);
  }
});

test('clearAll wirft nicht, wenn der Speicher gesperrt ist', () => {
  const boom = () => {
    throw new Error('gesperrt');
  };
  assert.doesNotThrow(() => createStorage({ getItem: boom, setItem: boom, removeItem: boom }).clearAll());
  const removed = [];
  const half = { ...memory(), removeItem: (k) => (removed.push(k), boom()) };
  createStorage(half).clearAll();
  assert.equal(removed.length, 2);
});
