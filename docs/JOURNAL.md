# Journal

## 2026-12-09: Phase 2 abgenommen

**Entscheidungen**

- Marc hat Phase 2 abgenommen. Grundlage sind der Basis-Commit `2534a86` und der [abgenommene Plan für Phase 2](plan-phase-2-nachtragen.md).
- Abgeschlossene Spiele lassen sich nachtragen, korrigieren und nach Bestätigung löschen. Korrekturen behalten die Spiel-ID. Unveränderte Live-Ereignisse behalten ihre IDs, Zeiten und Reihenfolge.
- Einzelne Gegentore lassen sich einem Torwart zuordnen oder ausdrücklich als unbekannt markieren. Bei bekannter Position im Spielverlauf lässt sich die automatische Zuordnung wieder aktivieren.
- Die WhatsApp-Kurzfassung enthält standardmäßig keine Spielernamen. Torschützen und Vorlagengeber können in der Vorschau zugeschaltet werden.
- Der Vorschau-Server liefert nur ausdrücklich freigegebene App-Dateien. Die Kopiermeldung gilt für die beim Kopieren angezeigte Fassung. Eine ungültige Minute blockiert nur das Speichern eines verbleibenden Tors. Ein ausdrücklich zum Entfernen gewähltes Tor fällt aus dieser Prüfung.
- Im abschließenden unabhängigen Lauf von `npm test` bestanden 15 Modelltests, 1 Server-Test und 27 Chromium-Tests.
- Kriterium 9 ist manuell abgenommen. In Safari auf einem echten iPhone stimmten die Kurzfassung und die Fassung mit Tordetails für ein synthetisches Spiel nach dem Einfügen in einen ungesendeten WhatsApp-Entwurf exakt mit der jeweiligen Vorschau überein. [Manueller Nachweis](plan-phase-2-nachtragen.md#nachweise-aus-der-review-nacharbeit)

**Verworfene Alternativen**

- Die lokale Spielerliste per HTTP ausliefern. Die Datei wäre für andere Geräte im Heimnetz abrufbar.

**Offene Punkte**

- Commit und Push des gesamten abgenommenen Phase-2-Stands einschließlich Journal warten auf Marcs Freigabe.

**Nächster Schritt**

- Nach Freigabe den Phase-2-Stand einschließlich Journal committen und pushen.

**Commits**

- `2534a86` 2026-12-04 Phase 1 der Live-Erfassung abschließen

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
