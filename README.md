# Curricu:lr Notenschlüssel

Punkte in Noten umrechnen: Notenskalen für NRW prüfen, Korrekturen unterstützen und Ergebnisse drucken – offline in einer einzelnen HTML-Datei.

**Version 0.1.0 · Erprobung**

## Screenshot

![Ansicht von Curricu:lr Notenschlüssel mit Skalen-Editor, Notentabelle und Diagramm](docs/anleitung/oberflaeche.png)

## Funktionen

- Sechs Vorlagen für Sekundarstufe I, Sekundarstufe II und ZP 10; Status, Quelle und Prüfdatum sind ausgewiesen.
- Punktgrenzen mit einstellbarem Punktraster und Rundung berechnen und eigene Skalen bearbeiten.
- Einzelne Punktwerte bewerten und den Abstand zur nächstbesseren Stufe anzeigen.
- Einen Notenspiegel als Strichliste oder Punkteliste erstellen, auswerten und nur als Datei speichern.
- Transparenzbogen und Korrektur-Spickzettel im DIN-A4-Format drucken.
- Eigene Skalenvorlagen als JSON-Datei tauschen; Vorlagen und Einstellungen optional im Browser speichern.

## Für wen?

Für Lehrkräfte in Nordrhein-Westfalen, die Punkteschlüssel für Sekundarstufe I, gymnasiale Oberstufe oder Berufskolleg festlegen und prüfen. Das Werkzeug ersetzt weder schulinterne Beschlüsse noch Rechtsberatung.

## Installation

Öffnen Sie den [Notenschlüssel im Browser](https://curricu-lr-schultag.github.io/curriculr-notenschluessel/).
Für die Offline-Nutzung speichern Sie die Seite als HTML-Datei oder bauen sie wie unter **Entwicklung** beschrieben.

## Datenschutz

**Datenklasse 2** (Noten), ausdrücklich freigegeben mit der Maßgabe: Notenspiegel nur als Datei speichern. Namen sind nicht vorgesehen. Punkte und Noten werden nicht im Browser-Speicher abgelegt. Dateien mit Noten gehören nur auf Schul-Infrastruktur oder ein genehmigtes Gerät. Details stehen in [DATENSCHUTZ.md](DATENSCHUTZ.md).

## Hilfe

Die [Kurzanleitung](docs/anleitung/kurzanleitung.md) erklärt die wichtigsten Abläufe. Hinweise zu Vorlagen und Datenschutz stehen im Info-Dialog. Sicherheitslücken melden Sie vertraulich nach [SECURITY.md](SECURITY.md).

## Entwicklung

Voraussetzung: Node.js ab Version 22.13.

```bash
npm ci
npm run dev
npm run lint
npm test
npm run build
```

Der Build erzeugt `dist/index.html` als einzelne Offline-Datei. Der Rechenkern liegt in `src/logic/` und wird mit `node --test` geprüft.

## Lizenz

Quellcode: [Mozilla Public License 2.0](LICENSE). Anleitungen und Bilder: CC BY 4.0. Die Wortmarke Curricu:lr und das Logo sind von der Lizenz ausgenommen. Fremde Bestandteile stehen in [THIRD_PARTY.md](THIRD_PARTY.md).

---
Teil der Curricu:lr-Familie
