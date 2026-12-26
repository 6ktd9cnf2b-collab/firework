# Die sechs Effektfamilien

Alle Filme zeigen die erste Variante bei identischer Kamera und Größe in Graustufen. Die zweite Variante verändert zusätzlich zur Farbe den Bewegungsablauf. Nach einem Build erzeugt `node tools/families.mjs` die Vergleichsfilme mit FFmpeg.

| Film | Erkennungsmerkmal | Zweite Variante |
| --- | --- | --- |
| [Goldweide](willow.mp4) | Lang ausglühende, fallende Bögen | Silberregen öffnet in zwei Wellen. |
| [Blaue Kugel](sphere.mp4) | Runde, räumlich gefüllte Blüte | Smaragd bildet zwei konzentrische Schalen. |
| [Rubinring](ring.mp4) | Ein Kreis mit freier Mitte | Doppelorbit zeichnet zwei geneigte Ringe. |
| [Polarspirale](spiral.mp4) | Zwei rotierende Arme | Sonnenwirbel hat drei Arme und dreht andersherum. |
| [Sternenwind](comet.mp4) | Einzelne helle Strahlen mit Schweif | Eisfächer öffnet nach oben. |
| [Kirschblüte](cascade.mp4) | Fünf Folgeblüten nach der ersten Öffnung | Blütentanz entfaltet neun versetzte Tochterblüten. |

## Größen in der Spielwelt

| Größe | Hauptradius in m | Zeit bis zur Entfaltung¹ | Spurlänge¹ | Glühdauer¹ |
| --- | ---: | ---: | ---: | ---: |
| Klein | 1,15 | 0,65 | 0,52 | 0,75 |
| Mittel | 5,2 | 0,84 | 0,81 | 0,90 |
| Groß | 9,2 | 1 | 1 | 1 |
| Gigantisch | 24,5 | 1,28 | 1,19 | 1,14 |

¹ Faktoren bezogen auf die jeweilige Variante in Stufe Groß. Die Hauptfunken verwenden bei gleichem Startwert dieselben Richtungen. Der Vertex-Shader multipliziert sowohl die Ausbreitung als auch die Krümmung mit dem Größenradius. Bei gleicher Phase ergibt sich für die Hauptblüte ein Durchmesserverhältnis von 24,5 / 1,15 ≈ 21,3. Jedes Bild zeigt durch die Perspektive eine andere scheinbare Größe.

`node tests/variants.mjs` vergleicht die Pixel im gerenderten Bild mit und ohne Effekt, startet eine gemischte Salve und prüft zusätzlich jede der 48 Kombinationen bei abgeschaltetem Schaden.
