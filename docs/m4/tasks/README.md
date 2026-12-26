# Freiwillige Herausforderungen · #21

**Z** oder **Aufgaben** öffnet die Auswahl. Alle drei Versuche beginnen auf dem intakten Kai bei gleichem Wind, Startwert 1641, Goldweide und identischem Ziel. Jede einzelne Rakete kostet einen Start. Ein Versuch hat keine Zeitbegrenzung. Nur der Abstand der Blüten in Gleichklang zählt.

| Aufgabe | Starts | Ziel |
| --- | ---: | --- |
| Gleichklang | 5 | Drei Öffnungen innerhalb von 0,25 s einschließlich des 30. Schritts. Mehrmals rasch dieselbe Rakete zünden. |
| Farbenmeer | 8 | In einer live gezündeten Show alle sechs Formen zeigen. Die ersten sechs Raketen sind je eine aus jeder Familie. |
| Domino | 2 | Sechs unterschiedliche Umgebungsobjekte treffen. Herabfallende Teile können weitere Reaktionen auslösen. |

**Auswerten** beendet einen Versuch nach dem Ausklingen auch vor Verbrauch des Budgets. Bei Erfolg oder nach Verbrauch erfolgt die Auswertung automatisch. **Nochmal** startet frisch. **Freies Spiel** stellt die frühere Auswahl und den Wind wieder her. Keine Belohnung schränkt die Auswahl ein.

`node --test tests/goals.test.js` prüft die Grenzen, doppelte Ereignisse und Neustarts. `node tests/challenges.mjs` testet nach dem Build alle drei Aufgaben mit dem wirklichen Hafen, einschließlich Misserfolg, 2-s-Grenze für die Rücksetzung, freien Starts und Finale nach dem Ausstieg.
