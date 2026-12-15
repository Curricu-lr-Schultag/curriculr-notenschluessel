# Curricu:lr Notenschlüssel

## Register
product

## Nutzer und Zweck
Lehrkräfte in Nordrhein-Westfalen (Sekundarstufe I, gymnasiale Oberstufe und Berufskolleg) rechnen
Punkte in Noten um, prüfen Notenskalen und drucken Transparenzbogen oder Korrektur-Spickzettel.
Das Werkzeug unterstützt die Bewertung einzelner Arbeiten und die Auswertung eines Notenspiegels.

## Status
Version 0.1.0, Erprobung. Das Werkzeug ersetzt weder schulinterne Beschlüsse noch Rechtsberatung.
Vorlagen tragen ihren Status, ihre Quelle und das Prüfdatum. Prüfen Sie die jeweils geltenden Vorgaben.

## Dichte
**Arbeitsansicht** (Text 14 px, Zeilen 36 px) – Bedienung am Schreibtisch mit Tastatur.

## Datenklasse
**2 – Schülerdaten (Noten).** Ausdrücklich freigegeben am 15.12.2026 mit der Maßgabe, dass ein
Notenspiegel nur als Datei gespeichert wird. Die Anwendung enthält keine Namensfelder. Punkte und
Noten aus dem Notenspiegel bleiben im Arbeitsspeicher oder werden nach ausdrücklicher Aktion als
Datei gespeichert; sie gelangen nie in `localStorage`, `sessionStorage` oder IndexedDB.

Namensfelder, Browser-Speicherung der Notenspiegelwerte oder die Übertragung von Punkten und Noten
würden diese Festlegung verletzen. Beim Online-Aufruf liefert GitHub Pages nur die HTML-Datei aus.

## Funktionsumfang und Grenzen
- Eingebettete Vorlagen für NRW mit Kennzeichnung, Quelle und Prüfdatum; eigene Skalen lassen sich
  bearbeiten, als Vorlage speichern oder als JSON-Datei tauschen.
- Einzelbewertung, Hilfen für Rundung und Aufgabenstreichung, Hinweise zur Leistungsbewertung und
  Auswertung als Strichliste oder Punkteliste.
- Druck von Transparenzbogen und Korrektur-Spickzettel im DIN-A4-Format.
- Keine Namen, Schülerlisten, Zeugnisnoten, Abschlussnotenberechnung für ZP 10 oder Abläufe der
  Erst-, Zweit- und Drittkorrektur im Zentralabitur.
- Keine amtliche ZP-10-Englisch-Berechnung ab Prüfungsjahr 2027.

## Abweichungen von den Familien-Regeln
| Regel | Stand | Begründung |
|---|---|---|
| Tests mit Vitest | `node --test` | Der Auftrag verlangt keine zusätzlichen Testpakete; so bleibt eine Abhängigkeit entbehrlich. |
| TypeScript, `@/`-Alias und Prettier | nicht verwendet | Kleines Vanilla-JavaScript-Projekt ohne TypeScript-Buildschritt. |
| Oberflächentests mit Testing Library und axe | nicht vorhanden | Die Bedienoberfläche wird in der Browserabnahme geprüft; automatisierte DOM- und axe-Tests sind nicht eingerichtet. |
| Einführungstour beim ersten Start | nicht vorhanden | Für Version 0.1.0 zurückgestellt; vor Version 1.0.0 erneut prüfen. |

## Quellen

Abgerufen am 15.12.2026. Rechtsgrundlagen und Tabellenstände vor der Nutzung prüfen.

| Thema | Quelle |
|---|---|
| APO-GOSt bis 31.07.2027, unter anderem §§ 6, 13 und 16 | [Rechtsverordnung auf recht.nrw.de](https://recht.nrw.de/lrgv/rechtsverordnung/01082025-verordnung-ueber-den-bildungsgang-und-die-abiturpruefung-der/) |
| APO-GOSt ab 01.08.2027, unter anderem §§ 13 und 16 | [Neufassung auf bass.schule.nrw](https://bass.schule.nrw/20319.htm) |
| Zentralabitur, Anlage 4 „Schema und Beispiele zur Notenbildung“ | [Anlage 4 (PDF)](https://www.standardsicherung.schulministerium.nrw.de/system/files/media/document/file/anlage_4_schema_und_beispiele_zur_notenbildung.pdf) |
| Noten-Punkte-Schlüssel | [BASS 7071 (PDF)](https://bass.schule.nrw/pdf/7071.pdf) |
| ZP 10: Eckwerte 45 % und 18 % | [Fragen und Antworten zu ZP 10](https://www.standardsicherung.schulministerium.nrw.de/zentrale-pruefungen-10/zp10-fragen-und-antworten) |
| VERA wird nicht benotet | [BASS 19448](https://bass.schule.nrw/19448.htm) |
| Fachkonferenz (§ 70 Abs. 4) und Notenstufen (§ 48 Abs. 3) | [Schulgesetz NRW](https://recht.nrw.de/lrgv/gesetz/01082026-schulgesetz-nrw-schulg/) |
| Verarbeitung auf privaten Geräten, VO-DV I § 2 Abs. 2 | [Datenschutz im Schulbereich](https://www.schulministerium.nrw/schule-bildung/recht/datenschutz-im-schulbereich) |
| Berufskolleg: Regelungen zum Sprachabzug | [BASS 3129](https://bass.schule.nrw/Inhalt/3129.htm) |

Die ZP-10-Schwellen 87 %, 73 % und 59 % sowie die Gewichte der Vorlage „ZP 10 Englisch“ sind
nicht als amtliche Werte belegt. Die Anwendung kennzeichnet sie ausdrücklich als Orientierung oder
nicht-amtliche Hilfsskala.
