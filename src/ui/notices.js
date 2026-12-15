// Collapsible notices for teachers. Texts and sources come from logic/notices.js and are shown as plain text:
// the tool makes no network request, so a source URL is never a link.
import { h } from './dom.js';
import { NOTICES, ZERO_POINT_SOURCE, zeroPointNotice } from '../logic/notices.js';

export function renderNotices(container, config) {
  const open = new Set([...container.querySelectorAll('details[open]')].map((d) => d.id));
  const zero = zeroPointNotice(config);
  const entries = [...NOTICES, ...(zero ? [{ id: 'null-punkte', title: '0 Notenpunkte', text: zero, source: ZERO_POINT_SOURCE }] : [])];
  container.replaceChildren(
    h('h2', { class: 'app-section-title' }, 'Hinweise'),
    ...entries.map((n) => h('details', { class: 'app-details', id: `notice-${n.id}`, open: open.has(`notice-${n.id}`) },
      h('summary', null, n.title),
      h('p', null, n.text),
      h('p', { class: 'app-source' }, `Quelle: ${n.source}`))));
}
