// Eingebettete Vorlagen. Werte, Kennzeichen und Anmerkungen stehen wörtlich in der Spec (Abschnitt "Eingebettete Vorlagen").
const CHECKED_ON = '2026-12-15';

// Jede Zeile: [Bezeichnung, Mindestprozent]; Defizit ab Index `deficitFrom`.
const rows = (list, deficitFrom) =>
  list.map(([label, minPercent], i) => ({ label, minPercent, isDeficit: i >= deficitFrom }));
const config = (thresholds, extra = {}) => ({ maxPoints: 100, step: 1, roundingMode: 'ceil', thresholds, ...extra });

const ABI_PCT = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 33, 27, 20, 0];
const TENDENZ_LABELS = ['1+', '1', '1−', '2+', '2', '2−', '3+', '3', '3−', '4+', '4', '4−', '5+', '5', '5−', '6'];
const TENDENZ_PCT = [95.67, 91.33, 87, 82.33, 77.67, 73, 68.33, 63.67, 59, 54.33, 49.67, 45, 36, 27, 18, 0];
const ZP10 = [['1', 87], ['2', 73], ['3', 59], ['4', 45], ['5', 18], ['6', 0]];

const SRC = {
  anlage4:
    'Zentralabitur, Anlage 4 „Schema und Beispiele zur Notenbildung“: https://www.standardsicherung.schulministerium.nrw.de/system/files/media/document/file/anlage_4_schema_und_beispiele_zur_notenbildung.pdf',
  zp10: 'ZP 10, Eckwerte 45 % und 18 %: https://www.standardsicherung.schulministerium.nrw.de/zentrale-pruefungen-10/zp10-fragen-und-antworten',
  schulg: 'SchulG NRW § 70 Abs. 4 (Fachkonferenz, Leistungsbewertung): https://recht.nrw.de/lrgv/gesetz/01082026-schulgesetz-nrw-schulg/',
};

export const PRESETS = [
  {
    id: 'nrw-abi-anlage4',
    name: 'Abitur NRW (16 Stufen)',
    status: 'official',
    statusLabel: 'Amtliche Vorgabe (Zentralabitur, Zuweisungstabelle der Bewertungsvorgaben)',
    source: SRC.anlage4,
    checkedOn: CHECKED_ON,
    note: "Die Prozentstufen stammen aus dem Schema zur Notenbildung des Zentralabiturs (Anlage 4). Der Noten-Punkte-Schlüssel selbst steht in § 16 APO-GOSt.",
    config: config(rows(ABI_PCT.map((p, i) => [String(15 - i), p]), 11)),
  },
  {
    id: 'nrw-zp10',
    name: 'ZP 10 NRW (6 Noten)',
    status: 'oriented',
    statusLabel: 'Orientiert an amtlichen Eckwerten (45 % und 18 %, dazwischen linear)',
    source: SRC.zp10,
    checkedOn: CHECKED_ON,
    note: "Für die Stufen 87 / 73 / 59 liegt keine amtliche Angabe vor (Stand 15.12.2026); sie sind eine Näherung. Gleich breite Bänder ergäben 86,25 / 72,5 / 58,75.",
    config: config(rows(ZP10, 4)),
  },
  {
    id: 'nrw-zp10-tendenz',
    name: 'ZP 10 mit Tendenz (Hilfsskala)',
    status: 'helper',
    statusLabel: 'Nicht-amtliche Hilfsskala',
    source: `Eigene Ableitung aus der ZP-10-Skala, keine amtliche Quelle (Eckwerte: ${SRC.zp10})`,
    checkedOn: CHECKED_ON,
    note: 'Die Zwischenwerte entstehen durch Drittelung der Bänder 1 bis 5.',
    config: config(rows(TENDENZ_LABELS.map((l, i) => [l, TENDENZ_PCT[i]]), 12)),
  },
  {
    id: 'nrw-sek1-linear50',
    name: 'Sekundarstufe I, linear mit 50 % (Fachkonferenz)',
    status: 'fachkonferenz',
    statusLabel: 'Fachkonferenz-Standard (Grundsätze der Leistungsbewertung beschließt die Fachkonferenz, § 70 Abs. 4 SchulG)',
    source: SRC.schulg,
    checkedOn: CHECKED_ON,
    config: config(
      rows([['1', 87.5], ['2', 75], ['3', 62.5], ['4', 50], ['5', 25], ['6', 0]], 4),
      { step: 0.5, roundingMode: 'round' },
    ),
  },
  {
    id: 'nrw-sek2-ef',
    name: 'Einführungsphase (EF), Noten mit Tendenz (Fachkonferenz)',
    status: 'fachkonferenz',
    statusLabel: 'Fachkonferenz-Standard, nicht amtlich',
    source:
      'APO-GOSt § 16 Abs. 1 (https://recht.nrw.de/lrgv/rechtsverordnung/01082025-verordnung-ueber-den-bildungsgang-und-die-abiturpruefung-der/), SchulG NRW § 48 Abs. 3 (Notenstufen) und § 70 Abs. 4 (https://recht.nrw.de/lrgv/gesetz/01082026-schulgesetz-nrw-schulg/)',
    checkedOn: CHECKED_ON,
    note: "Die Prozentwerte entsprechen der Abitur-Tabelle, sind für die EF aber nicht amtlich. In der EF gelten nach § 16 Abs. 1 APO-GOSt nur Notenstufen nach § 48 Abs. 3 SchulG; eine amtliche Prozent-Tabelle liegt nicht vor (Stand 15.12.2026).",
    config: config(rows(TENDENZ_LABELS.map((l, i) => [l, ABI_PCT[i]]), 12)),
  },
  {
    id: 'nrw-zp10-teile-en',
    name: 'ZP 10 Englisch, gewichtete Teile (Hilfsskala)',
    status: 'helper',
    statusLabel: 'Nicht-amtliche Hilfsskala, „Modell bis Prüfungsjahr 2026“',
    source: 'Keine amtliche Quelle gefunden (Stand 15.12.2026). Skala wie ZP 10 NRW.',
    checkedOn: CHECKED_ON,
    note: "Die Gewichte 15 / 15 / 10 / 25 / 35 % sind amtlich nicht belegt (keine Quelle gefunden, Stand 15.12.2026). Ab 2027 ersetzt das Land die Prozent-Gewichtung durch eine Tabelle in den „Unterlagen für die Lehrkraft“ (Stand 15.12.2026).",
    config: config(rows(ZP10, 4)),
    parts: [
      { label: 'Teil 1', weight: 15, rawMax: 18 },
      { label: 'Teil 2', weight: 15, rawMax: 20 },
      { label: 'Teil 3', weight: 10, rawMax: 25 },
      { label: 'Teil 4', weight: 25, rawMax: 30 },
      { label: 'Teil 5', weight: 35, rawMax: 42 },
    ],
  },
];

export const getPreset = (id) => PRESETS.find((p) => p.id === id);
