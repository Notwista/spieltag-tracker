# Phase 1: Lokale Live-Erfassung

**Basis-Commit** `934f3a9cfe23401fde1f684d0fa0b512a7e9d5f0`

**Status** abgenommen

## Umfang

Auf dem iPhone eine Spielerstammliste pflegen, ein Spiel mit Saison, Heim/Auswärts/Neutral und Spieltagskader anlegen, die Spieluhr bedienen, Tore und Torwartwechsel erfassen, den letzten Ereigniseintrag zurücknehmen und das Spiel abschließen. Das Spiel kann ohne bekannten Starttorwart beginnen. Beim Laden zeigt die App ein offenes Spiel oder eine Liste abgeschlossener Spiele zum lesenden Wiederöffnen. Erfassung und Speicherung laufen im Browser.

Die Eingabemaske für Nachträge ist einer späteren Phase vorbehalten. Korrektur und Löschen in der Spielhistorie, Offline-Start, WhatsApp-Export und Saisonauswertung folgen ebenfalls innerhalb der ersten nutzbaren Version. Die drei Beispieldatensätze zeigen das gemeinsame Format. Halbzeiten und Feldspielerwechsel sind nicht Teil des Ablaufs.

## Umsetzung

1. Statische Seite mit HTML, CSS und nativen JavaScript-Modulen anlegen. `npm start` liefert die App-Dateien als lokale Vorschau auf hal-2026 aus. Für den iPhone-Test stellt der Startbefehl eine ausdrückliche Option für den Zugriff im Heimnetz bereit. Der Standard bindet nur an den eigenen Rechner.
2. Spielerdaten, Spielanlage und Speicheradapter umsetzen. Bei der Anlage Saison und Heim/Auswärts/Neutral angeben, den Kader zusammenstellen und bei Bedarf den Starttorwart aus dem Kader wählen. Eine neue Spiel-ID entsteht beim Anlegen und bleibt beim Abschluss erhalten. Der Kader speichert Spieler-IDs und Namensstand zum Spieltag. Die Stammliste erlaubt Anlegen, Umbenennen und Archivieren. Archivierte Spieler bleiben in alten Kadern erhalten. An einem offenen Spiel wird in einem Browser-Tab gearbeitet.
3. Spieluhr mit gespeichertem Startzeitpunkt und kumulierter Spielzeit umsetzen. Läuft die Uhr, gilt `elapsedMs + max(0, now - runningSince)`. Bei Pause wird der aktuelle Wert in `elapsedMs` übernommen und `runningSince` geleert. Der Anzeige-Takt zeichnet die Uhr nur neu. Beim Laden, bei der Rückkehr zur Seite und beim Erfassen eines Ereignisses wird der Zeitwert neu berechnet. Spielbeginn, Pause und Fortsetzen werden jeweils sofort gespeichert. Ereignisse können nach dem Start auch bei pausierter Uhr erfasst werden.
4. Schnelle Aktionen für „Tor für uns“, „Gegentor“ und „Torwart wechseln“ bauen. Ein Tipp auf „Tor für uns“ speichert Tor und Verweis auf die offene Personenauswahl zusammen, bevor diese angezeigt wird. Nach einem Neuladen kann die Auswahl wieder geöffnet oder mit unbekannten Angaben geschlossen werden. Ein bereits gespeichertes Tor wird beim Ergänzen von Torschütze oder Vorlage unter derselben Ereignis-ID aktualisiert.
5. Spielstand und aktiven Torwart aus den gespeicherten Ereignissen berechnen. Ist der Starttorwart unbekannt, bleiben die bis zur ersten Torwartwahl erfassten Gegentore dauerhaft ohne Zuordnung. Die erste Wahl und jeder spätere Wechsel gelten ab ihrem Ereignis für nachfolgende Gegentore. Rückgängig entfernt das letzte Ereignis nach Erfassungsreihenfolge und berechnet beide Anzeigen erneut. Eine optionale Personenzuordnung gehört zum selben Tor und bildet keinen eigenen Rückgängig-Schritt.
6. Beim Abschluss die vorhandene Spiel-ID in einem einzigen Schreibvorgang von offen auf `finished` umstellen, die Spielzeit festhalten und eine offene Personenauswahl mit den bereits gespeicherten Angaben schließen. Erst nach erfolgreichem Speichern wird der Abschluss in der Oberfläche sichtbar. Bei einem Schreibfehler bleibt das offene Spiel mit seinem vollständigen letzten gespeicherten Zustand zur Wiederholung verfügbar.
7. Spielanlage, Stammliste und Live-Bedienung mobil prüfen. Die automatisierten Tests decken Spiellogik, Browserabläufe und Speicherfehler ab. Auf dem iPhone kommt der Sperrbildschirmtest hinzu.

