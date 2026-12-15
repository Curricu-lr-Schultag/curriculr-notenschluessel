import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSpiegel, serializeSpiegel, spiegelConfig } from '../src/logic/class-io.js';
import { summarize } from '../src/logic/class-stats.js';
import { getPreset } from '../src/presets/presets.js';
import {
  evaluateSpiegel, fmtAverage, fmtPercent, parseScoreList, printableSpiegel, rangeLabel, resizeTally, spiegelFileName, spiegelFromState, stepTallyText,
} from '../src/ui/spiegel-helpers.js';

const zp10 = () => ({ ...structuredClone(getPreset('nrw-zp10').config), maxPoints: 45 });
const SCORES = [45, 40, 30, 20, 8, 0];

test('Strichliste zählt in Einerschritten innerhalb der gültigen Grenzen', () => {
  assert.equal(stepTallyText('', 1), '1');
  assert.equal(stepTallyText('8', -1), '7');
  assert.equal(stepTallyText('0', -1), '0');
  assert.equal(stepTallyText('400', 1), '400');
  assert.equal(stepTallyText('2,5', 1), null);
  assert.equal(stepTallyText('401', -1), null);
});

test('parseScoreList: Komma, Leerzeichen und Leerzeilen', () => {
  const r = parseScoreList('45\n\n 40,5 \n30.25\r\n', 45);
  assert.deepEqual(r.scores, [45, 40.5, 30.25]);
  assert.deepEqual(r.invalidLines, []);
  assert.equal(r.tooMany, false);
});

test('parseScoreList: ungültige Zeilen werden mit Zeilennummer gemeldet und nicht gezählt', () => {
  const r = parseScoreList('45\nabc\n\n-3\n1,2,3\n20', 45);
  assert.deepEqual(r.scores, [45, 20]);
  assert.deepEqual(r.invalidLines, [2, 4, 5]);
});

test('parseScoreList: mehr als 2 × maxPoints ist ungültig, genau 2 × maxPoints gilt', () => {
  const r = parseScoreList('90\n90,5', 45);
  assert.deepEqual(r.scores, [90]);
  assert.deepEqual(r.invalidLines, [2]);
});

test('parseScoreList: höchstens 400 gültige Zeilen', () => {
  const ok = parseScoreList(Array(400).fill('10').join('\n'), 45);
  assert.equal(ok.scores.length, 400);
  assert.equal(ok.tooMany, false);
  const many = parseScoreList(Array(401).fill('10').join('\n'), 45);
  assert.equal(many.tooMany, true);
  assert.deepEqual(many.scores, []);
});

test('resizeTally: kürzt und füllt mit Nullen auf, ohne das Original zu ändern', () => {
  const t = ['1', '2', '3'];
  assert.deepEqual(resizeTally(t, 2), ['1', '2']);
  assert.deepEqual(resizeTally(t, 5), ['1', '2', '3', '0', '0']);
  assert.deepEqual(resizeTally(t, 3), t);
  assert.deepEqual(t, ['1', '2', '3']);
});

test('evaluateSpiegel: Punkteliste ergibt die Verteilung 2/0/1/0/1/2', () => {
  const r = evaluateSpiegel(zp10(), { mode: 'scores', scoreText: '45, 40, 30, 20, 8, 0'.replaceAll(', ', '\n'), tallyText: [] });
  assert.equal(r.kind, 'result');
  assert.deepEqual(r.summary.distribution.map((d) => d.count), [2, 0, 1, 0, 1, 2]);
  assert.equal(r.summary.deficitQuote, 0.5);
  assert.equal(r.summary.deficitWarning, true);
  assert.equal(fmtAverage(r.summary.average), '3,67');
});

