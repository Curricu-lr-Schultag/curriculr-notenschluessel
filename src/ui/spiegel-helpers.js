// Pure helpers for the Notenspiegel tab (no DOM, nothing stored): list parsing, tally handling, file data, number text.
import { summarize } from '../logic/class-stats.js';
import { parseNumberDe } from '../logic/number-input.js';
import { getPreset } from '../presets/presets.js';
import { checkConfig, fmt, fmtFixed, sameScale } from './helpers.js';

export const MAX_ENTRIES = 400;

// One score per line. Blank lines are skipped; other lines that are not a number from 0 to 2 × maxPoints are reported by line number.
export function parseScoreList(text, maxPoints) {
  const scores = [];
  const invalidLines = [];
  String(text ?? '').split(/\r\n|\r|\n/).forEach((line, i) => {
    const parsed = parseNumberDe(line);
    if (parsed.kind === 'empty') return;
    if (parsed.kind === 'ok' && parsed.value <= 2 * maxPoints) scores.push(parsed.value);
    else invalidLines.push(i + 1);
  });
  const tooMany = scores.length > MAX_ENTRIES;
  return { scores: tooMany ? [] : scores, invalidLines, tooMany };
}

// Tally field texts to counts: an empty field counts as 0; anything but a whole number from 0 to 400 is invalid.
export function parseTallyTexts(texts) {
  const tally = [];
  const invalid = [];
  texts.forEach((text, i) => {
    const t = String(text ?? '').trim();
    const n = t === '' ? 0 : /^\d+$/.test(t) ? Number(t) : NaN;
    if (n >= 0 && n <= MAX_ENTRIES) tally.push(n);
    else invalid.push(i);
  });
  return { tally, invalid };
}

export function stepTallyText(text, delta) {
  const { tally: [count] } = parseTallyTexts([text]);
  return count === undefined ? null : String(Math.max(0, Math.min(MAX_ENTRIES, count + delta)));
}

// New array with exactly n entries: truncated, or filled with '0'.
export const resizeTally = (texts, n) => Array.from({ length: n }, (_, i) => texts[i] ?? '0');

// What the tab shows for the current inputs. kind: 'config' | 'error' | 'empty' | 'result'.
// 'result' carries summary and input (the numbers a file would hold); invalid lines never count.
export function evaluateSpiegel(config, { mode, scoreText, tallyText, tallyScale }) {
  if (mode === 'tally' && tallyScale && (tallyScale.config.maxPoints !== config.maxPoints
    || !sameScale(tallyScale.config, config))) return { kind: 'tally-scale' };
  const { errors, bands } = checkConfig(config);
  if (!bands) return { kind: 'config', errors };
  let input;
  let invalidLines = [];
  if (mode === 'scores') {
    const list = parseScoreList(scoreText, config.maxPoints);
    if (list.tooMany) return { kind: 'error', tooMany: true, invalidLines: list.invalidLines };
    invalidLines = list.invalidLines;
    input = { scores: list.scores };
  } else {
    const { tally, invalid } = parseTallyTexts(resizeTally(tallyText, bands.length));
    if (invalid.length) return { kind: 'error', invalidTally: invalid };
    input = { tally };
  }
  const summary = summarize(config, input);
  return summary.count === 0 ? { kind: 'empty', invalidLines } : { kind: 'result', summary, input, invalidLines };
}

export function printableSpiegel(result) {
  return result.kind === 'result' && result.invalidLines.length === 0 ? result.summary : null;
}

// Data object for a Notenspiegel file (serializeSpiegel checks it; it throws RangeError when invalid).
export function spiegelFromState({ config, presetId, mode, scores, tally }) {
  const preset = getPreset(presetId);
  const scale = preset && sameScale(preset.config, config, { compareLabels: false })
    ? { presetId }
    : {
        scale: {
          step: config.step,
          roundingMode: config.roundingMode,
          minPercents: config.thresholds.map((t) => t.minPercent),
          deficits: config.thresholds.map((t) => Boolean(t.isDeficit)),
        },
      };
  return { schemaVersion: '1.0', kind: 'notenspiegel', maxPoints: config.maxPoints, ...scale, ...(mode === 'scores' ? { scores } : { tally }) };
}

const two = (n) => String(n).padStart(2, '0');
export const spiegelFileName = (d) => `notenspiegel-${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()}.json`;

export const fmtPercent = (quote) => `${fmt(Math.round(quote * 1000) / 10)} %`;
export const fmtAverage = (avg) => (avg === null ? '–' : fmtFixed(avg, 2));
export const scoresToText = (scores) => scores.map(fmt).join('\n');

// Numbering is generated here, so there is no field for names.
export function rangeLabel(n) {
  if (n === 0) return 'Noch keine gültigen Werte';
  const width = Math.max(2, String(n).length);
  const tag = (i) => `SuS ${String(i).padStart(width, '0')}`;
  return n === 1 ? tag(1) : `${tag(1)} bis ${tag(n)}`;
}
