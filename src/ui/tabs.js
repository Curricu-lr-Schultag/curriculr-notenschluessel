// Tab bar (ARIA tabs pattern) with roving focus and arrow keys. Panels are provided by the caller.
import { h } from './dom.js';

export const TABS = [['skala', 'Skala'], ['korrektur', 'Korrektur'], ['spiegel', 'Notenspiegel']];

export function render(container, store) {
  const buttons = TABS.map(([id, text]) => h('button', {
    type: 'button', role: 'tab', class: 'cl-tab', id: `tab-${id}`, 'aria-controls': `panel-${id}`, 'data-tab': id,
  }, text));
  const bar = h('div', { class: 'cl-tabs cl-no-print', role: 'tablist', 'aria-label': 'Ansichten' }, ...buttons);
  container.append(bar);

  const select = (id, focus) => {
    store.set({ activeTab: id });
    if (focus) document.getElementById(`tab-${id}`).focus();
  };
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => select(b.dataset.tab));
    b.addEventListener('keydown', (e) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(TABS[(next + buttons.length) % buttons.length][0], true);
    });
  });

  const update = ({ activeTab }) => {
    for (const [id] of TABS) {
      const on = id === activeTab;
      const tab = document.getElementById(`tab-${id}`);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(`panel-${id}`).hidden = !on;
    }
  };
  store.subscribe(update);
  // Panels are attached after this call; update once the caller has built them.
  return () => update(store.get());
}