test('evaluateSpiegel: Strichliste gleich, ungültige Felder werden benannt', () => {
  const ok = evaluateSpiegel(zp10(), { mode: 'tally', scoreText: '', tallyText: ['2', '0', '1', '0', '1', '2'] });
  assert.equal(ok.kind, 'result');
  assert.equal(ok.summary.count, 6);
  const bad = evaluateSpiegel(zp10(), { mode: 'tally', scoreText: '', tallyText: ['2', 'x', '', '0', '401', '2,5'] });
  assert.equal(bad.kind, 'error');
  assert.deepEqual(bad.invalidTally, [1, 4, 5]);
  assert.equal(bad.summary, undefined);
});

test('evaluateSpiegel: leer, ungültige Skala, zu viele Zeilen', () => {
  assert.equal(evaluateSpiegel(zp10(), { mode: 'scores', scoreText: '  \n', tallyText: [] }).kind, 'empty');
  assert.equal(evaluateSpiegel(zp10(), { mode: 'tally', scoreText: '', tallyText: ['0', '0', '0', '0', '0', '0'] }).kind, 'empty');
  const broken = { ...zp10(), maxPoints: Number.NaN };
  assert.equal(evaluateSpiegel(broken, { mode: 'scores', scoreText: '5', tallyText: [] }).kind, 'config');
  const many = evaluateSpiegel(zp10(), { mode: 'scores', scoreText: Array(401).fill('5').join('\n'), tallyText: [] });
  assert.equal(many.kind, 'error');
  assert.equal(many.summary, undefined);
  const partly = evaluateSpiegel(zp10(), { mode: 'scores', scoreText: '5\nxyz', tallyText: [] });
  assert.equal(partly.kind, 'result');
  assert.deepEqual(partly.invalidLines, [2]);
  assert.equal(printableSpiegel(partly), null);
  assert.equal(printableSpiegel(evaluateSpiegel(zp10(), { mode: 'scores', scoreText: '5\n20' })).count, 2);
});

test('Strichliste lässt sich erst mit derselben Skala wieder auswerten', () => {
  const config = zp10();
  const entries = { mode: 'tally', tallyText: ['0', '0', '0', '0', '0', '3'], tallyScale: { config } };
  const changedLabel = structuredClone(config);
  changedLabel.thresholds[5].label = 'Stufe 6';
  for (const other of [getPreset('nrw-abi-anlage4').config, { ...config, maxPoints: 50 }, changedLabel]) {
    const blocked = evaluateSpiegel(other, entries);
    assert.equal(blocked.kind, 'tally-scale');
    assert.equal(printableSpiegel(blocked), null);
  }
  const restored = printableSpiegel(evaluateSpiegel(structuredClone(config), entries));
  assert.equal(restored.count, 3);
  assert.equal(restored.deficitQuote, 1);
});

test('spiegelFromState: unveränderte Vorlage wird als presetId geschrieben', () => {
  const data = spiegelFromState({ config: zp10(), presetId: 'nrw-zp10', mode: 'scores', scores: SCORES });
  assert.deepEqual(data, { schemaVersion: '1.0', kind: 'notenspiegel', maxPoints: 45, presetId: 'nrw-zp10', scores: SCORES });
});

test('spiegelFromState: Namen der Stufen ändern die Erkennung nicht, Schwellen schon', () => {
  const renamed = zp10();
  renamed.thresholds[0].label = 'sehr gut';
  assert.equal(spiegelFromState({ config: renamed, presetId: 'nrw-zp10', mode: 'tally', tally: [1, 0, 0, 0, 0, 0] }).presetId, 'nrw-zp10');
  const moved = zp10();
  moved.thresholds[1].minPercent -= 1;
  assert.equal(spiegelFromState({ config: moved, presetId: 'nrw-zp10', mode: 'tally', tally: [1, 0, 0, 0, 0, 0] }).presetId, undefined);
  const deficit = zp10();
  deficit.thresholds[3].isDeficit = !deficit.thresholds[3].isDeficit;
  assert.equal(spiegelFromState({ config: deficit, presetId: 'nrw-zp10', mode: 'tally', tally: [1, 0, 0, 0, 0, 0] }).presetId, undefined);
  const stepped = { ...zp10(), step: 0.5 };
  assert.equal(spiegelFromState({ config: stepped, presetId: 'nrw-zp10', mode: 'tally', tally: [1, 0, 0, 0, 0, 0] }).presetId, undefined);
});

