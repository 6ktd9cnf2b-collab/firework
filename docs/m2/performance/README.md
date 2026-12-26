# Finale mit 25 Blüten

## Wiederholen

Auf der Referenzmaschine in jedem Stand `npm ci`, `npx playwright install chromium` und `npm run bench -- finale` ausführen. Für das zweite Profil zusätzlich `npm run bench -- finale --balanced` starten. Die vollständigen Berichte enthalten die Commit-IDs der gemessenen Builds.

| Stand | Median | p95 | p99 | CPU p95 | GPU p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Hoch vorher](finale-before.json) | 4,7 | 7,4 | 8,6 | 1,5 | 4,188 |
| [Hoch nachher](finale-high.json) | 4,7 | 7,4 | 8,6 | 1,3 | 4,222 |
| [Ausgewogen](finale-balanced.json) | 4,2 | 5,4 | 6,2 | 1,1 | 2,507 |

Alle Zeiten in Millisekunden. Das Ziel für Hoch liegt bei höchstens 16,7 ms für p95 und 33,3 ms für p99. Gemessen wurde in Chromium mit Metal auf einem Apple M2 Pro und 16 GB gemeinsamem Speicher. Die Bildfläche bleibt in beiden Profilen bei nativen 1920 × 1080. Die Windows- und macOS-Tests auf GitHub prüfen den Offline-Build mit Software-Rendering.

Die [Testszene](../../../src/workload.js) startet alle sechs Sekunden 25 Raketen mit den zwölf echten Varianten und allen vier Größen. Sie nutzt den Startwert 1641 und dieselbe Kamerafahrt. Alle 25 Blüten überlappen sich. Beide Gebäude stehen am Kai, die Schadenssimulation ist für das reine Feuerwerksfinale abgeschaltet. Der Grafiktest läuft ohne Ton und ohne Platzhalter. Den Klang prüft ein [separater Stereotest](../audio/README.md). 15 Sekunden Aufwärmzeit und 60 Sekunden Messzeit je Lauf. Die Zeit pro Bild schließt die Wartezeit bis zur synchronen Pixelabfrage ein. CPU bezeichnet die verstrichene Zeit bis zur Übergabe der Grafikbefehle, GPU die WebGL-Timerabfragen. Beide Zeiten können sich überlappen. Das Messverfahren umfasst keine Latenz am Bildschirm.

## Was kostet die meiste Zeit?

Vor der Optimierung war die Phase der Öffnungen von 1,6 bis 3,6 Sekunden am teuersten. Hier lagen die Mediane bei 1,3 ms für die CPU und 3,654 ms für die GPU. Während des Aufstiegs waren es 1,0 und 1,38 ms, beim Ausglühen 0,9 und 2,237 ms. Bei der CPU lagen die Spiegelungsansicht mit 0,5 ms und die Hauptansicht mit 0,4 ms im Median vorn. Die [isolierten Vergleichsmessungen](../lighting/README.md) zeigten den größten zusätzlichen Aufwand für die Schattenkarte.

- Die sechs Tiefenbilder des stärksten Lichts lassen sich wiederverwenden, solange Position und Schattenwerfer gleich bleiben. Ein Ortswechsel, eine Gebäudebewegung, ein Reset oder die Rückkehr aus dem Profil ohne Schatten erzwingen eine Aktualisierung.
- Die GPU berechnet die Position der einzelnen Funken aus der Punktnummer und dem Startwert. Die Flugspuren verwenden vorberechnete Versätze. Der Farbwechsel erfordert keine neuen Farbobjekte je Bild.
- Bei vielen Öffnungen bleibt die Zahl der Hauptstrahlen in beiden Profilen identisch. Weniger Zwischenpunkte entlang des Schweifs reduzieren den Aufwand. Für die Aufstiegsspuren sind vorab bis zu 220 Punkte pro Rakete reserviert.

Bei gleicher Höchstzahl von 269.280 Feuerwerkspunkten im 25er-Test sank die CPU-Zeit für die Öffnungsphase im Median von 1,3 auf 1,1 ms und die Bildzeit dieser Phase von 6,8 auf 6,5 ms. Die beiden Bildzeit-Perzentile des gesamten Laufs blieben gleich. Die GPU-Zeit bei p95 stieg leicht von 4,188 auf 4,222 ms. Die Einzelmessungen erlauben keine Aussage über die statistische Signifikanz dieser kleinen Differenz.

## Grenzen im Spiel

| Gleichzeitige Darstellung | Hoch | Ausgewogen |
| --- | ---: | ---: |
| Feuerwerkspunkte inklusive Aufstiegsspuren | 300.000 | 150.000 |
| Punkte je Strahl, maximal | 96 | 48 |
| Dynamische Lichter zusätzlich zu fünf festen | 4 | 2 |
| Schattenwürfel (6 × 256 × 256 Pixel) | 1 | 0 |
| Rauchflächen | 18 | 8 |
| Kantenlänge der Spiegelungsansicht relativ zur Hauptansicht | 58 % | 38 % |

Die Bedienung erlaubt bis zu 40 aktive und vorgemerkte Raketen insgesamt. [Der Profiltest](../../../tests/quality.mjs) vergleicht Salven mit 25 und 40 Raketen mit und ohne Umschalten. Er prüft die Öffnungsticks, sechs Hauptformen, Positionen, Startwerte und den Zustand aller 43 Gebäudeteile. Die Obergrenzen gelten auch bei laufendem Profilwechsel. Die [Budgetprüfung](../../../tests/quality.test.js) deckt jede Anzahl von 1 bis 40 ab.

Beim Doppelorbit vergleicht der Test die gerenderten Pixel mit dem identischen Bild ohne Funken. Im Durchlauf auf dem M2 Pro blieben beim Wechsel Hoch → Ausgewogen → Hoch 2.631 → 2.485 → 2.631 deutlich hellere Pixel sichtbar. Eine ruhende Lichtquelle verursachte nach dem ersten Aufbau keine neuen Schattenaufrufe. Nach dem Profilwechsel zurück auf Hoch und bei bewegter Fassade wurde die Schattenkarte wieder gezeichnet.

| Hoch | Ausgewogen |
| --- | --- |
| ![Drei Blüten auf Hoch](../preview.jpg) | ![Gleiche Blüten nach dem Wechsel](balanced.jpg) |