## Gemeinsames JSON-Datenmodell

- `schemaVersion` versioniert die gesamte Sammlung. `players` enthält die Stammliste mit stabilen Spieler-IDs. `matches` enthält sowohl Live-Spiele als auch Nachträge. Kader, Torschütze, Vorlage und Torwart referenzieren Spieler-IDs. `nameAtMatch` hält die damalige Anzeige auch bei einer späteren Namensänderung fest. Die Kaderzugehörigkeit ist die Arbeitsannahme für die spätere Spielerübersicht.
- Jedes Spiel speichert seine Saison in `seasonId`, zum Beispiel `2026-27`. `venue` speichert die Einordnung aus Sicht der eigenen Mannschaft als `home` (Heim), `away` (Auswärts) oder `neutral` (Neutral).
- Jedes Tor hat genau ein `goal`-Ereignis. `side` zählt es für die eigene Mannschaft (`own`) oder den Gegner (`opponent`). Ein Nachtrag mit ausschließlich bekanntem Endstand erfasst die entsprechende Zahl von Torereignissen mit unbekannten Details. Der Spielstand ergibt sich auch dann ausschließlich aus den Torereignissen.
- `sequence` ordnet Ereignisse eines Spiels eindeutig. Live entspricht sie der Erfassungsreihenfolge und hat Vorrang vor `elapsedMs` und der angezeigten Spielzeit. `nextSequence` bleibt auch bei Rückgängig fortlaufend. Beim Nachtrag bildet die Reihenfolge die Eingabe ab, wenn der tatsächliche Verlauf unbekannt ist. `null` ist unbekannt. `0` ist die bekannte Spielzeit beim Start. Aus der Reihenfolge eines Nachtrags werden keine Minuten und keine Torwartzuordnungen abgeleitet.
- Bei Live-Gegentoren liefert die Ereignisfolge die Torwartzuordnung. `initialGoalkeeperId: null` erlaubt den Start ohne bekannten Torwart. Die erste Wahl wird wie ein Wechsel als `goalkeeperChange` erfasst. Gegentore davor behalten ihre unbekannte Zuordnung. Beim Nachtrag enthält `concedingGoalkeeperId` die ausdrücklich bekannte Zuordnung oder `null`.
- `squad.completeness` unterscheidet `complete` (alle Kaderplätze bekannt), `partial` (ein Teil ist bekannt) und `unknown` (der Kader als Ganzes ist unbekannt). `squad.members` enthält bei `complete` die vollständige Liste, bei `partial` die bekannten Mitglieder und bei `unknown` eine leere Liste. Wer in einer Teil- oder Leerliste fehlt, hat einen unbekannten Kaderstatus. Ein bestätigter Torwarteinsatz wird unabhängig von der Vollständigkeit des Kaders gespeichert.
- `goalkeeperAppearances` enthält die bestätigten Torwarteinsätze als einzelne Einträge mit `playerId`. `coverage` beschreibt den bekannten Umfang als `fullMatch`, `partOfMatch` oder `unknown`. `startElapsedMs` und `endElapsedMs` sind jeweils `null`, wenn der Zeitpunkt unbekannt ist. Beim Live-Abschluss kann der Einsatz über das ganze Spiel bestätigt werden, wenn der Starttorwart bekannt war und durchgehend im Tor blieb. Bei einem Nachtrag lassen sich ganze und teilweise Einsätze auch ohne Zeitangaben bestätigen. Das spätere Zu-null-Kriterium verlangt null Gegentorereignisse und einen bestätigten Einsatz mit `coverage: "fullMatch"`. Die Reihenfolge der Einsatzliste gibt bei unbekannten Zeiten keine zeitliche Abfolge vor.
- `pendingGoalId: null` bedeutet, dass gerade keine Personenauswahl wiederaufzunehmen ist. Live beginnt ein Spiel als `ready`. Mit dem ersten Start wechselt es zu `active`. Bei `active` unterscheidet `clock.runningSince` zwischen laufend (Zeitpunkt als Unix-Zeit in Millisekunden) und pausiert (`null`). Bei `finished` hält `clock.elapsedMs` die erfasste Endzeit fest. Bei Nachträgen ohne bekannte Dauer steht `clock: null`.
- Ein App-Speicherschlüssel `spieltag-tracker` hält die Spielerstammliste und alle Spiele als ein JSON-Dokument. Jede Aktion speichert den neuen Gesamtzustand in einem Schreibvorgang. Erst nach Erfolg zeigt die App die neue Fassung an. Bei einem Speicherfehler bleibt der letzte lesbare Zustand bestehen und die App meldet den Fehler. Synthetische IDs in diesem Beispiel dienen der Lesbarkeit.

