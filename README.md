# Parliamo! Italienisch lernen mit den eigenen Unterlagen

Eine Lern-App für das Smartphone, die den wöchentlichen Italienischunterricht ergänzt. Fotos von Arbeitsblättern, Grammatikübersichten und Notizen werden von einer KI gelesen und in neue, spielerische Übungen verwandelt. Die App ist auf Lernende über 60 auf dem Niveau A1 zugeschnitten: große Schrift, große Schaltflächen, kurze Einheiten, keine Strafen für Fehler.

## Funktionen

- **Persönliches Training ohne KI:** Ein Assistent fragt nach Zeit, Inhalt, Übungsart und Schwierigkeit und stellt daraus ein Training zusammen. Grundlage sind 17 Grammatikthemen und 16 Wortschatzthemen in `js/content.js`. Zusammenstellungen lassen sich als Lieblingstraining merken.
- **Ganze Sätze sprechen und schreiben:** Die Lernenden übersetzen einen Satz, antworten auf eine Frage oder geben einen beliebigen Satz ein. Die Verbesserung wird Wort für Wort hervorgehoben und kurz erklärt. Mit KI-Zugang prüft die KI jeden Satz. Ohne KI vergleicht die App mit einem Mustersatz oder sucht nach häufigen Fehlern (`js/sentence.js`). Unter „Meine Sätze“ lassen sich die Korrekturen für den Unterricht teilen.
- **Einstufung und Tagesempfehlung:** Neue Personen schätzen sich selbst ein oder machen einen kurzen Test. Danach schlägt die App täglich ein passendes Thema vor.
- **Unterbrechen und weitermachen:** Eine angefangene Übung wird gespeichert und bis zu drei Tage auf der Startseite angeboten.
- **Fotos aus dem Unterricht:** Kamera oder Fotomediathek, bis zu sechs Bilder pro Lektion. Daraus entstehen Wortliste, Grammatikkarten, Verbtabellen, eine kleine Geschichte, ein Kultur-Häppchen und 14 bis 18 Aufgaben.
- **Weiterführende Aufgaben:** Auf Knopfdruck erzeugt die KI neues Material zu einer Lektion in einer neuen Alltagssituation, abgestimmt auf das aktuelle Niveau und auf die Wörter, die noch schwerfallen.
- **Übungsarten:** Wortkarten, Auswahlaufgaben in beide Richtungen, Hörverstehen, Lückentexte, Satzbau, freies Schreiben, Paare zuordnen, Nachsprechen, Lesetexte mit Verständnisfragen.
- **Spiele:** Memory, Verb-Trainer, Hör-Training, Satzbau, Aussprache, Wiederholung.
- **Anpassung an das Niveau:** Fünf Stufen. Richtige Antworten heben die Stufe langsam an, Fehler senken sie. Die Stufe lässt sich auch fest einstellen.
- **Wiederholung in wachsenden Abständen:** Jedes Wort wandert durch sechs Fächer (Leitner-System) und kommt nach 1, 2, 4, 9 und 21 Tagen wieder.
- **Motivation:** Tagesziel, Lernserie, Punkte, Abzeichen, Wochenübersicht.
- **Mehrere Personen:** Jede Person hat ein eigenes Profil mit eigenem Lernstand. Die Lektionen werden geteilt.
- **Ohne KI nutzbar:** Die eingebaute Übungsbibliothek und die Möglichkeit, Wörter selbst einzutippen.

## Einrichtung für die Eltern (ohne Anmeldung)

Die App wird über GitHub Pages ausgeliefert: <https://giiggii.github.io/Italienisch-Lern-App-/>

**Einmalig durch ein Familienmitglied**

1. Unter <https://aistudio.google.com/apikey> mit einem Google-Konto einen kostenlosen Gemini-API-Schlüssel erzeugen. Alternativ funktioniert ein kostenpflichtiger Claude-API-Schlüssel (beginnt mit `sk-ant-`).
2. Die App auf dem eigenen Gerät öffnen, unter **Mehr → KI-Zugang für Fotos** den Schlüssel eintragen und **Zugang testen** antippen.
3. **Einrichtungslink für ein weiteres Handy** antippen und den Link an die Eltern senden.

**Auf jedem iPhone der Eltern**

1. Den Einrichtungslink in **Safari** öffnen. Der KI-Zugang wird dabei automatisch gespeichert.
2. Auf das Teilen-Symbol tippen (je nach Einstellung zuerst das Seitenmenü öffnen), **Zum Home-Bildschirm** wählen und **Als Web-App öffnen** eingeschaltet lassen.
3. Die App künftig immer über das neue Symbol öffnen und beim ersten Start den Vornamen eintragen. Falls dort der KI-Zugang fehlt, den Schlüssel einmal unter **Mehr** einfügen.

Danach ist keine Anmeldung nötig. Der Lernstand wird automatisch auf dem Gerät gespeichert. Fotos werden in der App über **Foto aufnehmen** (Kamera) oder **Aus meinen Fotos wählen** (Mediathek) hinzugefügt. Eine fertige Lektion lässt sich über **Lektion an ein anderes Handy senden** weitergeben.

