// Hinweistexte für Lehrkräfte. Jeder Text nennt "Stand prüfen"; Stand der Quellen: 15.12.2026.
export const NOTICES = [
  {
    id: 'vera',
    title: 'VERA-3 und VERA-8',
    text: 'VERA-3 und VERA-8 werden nicht benotet; ein Notenschlüssel ist dafür nicht vorgesehen. Stand prüfen.',
    source: 'https://bass.schule.nrw/19448.htm (BASS 12-32 Nr. 4)',
  },
  {
    id: 'kursabschlussnote',
    title: 'Kursabschlussnote',
    text: 'Die Kursabschlussnote entsteht nicht rein rechnerisch, sondern aus der pädagogischen Gesamtbewertung der Leistungen (§ 13 Abs. 1 APO-GOSt). Stand prüfen.',
    source: 'APO-GOSt § 13 Abs. 1: https://recht.nrw.de/lrgv/rechtsverordnung/01082025-verordnung-ueber-den-bildungsgang-und-die-abiturpruefung-der/',
  },
  {
    id: 'nachteilsausgleich',
    title: 'Nachteilsausgleich',
    text: 'Ein Nachteilsausgleich ändert die fachlichen Anforderungen nicht (§ 13 Abs. 7 APO-GOSt). Bei zielgleichem Unterricht wird der Notenschlüssel nicht abgesenkt. Stand prüfen.',
    source: 'APO-GOSt § 13 Abs. 7: https://recht.nrw.de/lrgv/rechtsverordnung/01082025-verordnung-ueber-den-bildungsgang-und-die-abiturpruefung-der/',
  },
  {
    id: 'sprachabzug',
    title: 'Abzug bei Sprachverstößen (§ 13 APO-GOSt)',
    text: 'Der Abzug für Verstöße gegen die sprachliche Richtigkeit gilt nur bei gehäuften Verstößen. Im Zentralabitur beträgt er zusammen mit dem Bewertungsraster höchstens 2 Notenpunkte und darf nicht doppelt wirken. Stand prüfen.',
    source: 'APO-GOSt § 13 Abs. 2: https://recht.nrw.de/lrgv/rechtsverordnung/01082025-verordnung-ueber-den-bildungsgang-und-die-abiturpruefung-der/',
  },
  {
    id: 'defizit-quote',
    title: 'Hohe Defizitquote',
    text: 'Bei mehr als einem Drittel Defiziten empfiehlt sich, Aufgabenstellung und Bewertung zu prüfen und nach schulinterner Regelung Rücksprache zu halten. Stand prüfen.',
    source: 'Schulinterne Regelung; kein Erlass als Grundlage',
  },
  {
    id: 'private-geraete',
    title: 'Private Geräte',
    text: 'Wer Schülerdaten auf privaten Geräten verarbeitet, braucht die Genehmigung der Schulleitung (§ 2 Abs. 2 VO-DV I). Stand prüfen.',
    source: 'https://www.schulministerium.nrw/schule-bildung/recht/datenschutz-im-schulbereich',
  },
];

const ZERO_POINT_TEXT =
  '0 Notenpunkte bedeuten ungenügend. In der gymnasialen Oberstufe gilt ein mit null Punkten abgeschlossener Kurs als nicht belegt und ist nicht anrechenbar (§ 6 Abs. 7 und § 28 Abs. 1 APO-GOSt). Stand prüfen.';

export const ZERO_POINT_SOURCE =
  'APO-GOSt § 6 Abs. 7 und § 28 Abs. 1: https://recht.nrw.de/lrgv/rechtsverordnung/01082025-verordnung-ueber-den-bildungsgang-und-die-abiturpruefung-der/';

// Nur Notenpunkte-Skalen (16 Stufen, letzte Stufe "0"); 16-stufige Tendenz-Skalen enden mit "6".
export function zeroPointNotice(config) {
  const t = config.thresholds;
  return t.length === 16 && t[t.length - 1].label === '0' ? ZERO_POINT_TEXT : null;
}
