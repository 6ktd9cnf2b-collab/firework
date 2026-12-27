# Wiederholung · #20

**J** startet den letzten Durchlauf. Im freien Spiel gehören alle Starts bis zum Ausklingen der Raketen und Stillstand der Hauptteile zur gleichen Aufnahme. Im Showmodus wird die letzte abgespielte Show verwendet. Eine neue Aufnahme ersetzt die alte im Arbeitsspeicher. Ein Reset erhält die Aufnahme. Beim Schließen der Datei verfällt sie.

**P** pausiert. **Zeitlupe** schaltet zwischen 0,25× und 1×. **C** wechselt durch Übersicht, Verfolgung und freie Kamera. Die freie Kamera reagiert auch in Zeitlupe und Pause mit normaler Geschwindigkeit. Mit WASD bewegen, Q/E für die Höhe, mit gedrückter Maus umsehen. **H** blendet die Bedienung aus und ein. **Beenden** setzt den Hafen zurück, stellt den freien Wind und den Schadensschalter wieder her und stoppt die Tonquellen. **L** öffnet den unveränderten Editor.

Wechsel zwischen Hafen und Stadt werden zum gleichen Simulationsschritt wiedergegeben. Beim Betreten der Stadt und beim Zünden merkt sich das Spiel deinen Standort und die Blickrichtung. Laufwege zwischen den Zündungen werden ausgelassen. Bei der Rückkehr zum Hafen startet die Kamera in der Übersicht.

Pro Aufnahme werden die ruhenden Gebäudeteile und Umgebungsobjekte, Starts mit Ziel, Startort, Zündverzögerung, Seed und Simulationsschritt sowie Wind- und Schadenswechsel gespeichert. Frühere dekorative Splitter und Rauch werden verworfen. Die Grenzen sind 1.280 Starts und 4.096 Zustandswechsel. Bei Überschreitung wird die laufende Aufnahme verworfen und die nächste Gruppe wieder aufgenommen. Keine Videodaten.

`node --test tests/snapshot.test.js` prüft das geräuschlose Wiederherstellen. `node tests/replay.mjs` vergleicht nach dem Build je drei Wiederholungen eines freien Finales mit Vorschäden (62 Öffnungen und Reaktionen zusammen) und der Beispielshow mit geändertem Seed und Wind (80 Ereignisse). Geprüft werden Ausgangs- und Endzustand, Kamerawechsel, Reihenfolge, Zeit auf einen Simulationsschritt genau, Pause, Geschwindigkeit, Stimmen und Editorinhalt.
