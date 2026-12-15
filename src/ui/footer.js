// Footer with version plus the two info dialogs (privacy and AI note, short help).
import { version } from '../../package.json';
import { h } from './dom.js';
import { makeDialog } from './dialog.js';

const PRIVACY = [
  ['Datenschutz', [
    'Dieses Werkzeug läuft vollständig in Ihrem Browser. Beim Online-Aufruf liefert GitHub Pages die HTML-Datei aus. Danach werden keine Daten übertragen oder nachgeladen.',
    'Im Browser-Speicher liegen nur Ihre Skalenvorlagen und Einstellungen (Vorlage, Maximalpunktzahl, Raster, Rundung, Darstellung). Punkte und Noten werden dort nie gespeichert.',
    'Noten gehören zur Datenklasse 2 (Schülerdaten). Ein Notenspiegel lebt nur im Arbeitsspeicher und wird nur als Datei gespeichert, wenn Sie das auslösen. Das Werkzeug kennt keine Namen.',
    'Speichern Sie Dateien mit Noten nur auf Schul-Infrastruktur oder auf einem genehmigten Gerät. Unter „Vorlagen“ können Sie alle lokalen Daten vollständig löschen.',
  ]],
  ['Entwicklung mit KI', [
    'Dieses Werkzeug wurde mit Unterstützung einer KI-Assistenz (Claude von Anthropic) entwickelt. Prüfen Sie die Ergebnisse vor dem Einsatz selbst.',
    'Die Vorlagen sind teils nicht amtlich und jeweils mit Quelle und Prüfdatum gekennzeichnet. Das Werkzeug ersetzt keine Rechtsberatung: Prüfen Sie den Stand der Vorgaben selbst.',
  ]],
];

const HELP = [
  'Wählen Sie eine Vorlage und tragen Sie die Maximalpunktzahl ein. Tabelle und Diagramm rechnen bei jeder Eingabe neu.',
  'Öffnen Sie „Skala bearbeiten“, um Prozentwerte zu ändern oder eine eigene Skala aus Grenzwerten zu erzeugen.',
  'Unter „Punktraster und Rundung“ können Sie mit „Aufgabe streichen“ die Maximalpunktzahl senken.',
  'Unter „Eigene Vorlagen verwalten“ speichern und laden Sie Ihre Skalen.',
];

export function render(container) {
  const sections = PRIVACY.flatMap(([title, paragraphs]) => [h('h3', { class: 'app-dialog__heading' }, title), ...paragraphs.map((p) => h('p', null, p))]);
  const privacy = makeDialog('Datenschutz und Entwicklung mit KI', h('div', { class: 'app-dialog__body' }, sections), { labelledBy: 'privacy-title' });
  const help = makeDialog('Hilfe', h('div', { class: 'app-dialog__body' }, HELP.map((p) => h('p', null, p))), { labelledBy: 'help-title' });
  const open = (dialog) => () => dialog.showModal();
  const link = (text, dialog) => {
    const b = h('button', { type: 'button', class: 'app-linkbutton' }, text);
    b.addEventListener('click', open(dialog));
    return b;
  };
  container.append(
    h('p', null, `Teil der Curricu:lr-Familie · Version ${version} · `, link('Datenschutz', privacy), ' · ', link('Hilfe', help)));
  document.body.append(privacy, help); // outside the footer, so its text stays exactly the family line
  return { openHelp: open(help), openPrivacy: open(privacy) };
}
