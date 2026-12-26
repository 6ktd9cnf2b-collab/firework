# Ruhiger spielen · #22

Vor dem ersten Start das Zahnrad oben rechts öffnen. Die Hafenansicht startet ohne Feuerwerk. **Vorschau ohne Schaden** zündet auf Wunsch die gewählte Rakete. Während einer Show mit **Pause → Einstellungen** anpassen. **Weiter** setzt die Show fort.

- **Blitze reduzieren** dämpft Lichtquellen, Funken und den Lichtschein um die Blüten. Helle Punkte bleiben sichtbar.
- **Kamerawackeln** und **Automatische Verfolgung** sind anfangs ausgeschaltet. Die Verfolgung übernimmt bei einem Start aus der Übersicht. Eine freie oder gespeicherte Perspektive bleibt erhalten.
- **Dynamik reduzieren** mildert laute Spitzen. Die sechs Schieber steuern die Gesamtlautstärke und die einzelnen Klangebenen.
- Unter **Tastenbelegung** eine Aktion anklicken und die gewünschte Taste drücken. Bei einem Konflikt erscheint ein Hinweis. Esc bricht die Neubelegung ab. Die Hilfe zeigt die aktive Belegung.
- **Einstellungen zurücksetzen** stellt die Vorgaben wieder her. Shows und Kameraplätze bleiben bestehen. Die Speicherung erfolgt im lokalen Browser. Wind und Schäden der laufenden Show bleiben beim Wechsel der Einstellungen unverändert.

## Bildvergleich

`node tests/flashes.mjs` erfasst im gebauten Spiel dieselbe Folge aus 25 Raketen ohne Schäden bei festem Seed aus Kamera 8. 31 Bilder im Abstand von vier Simulationsschritten (30 Hz) von 1,3 bis 2,3 s bei 480 × 270. Gemessen wird die Helligkeit je Bildpunkt als gewichteter RGB-Wert mit 0,2126 R + 0,7152 G + 0,0722 B auf der Skala 0–255. Die Spitze ist der höchste Bildmittelwert. Den schnellsten Wechsel beschreibt das Maximum der pro Bildpaar gemittelten absoluten Pixeldifferenzen. Die Messung trifft keine medizinische Aussage.

| Messwert | Normal | Reduziert | Änderung |
| --- | ---: | ---: | ---: |
| Helligkeitsspitze | 75,13 | 57,63 | −23 % |
| Schnellster Wechsel | 8,69 | 4,71 | −46 % |

[Einzelbilder als Messwerte](flashes.json). `node tests/preferences.mjs` prüft zusätzlich Speicherung über einen Seitenneustart, Tastenkonflikte, Rücksetzen, ruhende Kameraposition und identische Öffnungsschritte, Treffer und Bauteilzustände bei Änderungen mitten in einer Show.