### Beispiele mit einem Live-Spiel und zwei Nachträgen

Das Live-Spiel steht 1:2. Beide Gegentore fallen laut Anzeige bei `05:00`, eines vor und eines nach dem Torwartwechsel. Das eigene Tor bleibt mit unbekanntem Torschützen und unbekannter Vorlage erhalten. Beim 1:0-Nachtrag sind Kader, Spielzeit und Torangaben unbekannt. Torwart Mikas Einsatz über das ganze Spiel ist bestätigt. Damit zählt das Spiel für ihn als Zu-null-Spiel.

Beim 0:0-Nachtrag ist der Kader teilweise bekannt. Mika und Noa haben jeweils bestätigt einen Teil des Spiels im Tor gestanden. Die Einsatzzeiten sind unbekannt. Für beide zählt der Torwarteinsatz. Ein Zu-null-Spiel wird keinem von beiden zugerechnet, weil keiner das ganze Spiel im Tor stand.

```json
{
  "schemaVersion": 1,
  "players": [
    { "id": "p-mika", "name": "Mika", "archived": false },
    { "id": "p-noa", "name": "Noa", "archived": false },
    { "id": "p-sam", "name": "Sam", "archived": false }
  ],
  "matches": [
    {
      "id": "m-live",
      "source": "live",
      "status": "finished",
      "date": "2026-10-10",
      "opponent": "FC Musterwiese",
      "seasonId": "2026-27",
      "venue": "home",
      "squad": {
        "completeness": "complete",
        "members": [
          { "playerId": "p-mika", "nameAtMatch": "Mika" },
          { "playerId": "p-noa", "nameAtMatch": "Noa" },
          { "playerId": "p-sam", "nameAtMatch": "Sam" }
        ]
      },
      "clock": { "elapsedMs": 1200000, "runningSince": null },
      "initialGoalkeeperId": "p-mika",
      "goalkeeperAppearances": [],
      "pendingGoalId": null,
      "nextSequence": 5,
      "events": [
        { "id": "e-1", "sequence": 1, "type": "goal", "side": "opponent", "elapsedMs": 300100 },
        { "id": "e-2", "sequence": 2, "type": "goalkeeperChange", "goalkeeperId": "p-noa", "elapsedMs": 300300 },
        { "id": "e-3", "sequence": 3, "type": "goal", "side": "opponent", "elapsedMs": 300500 },
        { "id": "e-4", "sequence": 4, "type": "goal", "side": "own", "elapsedMs": 425000, "scorerId": null, "assistId": null }
      ]
    },
    {
      "id": "m-manual",
      "source": "manual",
      "status": "finished",
      "date": "2026-10-17",
      "opponent": "SV Beispielhausen",
      "seasonId": "2026-27",
      "venue": "away",
      "squad": { "completeness": "unknown", "members": [] },
      "clock": null,
      "initialGoalkeeperId": null,
      "goalkeeperAppearances": [
        { "playerId": "p-mika", "coverage": "fullMatch", "startElapsedMs": null, "endElapsedMs": null }
      ],
      "pendingGoalId": null,
      "nextSequence": 2,
      "events": [
        { "id": "e-5", "sequence": 1, "type": "goal", "side": "own", "elapsedMs": null, "scorerId": null, "assistId": null }
      ]
    },
    {
      "id": "m-manual-draw",
      "source": "manual",
      "status": "finished",
      "date": "2026-10-24",
      "opponent": "TSV Probedorf",
      "seasonId": "2026-27",
      "venue": "neutral",
      "squad": {
        "completeness": "partial",
        "members": [
          { "playerId": "p-mika", "nameAtMatch": "Mika" },
          { "playerId": "p-noa", "nameAtMatch": "Noa" }
        ]
      },
      "clock": null,
      "initialGoalkeeperId": null,
      "goalkeeperAppearances": [
        { "playerId": "p-mika", "coverage": "partOfMatch", "startElapsedMs": null, "endElapsedMs": null },
        { "playerId": "p-noa", "coverage": "partOfMatch", "startElapsedMs": null, "endElapsedMs": null }
      ],
      "pendingGoalId": null,
      "nextSequence": 1,
      "events": []
    }
  ]
}
```

