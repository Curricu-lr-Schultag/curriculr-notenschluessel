import './design/curriculr-tokens.css';
import './design/curriculr-ui.css';
import './design/curriculr-print.css';
import './styles/app.css';
import './styles/print.css';

import logoLightUrl from './assets/curriculr-logo-auf-hell.svg';
import logoDarkUrl from './assets/curriculr-logo-auf-dunkel.svg';

import { createStore } from './state.js';
import { createStorage } from './storage.js';
import { getPreset, PRESETS } from './presets/presets.js';
import { h } from './ui/dom.js';
import { checkMaxPoints } from './ui/helpers.js';
import { icon } from './ui/icons.js';
import { render as renderTabs } from './ui/tabs.js';
import { render as renderConfig } from './ui/config-bar.js';
import { render as renderTemplates } from './ui/templates-panel.js';
import { render as renderEditor } from './ui/scale-editor.js';
import { render as renderTable } from './ui/grade-table.js';
import { render as renderChart } from './ui/chart.js';
import { render as renderKorrektur } from './ui/tab-korrektur.js';
import { render as renderSpiegel } from './ui/tab-spiegel.js';
import { renderNotices } from './ui/notices.js';
import { zeroPointNotice } from './logic/notices.js';
import { render as renderPrint } from './ui/print.js';
import { render as renderFooter } from './ui/footer.js';

const storage = createStorage();

function initialState() {
  const settings = storage.loadSettings();
  const preset = getPreset(settings.presetId) ?? PRESETS[0];
  return {
    presetId: preset.id,
    config: {
      ...structuredClone(preset.config),
      maxPoints: settings.maxPoints, step: settings.step, roundingMode: settings.roundingMode,
    },
    activeTab: 'skala',
    theme: settings.theme,
    meta: { title: '', subject: '', group: '', date: '' },
  };
}

const store = createStore(initialState());
const dark = globalThis.matchMedia('(prefers-color-scheme: dark)');
const isDark = ({ theme }) => (theme === 'auto' ? dark.matches : theme === 'dark');

function renderHeader(container, onHelp) {
  const toggle = h('button', { type: 'button', class: 'cl-button cl-button--quiet' });
  const help = h('button', { type: 'button', class: 'cl-button cl-button--quiet' }, icon('helpCircle'), 'Hilfe');
  help.addEventListener('click', onHelp);
  toggle.addEventListener('click', () => store.set({ theme: isDark(store.get()) ? 'light' : 'dark' }));
  const sync = () => {
    const to = isDark(store.get()) ? 'Hellmodus' : 'Dunkelmodus';
    toggle.replaceChildren(icon(isDark(store.get()) ? 'sun' : 'moon'), to);
    toggle.title = `${to} einschalten`;
  };
  store.subscribe(sync);
  dark.addEventListener('change', sync);
  sync();
  const { protocol, pathname } = globalThis.location;
  const hasOverview = /^https?:$/.test(protocol) && pathname.startsWith('/curriculr-notenschluessel/');
  const overview = hasOverview
    ? h('a', { class: 'cl-button cl-button--quiet app-overview', href: '../curriculr-federmaeppchen/' },
      icon('arrowLeft'), 'Federmäppchen')
    : null;
  container.append(
    h('img', { src: logoLightUrl, alt: 'Curricu:lr', class: 'app-logo app-logo--light', width: 154, height: 28 }),
    h('img', { src: logoDarkUrl, alt: 'Curricu:lr', class: 'app-logo app-logo--dark', width: 154, height: 28 }),
    h('h1', { class: 'cl-header__product' }, 'Notenschlüssel'),
    h('div', { class: 'cl-header__actions' }, overview, toggle, help));
}

function persist(state) {
  // Only the five settings fields; a maxPoints the tool itself rejects (typing in progress) is never written.
  // After "Lokale Daten vollständig löschen" the next change writes the settings again (templates stay gone).
  const { presetId, config, theme } = state;
  if (checkMaxPoints(config.maxPoints, config.step) !== null) return;
  try {
    storage.saveSettings({ presetId, maxPoints: config.maxPoints, step: config.step, roundingMode: config.roundingMode, theme });
  } catch {
    // Settings are optional: without browser storage the tool keeps working.
  }
}

const section = (...children) => h('section', { class: 'cl-card app-card' }, ...children);

function build(app) {
  const header = h('header', { class: 'cl-header cl-no-print' });
  const footer = h('footer', { class: 'cl-footer cl-no-print' });
  const { openHelp } = renderFooter(footer);
  renderHeader(header, openHelp);

  const configCard = section();
  configCard.setAttribute('aria-label', 'Aktive Skala');
  const printCard = section();
  printCard.classList.add('cl-no-print');
  const printSettings = h('div');
  const tabBar = h('div', { class: 'app-tabs' });
  const refreshTabs = renderTabs(tabBar, store);
  const templates = h('div', { class: 'app-card' });
  const editor = h('div', { class: 'app-card' });
  const table = section();
  const chart = section();
  const korrektur = h('div', { class: 'app-panel' });
  const spiegel = h('div', { class: 'app-panel' });
  const notices = h('section', { class: 'cl-card app-card cl-no-print' });
  const panels = [
    ['skala', [h('div', { class: 'app-results' }, table, chart),
      h('details', { class: 'cl-card app-disclosure' }, h('summary', null, 'Skala bearbeiten'), editor),
      h('details', { class: 'cl-card app-disclosure' }, h('summary', null, 'Eigene Vorlagen verwalten'), templates)]],
    ['korrektur', [korrektur]],
    ['spiegel', [spiegel]],
  ].map(([id, content]) => h('div', { role: 'tabpanel', id: `panel-${id}`, 'aria-labelledby': `tab-${id}`, class: 'app-panel', tabindex: 0 }, ...content));

  app.append(
    h('a', { href: '#main', class: 'app-skip cl-no-print' }, 'Zum Inhalt springen'),
    header,
    h('main', { id: 'main', class: 'app-main' }, tabBar, configCard, ...panels, printCard, notices),
    footer);
  renderConfig(configCard, store, printSettings);
  const updateDistribution = renderPrint(printCard, store, printSettings);
  renderTemplates(templates, store);
  renderEditor(editor, store);
  renderTable(table, store);
  renderChart(chart, store);
  renderKorrektur(korrektur, store);
  renderSpiegel(spiegel, store, updateDistribution);
  // The notices list changes only when the 0-NP notice appears or disappears; re-rendering keeps open entries open.
  let zeroShown = null;
  const refreshNotices = ({ config }) => {
    const zero = zeroPointNotice(config) !== null;
    if (zero === zeroShown) return;
    zeroShown = zero;
    renderNotices(notices, config);
  };
  store.subscribe(refreshNotices);
  refreshNotices(store.get());
  refreshTabs();
}

function applyTheme({ theme }) {
  const root = document.documentElement;
  if (theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

store.subscribe(applyTheme);
store.subscribe(persist);
applyTheme(store.get());
build(document.getElementById('app'));
