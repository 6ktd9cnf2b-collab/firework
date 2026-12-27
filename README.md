# Firework

Mit **N** wechselst du vom Hafen in die [begehbare Stadt](#feuerwerk-in-der-stadt). Auf dem Marktplatz kannst du große Böller, Goldvulkane und zwölf verschiedene Raketen aufstellen.

Drücke **G** für das Finale. 25 Raketen öffnen sich über dem Hafen. Das Hallendach knickt ein, am Wohnhaus lösen sich die Balkone. Eine fallende Platte kann ein Schild umwerfen oder eine Laterne ausschalten. **R** stellt den Hafen wieder her. Für eine Lichtshow ohne neue Schäden vor dem Start **X** drücken.

[![Feuerwerk und einstürzende Gebäude am Kai](docs/m3/preview.jpg)](docs/m3/Finale.mp4)

[15 Sekunden Finale mit Spielton](docs/m3/Finale.mp4) · [Leistung und Abnahme](docs/m3/README.md) · [Meilenstein 3](https://github.com/6ktd9cnf2b-collab/firework/milestone/3)

## Feuerwerk in der Stadt

[![Böller, Goldvulkan und Rakete auf dem Marktplatz](docs/stadt/marktplatz.jpg)](docs/stadt/boeller.jpg)

1. Klicke oben auf **Stadt** oder drücke **N**. Mit **W A S D** gehst du durch die Straßen, mit **Umschalt** rennst du. Die Maus steuert die Blickrichtung direkt. **Esc** oder ein **Rechtsklick** gibt den Mauszeiger für die Menüs frei. Ein Klick ins Spiel aktiviert die Maussteuerung wieder.
2. Wähle mit **T** ein Feuerwerk. **3** wählt den großen Böller und **4** den Goldvulkan. Mit **−** und **+** änderst du die Größe.
3. Richte den Punkt in der Bildmitte auf freien Boden und drücke die **linke Maustaste**. Alternativ stellt **E** das Stück vier Meter vor dir ab. Du kannst bis zu 40 Stück verteilen. Mit der **Rücktaste** entfernst du das zuletzt gesetzte Stück.
4. Die **Leertaste** zündet die ganze Reihe. Nach 1,2 Sekunden startet das erste Stück, die weiteren folgen im Abstand von 0,15 Sekunden. Wenn du möchtest, dass sich die Kamera mit einer Rakete nach oben neigt, aktiviere unter Einstellungen die automatische Verfolgung.

Auf dem Touchscreen bewegst du dich mit dem Kreis links. Wische zum Umsehen und tippe zum Platzieren auf den Boden. Mit einer angeschlossenen Maus aktiviert der erste Klick ins Bild den Mausblick. Der nächste Klick platziert das Feuerwerk. Du kannst jederzeit wieder per Touch steuern.

### Schäden in der Stadt

Der [große Böller](docs/stadt/boeller.jpg) kann alle 35 Gebäude beschädigen. Bei einem schwächeren Treffer bricht ein Teil der Fassade heraus. Ein naher Treffer oder ein weiterer Treffer am beschädigten Haus bringt die Stockwerke zum Einsturz. Auch der [Uhrturm des Rathauses](docs/stadt/einsturz.jpg) kippt um. Große Trümmer versperren den Weg und verhindern, dass du dort Feuerwerk aufstellst.

**X** schaltet neue Schäden aus oder wieder ein. **J** wiederholt die letzte Zündung mit den bereits vorhandenen Schäden. Wenn du während eines Feuerwerks zwischen Stadt und Hafen wechselst, folgt die Wiederholung diesem Wechsel. **R** baut die Stadt wieder auf und bringt dich zum Marktplatz zurück. **N** wechselt zurück zum Hafen.

## Eigene Show starten

Mit **L** die [Zeitleiste](docs/m4/shows/README.md) öffnen. Das Beispiel hat 38 Starts von drei Orten. **Neu** legt eine leere Show an. Einen Ort und eine Zeit wählen, eine Rakete einstellen und **Einfügen** drücken. **Speichern** nutzt den Browserplatz, **Export** schreibt eine transportable JSON-Datei.

**J** startet die [Wiederholung](docs/m4/replay/README.md) des letzten Durchlaufs. In Zeitlupe kann die Kamera frei weiterfliegen. **Z** öffnet [Gleichklang, Farbenmeer und Domino](docs/m4/tasks/README.md). Über das Zahnrad lassen sich [Blitze, Kamera, Ton und Tasten](docs/m4/preferences/README.md) bereits vor dem ersten Start anpassen.

[Technische Abnahme und Bilder](docs/m4/README.md) · [Freiwilliger Spieltest](docs/m4/study/README.md)

## Feuerwerk bei Nacht

- **Zwölf Raketen** aus [sechs Familien](docs/m2/families/README.md) mit animierten Vorschauen. Die vier Größen reichen von 2,3 bis 49 Metern Hauptdurchmesser.
- [**Zwei zerstörbare Gebäude**](docs/m3/stages/README.md) mit insgesamt 43 Abschnitten auf einem 56 × 18 Meter großen Kai. [Drei gespeicherte Perspektiven](docs/m2/harbor/README.md) und die freie Kamera zeigen das Viertel aus verschiedenen Richtungen.
- **Kettenreaktionen** erfassen [Fenster, Laternen, Schilder und Bäume](docs/m3/reactions/README.md). [Große Teile](docs/m3/physics/README.md) bleiben als Hindernisse liegen.
- **Dynamisches Licht** wirft [Schatten und Reflexionen](docs/m2/lighting/README.md). Der [Rauch](docs/m2/smoke/README.md) folgt dem Wind und leuchtet bei der nächsten Explosion wieder auf.
- **Räumlicher Ton** mit Entfernung, Verzögerung und [fünf regelbaren Klangebenen](docs/m2/audio/README.md). Die Einstellungen oben rechts enthalten auch die reduzierte Dynamik, Windrichtung und die Profile Hoch und Ausgewogen.

## Spielen und entwickeln

**Windows 11 und macOS** · Die Datei `dist/Firework.html` per Doppelklick in einem aktuellen Browser mit WebGL 2 und aktiver Hardwarebeschleunigung öffnen. Die Anwendung läuft lokal und offline. Die [automatischen Builds](https://github.com/6ktd9cnf2b-collab/firework/actions) stellen die Datei als ZIP bereit. Vor dem Öffnen entpacken.

Für einen frischen Checkout Node.js 24 mit npm verwenden. Die Befehle funktionieren in PowerShell und im macOS-Terminal.

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` erzeugt die HTML-Datei und prüft die Szene in Chromium. Für einen reinen Build genügt nach `npm ci` der Befehl `npm run build`. Für den [Engine-Vergleich](docs/engine.md) gibt es `npm run probe`.

Alle Szenenobjekte, Texturen und Effekte werden im Projekt erzeugt. Die [MIT-Lizenz von Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) ist im Build enthalten. Versionen und Prüfsummen der Abhängigkeiten stehen in `package-lock.json`.

## Erste Salve

1. **T** drücken und eine Rakete aus der Vorschau wählen.
2. In den Himmel oder auf eine Fassade klicken. Mit **−** und **+** die Größe einstellen.
3. **B** schaltet die Fünfersalve ein. Die **Leertaste** zündet sie.
4. **R** stellt die Gebäude wieder her. Für die nächste Salve mit **C** die Kamera wechseln.

| Eingabe | Aktion |
| --- | --- |
| N | Zwischen Hafen und Stadt wechseln |
| Maus bewegen | In der Stadt umsehen |
| Esc / Rechtsklick | Mauszeiger freigeben, zum Fortsetzen ins Bild klicken |
| Klick in die Szene | Am Hafen zielen, in der Stadt Feuerwerk aufstellen |
| E / Rücktaste | In der Stadt vor dir platzieren oder das letzte Stück entfernen |
| T | Feuerwerk mit animierter Vorschau auswählen |
| 3 / 4 | In der Stadt großen Böller oder Goldvulkan wählen |
| 1 / 2 und − / + | Goldweide oder blaue Kugel wählen und Größe ändern |
| Leertaste | Zünden |
| B | Zwischen Einzelstart und Fünfersalve wechseln |
| L | Showeditor mit drei Startorten |
| J | Letzten Durchlauf wiederholen, Zeitlupe über die Wiedergabeleiste |
| Z | Freiwillige Herausforderungen |
| G | Finale mit 25 Raketen starten |
| C | Übersicht, Verfolgung, freie Kamera |
| Ziehen, Mausrad, W A S D, Q E | In der freien Kamera umsehen, zoomen, bewegen und Höhe ändern |
| 7 / 8 / 9 | Kai, gegenüberliegendes Ufer, Dächer. Mit Umschalttaste die aktuelle Kamera im jeweiligen Platz speichern. |
| V | Windrichtung wechseln oder Windstille einstellen |
| X | Schäden an Gebäuden und Umgebung ein- oder ausschalten |
| P | Anhalten oder fortsetzen |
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

Zur Auswahl stehen ein Einzelstart, ein Finale mit 25 überlappenden Blüten und dasselbe Finale mit zwei gleichzeitigen Einstürzen. Jeder Lauf nutzt denselben Kamerapfad und Zufallsstartwert, 15 Sekunden Aufwärmzeit und 60 Sekunden Messzeit. Die Berichte enthalten Build, Hardware, Grafikprofil, Bildzeiten, CPU- und GPU-Zeiten, Speicherspitzen und aktive Objekte.

## Leistungstests

`npm run bench` öffnet den eigenständigen Build ohne Bildratenlimit. Jeder Test läuft mit 1920 × 1080, 15 s Aufwärmzeit und 60 s Messzeit. Für einen einzelnen Test `npm run bench -- single`, `npm run bench -- finale` oder `npm run bench -- collapse` verwenden. Mit `npm run bench -- finale --balanced` läuft das Finale im Profil Ausgewogen. Der kurze Negativtest `npm run bench -- single --quick --slow` muss unter `failures` beide Grenzwerte melden.

Die JSON-Dateien in `reports/` enthalten Commit, Maschine, feste Startwerte, Spitzenwerte und Perzentile. `null` bedeutet, dass ein Messwert nicht verfügbar war. Ein synchroner Pixelabruf pro Bild stellt auch ohne sichtbares Fenster sicher, dass die GPU das Bild berechnet hat. Die CPU-Angabe ist die verstrichene Zeit bis zur Übergabe der Grafikbefehle. Die Speicherspitze bezieht sich auf den JavaScript-Heap. Software-Rendering im CI prüft die Funktion und dient nicht als Leistungsreferenz.

## Abnahme wiederholen

- `npm run m4` führt alle 18 Messungen auf dem Referenzrechner aus. `npm run m4 -- --resume` setzt einen unterbrochenen Lauf desselben sauberen Commits fort.
- `npm run soak` prüft mindestens 30 Minuten lang Speichern, Laden und Wiedergeben, Einstürze, Zeitlupe und Neustarts. `npm run views` erzeugt neun Aufnahmen aus den drei Referenzkameras.
- `npm run build` erzeugt zusätzlich die freiwillige lokale Testfassung `dist/Spieltest.html`. Die [Anleitung](docs/m4/study/README.md) erklärt Ablauf und Auswertung.

- `npm run m3` misst das komplette Finale dreimal sowie die beiden Vergleichsszenen mit aktivem Ton. Danach folgen zehn Resetzyklen, die Kameraprüfung und ein Bildvergleich für alle 25 Blüten.
- `node tools/finale-clip.mjs` erzeugt nach dem Build mit FFmpeg die Aufnahme aus zwei Perspektiven unter `reports/Finale.mp4`.
- [Messwerte und Ablauf des dritten Meilensteins](docs/m3/README.md)
- `npm run accept` prüft zehn vollständige Durchläufe und speichert die einzelnen Resetzeiten in `reports/reset.json`.
- `npm run clip` nimmt mit installiertem FFmpeg den Ablauf im Offline-Build auf. Der Clip liegt danach unter `reports/Firework.mp4`.
- [Messwerte und Grafikvergleich des zweiten Meilensteins](docs/m2/performance/README.md)
- [Messwerte und Spielablauf des ersten Meilensteins](docs/m1/README.md)
