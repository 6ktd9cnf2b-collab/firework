# Spieltest · #23

**Als bestanden abgenommen.** Der Projektinhaber hat [#23](https://github.com/6ktd9cnf2b-collab/firework/issues/23) für Meilenstein 4 freigegeben. Bei der Abnahme lagen keine Erstspielerberichte oder Nachtestergebnisse vor. Die Zeitziele und Bewertungen sind daher empirisch unbelegt. Die automatisierten Testdaten prüfen nur die Funktionen und zählen in der Auswertung nicht mit.

## Ablauf

1. Nach `npm run build` die Datei `dist/Spieltest.html` lokal öffnen. Sie funktioniert ohne Server. Alternativ die normale Datei mit dem Zusatz `#spieltest` öffnen. Das normale Spiel lädt den Fragebogen nur auf ausdrücklichen Aufruf. Es werden keine Daten übertragen.
2. Fünf verschiedene Personen ohne Vorkenntnisse einzeln testen lassen. Pro Person eine neue private Browsersitzung verwenden, den Durchgang **Erster Kontakt** wählen und die Aufgaben lesen lassen. Bei Bedarf die Aufgaben neben dem Bildschirm bereitlegen. Keine Tasten erklären. Auf Wunsch helfen und den Zeitpunkt und die Art der Hilfe notieren.
3. Die Person selbst auf **Spieltest starten** klicken lassen. Eine Rakete zünden, Variante und Größe wechseln, eine große Blüte ansehen, ein Gebäude zum Einsturz bringen, zurücksetzen und eine kurze eigene Show aus mindestens zwei Einträgen abspielen. Danach Zeit für freie Wiederholungen lassen.
4. Über **Test beenden** den Fragebogen aufrufen. Auch erfolglose Versuche erfassen. Vor dem Export Hilfen vor dem ersten Start, weitere Hilfen, freiwillige Wiederholungen, Spaß und Verständlichkeit von 1 bis 5 sowie je eine konkrete Lieblingsszene und einen störenden Moment eintragen. Keine persönlichen Angaben. Die erste Hilfen-Checkbox wird beim Öffnen der Hilfe vor der ersten Zündung vorbelegt.
5. Pro Person genau eine geprüfte JSON-Datei nach `reports/study/` legen. `node tools/study.mjs reports/study` wertet Durchgänge getrennt aus. Die Rohdateien und Freitexte bleiben lokal. Für das Projekt nur zusammengefasste Ergebnisse und anonymisierte Beispiele verwenden.

Die Uhr misst reale Sekunden einschließlich Pausen und Ausflügen in die Stadt. Nur Hafenaktionen zählen für die Aufgaben. In der Stadt platzierte Feuerwerkskörper bleiben auch dann unberücksichtigt, wenn sie erst nach der Rückkehr zum Hafen zünden. Fehlende Aktionen bleiben `null`. Erfasst werden die erste freie Zündung, Auswahl einer anderen Variante, Betätigung der Größenwahl, große oder gigantische Öffnung, Schaden, vollständiger Einsturz, Zurücksetzen nach Schaden und das Abspielen einer bearbeiteten Show. Die beobachtende Person prüft die tatsächliche Durchführung. Das Spiel vergibt keine Kennung und kann Mehrfachteilnahmen nicht erkennen.

## Entscheidung und Nachtest

Mindestens vier der fünf Personen sollen **beide** Zeitziele erreichen. Erststart ohne Hilfe in höchstens 30 Sekunden, Wechsel von Variante und Größe, Schaden und Reset innerhalb von 180 Sekunden. Der Median des Spielspaßes soll mindestens 4 erreichen. Die Verständlichkeit separat auswerten. Die beiden häufigsten Probleme anhand der Beobachtungen und konkreter Beispiele prüfen, bei Gleichstand nach Auswirkung auf die Aufgaben priorisieren. Änderungen mit Bezug zum Problem dokumentieren, anschließend dieselben Aufgaben mit der Auswahl **Nachtest** prüfen und offene Punkte festhalten. Kein Nachtest ersetzt einen Erstkontakt.

`node tests/study.mjs` prüft Einstieg, Aufgaben, Dialog und JSON-Export. `node --test tests/study.test.js` prüft die lokale Auswertung mit künstlichen Eingabedaten.
