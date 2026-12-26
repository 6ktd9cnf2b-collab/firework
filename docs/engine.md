# #1 · Wahl der 3D-Engine

## Referenz und Ziel

MacBook Pro (Mac14,10), Apple M2 Pro mit 12 CPU-Kernen (8 Performance, 4 Effizienz), 19 GPU-Kernen und 16 GB gemeinsamem Speicher. macOS 27.3 (26C62), Metal-Treiber AGXMetalG14X 363.5.5. Ziel für M1 ist eine gemeinsame Offline-Anwendung für Windows 11 (x64) und macOS (Apple Silicon) mit Tastatur und Maus oder Trackpad. Bei 1920 × 1080 auf Hoch sollen 95 % der Bilder in 16,7 ms und 99 % in 33,3 ms fertig sein. Windows ist ein gleichwertiges Ziel. Die Messwerte dieser Maschine lassen sich nicht auf Windows übertragen.

## Optionen

| Kriterium | Godot 4 | RealityKit | Eigene Engine mit Swift und Metal |
| --- | --- | --- | --- |
| Partikel | [GPUParticles3D](https://docs.godotengine.org/en/stable/tutorials/3d/particles/index.html) | [Emitter](https://developer.apple.com/documentation/realitykit/particleemittercomponent) mit vorgegebenen Parametern | [GPU-Shader](https://developer.apple.com/metal/) für analytische Flugkurven und Leuchtspuren |
| Licht | [Lichtquellen, Schatten](https://docs.godotengine.org/en/stable/about/list_of_features.html) | [Punktlicht](https://developer.apple.com/documentation/realitykit/pointlightcomponent) | Eigene Beleuchtungs- und Reflexionsshader |
| Zerstörung | [RigidBody3D](https://docs.godotengine.org/en/stable/classes/class_rigidbody3d.html) und eigene Bruchlogik | [Physikkörper](https://developer.apple.com/documentation/realitykit/physicsbodycomponent) und eigene Bruchlogik | Kollisionsgeometrie, Schwerkraft und Bruchlogik selbst implementieren |
| Analyse | [CPU/GPU-Profiler](https://docs.godotengine.org/en/stable/tutorials/scripting/debug/debugger_panel.html) | [Instruments](https://developer.apple.com/videos/play/wwdc2023/10099/) | CPU-Uhr und [Zeitstempel der fertigen GPU-Befehle](https://developer.apple.com/documentation/metal/mtlcommandbuffer/gpustarttime) im Spiel |
| Build | [Exportvorlagen für macOS](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_macos.html), weitere Plattformen verfügbar | Native macOS-App, Apple SDK | Swift-Compiler und macOS SDK, auch ohne Editor und ohne Paketabruf |
| Lizenz | [MIT mit Lizenzhinweis](https://godotengine.org/license/) | [Apple SDK-Vertrag](https://developer.apple.com/support/terms/) | Eigener Spielcode, [Apple SDK-Vertrag](https://developer.apple.com/support/terms/) für die Plattform |

### Plattformübergreifender Kandidat

**Three.js 0.183.2** nutzt [WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html). [Punktwolken](https://threejs.org/docs/pages/Points.html) und eigene Vertex-Shader erlauben viele Funken mit wenigen Zeichenbefehlen. Es gibt [Punktlichter](https://threejs.org/docs/pages/PointLight.html) und Instanzen für Gebäudeteile. Bewegung und Kollision der Segmente bleiben Spielcode. Browserprofile und verfügbare GPU-Timer ergänzen die Bildzeitmessung. esbuild kann den gesamten Inhalt einschließlich [MIT-Lizenz](https://github.com/mrdoob/three.js/blob/dev/LICENSE) als lokale HTML-Datei bündeln. Für beide Betriebssysteme ist so derselbe Build ohne Server möglich.

## Praxistest

Die erste Metal-Probe vor Aufnahme von Windows demonstrierte auf dem M2 Pro 72 fallende Quader, einen beleuchteten Boden und 20.000 Punkte. In 360 Bildern nach 60 Aufwärmbildern betrug die mediane GPU-Zeit 0,189 ms, die mediane Gesamtdauer 0,543 ms (synchronisiert, ohne Präsentation). Die Apple-spezifischen Varianten scheiden wegen der Windows-Anforderung aus. Die Messungen verschiedener Testaufbauten sind kein direkter Geschwindigkeitsvergleich.

Mit `npm ci`, `npx playwright install chromium` und `npm run probe` baut und öffnet Chromium die lokale Three.js-Probe in 1920 × 1080 mit Kantenglättung. Eine leuchtende Wolke, 72 fallende Instanzen und ein beleuchteter Boden sind gleichzeitig sichtbar. Pro Stufe 60 Aufwärmbilder und 360 Messbilder. Ein einzelner zurückgelesener Pixel erzwingt die Fertigstellung der GPU-Aufträge. Die Wandzeit enthält diese Synchronisation, aber keine Monitorlatenz.

| Punkte | Median / p95 / p99 Bildzeit in ms | Median GPU in ms |
| ---: | ---: | ---: |
| 2.000 | 1,7 / 3,9 / 5,0 | 0,500 |
| 20.000 | 2,1 / 4,3 / 4,8 | 0,945 |

Die [Messung](probe.json) zeigt einen Anstieg der GPU-Zeit um rund 0,45 ms im Median bei zehnfacher Partikelzahl. Bei dieser kleinen Szene übersteigt der Rest der synchronisierten Bildzeit den GPU-Anteil. Viele überlagerte, großflächige transparente Funken bleiben ein Risiko. Die Probe belegt weder die Geschwindigkeit der fertigen Spielszene noch eine Bildrate unter Windows.

## Entscheidung

Wir verwenden Three.js 0.183.2 mit WebGL 2. Die gemessene Reserve reicht für den nächsten Versuch, und ein gemeinsamer, offline lauffähiger Build lässt sich auf beiden Systemen automatisiert prüfen. Godot wäre bei komplexerer Physik im Vorteil. Für M1 genügen vorbereitete Segmente und ein eigener fester Simulationsschritt. Bei Ausbau der Kollisionen ist diese Entscheidung neu zu prüfen. Treiber, deaktivierte Hardwarebeschleunigung, unterschiedliche Pixeldichten und fehlende GPU-Timer können die Messung beeinflussen.
