import assert from 'node:assert/strict';
import test from 'node:test';
import { createStore } from '../src/state.js';
import { isForbiddenAttr } from '../src/ui/dom.js';
import { checkConfig, definitionFor, fileSafeName, isUnchangedPreset, templateFromState } from '../src/ui/helpers.js';
import { PRESETS } from '../src/presets/presets.js';

test('createStore: set notifies subscribers and get is current', () => {
  const store = createStore({ a: 1, b: 2 });
  const seen = [];
  store.subscribe((s) => seen.push(s.a));
  store.set({ a: 5 });
  assert.equal(store.get().a, 5);
  assert.equal(store.get().b, 2);
  assert.deepEqual(seen, [5]);
});

test('createStore: unsubscribe stops notifications', () => {
  const store = createStore({ a: 1 });
  let calls = 0;
  const off = store.subscribe(() => calls++);
  store.set({ a: 2 });
  off();
  store.set({ a: 3 });
  assert.equal(calls, 1);
});

test('isForbiddenAttr: event handlers and dangerous attributes', () => {
  for (const name of ['onclick', 'onerror', 'ONLOAD', 'innerHTML', 'srcdoc', 'style']) {
    assert.equal(isForbiddenAttr(name), true, name);
  }
  for (const name of ['class', 'aria-label', 'type', 'value', 'data-tab', 'opinion']) {
    assert.equal(isForbiddenAttr(name), false, name);
  }
});

test('checkConfig: valid preset gives bands, bad inputs give errors without throwing', () => {
  const abi = structuredClone(PRESETS[0].config);
  abi.maxPoints = 120;
  const ok = checkConfig(abi);
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.bands[0].min, 114);

  const empty = structuredClone(abi);
  empty.thresholds[3].label = '  ';
  assert.ok(checkConfig(empty).errors.some((e) => e.includes('Bezeichnung')));
  assert.equal(checkConfig(empty).bands, null);

  const long = structuredClone(abi);
  long.thresholds[0].label = 'x'.repeat(41);
  assert.ok(checkConfig(long).errors.length > 0);

  const nan = structuredClone(abi);
  nan.thresholds[2].minPercent = NaN;
  assert.ok(checkConfig(nan).errors.length > 0);

  for (const maxPoints of [0.5, 10001, 118.5]) {
    const bad = { ...structuredClone(abi), maxPoints };
    assert.ok(checkConfig(bad).errors.length > 0, String(maxPoints));
  }
});

test('fileSafeName: only a-z, 0-9 and hyphen survive', () => {
  assert.equal(fileSafeName('Mein Schlüssel / 9b!'), 'mein-schl-ssel-9b');
  assert.equal(fileSafeName('../../etc'), 'etc');
  assert.equal(fileSafeName('???'), 'vorlage');
  assert.match(fileSafeName('<img src=x onerror=alert(1)>'), /^[a-z0-9-]+$/);
});

test('isUnchangedPreset: detects edited thresholds, step and rounding', () => {
  const p = PRESETS[0];
  assert.equal(isUnchangedPreset(p, { ...structuredClone(p.config), maxPoints: 77 }), true);
  const edited = structuredClone(p.config);
  edited.thresholds[1].minPercent = 91;
  assert.equal(isUnchangedPreset(p, edited), false);
  assert.equal(isUnchangedPreset(p, { ...structuredClone(p.config), roundingMode: 'round' }), false);
  assert.equal(isUnchangedPreset(undefined, p.config), false);
});

test('definitionFor: NP scale, grade scale, tendency and unknown labels', () => {
  const byId = (id) => PRESETS.find((p) => p.id === id).config;
  const abi = byId('nrw-abi-anlage4');
  assert.equal(definitionFor(abi, 0), 'sehr gut'); // 15 NP
  assert.equal(definitionFor(abi, 3), 'gut'); // 12 NP
  assert.equal(definitionFor(abi, 15), 'ungenügend'); // 0 NP
  assert.equal(definitionFor(byId('nrw-zp10'), 3), 'ausreichend'); // grade 4
  assert.equal(definitionFor(byId('nrw-sek2-ef'), 2), 'sehr gut, Tendenz minus'); // 1−
  const custom = { thresholds: [{ label: 'A' }, { label: 'B' }] };
  assert.equal(definitionFor(custom, 0), '');
});

test('templateFromState: unnamed custom scale is rejected, named or preset-based one is valid', () => {
  const p = PRESETS[1];
  const meta = { title: '', subject: ' Chemie ', group: '', date: '' };
  const custom = { presetId: 'custom', config: structuredClone(p.config), meta };
  assert.throws(() => templateFromState(custom, '   '), /Name/);
  const named = templateFromState(custom, ' Test ');
  assert.equal(named.name, 'Test');
  assert.equal(named.subject, 'Chemie');
  assert.equal(templateFromState({ ...custom, presetId: p.id }, '').name, p.name);
  const broken = structuredClone(p.config);
  broken.thresholds[1].minPercent = 99;
  assert.throws(() => templateFromState({ ...custom, config: broken }, 'x'), RangeError);
  assert.throws(() => templateFromState({ ...custom, meta: { ...meta, subject: 'x'.repeat(81) } }, 'x'), RangeError);
});
