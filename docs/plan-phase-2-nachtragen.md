# Phase 2: Spiele nachtragen und korrigieren

**Basis-Commit** `2534a86a571d2d09e263451a7e93e74b62e33ec8` auf `main`

**Status** abgenommen

## Umfang

Abgeschlossene Spiele nachtragen, in der Spielhistorie öffnen, korrigieren und nach Bestätigung löschen. Für jedes abgeschlossene Spiel steht ein kopierbarer WhatsApp-Text bereit. Die Spielanlage speichert weiter lokal im Browser. Offline-Start, Saisonstatistik und Synchronisation folgen in späteren Phasen.

## Umsetzung

1. In der Spielübersicht „Spiel nachtragen“ ergänzen. Das Formular verlangt Datum, Gegner, Saison, Heim/Auswärts/Neutral und das Ergebnis aus Sicht der eigenen Mannschaft. Die eigenen Tore stehen immer links. Spieldauer und einzelne Torminuten, Kader, Torschütze, Vorlage und Torwart bleiben optional. Leere Angaben werden als unbekannt gespeichert. Eine ausdrücklich eingegebene Minute `0` bleibt als Spielbeginn erhalten.
2. Zu jeder Torzahl genau so viele Torzeilen anbieten. Jede eigene Zeile kann Torschütze und Vorlage unabhängig aufnehmen, jede Gegentorzeile einen Torwart. Eine Zeile ohne Details zählt als Tor. Sinkt die Torzahl eines bereits gespeicherten Spiels, wählt Marc jedes entfallende Ereignis ausdrücklich aus, auch Tore ohne Detailangaben. Beim Abbrechen bleibt der gespeicherte Spielverlauf vollständig erhalten. Ein vollständig leerer Überhang bei einem neuen Nachtrag kann direkt entfallen. Die Spiellogik weist widersprüchliche Eingaben auch dann zurück, wenn sie die Formularprüfung umgehen.
3. Die Detailansicht abgeschlossener Spiele um „Korrigieren“, „Löschen“ und „Text kopieren“ ergänzen. Für Korrekturen die gespeicherten Angaben unter der bestehenden Spiel-ID laden. Änderungen erst nach erfolgreichem Speichern anzeigen. Abbrechen verwirft den temporären Formularstand. Löschen fragt mit Datum, Gegner und Ergebnis nach Bestätigung und entfernt genau die gewählte Spiel-ID. Nach erfolgreichem Löschen öffnet sich die Übersicht.
4. Für abgeschlossene Live-Spiele die vorhandenen Tore und Torwartwechsel mit ihrer gespeicherten Reihenfolge in den Editor übernehmen. Die unten beschriebenen Korrekturregeln für Stand und Torwartzuordnung anwenden. Die Detailansicht zeigt „Unbekannt“ für Ereignisse ohne Zeitangabe und kennzeichnet ausdrücklich eingetragene Torwartzuordnungen.
5. Den WhatsApp-Text aus dem gespeicherten Spiel erzeugen und vor dem Kopieren anzeigen. Der vorgeschlagene Standardtext enthält Gegner, Ergebnis mit eigener Mannschaft links, Datum und Spielort, zum Beispiel `Wir 4:2 SV Beispielhausen` und `17.10.2026 · Auswärts`. Optional ergänzt Marc bekannte Torschützen und Vorlagengeber mit der Anzahl ihrer Tore beziehungsweise Vorlagen. Eine teilweise bekannte Verteilung sagt ausdrücklich, wie viele eigene Tore ohne bekannten Torschützen geblieben sind. „Text kopieren“ schreibt beim Antippen Klartext in die Zwischenablage. Falls Safari oder ein anderer Browser den Zugriff verweigert, zeigt die App denselben Text in einem markierbaren Feld mit Kopierhinweis. Das ist auch für die lokale Vorschau per HTTP im Heimnetz vorgesehen. [Safari und Zugriff auf die Zwischenablage](https://webkit.org/blog/10855/async-clipboard-api/)
6. Die bestehende Schnittstelle zum Browserspeicher weiterverwenden. Nachtrag, Korrektur und Löschen speichern jeweils den vollständigen neuen Zustand in einem Schreibvorgang. Bei einem Schreibfehler bleibt der letzte gespeicherte Stand gültig. Eingaben zur Korrektur oder zum Nachtrag bleiben für einen erneuten Versuch sichtbar. Die neuen Modell- und Browsertests ergänzen die Tests von Phase 1.

## Gemeinsames Datenmodell

- Das vorhandene JSON-Format mit `schemaVersion: 1`, dem Speicherschlüssel `spieltag-tracker` und stabilen Spiel- und Spieler-IDs bleibt die Grundlage. Ein Nachtrag erhält eine neue `id`, `source: "manual"`, `status: "finished"` und `pendingGoalId: null`. Korrekturen behalten `id`, `source` und `status`. Der Endstand ergibt sich in allen Fällen aus genau einem `goal`-Ereignis je Tor. Das Ergebnisfeld der Maske dient zur Eingabe, der gespeicherte Spielstand wird aus den Ereignissen berechnet.
- Bei unbekannter Dauer gilt `clock: null`. Bei bekannter Dauer steht der Wert in `clock.elapsedMs` mit `runningSince: null`. Eine unbekannte Minute eines Ereignisses bleibt `elapsedMs: null`. Bei Nachträgen mit unbekanntem Ablauf ordnet `sequence` die Eingabe. Daraus entstehen keine Spielfeldzeitpunkte oder Torwartzuordnungen.
- Der Kader behält die drei Zustände `complete`, `partial` und `unknown`. Personenangaben referenzieren bekannte Spieler-IDs. Ein bekannter Torschütze, Vorlagengeber oder Torwart macht einen unbekannten Kader nicht automatisch vollständig. Bestehende Namensstände im Kader bleiben bei Korrekturen erhalten, solange der jeweilige Kadereintrag unverändert bleibt.
- Beispiel 4:2: Vier eigene `goal`-Ereignisse zählen für uns. Bei drei eingetragenen Torschützen hat das vierte `scorerId: null`; eine bekannte Vorlage bleibt dennoch speicherbar. Zwei weitere `goal`-Ereignisse zählen für den Gegner. Bei nur einem zugeordneten Gegentor hat das andere `concedingGoalkeeperId: null`. Eine fünfte eigene oder dritte gegnerische Torzuordnung kann der neue Stand erst aufnehmen, wenn die betreffende Torzahl erhöht wurde.
- Beispiel 0:0: Zwei bestätigte Torwarteinsätze stehen getrennt in `goalkeeperAppearances`. War für beide ein Teileinsatz bekannt, gilt für beide `coverage: "partOfMatch"`; ist der Umfang unbekannt, gilt `coverage: "unknown"`. `startElapsedMs` und `endElapsedMs` sind jeweils `null`, wenn die Angaben fehlen. Die Reihenfolge der beiden Datensätze ist keine Reihenfolge der Einsätze. Keiner erhält ein Zu-null-Spiel ohne bestätigten Einsatz über die gesamte Spieldauer. Bei einem Gegentor mit unbekanntem Torwart bleibt die Zuordnung auch dann `null`, wenn beide Torwarte bekannt sind.

### Ergebnis eines Live-Spiels korrigieren

- Bei der Korrektur eines bestehenden Tors bleiben dessen Ereignis-ID, `sequence` und `elapsedMs` erhalten. Namen lassen sich direkt am gewählten Ereignis ergänzen oder ändern. Soll das Ergebnis von 1:2 auf 2:1 korrigiert werden, markiert Marc eines der vorhandenen Gegentore zum Entfernen und ergänzt ein eigenes Tor. Das verbleibende Gegentor, das ursprüngliche eigene Tor und der Torwartwechsel behalten ihre Ereignis-IDs, gespeicherten Zeiten und Reihenfolge. Die gespeicherte Endzeit bleibt bei einer reinen Ergebniskorrektur erhalten.
- Ein zusätzliches Live-Tor ohne bekannte Position im Spielverlauf erhält eine neue Ereignis-ID, die nächste freie `sequence`, `elapsedMs: null` und `positionUnknown: true`. Bestehende Ereignisse werden nicht neu nummeriert. Die Eingabereihenfolge sorgt nur für eine stabile Darstellung. Bei einem so ergänzten Gegentor bleibt die Zuordnung auch nach Entfernen einer manuellen Zuordnung und nach dem Neuladen unbekannt.

### Torwartzuordnung eines Live-Spiels korrigieren

- Bei vorhandenen Live-Gegentoren ohne eigenes Feld `concedingGoalkeeperId` gilt weiter der aus Anfangstorwart und `goalkeeperChange` ermittelte Torwart. Maßgeblich ist `sequence`, auch wenn ein Tor und ein Wechsel dieselbe angezeigte Zeit oder exakt dieselben Millisekunden haben. Eine Änderung am Starttorwart oder an der Person eines bestehenden Wechsels berechnet die betroffenen Standardzuordnungen neu. Zeiten und Positionen der Wechsel bleiben erhalten.
- Ein einzelnes Live-Gegentor kann manuell einem Torwart zugeordnet oder ausdrücklich als unbekannt markiert werden. Eine Spieler-ID in `concedingGoalkeeperId` gilt nur für dieses Gegentor, ein dort gespeichertes `null` steht für ausdrücklich unbekannt. Für Tore mit bekannter Position im Spielverlauf reaktiviert „Aus Spielverlauf ableiten“ die automatische Zuordnung. Für Tore ohne bekannte Position entfernt „Zuordnung entfernen“ eine manuelle Angabe und lässt den Torwart unbekannt. Beide Aktionen entfernen das Feld. Frühere Live-Datensätze behalten ihre bisherige Ableitung aus der Ereignisfolge.
- Bestätigte Einsätze bleiben eigene Angaben. Ein kompletter Einsatz und eine ausdrücklich bekannte Zuordnung zu einem anderen Torwart dürfen sich nicht widersprechen. Ändert eine Korrektur den Starttorwart oder einen Wechsel so, dass die Bestätigung über die gesamte Spielzeit nicht mehr passt, muss Marc die betroffene Bestätigung vor dem Speichern korrigieren oder entfernen. Die App überträgt sie nicht automatisch auf eine andere Person.

## Akzeptanzkriterien

| Nr. | Prüfergebnis | Nachweis |
| --- | --- | --- |
| 1 | Datum, Gegner, Saison, Spielort und beide Torzahlen sind Pflichtfelder. Ein 0:0 mit leeren optionalen Feldern wird genau einmal unter einer neuen ID gespeichert. Nach Neuladen erscheinen dieselben Angaben in Übersicht und Detailansicht. Dauer, Kader und weitere Angaben bleiben unbekannt, soweit nichts eingetragen wurde. Ungültige Pflichtfelder und negative oder nicht ganzzahlige Torzahlen werden abgewiesen. | Browser- und Modelltest. |
| 2 | Der Beispieldatensatz 4:2 enthält vier eigene und zwei gegnerische Torereignisse. Drei bekannte Torschützen lassen den vierten Torschützen unbekannt. Eine Vorlage ohne bekannten Torschützen bleibt erhalten. Bei einem bekannten Torwart für ein Gegentor bleibt das zweite unbekannt. Nach Neuladen stimmen Ergebnis, Ereignis-IDs und Zuordnungen. | Browser- und Modelltest. |
| 3 | Bei 4:2 werden eine fünfte eigene und dritte gegnerische Zuordnung abgefangen. Sinkt die Torzahl eines gespeicherten Spiels, wird jedes entfallende Tor ausdrücklich ausgewählt, auch wenn seine Details unbekannt sind. Abbrechen bewahrt alle gespeicherten Ereignisse. Gültige Zeilen gehen beim Wiederholen der Eingabe nicht verloren. | Browsertest für beide Seiten und Modelltest mit widersprüchlicher Eingabe. |
| 4 | Ein 0:0 mit teilweise bekanntem Kader und zwei bestätigten Torwarten ohne Zeitangaben behält nach Neuladen beide Einsätze unter derselben Spiel-ID. Beide Start- und Endwerte bleiben `null`, beide bekannten Teileinsätze bleiben erhalten und keiner zählt als Zu-null-Spiel. Ein separater Nachtrag speichert eine ausdrücklich erfasste Minute `0` als Spielbeginn. | Browser- und Modelltest. |
| 5 | Ein nachgetragenes Spiel lässt sich in der Übersicht öffnen und korrigieren. Geänderte Stammdaten und Ereignisangaben sind nach Neuladen vollständig vorhanden. Die Spiel-ID bleibt gleich und die Übersicht enthält genau einen Eintrag für sie. Abbrechen und ein erzwungener Schreibfehler erhalten die gespeicherte Fassung. | Browsertest mit Vergleich des gespeicherten Zustands vor und nach den Aktionen. |
| 6 | Das Live-Beispiel wechselt von 1:2 auf 2:1. Die gewählte Gegentor-ID entfällt. Alle stehen gebliebenen Live-Ereignisse behalten ID, Zeit und `sequence`, der Torwartwechsel behält seine Position, die Endzeit bleibt gleich. Das ergänzte Tor hat neue ID und Sequenz sowie unbekannte Zeit. Nach Neuladen stimmen Ergebnis, Daten und ursprüngliche Spiel-ID. | Browser- und Modelltest mit gespeichertem Spiel aus Phase 1. |
| 7 | Zwei Live-Gegentore bei gleicher Anzeige oder gleichen Millisekunden werden weiterhin anhand des Wechsels zugeordnet. Eine Einzelkorrektur betrifft genau das gewählte Gegentor und ist als ausdrücklich eingetragen sichtbar. „Unbekannt“ und „Aus Spielverlauf ableiten“ bleiben für Tore mit bekannter Position auch nach Neuladen unterscheidbar. Einem zusätzlich erfassten Gegentor ohne bekannte Position kann ein Torwart manuell zugewiesen werden. Nach Entfernen dieser Zuordnung bleibt er auch nach Neuladen unbekannt, unabhängig von der Eingabereihenfolge. Die Änderung an einem bestehenden Wechsel berechnet abgeleitete Zuordnungen neu. Widersprüche zu bestätigten vollständigen Einsätzen werden vor dem Speichern angezeigt. | Modelltests für Reihenfolge, Ableitung und Konsistenz sowie Browsertest für die Korrektur und das Neuladen. |
| 8 | Abbrechen im Löschdialog lässt das Spiel bestehen. Nach Bestätigung verschwindet genau dessen ID aus dem Speicher und aus der Übersicht, auch nach erneutem Laden. Ein anderes Spiel mit denselben sichtbaren Angaben bleibt erhalten. Bei einem erzwungenen Schreibfehler bleibt auch das gewählte Spiel erhalten. | Browsertest mit zwei ansonsten identischen Spielen und erzwungenem Speicherfehler. |
| 9 | Die WhatsApp-Kurzfassung enthält standardmäßig Spiel und Ergebnis ohne Spielernamen. Eigene Tore bleiben auch auswärts links. Bekannte Torschützen und Vorlagengeber können in der Vorschau zugeschaltet werden, ebenso erscheint dann die Zahl der Tore ohne bekannten Torschützen. Der kopierte oder manuell markierbare Text entspricht jeweils exakt der Vorschau. Der Heimnetzablauf wird in Safari auf einem echten iPhone mit einem unveröffentlichten Textentwurf geprüft. | Modelltest für Textvarianten, Browsertest für beide Kopierwege und kurzer iPhone-Test. |
| 10 | Alle automatisierten Modell- und Browsertests aus Phase 1 bestehen weiterhin. Die neuen Tests decken Nachtrag, Korrektur, Löschen, Kopieren und die Speicherung nach Neuladen ab. | Vollständiger Lauf mit `npm test`. |

## Nachweise aus der Review-Nacharbeit

- Die lokale Vorschau liefert ausschließlich ausdrücklich freigegebene App-Dateien. Der Server-Test bindet an `127.0.0.1`. Er prüft die Auslieferung von HTML, CSS und JavaScript sowie die Sperre einer synthetischen Namensdatei und weiterer Testdateien. Bereits gespeicherte Spieler bleiben im Browser erhalten.
- Zu Kriterium 9 prüft ein verzögerter Kopiervorgang, dass die Namensoption während des Kopierens gesperrt bleibt. Ein anschließender Vorschauwechsel entfernt die alte Erfolgsmeldung. Nach dem Wechsel über die Spielübersicht wartet die neu geöffnete Detailansicht auf den Abschluss des vorherigen Kopiervorgangs.
- **Manueller Nachweis zu Kriterium 9** Marc bestätigte am 09.12.2026 den Test mit einem synthetischen Spiel in Safari auf einem echten iPhone. Die Kurzfassung ohne Spielernamen und die Fassung mit Tordetails stimmten nach dem Einfügen in einen ungesendeten WhatsApp-Entwurf jeweils exakt mit der angezeigten Vorschau überein. Kriterium 9 ist manuell abgenommen.
- Zu Kriterium 3 prüft der Browser, dass eine ungültige Minute bei einem verbleibenden Tor das Speichern blockiert und nach ausdrücklicher Auswahl zum Entfernen dieses Tors aus der Prüfung fällt.

## Testbefehl

Auf hal-2026 in PowerShell im Projektordner ausführen. Die Browsertests starten ihre Testinstanz selbst.

```powershell
Set-Location 'C:\Claude-Code\spieltag-tracker'
npm ci
npx playwright install chromium
npm test
```

Für den iPhone-Test `npm start -- --lan` ausführen und die ausgegebene Heimnetzadresse in Safari öffnen. Mit einem synthetischen abgeschlossenen Spiel den Text kopieren und in einen Textentwurf einfügen. Abnahme erfolgt anhand des eingefügten Textes.

## Freigegebene Entscheidungen

Marc hat beide Empfehlungen freigegeben.

### Torwartkorrektur bei einzelnen Live-Gegentoren

**Frage** Soll ein falsch zugeordnetes Live-Gegentor unabhängig von der aufgezeichneten Torwartfolge korrigierbar sein?

**Optionen**

- Einzelnes Gegentor korrigieren und die aufgezeichnete Torwartfolge bei Bedarf separat berichtigen. Das erlaubt bekannte Einzelkorrekturen auch bei lückenhaftem Verlauf. Die Detailansicht muss zeigen, welche Zuordnung aus dem Verlauf stammt und welche ausdrücklich eingetragen wurde.
- Nur Anfangstorwart und Wechsel korrigieren. Die Anzeige folgt einer einzigen Torwartfolge. Für eine Einzelkorrektur muss der tatsächliche Verlauf hinreichend bekannt sein.

**Empfehlung** Einzelkorrektur zulassen. So kann eine bekannte Zuordnung erhalten bleiben, auch wenn zu diesem Abschnitt keine sicheren Wechselangaben vorliegen.

**Umkehrbarkeit** Leicht je Tor über „Aus Spielverlauf ableiten“. Eine spätere Entfernung der Funktion müsste die bereits erfassten Einzelkorrekturen als Daten berücksichtigen.

### Namensangaben im WhatsApp-Text

**Frage** Sollen Torschützen und Vorlagengeber standardmäßig im kopierten Text stehen?

**Optionen**

- Standardmäßig nur Spiel und Ergebnis zeigen. Namen erscheinen nach ausdrücklicher Auswahl in der Vorschau. Das hält die Kurzfassung für verschiedene WhatsApp-Gruppen verwendbar und kostet bei Bedarf einen zusätzlichen Tipp.
- Bekannte Torschützen und Vorlagen automatisch aufnehmen. Das spart bei üblichen Mannschaftsberichten einen Tipp. Vor dem Kopieren entscheidet Marc anhand der Vorschau, ob die Namen für den Empfängerkreis passen.

**Empfehlung** Kurzfassung als Standard und Tordetails zuschaltbar. Damit kann Marc denselben Export für ein schnelles Ergebnis oder einen Mannschaftsbericht verwenden.

**Umkehrbarkeit** Leicht. Die Voreinstellung verändert nur den erzeugten Text, die gespeicherten Spiele bleiben gleich.
