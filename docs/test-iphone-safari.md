# Safari-Gerätetest für die Spieluhr

Akzeptanzkriterium 3 aus dem [Plan für Phase 1](plan-phase-1-live.md).

1. Auf hal-2026 in PowerShell `Set-Location 'C:\Claude-Code\spieltag-tracker'` und `npm start -- --lan` ausführen. In Safari auf dem iPhone die im Terminal gemeldete Adresse des Heimnetzadapters öffnen. Beide Geräte müssen im selben Heimnetz sein.
2. Ein Spiel mit Testdaten anlegen und die Spieluhr starten. Direkt vor dem Sperren die angezeigte Zeit ablesen. Mit einer zweiten Uhr die Zeit vom Sperren bis zum Ablesen nach dem Entsperren messen. Das Display ungefähr 30 Sekunden gesperrt lassen. Die Differenz der Spieluhr muss der unabhängig gemessenen Dauer auf zwei Sekunden genau entsprechen.
3. Die Spieluhr pausieren und die angezeigte Zeit notieren. Das Display wieder 30 Sekunden sperren. Nach dem Entsperren muss die Uhr exakt denselben Wert anzeigen.
4. Die iOS-Version, die verwendete Testadresse und die vier abgelesenen Zeiten festhalten. Für die laufende Uhr auch die unabhängig gemessene Zeitspanne notieren.

| iOS-Version | Testadresse | Laufend vorher/nachher | Gemessene Dauer | Pausiert vorher/nachher | Ergebnis |
| --- | --- | --- | --- | --- | --- |
| Nicht dokumentiert | Nicht dokumentiert | Uhr lief während der Sperre weiter. Anzeigewerte sind nicht dokumentiert. | Numerischer Zeitvergleich nicht dokumentiert | Uhr blieb während der Sperre stehen und ließ sich nach dem Entsperren fortsetzen. Anzeigewerte sind nicht dokumentiert. | Verhalten in beiden Uhrzuständen auf einem echten iPhone bestätigt. Die Abweichung zur unabhängigen Messung ist nicht belegt. |

Beim Anlegen eines weiteren Spielers blieb der bereits eingegebene Gegnername auf dem iPhone erhalten.

## Wiederholter Safari-Test

- **Gerät** iPhone 17 Pro Max mit laut Marc aktuellem iOS. Genaue iOS-Version und verwendete Testadresse wurden nicht erfasst.
- **Laufende Uhr** Nach rund einer Minute Laufzeit lag die Spieluhr nach Marcs Schätzung etwa 0,5 Sekunden voraus. Die Abweichung ist ein Schätzwert. Einzelne Anzeigewerte und ein unabhängiger numerischer Zeitvergleich wurden nicht erfasst.
- **Pausierte Uhr** Die Anzeige war vor und nach der Bildschirmsperre identisch. Die einzelnen Anzeigewerte wurden nicht erfasst.
- **Abnahme** Kriterium 3 ist von Marc manuell abgenommen.
