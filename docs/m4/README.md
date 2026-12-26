# Shows und Spieltests

[Showeditor](shows/README.md) · [Wiederholung](replay/README.md) · [Aufgaben](tasks/README.md) · [Einstellungen](preferences/README.md) · [Spieltest](study/README.md) · [Bildvergleich](views/README.md)

## Stand der Abnahme

[Meilenstein 4](https://github.com/6ktd9cnf2b-collab/firework/milestone/4) ist abgeschlossen. Der Projektinhaber hat den [Spieltest #23](https://github.com/6ktd9cnf2b-collab/firework/issues/23) ausdrücklich als bestanden abgenommen. Zur Freigabe lagen keine Erstspielerberichte oder Nachtestergebnisse vor. Die [technische Abnahme #24](https://github.com/6ktd9cnf2b-collab/firework/issues/24) ist für den [Spielbuild 8a829f6](https://github.com/6ktd9cnf2b-collab/firework/commit/8a829f6) dokumentiert.

## Start und Neubau

Für Windows 11 und macOS die Datei `Firework.html` aus dem [passenden ZIP des Builds](https://github.com/6ktd9cnf2b-collab/firework/actions/runs/51948850844) entpacken und in einem aktuellen Chromium-Browser mit aktiviertem WebGL 2 und Hardwarebeschleunigung öffnen. Die HTML-Datei enthält das Spiel mitsamt Three.js und der Lizenz. Zur Laufzeit werden keine externen Dateien benötigt. Ohne beschreibbaren Browserspeicher den Showexport verwenden.

In einem leeren Arbeitsordner mit Zugang zum privaten Repository, Git und Node.js 24 oder neuer in PowerShell oder im Terminal ausführen.

```sh
git clone https://github.com/6ktd9cnf2b-collab/firework.git
cd firework
git checkout 8a829f6
npm ci
npm run build
npx playwright install chromium
npm test
npm run accept
node tools/finale-reset.mjs
node tools/visible.mjs
npm run views
```

Der lokale Prüflauf entstand aus einem separaten, sauberen Git-Klon ohne Hardlinks und frisch installierten Abhängigkeiten. Die erzeugte `dist/Firework.html` war bytegleich mit dem Build im Entwicklungsverzeichnis. In der Testumgebung wird dieselbe HTML-Datei mit dem Parameter `?test` gestartet. Er macht die Simulationsuhr für die Prüfprogramme steuerbar. Der Starttest deckt zusätzlich den regulären Einstieg und die normale Animationsschleife ab.

## Funktionstest

42 Modultests und die Browserprüfungen in `npm test` sind lokal bestanden. Ergänzend wurde die reguläre HTML-Datei in einem neuen Chromium-Profil geöffnet, die Beispielshow mit Startwert 7281 gespeichert, gestartet und nach zwei Sekunden beendet. Nach Schließen und Neustart des Browsers mit demselben Profil ließen sich die Show mit Startwert 7281 laden, starten, in Zeitlupe wiederholen und zurücksetzen. Es gab keinen HTTP-Abruf. Die Hauptbedienung wurde in sieben Fenstergrößen von 360 × 740 bis 1920 × 1080 auf verdeckte oder abgeschnittene Schaltflächen geprüft.

Im einfachen Reset-Test lag das Maximum bei 11,0 ms, nach dem Finale bei 5,6 ms. Der separate Bildtest blendet jede der 25 Blüten einzeln aus. Im kleinsten Fall veränderten sich dabei noch 1.439 Pixel.

| Ablauf | Erwartetes und überprüftes Ergebnis |
| --- | --- |
| Freies Spiel, Variante und Größe, Salve, Zielen, G | Alle zwölf Varianten in vier Größen sichtbar, bis zu 25 Blüten gemeinsam im Finale |
| Einsturz, Reset während einer Salve, neue Zündung | Beide Gebäude werden Ruinen. R stellt die Szene und die ursprünglichen Kollisionen wieder her. Keine alte Salve startet nachträglich. |
| Show mit zwei Einträgen, Änderungen, Speichern, Export und Import | Alle Eingaben bleiben erhalten. Defekte Dateien ersetzen weder Entwurf noch Speicherstand. |
| Wiederholung, Pause, Geschwindigkeit, Beenden | Drei Replays pro Modus mit gleichen Ereignissen und Vorschäden. Im Test läuft die Simulation bei 0,25× über acht Sekunden genau 240 Schritte weiter. Nach Beenden keine Stimmen oder ausstehenden Starts. |
| Aufgaben und Einstellungen | Drei Ziele erreichbar. Ein knappes Verfehlen, doppelte Kontakte und ein Neustart werden geprüft. Die Neubelegung übersteht das Neuladen und warnt bei Konflikten. |
| Fenster ändern, Ton während Pause einschalten, Wechsel zwischen Modi | Pausenbild wird neu gezeichnet. Uhr bleibt stehen. Nach dem Fortsetzen ist der Ton aktiv. Eingaben für verdeckte Bedienelemente verändern die freie Auswahl nicht. |

[Zehn einfache Rücksetzungen](reset.json) · [Zehn Rücksetzungen des Finales mit Kameraflug](finale-reset.json) · [Pixelprüfung aller 25 Blüten](visible.json) · [Licht, Rauch und Bruchflächen in neun Bildern](views/README.md)

## Leistung und Dauerbetrieb

Die Messungen sind in [Messbericht und Rohdaten](performance/README.md) dokumentiert. Die Referenzwerte stammen vom Apple M2 Pro. Windows und macOS werden zusätzlich im [automatischen Funktionstest](https://github.com/6ktd9cnf2b-collab/firework/actions/runs/51948850844) mit Software-Rendering geprüft. Für Windows-Grafikkarten liegt keine native Leistungsmessung vor.

### Prüfung auf den beiden Betriebssystemen

Beim Windows-Prüflauf trat auf einem virtuellen Rechner ein Fehler des Audioausgabegeräts auf. Auf einem anderen dauerte das Neuladen der HTML-Datei länger als die voreingestellten 30 Sekunden. In der CI verwendet Chromium jetzt einen stummen Ausgang bei laufender Web-Audio-Uhr und erlaubt für die Seitennavigation bis zu 120 Sekunden. Die Grenzen für die Bildzeiten, die Dauer des Neustarts und die simulierten Ereignisse bleiben gleich. Die [erneute Prüfung auf beiden Plattformen](https://github.com/6ktd9cnf2b-collab/firework/actions/runs/51951109239) ist bestanden. Die HTML-Dateien sind je Plattform bytegleich mit den Artefakten von 8a829f6. Nach Vereinheitlichung der Zeilenenden stimmen beide mit dem lokal geprüften Build überein.

## Grenzen

- Der Hafen ist eine prozedurale Szene mit vorab definierten Gebäudeteilen und vereinfachter Partikelphysik. Die Oberfläche mancher Trümmer wirkt in der Nahaufnahme kantig. Die Zerstörung ist auf die beiden Gebäude und die interaktiven Hafenobjekte begrenzt.
- Die Zeitleiste fasst bis zu 256 Einträge mit maximal 40 gleichzeitig aktiven Raketen. Die letzte Wiederholung bleibt nur im Arbeitsspeicher. Frühere dekorative Splitter und Rauch gehören nicht zum Ausgangszustand der Wiederholung.
- Die reduzierte Blitzstärke senkt die gemessenen Helligkeitsspitzen. Helle Funken und schnelle Wechsel bleiben möglich.
- Der lokale Fragebogen sendet keine Daten. Die Auswertung erfordert fünf getrennte Erstkontakte und anschließend eine weitere Prüfung der daraus abgeleiteten Änderungen.
