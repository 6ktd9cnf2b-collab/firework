# Licht im Hafen

Alle Perspektiven zeigen denselben Rubinring am Punkt (4, 13, 5,5) bei ausgeschaltetem Schaden. Aufnahmen mit `node tools/light.mjs` im Offline-Build. Die Belichtung folgt der Gesamthelligkeit der Punktlichter. Die Glühsäume der Blüten werden mit der Zahl aktiver Raketen gedämpft. Die hellste Quelle erhält eine Schattenkarte für alle sechs Richtungen.

| Kamera | Vor dem Start | 0,32 s nach der Öffnung | Nach dem Ausglühen |
| --- | --- | --- | --- |
| Kai | ![Vorher](kai-vor.jpg) | ![Ring](kai-waehrend.jpg) | ![Nachher](kai-nach.jpg) |
| Ufer | ![Vorher](ufer-vor.jpg) | ![Ring](ufer-waehrend.jpg) | ![Nachher](ufer-nach.jpg) |
| Über den Dächern | ![Vorher](daecher-vor.jpg) | ![Ring](daecher-waehrend.jpg) | ![Nachher](daecher-nach.jpg) |

Im [Dreifachtest](ufer-dreifach.jpg) bleiben Gold, Blau und Rot einzeln sichtbar. Eine rote Testquelle vor der Halle erhöhte direkt beim Öffnen die Beleuchtungsstärke. Am Messpunkt hinter der Wand lag der mittlere Rotkanal mit Schatten bei 17 und ohne Abschattung bei 116 von 255. Der Test prüft auch das Zurückkehren zur Grundbelichtung.

## GPU-Kosten auf dem M2 Pro

`node tools/compare.mjs light` misst den gleichen Ablauf in zwei gegenläufigen Testreihen bei 1920 × 1080. Pro Konfiguration je 60 Bilder aufwärmen und 160 messen. Die [Rohdaten](costs.json) enthalten beide Durchgänge. Gegenüber der jeweils vorherigen Stufe stieg die mediane GPU-Zeit durch die dynamischen Lichtquellen um 0,059 ms, durch die Schatten um 0,942 ms und durch die Wasserspiegelung um 0,636 ms. Die Differenzen hängen von der jeweiligen Hardware und dem Bildinhalt ab.
