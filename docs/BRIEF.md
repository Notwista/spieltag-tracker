# Projektbrief

spieltag-tracker ist eine private Web-App für Marc als Trainer. Auf dem iPhone soll er am Spielfeldrand mit wenigen Fingertipps ein Spiel erfassen, später verpasste Spiele nachtragen und die Saison auswerten. Der Quellcode liegt öffentlich auf GitHub. Beispiele und Tests verwenden erfundene Daten. Erfasste Spiele bleiben im jeweiligen Browser.

## Phase 1

- Eine Spielerstammliste pflegen, den Spieltagskader auswählen und ein Spiel anlegen.
- Die Spieluhr starten, pausieren und fortsetzen.
- Tore und Gegentore schnell erfassen. Torschütze und Vorlage bleiben optional.
- Torwartwechsel in derselben Ereignisfolge wie Tore erfassen und Gegentore dem zu diesem Zeitpunkt aktiven Torwart zuordnen.
- Den letzten Ereigniseintrag rückgängig machen, das Spiel abschließen und später unter derselben ID wieder öffnen.
- Laufende und pausierte Spiele nach einem Neuladen wiederherstellen und die Bildschirmsperre in Safari auf einem echten iPhone prüfen.

## Erste nutzbare Version und Ausbau

Zur ersten nutzbaren Version gehören außerdem Nacherfassung ohne Minutenangaben, die Spielhistorie mit Korrigieren und Löschen, Offline-Start, WhatsApp-Export und eine einfache Saisonauswertung. GitHub-Synchronisation folgt später mit einem privaten Daten-Repo. Mehrere schreibende Trainer, Spielplanimport, Halbzeiten und Feldspielerwechsel liegen außerhalb der ersten Version.

## Fachliche Regeln

- Live-Spiele und Nachträge nutzen dasselbe versionierte Format mit stabilen Spiel- und Spieler-IDs. Ein Ereignis pro Tor bestimmt den Spielstand. Fehlen bei einem Nachtrag Details, bleiben sie unbekannt.
- Live folgt die Torwartzuordnung der Ereignisreihenfolge. Beim Nachtragen wird der Torwart je Gegentor angegeben, soweit bekannt.
- Ein Zu-null-Spiel zählt für einen Torwart nur bei bestätigtem Einsatz über das ganze gegentorfreie Spiel. Die Spieldauer darf unbekannt sein.
- Für die Spielerübersicht gilt in Phase 1 die Mitgliedschaft im Spieltagskader als Arbeitsannahme für einen Einsatz.

## Technik und Daten

HTML, CSS und JavaScript mit nativen Modulen und `localStorage`, dem lokalen Browserspeicher. GitHub Pages soll die App-Dateien ausliefern. Für den Offline-Start folgen ein Service Worker, der App-Dateien für den Offline-Aufruf bereithält, und ein Web App Manifest mit Angaben zur Installation. Entwicklung auf hal-2026 unter `C:\Claude-Code\spieltag-tracker`, Praxistest auf dem iPhone. Oberfläche und README sind auf Deutsch, Codebezeichner auf Englisch.

Browserdaten können verloren gehen. Bis zur Synchronisation ist JSON-Export mit Wiederherstellung als Sicherung vorgeschlagen. Vor der Erfassung echter Spieldaten soll der dauerhafte Hostname feststehen, weil der Browserspeicher an die Webadresse gebunden ist. Das private Repo `Notwista/spieltag-tracker-data` wird bei Umsetzung der Synchronisation angelegt.
