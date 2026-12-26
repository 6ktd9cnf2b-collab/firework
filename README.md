# Firework

Starte eine Goldweide über dem Wasser, wechsle zur blauen Kugel und beobachte den Einsturz von **Pier 07** aus der Verfolgerkamera. Für eine reine Lichtshow lässt sich der Gebäudeschaden abschalten.

Der erste spielbare Prototyp enthält zwei Raketen, vier Größenstufen, eine Fünfersalve und drei Kameras. Er läuft unter Windows und macOS. Weitere Raketenfamilien, fotorealistische Materialien, zusätzliche Gebäude und der Show-Editor sind für [spätere Meilensteine](https://github.com/6ktd9cnf2b-collab/firework/milestones) geplant.

[![Goldweide und blaue Kugel über Pier 07](docs/m1/preview.png)](docs/m1/Firework.mp4)

[14 Sekunden Spielablauf mit Ton](docs/m1/Firework.mp4) · [Leistung und Abnahme](docs/m1/README.md)

## Spielen und entwickeln

**Windows 11 und macOS** · Die Datei `dist/Firework.html` per Doppelklick in einem aktuellen Browser mit WebGL 2 und aktiver Hardwarebeschleunigung öffnen. Die Anwendung läuft lokal und offline. Die [automatischen Builds](https://github.com/6ktd9cnf2b-collab/firework/actions) stellen die Datei als ZIP bereit. Vor dem Öffnen entpacken.

Für einen frischen Checkout Node.js 24 mit npm verwenden. Die Befehle funktionieren in PowerShell und im macOS-Terminal.

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` erzeugt die HTML-Datei und prüft die Szene in Chromium. Für einen reinen Build genügt nach `npm ci` der Befehl `npm run build`. Für den [Engine-Vergleich](docs/engine.md) gibt es `npm run probe`. In der Szene entspricht eine Einheit einem Meter. Der 56 m breite Kai trägt eine 16 m breite und 9 m hohe Testfassade. **R** setzt die Szene zurück.

Alle Szenenobjekte, Texturen und Effekte werden im Projekt erzeugt. Die [MIT-Lizenz von Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) ist im Build enthalten. Versionen und Prüfsummen der Abhängigkeiten stehen in `package-lock.json`.

## Der erste spielbare Versuch

1. Eine kleine goldene Weide direkt aus der Startansicht abfeuern.
2. Zu einer großen blauen Kugel wechseln und den Öffnungspunkt in der Vorschau wählen.
3. Eine Testfassade beschädigen, den Einsturz beobachten und die Szene in höchstens zwei Sekunden zurücksetzen.
4. Dieselbe Salve mit ausgeschalteter Zerstörung aus der freien Kamera verfolgen.

| Eingabe | Aktion |
| --- | --- |
| Klick in die Szene | Öffnungspunkt am Fadenkreuz setzen |
| T | Raketenmenü mit zwölf animierten Vorschauen öffnen |
| 1 / 2 und − / + | Goldweide oder blaue Kugel wählen und Größe ändern |
| Leertaste | Zünden |
| B | Zwischen Einzelstart und Fünfersalve wechseln |
| C | Übersicht, Verfolgung, freie Kamera |
| Ziehen, Mausrad, W A S D, Q E | In der freien Kamera umsehen, zoomen, bewegen und Höhe ändern |
| 7 / 8 / 9 | Kai, gegenüberliegendes Ufer, Dächer. Mit Umschalttaste die aktuelle Kamera im jeweiligen Platz speichern. |
| V | Windrichtung wechseln oder Windstille einstellen |
| X | Gebäudeschäden ein- oder ausschalten |
| M / F / H | Ton, Vollbild oder Bedienleiste umschalten |
| R | Laufende Starts stoppen und Szene bei gleicher Auswahl zurücksetzen |

## Meilensteine

| Etappe | Spielbares Ergebnis | Abnahme |
| --- | --- | --- |
| [M1 · Erste spielbare Szene](https://github.com/6ktd9cnf2b-collab/firework/milestone/1) | Zwei Raketen, Zielvorschau, freie Kamera, Gebäudeschaden und Sofort-Neustart | [Erster Durchlauf](https://github.com/6ktd9cnf2b-collab/firework/issues/7) |
| [M2 · Feuerwerk bei Nacht](https://github.com/6ktd9cnf2b-collab/firework/milestone/2) | Zwölf Raketenvarianten in vier Größenstufen, Wind, beleuchteter Rauch, Reflexionen und räumlicher Klang | [25 gleichzeitige Blüten](https://github.com/6ktd9cnf2b-collab/firework/issues/14) |
| [M3 · Einstürze und Kettenreaktionen](https://github.com/6ktd9cnf2b-collab/firework/milestone/3) | Zwei Gebäudetypen mit bleibenden Schäden und Trümmern, die Glas, Laternen, Schilder und Bäume treffen können | [Finale mit zwei Einstürzen](https://github.com/6ktd9cnf2b-collab/firework/issues/18) |
| [M4 · Shows und Spieltests](https://github.com/6ktd9cnf2b-collab/firework/milestone/4) | Eigene Shows speichern, in Zeitlupe wiederholen und die Intensität von Licht, Ton und Kamera einstellen | [Spieltest](https://github.com/6ktd9cnf2b-collab/firework/issues/23) und [Dauertest](https://github.com/6ktd9cnf2b-collab/firework/issues/24) |

Die [P0-Issues](https://github.com/6ktd9cnf2b-collab/firework/labels/P0) bilden den Prototyp. [P1](https://github.com/6ktd9cnf2b-collab/firework/labels/P1) umfasst den Kern der ersten vollständigen Fassung. Die [optionalen Herausforderungen](https://github.com/6ktd9cnf2b-collab/firework/issues/21) sind als P2 eingeordnet.

## Woran wir die Qualität messen

- **Vielfalt und Größe.** Kugel, Ring, Trauerweide, Spirale, Kometenschwarm und mehrstufige Blüte sollen selbst in Graustufen unterscheidbar sein. Die größte Blüte soll in der Spielwelt mindestens den zwanzigfachen Durchmesser der kleinsten erreichen.
- **Fotorealismus.** Drei feste Kameras zeigen dieselbe Szene vor, während und nach jeder Explosion. Die Aufnahmen machen Licht auf nassem Pflaster, Schatten, Rauch und die Bruchflächen beschädigter Gebäude vergleichbar.
- **Spielspaß.** Im ersten Spieltest sollen mindestens vier von fünf Personen ohne Hilfe innerhalb von 30 Sekunden eine Rakete starten. Freiwillige Wiederholungen, Lieblingsmomente und konkrete Hindernisse fließen in die Überarbeitung ein.
- **Performance.** Das vorläufige Ziel sind 60 Bilder pro Sekunde bei nativen 1920 × 1080 auf Stufe Hoch. Mindestens 95 % der Bilder sollen in höchstens 16,7 ms und 99 % in höchstens 33,3 ms fertig sein.

Für die Messung laufen ein Einzelstart, ein Finale mit 25 überlappenden Blüten und dasselbe Finale mit zwei gleichzeitigen Einstürzen. Jeder Lauf nutzt denselben Kamerapfad und Zufallsstartwert, 15 Sekunden Aufwärmzeit und 60 Sekunden Messzeit. Die Berichte enthalten Build, Hardware, Grafikprofil, Bildzeiten, CPU- und GPU-Zeiten, Speicherspitzen und aktive Objekte.

## Leistungstests

`npm run bench` öffnet den eigenständigen Build ohne Bildratenlimit. Jeder Test läuft mit 1920 × 1080, 15 s Aufwärmzeit und 60 s Messzeit. Für einen einzelnen Test `npm run bench -- single`, `npm run bench -- finale` oder `npm run bench -- collapse` verwenden. Der kurze Negativtest `npm run bench -- single --quick --slow` muss unter `failures` beide Grenzwerte melden.

Die JSON-Dateien in `reports/` enthalten Commit, Maschine, feste Startwerte, Spitzenwerte und Perzentile. `null` bedeutet, dass ein Messwert nicht verfügbar war. Ein synchroner Pixelabruf pro Bild stellt auch ohne sichtbares Fenster sicher, dass die GPU das Bild berechnet hat. Die CPU-Angabe ist die verstrichene Zeit bis zur Übergabe der Grafikbefehle. Die Speicherspitze bezieht sich auf den JavaScript-Heap. Software-Rendering im CI prüft die Funktion und dient nicht als Leistungsreferenz.

## Abnahme wiederholen

- `npm run accept` prüft zehn vollständige Durchläufe und speichert die einzelnen Resetzeiten in `reports/reset.json`.
- `npm run clip` nimmt mit installiertem FFmpeg den Ablauf im Offline-Build auf. Der Clip liegt danach unter `reports/Firework.mp4`.
- [Messwerte und Spielablauf des ersten Meilensteins](docs/m1/README.md)
