# Architektur

## Zweck

Spielverläufe der eigenen Mannschaft am iPhone erfassen und im Browser wieder öffnen. Stand der Projektgrundlage. Die folgenden Bausteine sind für Phase 1 vorgesehen.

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
- Geplanter Start auf hal-2026 mit `npm start`. Für den iPhone-Test soll der Webserver im Heimnetz erreichbar sein.
- Geplante automatisierte Prüfung mit `npm test`. Die Bildschirmsperre wird zusätzlich auf einem echten iPhone geprüft.
- Quellcode unter `Notwista/spieltag-tracker`. Auslieferung der statischen App ist über GitHub Pages vorgesehen. Die Projektgrundlage enthält noch keine auslieferbare App. Offline-Start folgt innerhalb der ersten nutzbaren Version.
