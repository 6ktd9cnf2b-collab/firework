# Physik bei zwei Einstürzen

25 Raketen, beide Gebäude, alle Folgereaktionen im echten Offline-Build. Für den CPU-Vergleich führt [tools/physics.mjs](../../../tools/physics.mjs) pro Zyklus 720 feste Schritte aus. Der Messbereich beginnt nach der Eingabe und endet nach sechs simulierten Sekunden. Er enthält Flug, Wind, Einschläge, bewegliche Teile und Kollisionen. Reset, Zeichnen und Tonausgabe liegen außerhalb. Sechs Aufwärmrunden und 20 Messungen pro Profil in Chromium auf dem Apple M2 Pro.

| Profil | [Vorher](physics-before.json) Median / p95 | [Nachher](physics-after.json) Median / p95 |
| --- | ---: | ---: |
| Hoch | 12,2 / 12,5 ms | 8,9 / 9,3 ms |
| Ausgewogen | 10,2 / 10,7 ms | 6,5 / 6,8 ms |

Die Zeiten gelten für einen vollständigen Zyklus. Für die Ausgangsmessung wurde der Build von 9f0051f mit demselben Messskript wie c4ae5e0 verwendet. Zum Wiederholen das Skript beim Wechsel zum Ausgangsstand beibehalten, dann `npm run build` und `node tools/physics.mjs` ausführen.

## Grenzen und gemessene Spitzen

| Größe | Hoch, Spitze / Grenze | Ausgewogen, Spitze / Grenze |
| --- | ---: | ---: |
| Bewegte Hauptteile und Objekte | 45 / 54 | 45 / 54 |
| Kollisionsprüfungen je Simulationsschritt | 1.103 / 2.592 | 1.103 / 2.592 |
| Gleichzeitige visuelle Fragmente einschließlich Trefferpartikeln | 1.028 / 1.544 | 514 / 772 |
| Splitter je Gebäudeteil bis 42 m | 24 / 24 | 12 / 12 |
| Splitter je Gebäudeteil über 42 m | 12 / 12 | 6 / 6 |

Die Hauptteile bestehen aus 43 Abschnitten und elf Objekten am Kai. Pro Körper sind ein Bodentest und höchstens 47 Objektprüfungen möglich. Bereits zerbrochene Ziele scheiden aus. Trefferabfragen der Raketen und Kamerabewegungen sind getrennt. Die Grenzen ergeben sich aus der Szenengröße und werden beim Laden geprüft. Es werden keine spielrelevanten Kontakte aus Lastgründen übersprungen.

Die Splitter der Gebäude haben zusammen 1.032 reservierte Plätze. Auf Ausgewogen sind bis zu 516 aktiv. Ein gemeinsamer Ringpuffer für zusätzliche Scherben, Funken und Staub hält 512 Plätze vor, auf Ausgewogen sind bis zu 256 aktiv. Die separaten Staubpunkte der Gebäude nutzen bis zu einen Punkt pro drei Splitter. Ruhende Hauptteile behalten ihre Kollisionsbox. Kleine Splitter werden ohne gegenseitige Kontakte und nach dem Aufsetzen ohne weitere Bewegung gezeichnet.

[Protokoll der Wiederholungen](physics-pools.json) mit `node tests/physics.mjs` erzeugen. Je Profil eine Aufwärmrunde, zehn weitere Einstürze mit Reset. Alle 42 Zustandswechsel und die endgültigen Boxen der Hauptteile stimmen zwischen beiden Profilen überein. Für die Halle sind 432 Splitterplätze und 252 statische Kollisionsboxen reserviert, für das Wohnhaus 600 und 325. Diese Zahlen blieben in allen Runden unverändert. Alle aktiven Zähler kehrten beim Reset zum Anfangswert zurück.
