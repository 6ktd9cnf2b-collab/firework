# Finale am Kai

[Spielaufnahme aus Bodennähe und Übersicht mit Stereo-Ton](Finale.mp4) · [Windows- und macOS-Tests](https://github.com/6ktd9cnf2b-collab/firework/actions/runs/51944253957) · [Spielbuild a8e77a5](https://github.com/6ktd9cnf2b-collab/firework/commit/a8e77a5)

| Auf Wasserhöhe | Übersicht |
| --- | --- |
| ![Die Halle gibt nach](preview.jpg) | ![Beide Einstürze im Finale](finale/overview.jpg) |

**G** startet die gleiche 25er-Sequenz wie im Test. Mit **R** lässt sich vor der Wiederholung der ursprüngliche Zustand einschließlich des Zufallsstartwerts wiederherstellen. Mit **X** schaltet man die Schäden aus. Die Kamerasteuerung bleibt während des Finales aktiv.

## Leistung bei nativen 1920 × 1080 auf Hoch

Apple M2 Pro, 16 GiB gemeinsamer Speicher, Chromium und Metal. Jeder Lauf startet einen eigenen Browser und umfasst 15 Sekunden Aufwärmzeit und 60 Sekunden Messzeit mit derselben Kamerafahrt und dem Startwert 1641. Die Referenzwerte gelten für diese Maschine. Auf Windows und macOS läuft zusätzlich ein Funktionstest mit Software-Rendering.

| Lauf und Rohdaten | Bilder | Median | p95 | p99 | CPU p95 | GPU p95 | JS-Heap max. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Einzelstart](finale/single.json) | 13463 | 3,7 | 7,8 | 10,1 | 0,9 | 4,668 | 43,9 |
| [25 Blüten ohne Schäden](finale/finale.json) | 12142 | 4,5 | 7,3 | 8,5 | 1,6 | 4,089 | 62,3 |
| [Einstürze 1](finale/collapse-1.json) | 11797 | 4,6 | 7,9 | 9,4 | 2,2 | 4,373 | 69,4 |
| [Einstürze 2](finale/collapse-2.json) | 11842 | 4,5 | 7,9 | 9,2 | 2,2 | 4,235 | 75,4 |
| [Einstürze 3](finale/collapse-3.json) | 11811 | 4,6 | 7,7 | 8,9 | 2,2 | 4,139 | 74,6 |

Zeiten in Millisekunden, Heap in MiB. Die Grenzwerte für die Bildzeit betragen 16,7 ms bei p95 und 33,3 ms bei p99. Die Bildzeit umfasst die synchrone Rückgabe eines Pixels durch die GPU. CPU bezeichnet die verstrichene Zeit bis zum Absenden der Befehle, GPU die WebGL-Zeitmessung. Beide Arbeiten können sich überlappen. Das Verfahren erfasst weder die Displaylatenz noch den gesamten Speicherverbrauch von Browser und GPU.

Im Vergleich zum gleich großen Finale ohne Schäden betrug der zusätzliche Zeitbedarf bei p95 zwischen 0,4 und 0,6 ms. Der einzelne Start war im Median am günstigsten. Beim Öffnen hatte er einzelne längere Bildzeiten. Deshalb lag sein p99 sogar höher als beim Finale.

### Zeitliche Überlappung

Alle sechs Sekunden beginnt ein Durchlauf. Die Messung erfasst dieselben zwei Gebäude und interaktiven Objekte wie das Spiel. Es sind keine Testattrappen im Einsatz. Das Protokoll enthält pro Durchgang den ersten und letzten gemeinsamen Zeitpunkt in Sekunden, die Bildzahl und einen vollständigen Zählerstand unter `overlap`. Insgesamt zeigten in den drei Läufen 1293, 1297 und 1305 Bilder gleichzeitig alle 25 geöffneten Blüten und beide laufenden Einstürze bei aktivem Web Audio, belegten Stimmen, Rauch und ausgelösten Reaktionen.

Der Zähler schließt die erste Öffnungsphase von 80 ms und das späte Ausglühen aus. Als unabhängige Kontrolle blendet der [Bildtest](finale/visible.json) nach 2,5 Sekunden die Punkte jeder Blüte einzeln aus. Licht, Glühsäume, Rauch und die Spiegelung bleiben unverändert. Selbst bei der kleinsten Differenz wurden 1439 Pixel in mindestens einem Farbkanal um mehr als acht Stufen dunkler.

### Bedienung, Kollisionen und Reset

Der [Wiederholungstest](finale/finale-reset.json) nutzt dieselbe 1080p-Szene für eine Aufwärmrunde und zehn Durchläufe. Bei 25 Blüten und zwei Einstürzen bewegt der Test die Kamera mit W und dreht sie per Maus. Er vergleicht 42 Ereignisse, die ruhenden Kollisionsflächen und beide Ruinen. Vor dem Reset startet eine zusätzliche Salve mit vier noch ausstehenden Raketen. Die längste gemessene Zeit bis zum wiederhergestellten Bild betrug 5,6 ms. Die aktiven Zähler kehrten auf null zurück. Die Größen der Speicherpools und die Zahl der registrierten Geometrien und Texturen blieben stabil.

## Reproduktion

Nach `npm ci` und `npx playwright install chromium` startet `npm run m3` die fünf Messungen und beide Kontrolltests. Die Dateien landen in `reports/`. Der separate Befehl `node tools/finale-clip.mjs` benötigt FFmpeg und erzeugt die Aufnahme mit festen Schritten bei 30 Bildern pro Sekunde und den synthetischen Klängen des Spiels.

[Gebäude und Bruchflächen](stages/README.md) · [Kettenreaktionen und Ton](reactions/README.md) · [Physik und Speichergrenzen](physics/README.md)
