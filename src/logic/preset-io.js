// Scale templates as JSON. Pure: no DOM, no storage. File content is untrusted input.
import { validateConfig } from './grade-engine.js';

export const MAX_BYTES = 64 * 1024;
const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];
const TOP_KEYS = ['schemaVersion', 'name', 'subject', 'maxPoints', 'step', 'roundingMode', 'thresholds'];
const THRESHOLD_KEYS = ['label', 'minPercent', 'isDeficit'];

const fail = (error) => ({ ok: false, error });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// min counts characters without surrounding whitespace, so a blank name or label fails.
const isText = (v, min, max) => typeof v === 'string' && v.length <= max && v.trim().length >= min;
const MAX_DEPTH = 5; // a valid template is 3 levels deep (root, thresholds, threshold)
export const TOO_DEEP = Symbol('too deep');

// Own keys only: JSON.parse creates "__proto__" as an own property, so this sees it.
// Depth-limited so hostile nesting cannot overflow the stack.
export function findForbiddenKey(value, depth = 0) {
  if (value === null || typeof value !== 'object') return null;
  if (depth > MAX_DEPTH) return TOO_DEEP;
  for (const key of Object.keys(value)) {
    if (FORBIDDEN.includes(key)) return key;
    const inner = findForbiddenKey(value[key], depth + 1);
    if (inner) return inner;
  }
  return null;
}

// Checks an already parsed value and returns a clean copy with only the allowed fields.
export function validateTemplate(raw) {
  if (!isObject(raw)) return fail('Die Datei muss ein JSON-Objekt enthalten');
  const forbidden = findForbiddenKey(raw);
  if (forbidden === TOO_DEEP) return fail('Die Datei ist zu tief verschachtelt');
  if (forbidden) return fail(`Der Schlüssel „${forbidden}“ ist nicht erlaubt`);
  const unknown = Object.keys(raw).find((k) => !TOP_KEYS.includes(k));
  if (unknown) return fail(`Unbekannter Schlüssel „${unknown}“`);
  if (raw.schemaVersion !== '1.0') return fail('Die Schemaversion muss 1.0 sein');
  if (!isText(raw.name, 1, 80)) return fail('Der Name ist Pflicht (nicht nur Leerzeichen) und darf höchstens 80 Zeichen haben');
  if (raw.subject !== undefined && !isText(raw.subject, 0, 80)) {
    return fail('Das Fach darf höchstens 80 Zeichen haben');
  }
  const { thresholds } = raw;
  if (!Array.isArray(thresholds) || thresholds.length < 2 || thresholds.length > 20) {
    return fail('Die Skala braucht 2 bis 20 Stufen');
  }
  const cleanThresholds = [];
  for (const [i, t] of thresholds.entries()) {
    const nr = i + 1;
    if (!isObject(t)) return fail(`Stufe ${nr} muss ein Objekt sein`);
    const bad = Object.keys(t).find((k) => !THRESHOLD_KEYS.includes(k));
    if (bad) return fail(`Unbekannter Schlüssel „${bad}“ in Stufe ${nr}`);
    if (!isText(t.label, 1, 40)) return fail(`Die Bezeichnung von Stufe ${nr} braucht 1 bis 40 Zeichen (nicht nur Leerzeichen)`);
    if (typeof t.minPercent !== 'number' || !Number.isFinite(t.minPercent) || t.minPercent < 0 || t.minPercent > 100) {
      return fail(`Die Prozentzahl von Stufe ${nr} muss eine Zahl von 0 bis 100 sein`);
    }
    if (t.isDeficit !== undefined && typeof t.isDeficit !== 'boolean') {
      return fail(`„isDeficit“ in Stufe ${nr} muss wahr oder falsch sein`);
    }
    cleanThresholds.push({
      label: t.label,
      minPercent: t.minPercent,
      ...(t.isDeficit === undefined ? {} : { isDeficit: t.isDeficit }),
    });
  }
  const template = {
    schemaVersion: '1.0',
    name: raw.name,
    ...(raw.subject === undefined ? {} : { subject: raw.subject }),
    maxPoints: raw.maxPoints,
    step: raw.step,
    roundingMode: raw.roundingMode,
    thresholds: cleanThresholds,
  };
  const check = validateConfig(template);
  return check.ok ? { ok: true, template } : fail(check.errors[0]);
}

// Shared by every file import: size limit in UTF-8 bytes, BOM stripped, never throws.
export function parseJsonText(text) {
  if (typeof text !== 'string' || text.trim() === '') return fail('Die Datei ist leer');
  if (new TextEncoder().encode(text).length > MAX_BYTES) return fail('Die Datei ist größer als 64 KB');
  try {
    return { ok: true, value: JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) };
  } catch {
    return fail('Die Datei ist kein gültiges JSON');
  }
}

export function parseTemplateJson(text) {
  const parsed = parseJsonText(text);
  return parsed.ok ? validateTemplate(parsed.value) : parsed;
}

// Whitelist copy in fixed key order, so unknown fields never leave and the round trip is exact.
export function serializeTemplate(template) {
  const { schemaVersion, name, subject, maxPoints, step, roundingMode, thresholds } = template;
  return JSON.stringify(
    {
      schemaVersion,
      name,
      subject,
      maxPoints,
      step,
      roundingMode,
      thresholds: thresholds.map(({ label, minPercent, isDeficit }) => ({ label, minPercent, isDeficit })),
    },
    null,
    2,
  );
}
