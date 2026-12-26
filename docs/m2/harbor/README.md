# Hafenviertel · Referenzansichten

Eine Einheit entspricht einem Meter. Auf dem 56 × 18 m großen Kai stehen die Lagerhalle mit 6 × 3 Segmenten und das fünfgeschossige Wohnhaus mit 5 × 5 Segmenten. Die Unterkante der Erdgeschosse liegt auf der Deckfläche bei y = 0, das Wasser 65 cm darunter. Die Segmentmitten und Halbausdehnungen bestimmen die Ausgangspositionen und Kollisionsgrenzen. Die Komponenten bleiben beim Reset erhalten.

| [Am Kai](kai.jpg) | [Gegenüberliegendes Ufer](ufer.jpg) | [Über den Dächern](daecher.jpg) |
| --- | --- | --- |
| ![Kai](kai.jpg) | ![Ufer](ufer.jpg) | ![Dächer](daecher.jpg) |

Die Tasten 7, 8 und 9 rufen die Ansichten auf. Mit Umschalt und der jeweiligen Taste lässt sich die aktuelle Position inklusive Blickrichtung im Browser speichern. Bei gesperrtem Speicher bleiben die festen Ansichten verfügbar. Nach dem Build erzeugt `node tools/harbor.mjs` die Bilder ohne überschriebene Positionen und prüft die Segmentgrenzen.

## Quellen

Geometrie, Materialkarten, Himmel, Skyline, Lichtpunkte, Vegetation und Wasser entstehen im Projekt aus Code. Es gibt keine externen Bild-, Modell- oder Texturdateien. Three.js und die Geometriewerkzeuge stammen aus dem per Lockdatei fixierten MIT-Paket. Die Lizenz wird in der Offline-Datei mitgeliefert.
