# Release-Checkliste

Vor jedem Release die Haken zurücksetzen und neu prüfen.
„(selbst)“ prüft ein Mensch am Gerät.

- [ ] `npm run lint` ohne Meldungen
- [ ] `npm test` grün
- [ ] `npm audit --audit-level=high` ohne Funde
- [ ] `npm run build` erfolgreich
- [ ] Kontrastprüfung der Familienfarben (`check-contrast.mjs` aus curriculr-design)
- [ ] PDF in Edge: Transparenzbogen und Spickzettel
- [ ] `CHANGELOG.md` enthält den Abschnitt zur Version
- [ ] Version in `package.json` passt
- [ ] (selbst) Drucken als PDF in Safari
- [ ] (selbst) Hell- und Dunkelmodus ansehen
- [ ] CI auf `main` grün (erst nach dem Hochladen möglich)

## Ablauf
1. `[Unreleased]` in `CHANGELOG.md` zu `## [X.Y.Z] – JJJJ-MM-TT` machen.
2. `npm version X.Y.Z --no-git-tag-version` setzt die Version.
3. Commit `chore: release vX.Y.Z`.
4. Nach ausdrücklicher Freigabe: Tag `vX.Y.Z` setzen und hochladen. `release.yml` erstellt das Release.

## Browserabnahme am 15.12.2026

Geprüft in Chromium über den lokalen Vite-Server:

- R1 bei 120 Punkten, R3 bei 12 Punkten und R4 bei 45 Punkten: Rundung aufrunden,
  kaufmännisch und mit Raster 0,5.
- Punktwert `142,5`, leere Eingabe und EF-Abzug von `3+` auf `4+`.
- Import einer Vorlage mit HTML im Namen: Text bleibt wörtlich, kein Element wird eingefügt.
  Import einer Vorlage mit `__proto__`: Fehlermeldung.
- Notenspiegeldatei mit sechs Beispielwerten geladen: Verteilung 2/0/1/0/1/2.
  Browser-Speicher enthält dabei keine Noten; `sessionStorage`, IndexedDB und Cookies bleiben leer.
- Beschädigte Browserdaten: Standardwerte, keine Konsolenfehler. 10.000 Punkte bei Raster 0,1
  lassen sich berechnen; der Spickzettel warnt bei mehr als 400 Zeilen.
- Reiter per Pfeiltaste bedienbar, Tastaturfokus sichtbar, bei 390 px kein horizontaler Überlauf.
- Dunkelmodus sowie Druck-CSS im simulierten Druckmedium: helle Druckfläche, sichtbare Fußzeile
  und Tabellenzeilen mit `break-inside: avoid` sowie `page-break-inside: avoid`. Transparenzbogen
  und Spickzettel wurden als Druckansichten aufgebaut; der Spickzettel enthält 46 Zeilen in zwei Spalten.
- Build enthält CSP, genau einen `unsafe-inline`-Treffer für Styles und keine externen `src`- oder
  `href`-Ressourcen.

Damals offen waren der Aufruf über `file://`, der native Druckdialog und die Kontrastprüfung.

## Abnahme für das Federmäppchen

- Die HTML-Datei öffnet sich über `file://` in Chromium und WebKit.
- Der Aufruf und der Rückweg über das Federmäppchen wurden in Edge und WebKit bei 1440 und 390 Pixeln geprüft.
- Edge erzeugt für beide Druckansichten A4-PDFs. Die Prüfung umfasst die Druckinhalte und das Seitenformat.
- Das Kontrastskript aus `curriculr-design` meldet für die Familienfarben keine Abweichungen.
- Native Druckdialoge in Safari und Firefox bleiben Teil der Freigabeprüfung für ein getaggtes Release.
