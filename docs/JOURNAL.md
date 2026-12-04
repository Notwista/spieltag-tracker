# Journal

## 2026-12-04: Phase 1 abgenommen

**Entscheidungen**

- Marc hat die lokale Live-Erfassung abgenommen. Grundlage sind der Basis-Commit `934f3a9` und der [Plan für Phase 1](plan-phase-1-live.md).
- Die Spielanlage behält beim Anlegen eines weiteren Spielers Gegner, Datum, Saison, Spielort, Kader und Starttorwart. Beim Pausieren bleiben Torschütze und Vorlage in der offenen Auswahl erhalten. Die Übersicht abgeschlossener Spiele zeigt Heim, Auswärts oder Neutral.
- `npm test` war nach der Umsetzung und beim unabhängigen Review erfolgreich. Beide Läufe bestanden mit je 9 Modelltests und 11 Chromium-Tests.
- Kriterium 3 wurde auf einem iPhone 17 Pro Max manuell abgenommen. Nach rund einer Minute lag die laufende Spieluhr geschätzt 0,5 Sekunden voraus. Die Anzeige der pausierten Uhr blieb vor und nach der Bildschirmsperre identisch. Genaue iOS-Version, Testadresse und einzelne Anzeigewerte wurden nicht erfasst. [Safari-Prüfprotokoll](test-iphone-safari.md)

**Verworfene Alternativen**

- keine

**Offene Punkte**

- Commit und Push des lokalen Arbeitsstands warten auf Marcs Freigabe.

**Nächster Schritt**

- Nach Freigabe den abgenommenen Stand einschließlich Journal committen und pushen.

**Commits**

- `934f3a9` 2026-12-04 Projektgrundlage für den Spieltagtracker anlegen
