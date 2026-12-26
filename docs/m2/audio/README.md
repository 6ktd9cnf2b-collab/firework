# Klang im Hafen

Alle Klänge stammen aus [unserem Synthesizer](../../../src/sound.js). Er erzeugt beim ersten Start lokal 15 Mono-Puffer mit 24 kHz aus gefiltertem Rauschen, Sinusschwingungen, Hüllkurven und verzögerten Kopien. Für diese projektinternen Klänge wurden keine Aufnahmen, Musikstücke oder fremden Samples übernommen. Es fallen keine zusätzlichen Lizenzbedingungen für Tonmaterial an.

In den Einstellungen lassen sich Gesamtpegel, Start, Flug, Öffnung, Knistern und Nachhall regeln. Die Flugdauer folgt der Rakete. Größe, Variante und Startwert verändern Tonhöhe, Länge und Lautstärke. Die Option zur reduzierten Dynamik senkt die Öffnung auf 32 % und die übrigen Ebenen auf 70 %. M schaltet den Ton ab. Pause, Stummschalten und Reset verwerfen laufende und vorgemerkte Klänge. Neue Ereignisse sind beim Fortsetzen wieder hörbar.

## Messung

`npm test` rendert über die Web-Audio-Engine von Chromium in einen Stereopuffer. [Messwerte](audio.json) enthalten Zeiten in Sekunden, Spitzen und quadratische Mittelwerte pro Kanal. Der erste Samplewert über 0,00001 zählt als Einsatz. Der Test erfasst den internen Mix vor der Ausgabe am Gerät.

| Öffnung | Geplant bei 343 m/s | Gemessen | Spitze rechts |
| --- | ---: | ---: | ---: |
| 10 m rechts | 29,155 ms | 29,167 ms | 0,375 |
| 100 m rechts | 291,545 ms | 291,583 ms | 0,156 |
| 10 m nach 180° Drehung | 29,155 ms | 29,167 ms | 0,019 |

Die Kameradrehung verschiebt die Spitze auf den linken Kanal. Beim gleichzeitigen Start und Öffnen von 25 Effekten bleiben alle 25 Öffnungen unter den 32 verfügbaren Stimmen erhalten. Die gemessene Spitze beträgt 0,703 bei einer Vollaussteuerung von 1. Der Summenkanal begrenzt weich. Die Tests verifizieren außerdem das Abbrechen geplanter Klänge, die Regler, unterschiedliche Abspielraten und reduzierte Dynamik.
