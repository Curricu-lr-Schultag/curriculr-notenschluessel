import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBands } from '../src/logic/grade-engine.js';
import { getPreset } from '../src/presets/presets.js';
import { chartMarkers } from '../src/ui/chart.js';

test('Diagramm markiert die gerundete, erreichbare Bestehensgrenze', () => {
  const preset = getPreset('nrw-abi-anlage4');
  const config = { ...preset.config, maxPoints: 17 };
  const [pass, knick] = chartMarkers(config, preset.id, computeBands(config));
  assert.equal(pass.points, 8);
  assert.match(pass.label, /8 Punkte \(47,1 %\)/);
  assert.ok(Math.abs(knick.points - 6.8) < 1e-9);
});

test('Diagramm zeigt bei getrennten Defizitbereichen keine durchgehende Bestehensgrenze', () => {
  const config = structuredClone(getPreset('nrw-zp10').config);
  config.thresholds[1].isDeficit = true;
  assert.deepEqual(chartMarkers(config, 'custom', computeBands(config)), []);
});