## Vorgeschlagene Ordnerstruktur

```text
docs/       Projektbrief, Architektur, Plan und iPhone-Prüfprotokoll
web/        index.html und styles.css
web/js/     app.js, match.js und storage.js
tests/      Spiellogik, Speicherfehler und Browsertests
tools/      Lokaler Webserver
```

`match.js` enthält die Spiellogik mit übergebener Testzeit. `storage.js` ist die Schnittstelle zum Browserspeicher. `app.js` verbindet beide mit der Oberfläche. Ein Testwerkzeug steuert einen echten Desktop-Browser für die Reload-Tests. Die App selbst braucht keine Bibliotheken.

## Akzeptanzkriterien und Nachweis

| Nr. | Prüfbares Ergebnis | Nachweis |
| --- | --- | --- |
| 1 | Drei Spieler anlegen, zwei in den Spieltagskader aufnehmen und einen davon als ersten Torwart setzen. In der Live-Auswahl erscheinen die beiden Kaderspieler. Nach Neuladen bleiben Saison-ID, Heim/Auswärts/Neutral, Kader und Anfangstorwart gespeichert. Umbenennen und Archivieren verändern die IDs und den Namensstand eines gespeicherten Kaders nicht. | Browsertest mit den drei Werten für Heim/Auswärts/Neutral und Modelltest. |
| 2 | Bei Start um 12:00:00 und Neuladen um 12:00:17 steht dieselbe Spiel-ID auf `00:17`, die Uhr läuft weiter. Bei Pause um 12:00:20 und Neuladen um 12:00:35 bleibt sie auf `00:20`. Nach Fortsetzen um 12:00:40 steht sie um 12:00:45 auf `00:25`. | Browsertest mit kontrollierter Uhr. |
| 3 | Auf einem echten iPhone in Safari läuft die Spieluhr bei 30 Sekunden Bildschirmsperre weiter, solange das Spiel läuft. Nach dem Entsperren stimmt sie innerhalb von zwei Sekunden mit der unabhängig gemessenen Zeit überein. Im pausierten Zustand bleibt sie bei erneuter 30-Sekunden-Sperre exakt stehen. | Gerätetest. iOS-Version, Testadresse sowie Werte vor und nach beiden Sperren im Prüfprotokoll erfassen. Die Testadresse vor dem Sperren einmal in Safari öffnen. |
| 4 | Nach einem Tipp auf „Tor für uns“ steigt der Spielstand sofort. Ein Neuladen in der geöffneten Personenauswahl zeigt weiterhin genau ein Tor mit derselben Ereignis-ID und ermöglicht die Wiederaufnahme. Torschütze und Vorlage lassen sich jeweils unabhängig auswählen oder unbekannt lassen. Nach erneutem Neuladen bleiben die gewählten oder unbekannten Angaben erhalten. | Browsertest mit den Varianten beide unbekannt, nur Torschütze bekannt und nur Vorlage bekannt. |
| 5 | Gegentor, Torwartwahl oder Torwartwechsel und Gegentor bei derselben angezeigten Zeit `05:00` ergeben 0:2. Bei bekanntem Starttorwart gehört ihm das erste Gegentor. Ein Spielstart ohne bekannten Starttorwart ist möglich. In dieser Variante bleibt das erste Gegentor auch nach der ersten Torwartwahl ohne Zuordnung. In beiden Varianten gehört das zweite Gegentor dem dann aktiven Torwart. | Browsertest für den Start ohne Torwart und Modelltests mit gleichen und mit unterschiedlichen Millisekundenwerten innerhalb derselben Anzeigesekunde. |
| 6 | In der Folge aus Kriterium 5 ergibt das erste Rückgängig 0:1 mit dem zuletzt gewählten Torwart. Das zweite Rückgängig lässt es bei 0:1 und setzt den aktiven Torwart auf den Anfangszustand zurück. Beim dritten steht es 0:0. Nach einem Neuladen stimmen die Anzeigen weiterhin. Rückgängig bei offener Auswahl entfernt das Tor samt Auswahlverweis. | Modelltest und Browsertest. |
| 7 | Nach erfolgreichem Abschluss und mehreren Neuladungen gibt es genau ein abgeschlossenes Spiel mit unveränderter ID und keinen offenen Entwurf. Das abgeschlossene Spiel lässt sich lesend öffnen und enthält Endzeit, Spielstand, Kader, Tore und Torwartwechsel. Schlägt das Speichern des Abschlusses fehl, meldet die App den Fehler. Der vollständige offene Zustand samt ID, Uhrzustand, Kader, Ereignissen und etwaiger offener Personenauswahl bleibt auch nach Neuladen verfügbar. Nach Behebung des Fehlers erzeugt ein erneuter Abschluss genau einen abgeschlossenen Eintrag mit derselben ID und hinterlässt keinen offenen Entwurf. Ein weiteres Spiel erhält eine neue ID. | Browsertest für normalen Abschluss und Browsertest mit gezielt erzwungenem Schreibfehler beim Abschluss, Vergleich des gespeicherten Zustands vor und nach dem Fehler, Neuladen und erneutem Abschluss. |
| 8 | Alle drei JSON-Beispielspiele lassen sich im selben Format lesen. Die Spielstände lauten 1:2, 1:0 und 0:0. Die Kaderzustände werden als vollständig, unbekannt und teilweise bekannt erkannt. Ein zusätzlicher Nachtrag mit Gegentoren kennt die Torwartzuordnung nur für ausdrücklich zugeordnete Tore. Beim 1:0 ist das Zu-null-Kriterium mit bestätigtem Einsatz über das ganze Spiel trotz unbekannter Spieldauer erfüllt und ohne diese Bestätigung unerfüllt. | Modelltest mit synthetischen Testdaten. Die Saisonauswertung verwendet diese Regel später. |
| 9 | Schlägt das Speichern eines Tors fehl, zeigt die App den Fehler. Spielstand und offener Auswahlverweis bleiben auf dem zuletzt erfolgreich gespeicherten Stand. Beim Wiederholen nach Behebung des Fehlers entsteht genau ein Tor. | Browsertest mit erzwungenem Speicherfehler. |
| 10 | Der 0:0-Nachtrag mit teilweise bekanntem Kader liefert genau zwei bestätigte Torwarteinsätze für Mika und Noa. Beide Einsätze gelten für einen Teil des Spiels, bei beiden bleiben Anfang und Ende unbekannt. Für Mika und Noa ist das Zu-null-Kriterium jeweils unerfüllt. | Modelltest liest das 0:0-Beispiel, prüft beide Spieler-IDs, beide Umfänge und alle vier Zeitwerte und wertet die Zu-null-Regel für beide Spieler aus. |

