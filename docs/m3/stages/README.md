# Zwei Gebäude am Kai

[Beide Einstürze in Bodennähe](hall-ground.mp4) · [Übersicht](hall-overview.mp4)

Der Sternenwind trifft Pier 07, dann öffnet sich der Doppelorbit vor dem Wohnhaus. In der Lagerhalle knickt das Dach abwechselnd nach beiden Seiten ein. Die Wandfelder folgen abschnittsweise. Beim Wohnhaus lösen sich die Fassaden mit ihren Balkonen, danach kippen die Geschosse zeitversetzt.

| Zustand | Verhalten beim nächsten Treffer |
| --- | --- |
| Intakt | Die nächste erreichbare Fläche nimmt den Treffer auf. |
| Lokal beschädigt | Die Bruchlinien bleiben. Wiederholte kleine Effekte auf dieselbe Stelle erzeugen keine zweite Schadensfläche. |
| Teilweise eingestürzt | Die stehenden Abschnitte bleiben einzeln treffbar. Fehlende Stützen lassen auch die darüberliegenden Abschnitte fallen. |
| Ruine | Hauptteile ruhen am Boden. Das Fundament und die aufgebrochenen Räume bleiben sichtbar. Mit R wird alles wiederhergestellt. |

Die Simulation arbeitet mit 120 Schritten pro Sekunde, festen Startwerten und unterschiedlichen Bewegungsabläufen je Gebäudetyp. Sie modelliert den Einsturz für das Spiel mit verbundenen Abschnitten, vereinfachter Schwerkraft und Bodenkontakt. Die beweglichen Kollisionsboxen folgen der Lage und Drehung der Abschnitte. Sie umschließen die gedrehten Teile achsenparallel. Die freie Kamera prüft beim Fliegen und Zoomen auch die stehen gebliebenen größeren Reste.

## Nachvollziehen

- `node --test tests/damage.test.js tests/stages.test.js` prüft die vier Zustände, wiederholte Treffer, Bodenlage, Ruhe und Wiederherstellung.
- `npm run build` und `node tests/collapse.mjs` prüfen das gerenderte Bild nach dem Reset, die begehbaren Bereiche sowie beide Einstürze im Offline-Build.
- `node tools/collapse.mjs` erzeugt mit FFmpeg zwei stumme Vergleichsaufnahmen mit festem Zeitschritt in `reports/`.
