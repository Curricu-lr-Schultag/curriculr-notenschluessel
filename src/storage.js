// localStorage for scale templates and settings only. Never scores or grades (data class 2).
import { validateTemplate } from './logic/preset-io.js';

const TEMPLATES_KEY = 'curriculr-notenschluessel:templates';
const SETTINGS_KEY = 'curriculr-notenschluessel:settings';
const MAX_TEMPLATES = 50;
const DEFAULTS = { presetId: 'nrw-abi-anlage4', maxPoints: 100, step: 1, roundingMode: 'ceil', theme: 'auto' };
const VALID = {
  presetId: (v) => typeof v === 'string' && v.length > 0 && v.length <= 80,
  maxPoints: (v) => typeof v === 'number' && Number.isFinite(v) && v > 0,
  step: (v) => [1, 0.5, 0.25, 0.1].includes(v),
  roundingMode: (v) => ['ceil', 'round', 'floor'].includes(v),
  theme: (v) => ['auto', 'light', 'dark'].includes(v),
};

// Defaults merged with valid fields only; everything else is dropped.
function sanitizeSettings(raw) {
  const src = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, VALID[k](src[k]) ? src[k] : d]));
}

export function createStorage(backend) {
  // Resolved lazily so Node tests run without window; blocked storage throws on access.
  const store = () => backend ?? globalThis.window?.localStorage ?? null;
  const read = (key) => {
    try {
      const text = store()?.getItem(key);
      return text == null ? null : JSON.parse(text);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    const s = store();
    if (!s) throw new Error('Der Browser-Speicher ist nicht verfügbar');
    s.setItem(key, JSON.stringify(value));
  };

  const loadTemplates = () => {
    const raw = read(TEMPLATES_KEY);
    if (!Array.isArray(raw)) return [];
    return raw.map(validateTemplate).filter((r) => r.ok).map((r) => r.template).slice(0, MAX_TEMPLATES);
  };

  return {
    loadTemplates,
    saveTemplate(template) {
      const checked = validateTemplate(template);
      if (!checked.ok) throw new RangeError(checked.error);
      const list = loadTemplates();
      const at = list.findIndex((t) => t.name === checked.template.name);
      if (at >= 0) list[at] = checked.template;
      else if (list.length >= MAX_TEMPLATES) {
        throw new RangeError(`Es sind höchstens ${MAX_TEMPLATES} eigene Vorlagen möglich. Löschen Sie zuerst eine.`);
      } else list.push(checked.template);
      write(TEMPLATES_KEY, list);
    },
    deleteTemplate(name) {
      write(TEMPLATES_KEY, loadTemplates().filter((t) => t.name !== name));
    },
    loadSettings: () => sanitizeSettings(read(SETTINGS_KEY)),
    saveSettings: (settings) => write(SETTINGS_KEY, sanitizeSettings(settings)),
    clearAll() {
      for (const key of [TEMPLATES_KEY, SETTINGS_KEY]) {
        try {
          store()?.removeItem(key);
        } catch {
          // blocked storage: nothing to clear
        }
      }
    },
  };
}
