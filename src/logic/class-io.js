// Notenspiegel file: scores or tally plus scale id. Pure, no DOM. File content is untrusted input.
// The only strings allowed are schemaVersion, kind, presetId and scale.roundingMode, so no names can enter.
import { MODES, STEPS, validateConfig } from './grade-engine.js';
import { findForbiddenKey, parseJsonText, TOO_DEEP } from './preset-io.js';
import { getPreset } from '../presets/presets.js';

const TOP_KEYS = ['schemaVersion', 'kind', 'maxPoints', 'presetId', 'scale', 'scores', 'tally'];
const SCALE_KEYS = ['step', 'roundingMode', 'minPercents', 'deficits'];
const MAX_ENTRIES = 400;
const MAX_POINTS_LIMIT = 10000; // same limit as the UI, so a loaded file never ends in a config error

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const noString = (key) => `Zeichenketten sind in „${key}“ nicht erlaubt`;
const notNumber = (v, key) => (typeof v === 'string' ? noString(key) : `„${key}“ braucht endliche Zahlen`);

// Returns an error text or null.
function checkScale(scale) {
  if (!isObject(scale)) return '„scale“ muss ein Objekt sein';
  const unknown = Object.keys(scale).find((k) => !SCALE_KEYS.includes(k));
  if (unknown) return `Unbekannter Schlüssel „${unknown}“ in „scale“`;
  if (!STEPS.includes(scale.step)) return 'Das Raster muss 1, 0,5, 0,25 oder 0,1 sein';
  if (!MODES.includes(scale.roundingMode)) return 'Die Rundung muss ceil, round oder floor sein';
  const p = scale.minPercents;
  if (!Array.isArray(p) || p.length < 2 || p.length > 20) return '„minPercents“ braucht 2 bis 20 Zahlen';
  const wrong = p.findIndex((v) => !isNum(v)); // findIndex visits gaps of sparse arrays, find/every do not
  if (wrong !== -1) return notNumber(p[wrong], 'minPercents');
  if (p.some((v) => v < 0 || v > 100)) return '„minPercents“ braucht Zahlen von 0 bis 100';
  if (p.some((v, i) => i > 0 && v >= p[i - 1])) return '„minPercents“ muss streng fallen';
  if (p[p.length - 1] !== 0) return 'Die letzte Zahl in „minPercents“ muss 0 sein';
  const d = scale.deficits;
  if (d !== undefined) {
    if (!Array.isArray(d) || d.length !== p.length) return '„deficits“ braucht genau eine Angabe je Stufe';
    const odd = d.findIndex((v) => typeof v !== 'boolean');
    if (odd !== -1) return typeof d[odd] === 'string' ? noString('deficits') : '„deficits“ braucht wahr oder falsch je Stufe';
  }
  return null;
}

// Config for a (checked) SpiegelData: a preset with its own maxPoints, or the file's own scale.
export function spiegelConfig(data) {
  if (data.presetId !== undefined) {
    const { config } = getPreset(data.presetId);
    return { ...config, maxPoints: data.maxPoints, thresholds: config.thresholds.map((t) => ({ ...t })) };
  }
  const { step, roundingMode, minPercents } = data.scale;
  return {
    maxPoints: data.maxPoints,
    step,
    roundingMode,
    thresholds: minPercents.map((minPercent, i) => ({ label: `Stufe ${i + 1}`, minPercent, isDeficit: data.scale.deficits?.[i] === true })),
  };
}

