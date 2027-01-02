# Firework

Prüfe vor Änderungen `git status --short --branch` und bewahre fremde Arbeit.
Verwende die Skripte aus [package.json](package.json). Für die Kamera zuerst
`node --test tests/camera.test.js` ausführen. Für Codeänderungen anschließend
`npm test` mit Build und Browserprüfungen ausführen. Bei reiner Dokumentation
Links, Inhalt und `git diff --check` prüfen. Bei langen Benchmark- oder
Browserprotokollen mit dem fehlgeschlagenen Fall und seinen Messwerten beginnen.

## Gezielt mit Serena arbeiten

- Serena-Projekt prüfen, ggf. mit `activate_project` das Repository aktivieren. Symbole und Referenzen suchen, nur relevante Funktionen lesen. Ohne Serena oder Sprachserver `rg -n` mit dem Symbolnamen nutzen.
- Für die Kamera `CameraRig` in `src/camera.js`, Aufrufer in `src/main.js` und `tests/camera.test.js` prüfen. Bei Engine-Fragen den passenden Abschnitt in [engine.md](docs/engine.md) lesen.
- Nur passende Memories lesen und am Code prüfen. Projektwissen in `.serena/memories/` pflegen, unter `global/` nur projektübergreifendes, nicht vertrauliches Wissen. Keine Geheimnisse, Rohlogs oder Codekopien. Pflichtregeln im Repository halten.
- Unveränderte Dateien nur einmal lesen. Kleine Patches und vorhandene Formatter nutzen. Diffs und Logs eingrenzen, alle Pflichtprüfungen und das vollständige Review durchführen. Routinekommentare, Code- und Logwiederholungen vermeiden. Änderungen, Tests und Risiken meist in weniger als 100 Wörtern nennen.
