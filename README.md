# Spieltag-Tracker

Spielerstammliste und Spieltagskader pflegen und Spiele am Spielfeldrand erfassen. Spieluhr, Spielstand und Spielverlauf bleiben im lokalen Browserspeicher. Abgeschlossene Spiele lassen sich in der Spielübersicht wieder öffnen.

## Lokal starten und testen

Auf hal-2026 in PowerShell mit Node.js 24 ausführen.

```powershell
Set-Location 'C:\Claude-Code\spieltag-tracker'
npm ci
npx playwright install chromium
npm test
```

`npm start` startet den Server unter `http://127.0.0.1:4173/`. Für die Vorschau auf einem iPhone im selben Heimnetz `npm start -- --lan` verwenden und die im Terminal ausgegebene Heimnetzadresse in Safari öffnen. Der [Safari-Gerätetest](docs/test-iphone-safari.md) enthält die Prüfschritte.
