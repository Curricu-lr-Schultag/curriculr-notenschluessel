// Own templates: save, load, delete in the browser; import and export as file; wipe all local data.
// Only scale templates and settings are stored here, never scores or grades.
import { h } from './dom.js';
import { icon } from './icons.js';
import { confirmAction } from './dialog.js';
import { download } from './download.js';
import { field, liveSlot, select, textInput } from './fields.js';
import { createStorage } from '../storage.js';
import { MAX_BYTES, parseTemplateJson, serializeTemplate } from '../logic/preset-io.js';
import { fileSafeName, templateFromState } from './helpers.js';

const button = (iconName, text, kind = 'secondary') =>
  h('button', { type: 'button', class: `cl-button cl-button--${kind}` }, icon(iconName), text);

export function render(container, store) {
  const storage = createStorage();
  const name = textInput({ maxlength: 80 });
  const nameField = field({ id: 'tpl-name', label: 'Name der Vorlage', control: name, hint: 'Der Name erscheint in der Liste und im Dateinamen.' });
  const list = select([]);
  const listField = field({ id: 'tpl-list', label: 'Eigene Vorlagen im Browser', control: list });
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'app-file', id: 'tpl-file', 'aria-label': 'Vorlagendatei auswählen' });
  const live = liveSlot();
  const say = (kind, text) => live.say(kind, text);

  const saveBtn = button('save', 'Als Vorlage speichern');
  const loadBtn = button('upload', 'Vorlage laden');
  const deleteBtn = button('trash', 'Vorlage löschen', 'quiet');
  const exportBtn = button('download', 'Als Datei exportieren');
  const clearBtn = button('trash', 'Lokale Daten vollständig löschen', 'danger');

  const refresh = (selected) => {
    const templates = storage.loadTemplates(); // never throws: damaged storage yields []
    list.replaceChildren(...(templates.length ? templates : [{ name: '' }]).map((t) =>
      h('option', { value: t.name, ...(t.name === '' ? { disabled: true } : {}) }, t.name || 'Noch keine eigene Vorlage')));
    if (selected) list.value = selected;
    loadBtn.disabled = deleteBtn.disabled = templates.length === 0;
    return templates;
  };

  const currentTemplate = () => templateFromState(store.get(), name.value);

  saveBtn.addEventListener('click', async () => {
    try {
      const template = currentTemplate();
      const replaced = storage.loadTemplates().some((t) => t.name === template.name);
      if (replaced && !await confirmAction({
        title: 'Vorlage überschreiben',
        text: `Soll die gespeicherte Vorlage „${template.name}“ durch die aktuelle Skala ersetzt werden?`,
        confirmLabel: 'Vorlage überschreiben',
      })) return;
      storage.saveTemplate(template);
      refresh(template.name);
      say('success', replaced ? `Vorlage „${template.name}“ wurde ersetzt.` : `Vorlage „${template.name}“ wurde im Browser gespeichert.`);
    } catch (err) {
      say('error', err instanceof RangeError ? err.message : 'Die Vorlage konnte nicht gespeichert werden. Der Browser-Speicher ist nicht verfügbar.');
    }
  });

  loadBtn.addEventListener('click', () => {
    const t = storage.loadTemplates().find((x) => x.name === list.value);
    if (!t) return;
    applyTemplate(t);
    say('success', `Vorlage „${t.name}“ geladen.`);
  });

  deleteBtn.addEventListener('click', async () => {
    const selected = list.value;
    if (!selected) return;
    if (!(await confirmAction({ title: 'Vorlage löschen', text: `Die Vorlage „${selected}“ wird aus dem Browser gelöscht.`, confirmLabel: 'Vorlage löschen' }))) return;
    try {
      storage.deleteTemplate(selected);
      refresh();
      say('success', `Vorlage „${selected}“ wurde gelöscht.`);
    } catch {
      say('error', 'Die Vorlage konnte nicht gelöscht werden.');
    }
  });

  exportBtn.addEventListener('click', () => {
    try {
      const template = currentTemplate();
      download(`vorlage-${fileSafeName(template.name)}.json`, serializeTemplate(template));
      say('success', 'Die Vorlage wurde als Datei exportiert.');
    } catch (err) {
      say('error', err instanceof RangeError ? err.message : 'Der Export ist fehlgeschlagen.');
    }
  });

  function applyTemplate(t) {
    store.set({
      presetId: 'custom',
      config: { maxPoints: t.maxPoints, step: t.step, roundingMode: t.roundingMode, thresholds: structuredClone(t.thresholds) },
      meta: { ...store.get().meta, ...(t.subject ? { subject: t.subject } : {}) },
    });
    name.value = t.name;
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) return say('error', 'Die Datei ist größer als 64 KB.');
    const reader = new FileReader();
    reader.addEventListener('error', () => say('error', 'Die Datei konnte nicht gelesen werden.'));
    reader.addEventListener('load', () => {
      const parsed = parseTemplateJson(String(reader.result));
      if (!parsed.ok) return say('error', parsed.error);
      applyTemplate(parsed.template);
      say('success', `Vorlage „${parsed.template.name}“ geladen. Sie ist noch nicht gespeichert: Wählen Sie „Als Vorlage speichern“, um sie im Browser zu behalten.`);
    });
    reader.readAsText(file, 'utf-8');
  });

  clearBtn.addEventListener('click', async () => {
    const ok = await confirmAction({
      title: 'Lokale Daten vollständig löschen',
      text: 'Alle eigenen Vorlagen und Einstellungen werden aus dem Browser entfernt. Das lässt sich nicht rückgängig machen. Exportierte Dateien bleiben erhalten.',
      confirmLabel: 'Alles löschen',
    });
    if (!ok) return;
    try {
      storage.clearAll();
      refresh();
      say('success', 'Alle lokalen Vorlagen und Einstellungen wurden gelöscht. Ändern Sie danach etwas, speichert das Werkzeug die Einstellungen wieder.');
    } catch {
      say('error', 'Das Löschen ist fehlgeschlagen.');
    }
  });

  container.append(
    h('div', { class: 'app-inline' }, nameField.root, saveBtn, exportBtn),
    h('div', { class: 'app-inline' }, listField.root, loadBtn, deleteBtn),
    h('div', { class: 'cl-field' }, h('label', { for: 'tpl-file' }, 'Vorlage aus Datei importieren'), fileInput,
      h('div', { class: 'cl-field__hint' }, 'Eine importierte Vorlage liegt zuerst nur im Arbeitsspeicher.')),
    live.root,
    h('div', { class: 'app-danger-zone' }, clearBtn));
  refresh();
}