Der Schlüssel steht nicht im öffentlichen Programmcode. Er liegt nur auf den Geräten und im versendeten Einrichtungslink.

## Als App auf dem Computer

- **Chrome oder Edge:** Die Seite öffnen und das Installationssymbol in der Adresszeile oder **Mehr → Als App installieren** wählen.
- **Safari auf dem Mac:** **Ablage → Zum Dock hinzufügen**.

Der Lernstand liegt auf jedem Gerät getrennt. Unter **Mehr → Daten** lässt er sich als Datei übertragen. Auf großen Bildschirmen steht die Navigation links, Zifferntasten wählen eine Antwort und die Eingabetaste bestätigt.

## Testfassung und Freigabe

- `index.html` lädt die freigegebene Fassung aus `app/`. Diese Seite nutzen die Lernenden.
- `test.html` lädt den aktuellen Entwicklungsstand aus `css/` und `js/` und verwendet einen eigenen Speicher.
- `python3 build.py --release` übernimmt den Entwicklungsstand nach `app/`. Dabei werden auch die Versionsnummer und die Dateiliste in `sw.js` aktualisiert.

## Entwicklung

Die Quelldateien liegen in `css/` und `js/`. `python3 build.py` fügt sie zu `parliamo.html` zusammen. Für das Hosting auf GitHub Pages siehe „Testfassung und Freigabe“.

## Datenschutz

- Lernstände, Profile und Lektionen liegen ausschließlich im lokalen Speicher des Browsers auf dem Gerät.
- Fotos werden auf dem Gerät verkleinert, zur Auswertung an den eingerichteten KI-Dienst (Google Gemini oder Claude) gesendet und in der App nicht gespeichert.
- Eigene Sätze werden nur mit eingerichtetem KI-Zugang zur Korrektur gesendet. Tonaufnahmen gehen nur dann an Google Gemini, wenn die Spracherkennung des Browsers nicht zur Verfügung steht und ein Gemini-Schlüssel eingetragen ist. Die Spracherkennung des Browsers kann den Ton je nach Hersteller ebenfalls an einen Server senden.
- Unter **Mehr → Daten** lässt sich eine Sicherung speichern und auf einem anderen Gerät einspielen.

## Bekannte Grenzen

- Fotos werden in mehreren Schritten ausgewertet: jedes Foto einzeln und vollständig, dann eine zweite Durchsicht, dann die Übungen. Ein dichtes Blatt braucht rund sieben Anfragen und etwa eine Minute. Unleserliche Stellen nennt die Lektion ausdrücklich.
- Auf dem iPhone blieb die Sprachausgabe von Safari stumm. Dort spielt die App deshalb eigene Tondateien ab (Ordner `ton/`). Texte aus eigenen Lektionen spricht eine freie italienische Stimme, die auf dem Gerät rechnet (Ordner `stimme/`, einmalig rund 25 MB). Dafür werden keine Daten gesendet. Diese Gerätestimme ist bei einzelnen Wörtern weniger deutlich als die fertigen Tondateien. Lizenzen stehen in `stimme/LIZENZEN.md`. Kommen eingebaute Inhalte hinzu, erzeugt `werkzeug/ton.py` die fehlenden Dateien. Der Hörtest unter „Mehr“ probiert alle Wege durch.
- Das kostenlose Gemini-Kontingent ist zeitweise überlastet. Die App nimmt deshalb zuerst die schnellen Flash-Lite-Modelle, begrenzt jeden Versuch zeitlich und weicht auf ein anderes Modell aus. Ein Foto dauert meistens unter einer halben Minute.
- Ein kostenloses ChatGPT-Konto enthält keinen API-Zugang. Nutzbar ist es über „Ohne KI-Zugang: Umweg über ChatGPT“ mit Kopieren und Einfügen.
- In Apps auf dem Home-Bildschirm des iPhones stellt WebKit die Spracherkennung des Browsers nicht bereit (WebKit-Fehler 225298). Die App nimmt dort auf und lässt Gemini mitschreiben. Ohne Schlüssel bleibt das Diktat der iPhone-Tastatur, dafür muss die italienische Tastatur hinzugefügt sein.
- Eine Spracherkennung glättet manchmal Fehler oder versteht etwas falsch. Der erkannte Text lässt sich deshalb vor der Prüfung ändern.
- Die Prüfung ohne KI findet nur eindeutige Fehler wie falsche Artikel, Verbformen, verschmolzene Präpositionen und Akzente.
- Die Vorlesestimme stammt vom Gerät. Auf dem iPhone lässt sich unter **Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Italienisch** eine hochwertigere Stimme laden.
- Safari löscht lokal gespeicherte Daten einer Website nach sieben Tagen Safari-Nutzung ohne Besuch. Apps auf dem Home-Bildschirm sind davon ausgenommen und haben einen eigenen, von Safari getrennten Speicher (<https://webkit.org/tracking-prevention/>). Die App sollte deshalb immer über das Symbol geöffnet werden. Wird das Symbol gelöscht, geht der Lernstand verloren, sofern keine Sicherung besteht.
