# Datenschutz

Curricu:lr Notenschlüssel läuft in Ihrem Browser. Die HTML-Datei lässt sich online öffnen und offline nutzen.
Verantwortlich für den Datenschutz ist die jeweilige Schule.

## Datenklasse
**Klasse 2** (Noten), ausdrücklich freigegeben am 15.12.2026.
Die Freigabe gilt unter der Maßgabe, dass Notenspiegelwerte nur im Arbeitsspeicher und in einer
Datei liegen, die Sie ausdrücklich selbst speichern. Es gibt kein Namensfeld.

## Welche Daten verarbeitet werden
- Bei der Einzelbewertung: der eingegebene Punktwert und die daraus berechnete Note.
- Im Notenspiegel: Punktwerte oder die Anzahl je Notenstufe und die daraus berechnete Verteilung.
  Diese Daten verarbeitet die Anwendung im Arbeitsspeicher.
- Für den Druck optionale Angaben wie Titel, Fach, Klasse oder Kurs und Datum. Diese Angaben bleiben im Arbeitsspeicher.
- Eigene Skalenvorlagen und Einstellungen. Eine Vorlage kann ihren Namen, Fach, Maximalpunktzahl,
  Punktraster, Rundung und Schwellen enthalten.

Die Anwendung erhebt keine Namen. Die JSON-Datei des Notenspiegels enthält nur die Punkteliste oder
Strichliste sowie die Skalenangaben, die zum erneuten Anzeigen der Auswertung nötig sind. Sie enthält
keine Namen und keine Druckangaben. Gedruckt wird beim Notenspiegel nur die Verteilung, nie die
Einzelliste.

## Wo die Daten liegen und wie lange
- Notenspiegelwerte bleiben im Arbeitsspeicher, bis Sie sie leeren oder die Seite schließen.
  Sie werden nie in `localStorage`, `sessionStorage`, IndexedDB, Cookies oder der URL gespeichert.
- Mit **Als Datei speichern** erstellen Sie selbst eine JSON-Datei. Sie entscheiden über Ablage und
  Löschung. Speichern Sie Dateien mit Noten nur auf Schul-Infrastruktur oder einem genehmigten Gerät.
- Eigene Vorlagen und Einstellungen bleiben im Browser unter `curriculr-notenschluessel:templates`
  und `curriculr-notenschluessel:settings`, bis Sie sie löschen oder den Browser-Speicher leeren.
  Einstellungen umfassen die ausgewählte Vorlage, Maximalpunktzahl, Punktraster, Rundung und
  Darstellung. Das sind keine individuellen Ergebnisse oder Schülerdaten.
- **Notenspiegel leeren** löscht die aktuellen Notenspiegelwerte aus dem Arbeitsspeicher.
  **Lokale Daten vollständig löschen** entfernt Vorlagen und Einstellungen aus dem Browser.
  Bereits exportierte Dateien bleiben davon unberührt.

## Abruf der HTML-Datei
Beim Online-Aufruf liefert GitHub Pages die HTML-Datei aus. GitHub erfasst dabei die IP-Adresse für
Sicherheitszwecke. [Angaben zu GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection).

Nach dem Laden sendet die Anwendung keine weiteren Anfragen. Punkte, Noten und Druckangaben werden
bei der Nutzung nicht übertragen. Beim Öffnen der heruntergeladenen HTML-Datei entfällt der Online-Aufruf.

## Verantwortung der Schule

Prüfen Sie vor der Verarbeitung die schulischen Vorgaben. Für die Verarbeitung auf privaten Geräten
kann eine Genehmigung der Schulleitung erforderlich sein (VO-DV I § 2 Abs. 2). Die Anwendung prüft
nicht, wohin eine Datei gespeichert wird.