function checkEntries(raw, maxPoints, bands) {
  const hasScores = raw.scores !== undefined;
  if (hasScores === (raw.tally !== undefined)) return 'Genau eines von „scores“ und „tally“ ist erlaubt';
  const key = hasScores ? 'scores' : 'tally';
  const list = raw[key];
  if (!Array.isArray(list)) return `„${key}“ muss eine Liste sein`;
  if (list.length > MAX_ENTRIES) return `„${key}“ darf höchstens ${MAX_ENTRIES} Einträge haben`;
  const wrong = list.findIndex((v) => !isNum(v));
  if (wrong !== -1) return notNumber(list[wrong], key);
  if (hasScores) {
    return list.some((v) => v < 0 || v > 2 * maxPoints) ? `„scores“ braucht Zahlen von 0 bis ${2 * maxPoints}` : null;
  }
  if (list.length !== bands) return `„tally“ braucht genau ${bands} Zahlen, eine je Stufe`;
  return list.some((v) => !Number.isInteger(v) || v < 0 || v > MAX_ENTRIES)
    ? `„tally“ braucht ganze Zahlen von 0 bis ${MAX_ENTRIES}`
    : null;
}

// Checks an already parsed value; returns a clean copy with only the allowed fields, in fixed order.
function validateSpiegel(raw) {
  const fail = (error) => ({ ok: false, error });
  if (!isObject(raw)) return fail('Die Datei muss ein JSON-Objekt enthalten');
  const forbidden = findForbiddenKey(raw);
  if (forbidden === TOO_DEEP) return fail('Die Datei ist zu tief verschachtelt');
  if (forbidden) return fail(`Der Schlüssel „${forbidden}“ ist nicht erlaubt`);
  const unknown = Object.keys(raw).find((k) => !TOP_KEYS.includes(k));
  if (unknown) return fail(`Unbekannter Schlüssel „${unknown}“`);
  if (raw.schemaVersion !== '1.0') return fail('Die Schemaversion muss 1.0 sein');
  if (raw.kind !== 'notenspiegel') return fail('„kind“ muss „notenspiegel“ sein');
  if (!isNum(raw.maxPoints) || raw.maxPoints < 1 || raw.maxPoints > MAX_POINTS_LIMIT) {
    return fail(typeof raw.maxPoints === 'string' ? noString('maxPoints') : `Die Maximalpunktzahl muss zwischen 1 und ${MAX_POINTS_LIMIT} liegen`);
  }
  if ((raw.presetId !== undefined) === (raw.scale !== undefined)) {
    return fail('Genau eines von „presetId“ und „scale“ ist erlaubt');
  }
  let bands;
  if (raw.presetId !== undefined) {
    const preset = typeof raw.presetId === 'string' ? getPreset(raw.presetId) : undefined;
    if (!preset) return fail('Die Skalen-Kennung ist unbekannt');
    bands = preset.config.thresholds.length;
  } else {
    const scaleError = checkScale(raw.scale);
    if (scaleError) return fail(scaleError);
    bands = raw.scale.minPercents.length;
  }
  const entryError = checkEntries(raw, raw.maxPoints, bands);
  if (entryError) return fail(entryError);
  const data = {
    schemaVersion: '1.0',
    kind: 'notenspiegel',
    maxPoints: raw.maxPoints,
    ...(raw.presetId === undefined ? {} : { presetId: raw.presetId }),
    ...(raw.scale === undefined
      ? {}
      : {
          scale: {
            step: raw.scale.step,
            roundingMode: raw.scale.roundingMode,
            minPercents: [...raw.scale.minPercents],
            ...(raw.scale.deficits === undefined ? {} : { deficits: [...raw.scale.deficits] }),
          },
        }),
    ...(raw.scores === undefined ? {} : { scores: [...raw.scores] }),
    ...(raw.tally === undefined ? {} : { tally: [...raw.tally] }),
  };
  const check = validateConfig(spiegelConfig(data));
  return check.ok ? { ok: true, data } : fail(check.errors[0]);
}

export function parseSpiegel(text) {
  const parsed = parseJsonText(text);
  return parsed.ok ? validateSpiegel(parsed.value) : parsed;
}

// Same checks as the import, so the UI can never write a file that would not load again.
export function serializeSpiegel(data) {
  const checked = validateSpiegel(data);
  if (!checked.ok) throw new RangeError(checked.error);
  return JSON.stringify(checked.data, null, 2);
}
