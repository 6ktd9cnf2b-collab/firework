# Reaktionen am Kai

| Ablauf | Vorher | Treffer | Nach dem Ausglühen |
| --- | --- | --- | --- |
| Direkt am Anleger | ![Anleger](direct-0.jpg) | ![Splitter und Funken](direct-1.jpg) | ![Umgeknickte Laterne](direct-4.jpg) |
| Kette am Wohnhaus | ![Westkai](chain-0.jpg) | ![Einsturz](chain-2.jpg) | ![Dauerhafte Schäden](chain-4.jpg) |

Die Testszene verwendet die Goldweide zuerst in Größe Mittel bei (14, 5, 1,8) und nach dem Reset in Größe Gigantisch bei (6, 5, 1,8). Die erste Sequenz trifft Fenster, Fährenwegweiser, Laterne und Baum unmittelbar. Beim zweiten Durchgang lösen fallende Gebäudeteile Reaktionen aller vier Arten aus. Am Wohnhaus trifft ein Abschnitt die Laterne, die ihrerseits das Schild am Westkai umstößt.

Das [Ereignisprotokoll](reactions.json) listet pro Objekt den Auslöser, die Kettentiefe und den Zeitpunkt in Schritten zu 1/120 s auf. Jedes Objekt kann einmal pro Szene brechen. Nach vier Folgeschritten endet eine Kette. Die Kollisionen nutzen vereinfachte achsenparallele Hüllkörper. Mit X vor dem Start bleiben alle Objekte intakt. R stellt die Fenster, Stromversorgung, Lichtflächen, Kollisionsgrenzen und Bewegungszustände wieder her.

Ein roter Ring beleuchtet vorhandenen Staub. Dabei steigt der lineare Rotwert der geprüften Staubinstanz von 0,37 auf 1,32. Splitter, Staub und Funken werden nach spätestens 3,7 Sekunden wieder freigegeben.

## Geräusche und Tests

Die fünf neuen räumlichen Geräusche für Glas, Laternen, Schilder, Bäume und Beton stammen aus der lokalen Synthese in [sound.js](../../../src/sound.js). Sie verwenden keine fremden Samples und folgen dem Gesamtregler sowie der reduzierten Dynamik. Der [Stereotest](audio.json) vergleicht die Wellenformen aller Materialpaare und die Mischung mit 25 Öffnungen und 50 Treffern.

Mit `npm run build`, `node tests/reactions.mjs --capture` und `node tests/audio.mjs` entstehen die Bilder und Messdaten in `reports/`. Die Tests prüfen auch den Durchlauf ohne Schäden und den Reset.
