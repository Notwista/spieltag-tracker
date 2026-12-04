# Architektur

## Zweck

Spielverläufe der eigenen Mannschaft am iPhone erfassen und im Browser wieder öffnen.

## Bausteine und Datenfluss

- **Weboberfläche** mit HTML, CSS und nativen JavaScript-Modulen für Spielerstammliste, Spieltagskader, Spielanlage, Spieluhr, Tore, Torwartwechsel und abgeschlossene Spiele.
- **Spiellogik** für verstrichene Spielzeit, Ereignisreihenfolge, Spielstand und Zuordnung der Gegentore.
- **Browserspeicher** für Spielerstammliste und Spiele im gemeinsamen, versionierten JSON-Format. `localStorage` speichert diese Daten pro Browser und Webadresse.

```mermaid
flowchart LR
    Marc[Bedienung am iPhone] --> UI[Weboberfläche]
    UI --> Logic[Spiellogik]
    Logic --> Storage[(Lokaler Browserspeicher)]
    Storage --> Logic
    Logic --> UI
```

## Betrieb

- Entwicklung auf hal-2026. Weboberfläche und Spiellogik laufen im Browser, beim Gerätetest in Safari auf dem iPhone. Ein lokaler Webserver liefert nur die App-Dateien aus.
- Auf hal-2026 startet `npm start` die lokale Vorschau. `npm start -- --lan` stellt dieselbe Vorschau im Heimnetz bereit. Der Server liefert ausschließlich Dateien aus `web/` aus.
- `npm test` führt Modelltests mit Node.js und Browserabläufe mit Playwright in Chromium aus. Die Bildschirmsperre wird zusätzlich auf einem echten iPhone geprüft.
- Quellcode unter `Notwista/spieltag-tracker`. Die Vorschau läuft aktuell auf hal-2026. Auslieferung über GitHub Pages und Offline-Start folgen innerhalb der ersten nutzbaren Version.
