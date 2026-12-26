# Showeditor · #19

Mit **L** öffnet sich die Zeitleiste. Ein Klick in eine Spur wählt Ort und Zeitpunkt für einen neuen Start. Felder ausfüllen und **Einfügen** drücken. Zum Bearbeiten eine Marke auswählen und **Übernehmen** drücken oder die Marke horizontal ziehen. **Kopieren** setzt die Kopie eine Sekunde später ein. **Rückgängig** (Strg/⌘ + Z) kennt die letzten 50 Änderungen. Mit **Abspielen**, **Neu starten** und **Beenden** lässt sich eine Show ausprobieren. Beim erneuten Öffnen des Editors bleiben die Einträge erhalten.

![Drei Spuren mit gleichzeitigem Start und Salven](editor.png)

Das Beispiel hat 14 Einträge, 38 Starts, drei Startorte, simultane Blütenfolgen und eine Pause zwischen der Salve bei 6 s und dem Abschnitt bei 12 s. Einträge sind bis 180 s möglich. Pro Show gelten 256 Einträge und 40 gleichzeitig aktive Raketen. Ziele werden in Metern am Hafen angegeben. Die Salve verteilt fünf Raketen in Abständen von 23 Simulationsschritten.

**Speichern** und **Laden** nutzen einen lokalen Browserplatz. Für andere Geräte, verschobene HTML-Dateien oder gesperrten Browserspeicher **Export** und **Import** verwenden. Das JSON-Format v1 enthält Windrichtung, Schäden, Zufallsstartwert und alle Einträge mit Zeit in Schritten zu 1/120 s. Dateien werden vor dem Austausch geprüft. Ein Import überschreibt den Browserplatz erst bei explizitem Speichern.

Geprüft mit `node --test tests/show.test.js` und nach dem Build mit `node tests/editor.mjs`. Der Vergleich umfasst die Start- und Öffnungsfolge bei 30, 59, 120 und 144 Hz, die Browserprüfung auch Defekte, unbekannte Versionen, Export und erneutes Abspielen.
