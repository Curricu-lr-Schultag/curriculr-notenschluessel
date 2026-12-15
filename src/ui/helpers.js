// Pure helpers for the UI (no DOM): config checks, number formatting, file names, grade definitions.
import { validateConfig, computeBands, decimalsOf } from '../logic/grade-engine.js';
import { validateTemplate } from '../logic/preset-io.js';
import { getPreset } from '../presets/presets.js';

export const MAX_POINTS_LIMIT = 10000;
export const fmt = (n) => String(n).replace('.', ',');
export const fmtFixed = (n, decimals) => n.toFixed(decimals).replace('.', ',');
export const fmtPoints = (n, step) => fmtFixed(n, decimalsOf(step));

export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

// Own UI limit (1 to 10000) plus the engine's grid rule. Returns an error text or null.
export function checkMaxPoints(maxPoints, step) {
  if (!(Number.isFinite(maxPoints) && maxPoints >= 1 && maxPoints <= MAX_POINTS_LIMIT)) {
    return `Die Maximalpunktzahl muss zwischen 1 und ${MAX_POINTS_LIMIT} liegen`;
  }
  return validateConfig({ maxPoints, step, roundingMode: 'ceil', thresholds: [{ minPercent: 0 }] }).errors[0] ?? null;
}

// Problems per scale row, for inline messages: [{ index, field: 'label'|'percent', text }]
export function rowIssues(thresholds) {
  const issues = [];
  thresholds.forEach((t, i) => {
    const label = typeof t.label === 'string' ? t.label.trim() : '';
    if (label === '' || t.label.length > 40) {
      issues.push({ index: i, field: 'label', text: 'Die Bezeichnung braucht 1 bis 40 Zeichen' });
    }
    const p = t.minPercent;
    if (!Number.isFinite(p) || p < 0 || p > 100) {
      issues.push({ index: i, field: 'percent', text: 'Bitte eine Prozentzahl von 0 bis 100 eingeben' });
    } else if (i > 0 && Number.isFinite(thresholds[i - 1].minPercent) && p >= thresholds[i - 1].minPercent) {
      issues.push({ index: i, field: 'percent', text: 'Der Wert muss kleiner sein als der darüber' });
    } else if (i === thresholds.length - 1 && p !== 0) {
      issues.push({ index: i, field: 'percent', text: 'Die letzte Stufe muss bei 0 Prozent beginnen' });
    }
  });
  return issues;
}

// Never throws: { errors, bands } with bands === null when the scale cannot be computed.
export function checkConfig(config) {
  const errors = [...validateConfig(config).errors];
  const { maxPoints, step, thresholds } = config ?? {};
  const range = checkMaxPoints(maxPoints, step);
  if (range && !errors.includes(range) && Number.isFinite(maxPoints)) errors.push(range);
  if (Array.isArray(thresholds)) {
    for (const issue of rowIssues(thresholds).filter((x) => x.field === 'label')) {
      errors.push(`Stufe ${issue.index + 1}: ${issue.text}`);
    }
  }
  if (errors.length > 0) return { errors, bands: null };
  try {
    return { errors, bands: computeBands(config) };
  } catch (err) {
    return { errors: [err.message], bands: null };
  }
}

// Only a-z, 0-9 and hyphen: user text never reaches a file name raw.
export function fileSafeName(text) {
  const s = String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s.replace(/-+$/, '') || 'vorlage';
}

// True while the scale still equals the built-in preset (maxPoints may differ).
export function isUnchangedPreset(preset, config) {
  return Boolean(preset) && sameScale(preset.config, config);
}

export function sameScale(a, b, { compareLabels = true } = {}) {
  return a.step === b.step && a.roundingMode === b.roundingMode
    && a.thresholds.length === b.thresholds.length && a.thresholds.every((t, i) => (
    (!compareLabels || t.label === b.thresholds[i].label) && t.minPercent === b.thresholds[i].minPercent
      && Boolean(t.isDeficit) === Boolean(b.thresholds[i].isDeficit)
  ));
}

const WORDS = ['sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];

export function usesNotePoints(config) {
  return config.thresholds.length === 16 && config.thresholds.every((t, i) => t.label === String(15 - i));
}

// Definition (or tendency) text for a row; '' where the label gives none.
export function definitionFor(config, index) {
  const label = config.thresholds[index].label;
  if (usesNotePoints(config)) {
    const np = Number(label);
    return np === 0 ? WORDS[5] : WORDS[Math.min(4, Math.floor((15 - np) / 3))];
  }
  const m = /^([1-6])([+−-])?$/.exec(label);
  if (!m) return '';
  const word = WORDS[Number(m[1]) - 1];
  if (!m[2]) return word;
  return `${word}, Tendenz ${m[2] === '+' ? 'plus' : 'minus'}`;
}

// Which presets have a 40 percent knick to mark in the chart.
export const KNICK_PERCENT = { 'nrw-abi-anlage4': 40, 'nrw-sek2-ef': 40 };

// Template from the UI state. Throws RangeError with a readable text when the scale or name is not valid,
// so neither a save nor an export can produce a file that cannot be imported again.
export function templateFromState({ presetId, config, meta }, nameText) {
  const { errors } = checkConfig(config);
  if (errors.length) throw new RangeError(`Die Skala ist noch nicht gültig: ${errors[0]}`);
  const subject = meta.subject.trim();
  const template = {
    schemaVersion: '1.0',
    name: nameText.trim() || (getPreset(presetId)?.name ?? ''),
    ...(subject ? { subject } : {}),
    maxPoints: config.maxPoints, step: config.step, roundingMode: config.roundingMode,
    thresholds: config.thresholds.map(({ label, minPercent, isDeficit }) => ({ label, minPercent, isDeficit: Boolean(isDeficit) })),
  };
  const checked = validateTemplate(template);
  if (!checked.ok) throw new RangeError(checked.error);
  return checked.template;
}