### Testbefehl

Nach Installation der Entwicklungsabhängigkeiten und des Testbrowsers auf hal-2026 im Repo ausführen. Die Browsertests starten ihre Testinstanz selbst.

```powershell
npm test
```

Der Befehl deckt die automatisierten Nachweise ab. Kriterium 3 braucht zusätzlich Safari auf einem echten iPhone.

## Offene Entscheidung vor dem Praxiseinsatz

**Frage** Welche Webadresse soll für die ersten echten Spiele dauerhaft gelten?

**Optionen**

- GitHub-Pages-Standardadresse dauerhaft nutzen. Der Start ist ohne eigene Domain möglich. Ein späterer Wechsel braucht einen Datentransfer.
- Vorab einen eigenen Hostnamen für GitHub Pages einrichten. Die Adresse kann bei einem späteren Hostingwechsel bestehen bleiben. Einrichtung und Pflege der Domain kommen hinzu.

**Empfehlung** Phase 1 mit Testdaten im Heimnetz abnehmen und vor dem ersten echten Spiel den dauerhaften Hostnamen festlegen. Falls eine eigene Domain bereits vorgesehen ist, diese vor dem Praxiseinsatz anbinden.

**Umkehrbarkeit** Vor echten Spielen leicht. Ein späterer Wechsel von Hostname, Protokoll oder Port braucht Export und Wiederherstellung, weil diese drei Angaben den Browserspeicher voneinander trennen.
