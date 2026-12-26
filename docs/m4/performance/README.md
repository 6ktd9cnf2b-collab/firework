# Abnahme auf dem Apple M2 Pro

[Spielbuild 8a829f6](https://github.com/6ktd9cnf2b-collab/firework/commit/8a829f6) · [Funktionstest und Installation](../README.md) · [Sichtprüfung](../views/README.md)

## 18 Messungen bei 1920 × 1080

Apple M2 Pro mit 12 CPU-Kernen und 16 GiB gemeinsamem Speicher unter macOS 27.3. Chromium 153.0.8010.12, ANGLE Metal, Node.js 26.15.1. Die sechs Kombinationen liefen dreimal nacheinander in frischen Browsern, jeweils mit demselben Kamerapfad, Startwert 1641, Ton, Reflexionen, 15 Sekunden Aufwärmzeit und 60 Sekunden Messzeit. Die zeitgleich in einem zweiten Browser laufende Dauerprüfung belegt ebenfalls CPU und GPU. Der frühere Messstand hatte diese zusätzliche Last nicht. Die Differenzen erlauben deshalb keine isolierte Aussage über die Kosten der neuen Funktionen.

Jede gemessene Bildzeit umfasst einen synchronen Pixelabruf nach dem Zeichnen. Zahlen in Millisekunden. p95 und p99 sind die Obergrenzen für 95 bzw. 99 Prozent der beobachteten Bilder. Die Grenze auf Hoch liegt bei 16,7 und 33,3 ms. CPU bezeichnet die Zeit bis zur Übergabe der Grafikbefehle. Die GPU-Zeit stammt aus der WebGL-Zeitmessung. Beide Arbeiten können sich überlappen.

| Szene | Profil | Lauf | Bilder | Median | p95 | p99 | CPU p95 | GPU p95 | Heap-Spitze in MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Einzelstart | Hoch | [1](single-high-1.json) | 11520 | 4,3 | 9,1 | 12,4 | 1 | 5,272 | 44,6 |
| Einzelstart | Hoch | [2](single-high-2.json) | 11435 | 4,3 | 9,1 | 12,4 | 1 | 5,3 | 45,6 |
| Einzelstart | Hoch | [3](single-high-3.json) | 11501 | 4,2 | 9,3 | 14,6 | 1 | 5,331 | 46,37 |
| Einzelstart | Ausgewogen | [1](single-balanced-1.json) | 13212 | 4,1 | 6,8 | 10,6 | 0,8 | 3,084 | 44,73 |
| Einzelstart | Ausgewogen | [2](single-balanced-2.json) | 13195 | 4,1 | 6,8 | 10,1 | 0,8 | 3,086 | 44,78 |
| Einzelstart | Ausgewogen | [3](single-balanced-3.json) | 13218 | 4 | 6,8 | 11,7 | 0,8 | 3,116 | 47,6 |
| 25 Blüten | Hoch | [1](finale-high-1.json) | 10313 | 5,2 | 9,1 | 14,6 | 1,6 | 5,232 | 57,8 |
| 25 Blüten | Hoch | [2](finale-high-2.json) | 10405 | 5,2 | 9 | 13,8 | 1,6 | 5,169 | 64,55 |
| 25 Blüten | Hoch | [3](finale-high-3.json) | 10356 | 5,2 | 9 | 15,5 | 1,6 | 5,271 | 57,43 |
| 25 Blüten | Ausgewogen | [1](finale-balanced-1.json) | 12320 | 4,6 | 6,8 | 11 | 1,3 | 3,119 | 73,2 |
| 25 Blüten | Ausgewogen | [2](finale-balanced-2.json) | 12348 | 4,6 | 6,7 | 11,7 | 1,3 | 3,043 | 69,48 |
| 25 Blüten | Ausgewogen | [3](finale-balanced-3.json) | 12270 | 4,6 | 6,7 | 12,6 | 1,3 | 3,02 | 65,14 |
| Zwei Einstürze | Hoch | [1](collapse-high-1.json) | 10009 | 5,3 | 9,6 | 15,2 | 2,4 | 5,569 | 74,48 |
| Zwei Einstürze | Hoch | [2](collapse-high-2.json) | 10257 | 5,1 | 9,2 | 15,6 | 2,3 | 5,309 | 74,41 |
| Zwei Einstürze | Hoch | [3](collapse-high-3.json) | 10226 | 5,1 | 9,3 | 15,8 | 2,3 | 5,266 | 70,55 |
| Zwei Einstürze | Ausgewogen | [1](collapse-balanced-1.json) | 12246 | 4,6 | 6,9 | 10,6 | 1,6 | 3,207 | 74,36 |
| Zwei Einstürze | Ausgewogen | [2](collapse-balanced-2.json) | 12273 | 4,6 | 6,8 | 12,4 | 1,6 | 3,024 | 75,2 |
| Zwei Einstürze | Ausgewogen | [3](collapse-balanced-3.json) | 12292 | 4,6 | 6,7 | 12,8 | 1,6 | 3,023 | 74,74 |

Die 18 Läufe umfassen 209.396 Bilder. Alle neun Läufe auf Hoch erfüllten beide Grenzen. Der jeweils höchste Wert betrug **9,6 ms bei p95 und 15,8 ms bei p99**. Die drei Einsturzläufe auf Hoch zeigten in 1138, 1145 und 1178 Bildern gleichzeitig 25 Blüten und zwei einstürzende Gebäude mit Rauch, aktiven Stimmen und Reaktionen. Auch die neun Läufe auf Ausgewogen blieben innerhalb der Zielwerte.

## Vergleich mit früheren Messungen

Die Tabelle nutzt den Median der drei jeweiligen Perzentile. Der [Messstand von M3](../../m3/README.md) enthält einen Einzelstart, ein reines Finale und drei Einsturzläufe auf Hoch. Für Ausgewogen liegt nur ein älterer [Vergleich zum reinen Finale aus M2](../../m2/performance/finale-balanced.json) vor. Fehlende Vergleichswerte werden nicht geschätzt.

| Szene und Profil | p95 vorher | p95 jetzt | Differenz | p99 vorher | p99 jetzt | Differenz |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Einzelstart · Hoch | 7,8 | 9,1 | +1,3 | 10,1 | 12,4 | +2,3 |
| 25 Blüten · Hoch | 7,3 | 9 | +1,7 | 8,5 | 14,6 | +6,1 |
| 25 Blüten · Ausgewogen | 5,4 | 6,7 | +1,3 | 6,2 | 11,7 | +5,5 |
| Zwei Einstürze · Hoch | 7,9 | 9,3 | +1,4 | 9,2 | 15,6 | +6,4 |

Der Median des p95 lag auf Hoch je nach Szene 1,3 bis 1,7 ms über M3. Die größte Verschlechterung bei p99 trat bei den beiden Einstürzen auf. Auch die 25 Blüten auf Ausgewogen kosteten bei p95 jetzt 1,3 ms mehr als beim früheren M2-Vergleich. Die zusätzliche Last der parallelen Langzeitprüfung und die seitdem geänderte Simulation sind bei der Interpretation zu berücksichtigen.

## Dauerprüfung

In **30 Minuten und 18 Sekunden** durchlief eine durchgehend geöffnete Seite 47 vollständige Zyklen mit 26.396 gemessenen Bildern. Jeder Zyklus lud die gespeicherte Show mit 38 Starts in einen leeren Editor, spielte sie ab und wechselte zum freien Finale mit zwei Einstürzen, zur Zeitlupe, zur normalen Wiederholung und zum Neustart. Danach folgte ein Reset mit Prüfung des intakten Gebäudezustands, inaktiven Effekte und leeren Tonquellen. Die gespeicherten Showdaten stimmten in jeder Runde und nach erneutem Laden der Seite mit der Ausgangsdatei überein. Kein Absturz und kein verlorener WebGL-Kontext.

**Stabile Bestände nach dem Reset.** In jedem Zyklus blieben 272 Szenenobjekte, 131 Geometrien, 16 Texturen, 50 Shaderprogramme und 436 DOM-Elemente. Der JavaScript-Heap nach Speicherbereinigung lag zwischen 8,67 und 9,02 MiB. Nach zwei Aufwärmzyklen änderte sich der Median der fünf letzten gegenüber den fünf ersten Werten um 0,12 MiB. Die vom Browser während des Tests gemeldete Heap-Spitze betrug 31,5 MiB. Das ist keine Messung des Gesamtspeichers der Grafikkarte oder des Browsers.

Für diesen separaten Stabilitätstest lief der Renderer bei 800 × 450 auf Hoch mit mindestens 58 ms Wartezeit zwischen Bildern. Die Simulation folgte der real verstrichenen Zeit. Während des ersten und letzten Abschnitts liefen zusätzlich Funktionstests im Browser. Der Median der 47 p95-Bildzeiten einschließlich Pixelabruf betrug 22,4 ms. Die Intervalle einschließlich Wartezeit stehen unter `intervalMs`. Dieser Lauf dient der Speicher- und Zustandsprüfung. Für die Leistungsgrenzen gelten ausschließlich die 18 Messungen oben.

![Zeitverlauf von Bildzeiten und Speicher](verlauf.svg)

[Alle Zyklen als JSON](soak.json) · [Dauertest](../../../tools/soak.mjs) · [Messreihe](../../../tools/m4.mjs)

## Wiederholen

In einem sauberen Checkout nach `npm ci` und `npx playwright install chromium` den Befehl `npm run soak` ausführen. Für dieselbe parallele Last auf dem Referenzrechner in einem zweiten Terminal circa eine Minute später `npm run m4` starten. Ein abgebrochener Leistungstest kann mit `npm run m4 -- --resume` auf demselben Commit fortgesetzt werden. Die Berichte landen in `reports/m4/`. Die Funktionstests im CI verwenden Software-Rendering und liefern keine GPU-Referenzwerte für Windows.
