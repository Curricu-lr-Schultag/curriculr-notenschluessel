// Pure helpers for the Korrektur tab (no DOM): score to display data, § 13 simulator results.
import { evaluateScore } from '../logic/grade-engine.js';
import { zeroPointNotice } from '../logic/notices.js';
import { deductGradeRow, deductNotePoints } from '../logic/calculators.js';
import { parseNumberDe } from '../logic/number-input.js';
import { getPreset } from '../presets/presets.js';
import { checkConfig, definitionFor, fmt, usesNotePoints } from './helpers.js';

export const BONUS_TEXT = 'Bonuspunkte: mehr als die Höchstpunktzahl';
export const CONFIG_ERROR_TEXT = 'Die Skala hat noch Fehler (siehe Reiter Skala)';
export const INVALID_NUMBER_TEXT = 'Bitte eine Zahl eingeben';
export const INVALID_NP_TEXT = 'Bitte ganze Notenpunkte von 0 bis 15 eingeben';

export function describeScoreInput(config, text, committed) {
  const typed = text.trim();
  if (!committed && /^\d+[.,]$/.test(typed)) return { kind: 'empty' };
  if (/^[-−]/.test(typed)) return { kind: 'invalid', text: 'Bitte geben Sie 0 oder mehr Punkte ein.' };
  return describeScore(config, parseNumberDe(text));
}

// parsed: result of parseNumberDe. Never throws.
export function describeScore(config, parsed) {
  if (parsed.kind === 'empty') return { kind: 'empty' };
  if (parsed.kind !== 'ok' || !Number.isFinite(parsed.value)) return { kind: 'invalid', text: INVALID_NUMBER_TEXT };
  const { bands } = checkConfig(config);
  if (!bands) return { kind: 'config', text: CONFIG_ERROR_TEXT };
  try {
    const r = evaluateScore(config, parsed.value, bands);
    const last = config.thresholds.length - 1;
    return {
      kind: 'result',
      label: r.label,
      grade: usesNotePoints(config) ? `${r.label} Notenpunkt${r.label === '1' ? '' : 'e'}`
        : `${/^[1-6][+−-]?$/.test(r.label) ? 'Note' : 'Stufe'} ${r.label}`,
      score: fmt(parsed.value),
      maxPoints: fmt(config.maxPoints),
      definition: definitionFor(config, r.index),
      percent: fmt(r.percent),
      nextPoints: r.pointsToNext === null ? null : fmt(r.pointsToNext),
      isDeficit: r.isDeficit,
      precisionText: r.precisionWarning ? `Der Punktwert liegt nicht im Raster von ${fmt(config.step)}` : null,
      bonusText: r.isBonus ? BONUS_TEXT : null,
      zeroNotice: r.index === last || parsed.value === 0 ? zeroPointNotice(config) : null,
    };
  } catch {
    return { kind: 'invalid', text: INVALID_NUMBER_TEXT };
  }
}

// Qualifikationsphase: 1 or 2 Notenpunkte off, never below 0.
export function simulateQ(npText, amount) {
  const parsed = parseNumberDe(npText);
  if (parsed.kind === 'empty') return { kind: 'empty' };
  const np = parsed.value;
  if (parsed.kind !== 'ok' || !Number.isInteger(np) || np > 15) return { kind: 'invalid', text: INVALID_NP_TEXT };
  return { kind: 'result', before: `${np} NP`, after: `${deductNotePoints(np, amount)} NP` };
}

const EF_SCALE = getPreset('nrw-sek2-ef').config;
const EF_LABELS = EF_SCALE.thresholds.map((t) => t.label);

export function efScale(config) {
  const labels = config.thresholds.map((t) => t.label.replaceAll('-', '−'));
  const expected = labels.length === 6 ? ['1', '2', '3', '4', '5', '6'] : EF_LABELS;
  return labels.length === expected.length && labels.every((label, i) => label === expected[i]) ? config : EF_SCALE;
}

// Einführungsphase: one full grade step, or three rows when using tendencies.
export function simulateEf(config, indexText) {
  const labels = efScale(config).thresholds.map((t) => t.label);
  const index = indexText === '' ? NaN : Number(indexText);
  if (!Number.isInteger(index) || index < 0 || index >= labels.length) return { kind: 'empty' };
  const hasTendency = labels.length > 6;
  return { kind: 'result', before: labels[index], after: labels[deductGradeRow(index, labels.length, hasTendency)], hasTendency };
}