test('spiegelFromState: eigene Skala mit Defiziten, auch bei presetId custom', () => {
  const config = zp10();
  config.thresholds[0].minPercent = 95;
  const data = spiegelFromState({ config, presetId: 'custom', mode: 'tally', tally: [1, 0, 0, 0, 0, 0] });
  assert.equal(data.presetId, undefined);
  assert.equal(data.maxPoints, 45);
  assert.equal(data.scale.step, config.step);
  assert.equal(data.scale.roundingMode, config.roundingMode);
  assert.deepEqual(data.scale.minPercents, config.thresholds.map((t) => t.minPercent));
  assert.deepEqual(data.scale.deficits, config.thresholds.map((t) => Boolean(t.isDeficit)));
  assert.deepEqual(data.tally, [1, 0, 0, 0, 0, 0]);
  assert.equal(parseSpiegel(serializeSpiegel(data)).ok, true);
});

test('spiegelFromState: Rundreise über die Datei liefert dieselbe Verteilung und dieselben Defizite', () => {
  const plain = (summary) => ({
    count: summary.count,
    deficitCount: summary.deficitCount,
    deficitQuote: summary.deficitQuote,
    deficitWarning: summary.deficitWarning,
    distribution: summary.distribution.map(({ count, isDeficit }) => ({ count, isDeficit })), // labels: custom files become „Stufe n“
  });
  const custom = () => {
    const c = zp10();
    c.thresholds[0].minPercent = 95;
    c.thresholds[2].isDeficit = true; // differs from the preset, so a scale with deficits is written
    return c;
  };
  for (const [presetId, make] of [['nrw-zp10', zp10], ['custom', custom]]) {
    for (const [mode, input] of [['scores', { scores: SCORES }], ['tally', { tally: [2, 0, 1, 0, 1, 2] }]]) {
      const config = make();
      const before = summarize(config, input);
      const parsed = parseSpiegel(serializeSpiegel(spiegelFromState({ config, presetId, mode, ...input })));
      assert.equal(parsed.ok, true, `${presetId}/${mode}`);
      assert.equal(parsed.data.presetId === undefined, presetId === 'custom');
      const after = summarize(spiegelConfig(parsed.data), parsed.data.scores ? { scores: parsed.data.scores } : { tally: parsed.data.tally });
      assert.deepEqual(plain(after), plain(before), `${presetId}/${mode}`);
    }
  }
});

test('spiegelFromState: ungültige Daten werfen RangeError erst in serializeSpiegel', () => {
  const data = spiegelFromState({ config: zp10(), presetId: 'nrw-zp10', mode: 'scores', scores: [1000] });
  assert.throws(() => serializeSpiegel(data), RangeError);
});

test('Anzeigehelfer: Prozent und Durchschnitt mit Komma, Dateiname und Zeilenbereich', () => {
  assert.equal(fmtPercent(0.5), '50 %');
  assert.equal(fmtPercent(1 / 3), '33,3 %');
  assert.equal(fmtPercent(0), '0 %');
  assert.equal(fmtAverage(null), '–');
  assert.equal(fmtAverage(2), '2,00');
  assert.equal(spiegelFileName(new Date(2026, 11, 5)), 'notenspiegel-05-12-2026.json');
  assert.equal(rangeLabel(0), 'Noch keine gültigen Werte');
  assert.equal(rangeLabel(1), 'SuS 01');
  assert.equal(rangeLabel(6), 'SuS 01 bis SuS 06');
  assert.equal(rangeLabel(120), 'SuS 001 bis SuS 120');
});
