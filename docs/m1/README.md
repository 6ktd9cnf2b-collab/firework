# Erste spielbare Szene am Hafen

[Spielablauf als MP4](Firework.mp4) · [Testaufbau](../engine.md) · [GitHub-Issue #7](https://github.com/6ktd9cnf2b-collab/firework/issues/7)

## Leistung

Der aus einem frischen Klon gebaute Stand [b4db69f](https://github.com/6ktd9cnf2b-collab/firework/commit/b4db69f) lief im lokalen Chromium 153 mit WebGL 2 über ANGLE und Metal auf dem M2 Pro. Grafikprofil Hoch, 1920 × 1080, kein Bildratenlimit, jeweils 15 Sekunden Aufwärmzeit und 60 Sekunden Messzeit. Die Werte in Millisekunden enthalten das Warten auf die GPU. Der synchronisierte Abruf eines Pixels gibt keinen Aufschluss über die Verzögerung bis zur Ausgabe auf dem Monitor.

| Szenario und Rohdaten | Median | p95 | p99 | CPU-Median¹ | GPU-Median |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Einzelstart](single.json) | 3,1 | 4,6 | 5,4 | 0,2 | 0,88 |
| [25 Blüten](finale.json) | 4,8 | 6,6 | 7,7 | 0,5 | 1,75 |
| [25 Blüten und zwei Einstürze](collapse.json) | 4,9 | 6,6 | 7,7 | 0,7 | 1,81 |

¹ Verstrichene Zeit vom Beginn der Szenenaktualisierung bis zur Übergabe der Grafikbefehle. Die GPU-Zeit stammt aus WebGL-Timerabfragen. Der Speicherwert im JSON beschreibt ausschließlich den JavaScript-Heap.

Alle drei Szenarien unterschritten die Zielwerte von 16,7 ms bei p95 und 33,3 ms bei p99. Am teuersten war im dritten Test die Öffnung der Blüten einschließlich des Einsturzes. Ihr Median betrug 5,4 ms gegenüber 4,3 ms beim Aufstieg und 4,7 ms beim Ausglühen. Die Messung erfasste 25 aktive Blüten und zwei gleichzeitig einstürzende Lagerhäuser. Bis zu 36 Segmente waren in Bewegung.

**Grenzen der Messung** · Für das zweite Gebäude dient eine weitere Instanz von Pier 07 als Platzhalter. Beide Einstürze verwenden die echte Schadenslogik. In der Messung bleiben Ton und interaktive Steuerung aus. Ein festgelegter Kamerapfad wiederholt sich in jedem Test. Die Spitzenzahl der Partikel zählt die an die GPU übergebenen Punkte einschließlich zeitweise ausgeblendeter Spurpunkte. Auf Windows wurde die Funktion geprüft. Die Bildzeiten gelten nur für die beschriebene Mac-Hardware.

## Spielablauf und Reset

Der [14-Sekunden-Clip](Firework.mp4) zeigt einen automatisiert gespielten Durchlauf des eigenständigen Builds mit Spielton. Er beginnt mit der kleinen Goldweide. Danach löst eine große blaue Blüte auf Stufe „Gigantisch“ den gestaffelten Einsturz aus. Nach dem Reset folgen bei abgeschalteten Schäden eine Salve und eine weitere blaue Kugel. Die Aufnahme verwendet feste Simulationsschritte mit 30 Bildern pro Sekunde.

Im ersten automatisierten Durchlauf berührten die unteren Fassadenteile beim Kippen bereits den Boden und blieben fast aufrecht. Die korrigierte Simulation lässt sie weiterkippen, bis der Schwerpunkt tatsächlich sinkt. Bei schnellen Folgestarts übernimmt die Verfolgerkamera nach der ersten Öffnung das neue Ziel mit einem weichen Übergang.

Der Stand [61d4f61](https://github.com/6ktd9cnf2b-collab/firework/commit/61d4f61) bestand [Build und Starttests auf Windows und macOS](https://github.com/6ktd9cnf2b-collab/firework/actions/runs/51935833653) mit 15 Unit-Tests und fünf Browserprüfungen. Beide HTML-Dateien sind nach Normalisierung der Zeilenenden identisch.

Bei [zehn Durchläufen](reset.json) auf dem Mac blieben nach dem Reset weder Startaufträge noch aktive Effekte, Geräusche oder beschädigte Segmente zurück. Alle 18 Transformationsmatrizen und Kollisionsgrenzen stimmten mit dem Ausgangszustand überein. Die längste Zeit vom Klick bis zum fertig gerenderten Bild betrug **13,8 ms**. Die unmittelbar danach gestartete Salve öffnete jedes Mal fünf Blüten.

Das Kriterium „Erster Start, Variantenwechsel und sichtbarer Schaden innerhalb von 30 Sekunden ohne Einweisung“ erfordert eine Rückmeldung aus einem menschlichen Erstversuch. Der aktuelle Stand steht in [Issue #7](https://github.com/6ktd9cnf2b-collab/firework/issues/7).
