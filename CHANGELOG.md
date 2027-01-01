# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden hier dokumentiert.

## [1.5.3] - 2027-01-01

**Deine Mails und deine Einteilung der Aufgaben gehen nicht mehr verloren, wenn du den Vault wechselst oder Notizen umbenennst.** Das Morgenbriefing zählt nur noch Mails, die wirklich auf eine Antwort warten, und sagt dir, von wann der Stand ist.

### Hintergrund

- **Auslöser:** Wer den Vault wechselte, während noch eine Mail verschickt, verschoben oder abgerufen wurde, konnte Mails aus der Liste in der App verlieren oder im falschen Vault wiederfinden. Die Mails auf dem Mailserver waren davon nicht betroffen.
- **Mails und Vaults:** Jede Änderung landet jetzt in dem Vault, in dem du sie begonnen hast. Die App trägt nur noch deine einzelne Änderung ein, statt die ganze Liste neu zu schreiben.
- **Mehrere Geräte:** Wird eine Änderung erst später gespeichert, überschreibt sie keine neuere Entscheidung mehr.
- **Verschieben:** Nach dem Verschieben trifft „Gelesen“ immer die richtige Mail. Lehnt der Mailserver das Verschieben ab, sagt die App das.
- **Gesendete Mails:** Kann die App die Kopie einer gesendeten Mail nicht gleich speichern, weist sie dich darauf hin.
- **Einteilen:** Benennst du eine Notiz in der App um oder verschiebst sie, bleibt deine Einteilung erhalten. Worauf du wartest, bleibt beim erneuten Aufschieben stehen.
- **Jetzt wichtig:** Hast du etwas zugesagt, bleibt es auch nach deiner Antwort stehen, wenn es überfällig ist.
- **Workflows:** „Antwort erhalten“ startet auch bei Antworten, die die App als nicht relevant einstuft.
- **Grenzen:** Kann die App eine Änderung an der Mailliste nicht speichern, holt sie das nach, solange sie läuft. Beendest du sie vorher, geht diese Änderung verloren. Benennst du Notizen außerhalb der App um, zieht die Einteilung nicht mit.

## [1.5.2] - 2026-12-30

**Der Agent bringt Webrecherchen jetzt auch mit einem kleinen Kontextfenster zu Ende.** Das betrifft vor allem lokale Server wie llama.cpp. Der Agent behält beim Lesen genug Platz, um das Ergebnis zu schreiben, und du siehst bei jeder Quelle, wenn er nur den Anfang der Seite gelesen hat.

### Hintergrund

- **Auslöser:** Mit einem lokalen Server las der Agent im Test so viele Webseiten, dass kein Platz mehr zum Schreiben blieb. Der Lauf endete dann ohne Notiz.
- **Platz zum Schreiben:** Lange Trefferlisten und Webseiten werden gekürzt, bevor es eng wird. Der Agent öffnet erst gefundene Seiten, bevor er weitersucht, wenn der Platz knapp ist.
- **Ehrliche Quellen:** Hat der Agent eine Seite nur zum Teil gelesen, steht das in der Quellenliste der Notiz.
- **Entwürfe bleiben erhalten:** Scheitert ein Lauf, nachdem die App einen Text beanstandet hat, bekommst du den letzten Entwurf mit dem Hinweis „bitte prüfen“. Ein fertiges Ergebnis wird dadurch nie ersetzt.
- **Nachbessern:** Auch bei einer Webrecherche kann der Agent sein Ergebnis jetzt noch korrigieren. Es bleibt bei einer Datei.
- **Behoben:** Schrieb das Modell selbst eine Quellenliste, konnten beim Aufräumen Kapitel dahinter verloren gehen.
- **Mehr Platz:** Ist das Kontextfenster klein, weist der Agent im Lauf darauf hin. Für llama.cpp stellst du es in den Einstellungen unter „KI“ ein. Ein größeres Fenster braucht mehr Arbeitsspeicher.
- **Grenzen:** Mit kleinem Fenster liest der Agent weniger Seiten. Manche Webseiten lassen sich weiterhin nicht öffnen, zum Beispiel wenn sie auf eine Adresse mit „www“ weiterleiten. Prüfe wichtige Aussagen selbst an der Quelle.

## [1.5.1] - 2026-12-28

**In den Einstellungen siehst du jetzt, wofür sich das lokale Modell Muse Glimmer 1.5 eignet.** Bisher stand dort bei jeder Funktion ein Fragezeichen. Geeignet ist es für den Agenten, für Aufgaben und Zusammenfassungen aus Mails und für den Projekt-Status; beim Gehirn gibt es einen Vorbehalt.

### Hintergrund

- **Auslöser:** Muse Glimmer ließ sich schon auswählen, die App konnte aber nicht sagen, wie gut es für die einzelnen Funktionen taugt.
- **Agent:** In fünf Aufträgen mit je drei Läufen lieferte Muse Glimmer 14 von 15 Mal ein fehlerfreies Ergebnis, Qwen 3.8 unter gleichen Bedingungen 8 von 15 Mal.
- **Mails:** Aufgaben und Fristen fand es in allen Testmails. Es hält aber manche Mail für antwortpflichtig, die es nicht ist. Unter „Zu beantworten“ kann deshalb mehr stehen als nötig.
- **Gehirn:** Der Tagesrückblick ist sauber aufgebaut, nannte im Test aber eine Mail als offen, die keine Antwort braucht.
- **Wo du es findest:** Einstellungen, „KI & Modelle“, unter dem Standardmodell. Ein Klick auf eine Funktion zeigt die Gründe.
- **Unter der Haube:** Die Werkzeuge, mit denen die App gebaut wird, sind auf neuem Stand. Bekannte Lücken darin sind geschlossen; die installierte App war davon nicht betroffen.
- **Grenzen:** Gemessen wurde auf einem Mac mit 32 GB und je drei Durchgängen. Das Modell belegt rund 19 GB Arbeitsspeicher. Für Rechner mit 16 GB oder weniger ist es zu groß.

## [1.5.0] - 2026-12-27

**„Jetzt wichtig“ zeigt dir oben in „Aufgaben & Termine“ die höchstens sieben Vorgänge, die als Nächstes dran sind.** Mails und Aufgaben zur selben Sache stehen dort in einer Zeile, mit Antworten, Später und Erledigt. In der geöffneten Mail siehst du den ganzen Verlauf und ob schon jemand geantwortet hat.

### Hintergrund

- **Auslöser:** Gehen Mails oft hin und her, entstanden zu einer Sache viele ähnliche Aufgaben, und der Überblick ging verloren.
- **Jetzt wichtig:** Oben steht, was drängt, darunter, wer auf dich wartet. Alles Übrige bleibt hinter „weitere anzeigen“ erreichbar. Nach „Später“ kommt ein Vorgang zum genannten Tag wieder oder sobald eine neue Mail dazu eintrifft. Beides lässt sich zurücknehmen, solange das Fenster offen ist.
- **Neues Aussehen:** Alle Aufgaben stehen als Karten mit Kalenderblatt da. Ein Klick klappt eine Karte auf; Text, Datum und Schlagwörter änderst du dort.
- **Einteilen:** Wer viele offene Aufgaben hat, geht sie einzeln durch: jetzt dran, später oder erledigt.
- **Mailverlauf:** Über einer Mail öffnet „Verlauf“ alle Mails dazu der Reihe nach, ohne die wiederholten Zitate. Darunter stehen die offenen Aufgaben des ganzen Verlaufs.
- **Schon beantwortet?** Hat jemand aus deinem Haus geantwortet, steht das an der Aufgabe. Abgehakt wird nichts von selbst.
- **Mailliste:** Kleine Symbole zeigen, ob eine Mail eine Antwort braucht, eine Aufgabe enthält oder beantwortet ist. „Nur relevante“ lässt auch Mails stehen, die noch nicht ausgewertet sind, eine Antwort brauchen oder eine laufende Frist nennen.
- **Fristen:** Nennt eine Mail kein Datum, bekommt die Aufgabe auch keines mehr. Bisher setzte die App dann den nächsten Tag ein.
- **Grenzen:** Welche Aufgaben und Fristen in einer Mail stecken, erkennt ein Sprachmodell, und es kann etwas übersehen. Schau bei wichtigen Mails weiter selbst hinein. „Später“ und „Einteilen“ gelten nur auf dem Gerät, auf dem du sie benutzt. Aufgaben ohne Frist zeigt eine ältere Version nicht im Aufgabenfenster; sie stehen weiter in der Notiz.

## [1.4.47] - 2026-12-26

**Der Agent wertet Ordner mit vielen Dateien auf deinem Rechner deutlich schneller aus und lässt keine Befunde mehr stillschweigend weg.** Brauchst du nur eine Notiz, ein Word-Dokument oder eine Excel-Tabelle, startet ein lokales Modell auf Wunsch schneller. Und frühere Gespräche im Petrol-Chat kannst du jetzt im Volltext durchsuchen.

### Hintergrund

- **Auslöser:** Bei einem Ordner mit zwanzig Rückmeldungen brauchte der Agent im Test rund 21 Minuten. Viele Dateien wurden doppelt gelesen, und beim Zusammenfassen konnten einzelne Befunde verloren gehen, ohne dass es auffiel.
- **Ordner auswerten:** Lokale Modelle bekommen jetzt weniger Dateien auf einmal, und die Befunde sind nach Datei geordnet. Derselbe Auftrag dauerte danach rund 8 Minuten.
- **Nichts verschwindet still:** Fehlt beim Kürzen ein Befund, bleibt er im Original stehen. Liefert das Modell für Dateien keine brauchbare Antwort, versucht es der Agent noch einmal und nennt danach die Dateien, die nicht ausgewertet sind.
- **Ergebnis eingrenzen:** Neben „Erst abstimmen“ steht jetzt die Auswahl „Ergebnis“. Mit „Notiz, Word, Excel“ liest das Modell eine kürzere Anleitung: im Test 51 statt 93 Sekunden bis zum ersten Schritt. Präsentationen, Zeichnungen, Pinnwände und HTML-Seiten gibt es in diesem Auftrag dann nicht. Voreingestellt bleibt „Alle Formate“.
- **Gespräche durchsuchen:** Die Suche im Verlauf des Petrol-Chats findet auch Text aus den Gesprächen und zeigt die passende Stelle. Sie läuft auf deinem Rechner und legt keinen lesbaren Suchindex an.
- **Behoben:** Nach „Erst abstimmen“ rechnet der Agent den freien Platz richtig. Passt die Anleitung eines Skills nicht mehr hinein, gilt er nicht länger als benutzt. Word-Formulare lassen sich auch im letzten Schritt noch ausfüllen.
- **Grenzen:** Die Zeiten stammen aus je drei Läufen mit Muse Glimmer auf einem Mac mit 32 GB. Andere Modelle und langsamere Rechner sind nicht gemessen. Prüfe wichtige Ergebnisse weiterhin selbst.
- **Noch nicht auf 1.4.45?** Diese Version enthält auch deren Sicherheitskorrekturen und den verbesserten Sync. Wenn du den Sync nutzt, aktualisiere bitte zuerst alle Geräte.

Sicherheitsupdate: ja

## [1.4.46] - 2026-12-24

**Der Agent arbeitet mit Muse Glimmer deutlich schneller und verliert bei großen Aufträgen keine fertigen Ergebnisse mehr.** Wird der Platz zum Lesen knapp, schreibt er sein Ergebnis jetzt zu Ende. Du musst dafür nichts einstellen.

### Hintergrund

- **Auslöser:** Beim Test von Muse Glimmer brauchte der Agent für eine einfache Frage sieben Minuten. Das Modell las seine Anleitung bei jedem Schritt von vorn.
- **Tempo:** Der Agent gibt Ollama jetzt auch das Nachdenken des Modells zurück, dadurch bleibt das Gelesene erhalten. Dieselbe Aufgabe dauerte im Test 1:31 statt 5:04 Minuten. Bei Qwen 3.8 änderte sich die Dauer nicht.
- **Fertige Ergebnisse:** War der Platz zum Lesen fast voll, hielt die App das Gespräch manchmal fälschlich für abgeschnitten und verwarf eine fertige Notiz. Das ist behoben.
- **Voller Speicher:** Wird es eng, lässt der Agent zuerst das Nachdenken weg und behält deine Inhalte.
- **Grenzen:** Der Zeitgewinn gilt für Ollama und ist mit je einem Lauf auf einem Mac gemessen. Bei sehr großen Ordnern kann ein Modell weiterhin Dateien auslassen; der Agent warnt, wenn der Platz knapp war.
- **Noch nicht auf 1.4.45?** Diese Version enthält auch deren Sicherheitskorrekturen und den verbesserten Sync. Wenn du den Sync nutzt, aktualisiere bitte zuerst alle Geräte.

## [1.4.45] - 2026-12-23

**Beim Sync gehen keine Notizen mehr verloren, wenn du Ordner verschiebst oder auf zwei Geräten arbeitest: Im Zweifel bleiben beide Fassungen erhalten.** Auch beim Verschieben und Umbenennen ersetzt die App keine vorhandene Datei mehr ohne Rückfrage. Wenn du den Sync nutzt, aktualisiere bitte zuerst alle Geräte und verschiebe oder bearbeite erst danach wieder Notizen.

### Hintergrund

- **Auslöser:** Kam eine Notiz an einen Ort zurück, an dem sie früher schon einmal gelöscht oder von dem sie weggeschoben worden war, hielt der Sync sie für gelöscht. Sie konnte dann auf allen Geräten verschwinden.
- **Sync:** Neue und zurückgekehrte Notizen landen nicht mehr im Papierkorb. Wurde eine Notiz auf einem Gerät gelöscht und auf dem anderen bearbeitet, bleibt die bearbeitete. Bei einem Konflikt wird die unterlegene Fassung gesichert.
- **Gelöschte Fassungen:** Der Sync-Server hebt sie 90 Tage auf, auch wenn am selben Ort inzwischen eine neue Notiz liegt. Du findest sie in den Sync-Einstellungen unter „Gelöschte Dateien“.
- **Löschbremse:** Will ein Abgleich auffällig viele Dateien löschen, hält die App an und zeigt die Liste der betroffenen Dateien. „Sync erzwingen“ gilt nur für diese Liste.
- **Ordner:** Nach dem Umzug eines Ordners bleibt auf den anderen Geräten keine leere Hülle mehr stehen.
- **Verschieben und Umbenennen:** Offene Tabs, Lesezeichen und die Graph-Ansicht ziehen mit. Ist der Zielname schon vergeben, fragt die App; eine ersetzte Datei liegt danach im Papierkorb.
- **Sync einrichten:** Ein Klick neben das Einstellungsfenster verwirft halb ausgefüllte Angaben nicht mehr.
- **Muse Glimmer:** Das Modell funktioniert jetzt mit Websuche, Agent und Telegram und antwortet in der Websuche deutlich schneller. Muse Glimmer, GLM und Kimi haben eigene Logos.
- **Neue Skills im Katalog:** Folienentwurf, Jahresbericht-Kennzahlen, Handreichung und Angebotsvergleich.
- **Sicherheit:** Bekannte Lücken in Bibliotheken zum Lesen von Mails, Webseiten und Word-Dateien sind geschlossen.
- **Grenzen:** Der Schutz wirkt erst vollständig, wenn alle Geräte aktualisiert sind. Bearbeitest du dieselbe Notiz genau gleichzeitig auf zwei Geräten, wird die unterlegene Fassung gesichert, die App weist aber nicht eigens darauf hin. Word-, Excel- und PowerPoint-Dateien überträgt der Sync nicht.

Sicherheitsupdate: ja

## [1.4.43] - 2026-12-19

**Updates kommen jetzt auf deinen Befehl: „Nach Updates suchen …“ steht im Menü, und geladen wird erst nach deinem Klick.** Ein eigenes Fenster zeigt, was neu ist, lädt mit Fortschrittsanzeige und startet die App auf Wunsch neu. Beim Start prüft die App weiterhin, sagt aber nur Bescheid.

### Hintergrund

- **Auslöser:** Bisher lud die App jedes Update sofort nach dem Start im Hintergrund und spielte es auf dem Mac beim Beenden ein. Wer gerade unterwegs oder in einer Präsentation war, hatte darauf keinen Einfluss.
- **Wo der Befehl steht:** Auf dem Mac im App-Menü unter „Über MindGraph Notes“, unter Windows und Linux im Menü „Hilfe“. Zusätzlich in Einstellungen → Allgemein und in der Befehlspalette.
- **Das Update-Fenster:** Es zeigt die neue Version mit ihren Neuerungen, lädt nach „Jetzt laden“ und bietet danach „Jetzt neu starten“ an. Auf dem Mac prüft das System das geladene Update erst; der Neustart-Knopf erscheint, wenn es fertig ist. Fehler stehen mit Grund da (kein Netz, GitHub nicht erreichbar, Signatur), statt als stilles „kein Update“. Hängt das Hauptfenster, antwortet die App mit einem Systemdialog.
- **Neues Menü:** Die App bringt jetzt ein eigenes Menü in der eingestellten Sprache mit, auf allen drei Systemen. ⌘W bzw. Strg+W schließt weiter den Tab; „Fenster schließen“ liegt auf ⇧⌘W bzw. Strg+Umschalt+W.
- **Sicherheitsupdates:** Ist ein künftiges Release als Sicherheitsupdate gekennzeichnet, lädt die App es weiterhin von selbst und sagt das.
- **Abhängigkeiten:** Das Prüfen eingespielter Plugin-Pakete nutzt eine neuere Bibliothek und bricht bei zu großen Einträgen früher ab.
- **Grenzen:** Auf dem Mac wird ein geladenes Update wie bisher beim nächsten Beenden eingespielt, auch nach „Später“. Unter Windows fragt das System vor dem Einspielen nach Administratorrechten; bei „Nein“ bleibt die App geschlossen. Die Linux-Fassungen und die portable Windows-Fassung aktualisieren sich nicht selbst, das Fenster öffnet dort die Release-Seite. Wirksam wird das alles erst ab dem nächsten Update nach diesem: dieses hier kommt noch auf dem alten Weg.

## [1.4.42] - 2026-12-19

**Der Agent zeichnet jetzt Schaubilder: ein Thema als Folge von Stationen zum Durchklicken oder als ein zusammenhängendes Bild mit Bereichen und Pfeilen.** Du nennst das Thema, die App setzt Anordnung, Farben, Pfeile und Sprungknöpfe. Auf Wunsch kommen erzeugte Bilder mit hinein.

### Hintergrund

- **Auslöser:** Für einen Vortrag oder ein Erklärvideo braucht es ein Bild, das einen Zusammenhang zeigt. Bisher konnte der Agent Mindmaps, Vier-Felder-Matrizen und Begriffsnetze zeichnen, aber keinen Ablauf und kein Zusammenspiel mehrerer Beteiligter.
- **Stationen:** Jede Station ist eine Folie im Format 16:9 mit Bausteinen wie Ablauf, Vergleich, Karten oder Kernaussage. Eine Startfolie mit Sprungkarten baut die App selbst. Im Ansichtsmodus von Excalidraw springen die Knöpfe von Station zu Station.
- **Gesamtbild:** Ein einziges Bild, das man Bereich für Bereich heranzoomt. Jeder Bereich hat eine Rolle (Quelle, Werkzeug, Mensch, Kern, Außen, Ergebnis), die seine Farbe bestimmt. Die App ordnet die Bereiche nach den Pfeilen von links nach rechts, führt Rückwege unten herum und sucht für jede Pfeilbeschriftung einen freien Platz. Eine Leiste oben links springt zu jedem Bereich.
- **Bilder:** Ein Titelbild und ein Bild je Station sind möglich, wenn du es verlangst. Die Bilder entstehen im selben Auftrag und liegen in der Zeichnung selbst. Die Bilderzeugung nutzt das neuere Modell Nano Banana 3.
- **Hängender Auftrag:** Wiederholt ein Modell denselben abgelehnten Aufruf dreimal wortgleich, endet der Auftrag jetzt mit dem Grund. Vorher verbrauchte er alle Arbeitsschritte, ohne dass etwas entstand.
- **Skill aktualisieren:** Wer den Skill „Schaubild“ schon im Vault hat, bekommt die neue Fassung nicht automatisch. Sie steht im Skill-Katalog der Einstellungen.
- **Grenzen:** Bei eingeschalteter Websuche entstehen keine Zeichnungen; der Agent sagt das jetzt und schreibt stattdessen eine Notiz. Ein Gesamtbild fasst zwei bis acht Bereiche, höchstens drei untereinander, und kennt keine Bilder. Bei mehrdeutigen Kreisläufen entscheidet eine Faustregel, welcher Pfeil der Rückweg ist. Ob ein Schaubild inhaltlich stimmt, prüft die App nicht.

## [1.4.41] - 2026-12-18

**Der Agent stellt seine Rückfragen jetzt mit Antworten zum Anklicken, und er liest JSON-Dateien.** Nach „Erst abstimmen“ wählst du je Frage einen Vorschlag und ergänzt bei Bedarf einen Satz. Eine aus Edumaps exportierte Map lässt sich anhängen, überarbeiten und als neue Map zurückschreiben.

### Hintergrund

- **Auslöser:** Auf drei Fragen des Agenten musste man bisher einen Text tippen, auch wenn die Antwort „ja, wie vorgeschlagen“ lautete. Und eine exportierte Edumap ließ sich nicht anhängen: „Dateityp nicht unterstützt“.
- **Antworten anklicken:** Unter jeder Frage stehen zwei bis vier Vorschläge als Knöpfe, der empfohlene zuerst. Ein zweiter Klick nimmt die Wahl zurück. Ohne jede Eingabe heißt der Knopf „Passt so – bauen lassen“. Hält ein Modell das Format nicht ein, steht der Fragenteil wie bisher als Text da.
- **JSON lesen:** Der Agent liest `.json`-Dateien, je Angabe eine Zeile. Leere Angaben und eingebettete Daten lässt er weg und sagt das. Eine Edumap zeigt er in der Form, in der er sie auch schreibt, und nennt, was beim Neuschreiben verloren geht (etwa Hintergrund und Sichtbarkeit).
- **Edumaps:** Eine Box darf jetzt 1 500 statt 800 Zeichen lang sein, damit sich in Edumaps gewachsene Maps zurückschreiben lassen.
- **Grenzen:** Die Knöpfe gibt es nur nach „Erst abstimmen“. Eine größere Map belegt bei einem lokalen Modell schnell das halbe Kontextfenster; der Agent fasst sie dann zusammen und weist darauf hin. Für eine wörtliche Übernahme das Kontextfenster in den Einstellungen anheben. Interne Dateien des Vaults lassen sich nicht anhängen.

## [1.4.40] - 2026-12-18

**Du kannst den Agenten jetzt begleiten, statt erst das fertige Ergebnis nachzuarbeiten.** Während er arbeitet, gibst du ihm Hinweise mit. Mit „Erst abstimmen“ zeigt er zuerst seinen Entwurf und höchstens drei Fragen und baut erst nach deiner Antwort. Eine neue Fassung ersetzt die vorige, statt weitere Karten anzulegen.

### Hintergrund

- **Auslöser:** Wer erst das fertige Ergebnis sieht, sitzt an der Nacharbeit oft so lange, als hätte er es selbst gebaut. Die Steuerung liegt deshalb beim Nutzer, nicht beim Modell.
- **Hinweis mitgeben:** Im laufenden Auftrag steht das Feld „Dem Agenten etwas mitgeben“. Der Hinweis kommt vor dem nächsten Arbeitsschritt an und wird im Protokoll abgehakt. Steht schon eine Datei, darf der Agent sie einmal neu schreiben. Was nicht mehr ankam, liegt nach dem Lauf im Antwortfeld.
- **Erst abstimmen:** Das Häkchen steht neben dem Startknopf. Im ersten Durchgang liest der Agent, bekommt aber kein Werkzeug, das schreibt, etwas übergibt oder am Rechner wirkt. Shell und Rechner-Steuerung fragt er erst im zweiten Durchgang an. Entwurf und Fragen stehen in zwei getrennten Flächen.
- **Ein Ergebnis je Format:** Schreibt der Agent dieselbe Präsentation oder Notiz noch einmal, ersetzt sie die vorige Fassung, höchstens zweimal. Vorher standen nach einem Lauf bis zu vierzehn Karten derselben Präsentation da.
- **Folien:** Eine Folie nur mit Überschrift und eine Folie nur mit Karten ohne Überschrift weist der Folienbauer ab; der Agent muss sie zusammenlegen.
- **Antworten bei offenen Karten:** Wer „mach das anders“ sagt, muss die bisherige Fassung nicht erst verwerfen. Offene Karten bleiben stehen und lassen sich nach dem Folgelauf noch übernehmen.
- **Anzeige:** Die Arbeitsschritte sind eingeklappt, das Antwortfeld wächst mit dem Text, und die Abschlussantwort ist formatiert statt mit sichtbaren Sternchen.
- **Schrift:** Agent und Chat sollen keine chinesischen, japanischen oder koreanischen Schriftzeichen mehr einstreuen. Das ist eine Anweisung an das Modell und wird im Ergebnis nicht nachgeprüft.
- **Grenzen:** „Erst abstimmen“ gibt es nicht bei Aufträgen mit Websuche und nicht in der Leiste unter der Notiz. Externe Dienste, die du ohne Rückfrage freigegeben hast, bleiben im ersten Durchgang nutzbar. Wie zuverlässig lokale Modelle einen Hinweis mitten im Lauf befolgen und sich an drei Fragen halten, ist nicht gemessen. Beim Ersetzen gewinnt die letzte Fassung, nicht die beste.

## [1.4.39] - 2026-12-17

**Die Einstellungen unter „KI & Modelle“ sagen jetzt an fünf Stellen genauer, was los ist.** Das Speicherbild nennt, wie viel Speicher weitere geladene Modelle belegen. Wird das Fenster des llama.cpp-Servers geschlossen, merkt die Seite das von selbst. Auf Windows-Rechnern ohne passende Grafikkarte führt ein Knopf direkt zu Ollama.

### Hintergrund

- **Speicherbild:** Läuft neben dem gewählten Modell ein weiteres, steckte dessen Speicher bisher unerklärt im Anteil „System und Programme“. Jetzt steht dabei, wie viel davon auf weitere geladene Modelle entfällt und welche das sind. Auf Rechnern mit eigener Grafikkarte zählt nur, was auf der Karte liegt.
- **Geschlossenes Server-Fenster:** Die Empfehlung sieht bei geöffneten Einstellungen alle zehn Sekunden nach, ob der llama.cpp-Server noch antwortet. Erst zwei ausgebliebene Antworten nacheinander gelten als „läuft nicht“, damit ein Server, der gerade rechnet, nicht fälschlich als beendet gilt.
- **Hinweis bei nicht erreichbarem llama.cpp:** Er nennt „Server starten“, wenn die App den Server auf diesem Rechner eingerichtet hat. Sonst bleibt es beim Weg über das Terminal.
- **Kopf der Seite:** Die Zahl der Modelle steht nur noch da, wenn die Verbindung besteht. Vorher stand eine alte Zahl neben „nicht erreichbar“.
- **Windows ohne passende Grafikkarte:** Ist PolyStrata gewählt, obwohl der Rechner keine oder eine zu kleine NVIDIA-Karte hat, steht in der PolyStrata-Karte ein Hinweis mit dem Knopf „Auf Ollama umstellen“.
- **Grenzen:** Die Zahl für den llama.cpp-Server im Speicherbild ist eine Untergrenze, weil sich sein Anteil im Grafikspeicher nicht vollständig messen lässt. Unter Windows und Linux erkennt das Speicherbild einen llama.cpp-Server noch nicht. Das geschlossene Server-Fenster und die beiden Windows-Fälle sind per Test abgesichert, aber nicht am Bildschirm geprüft.

## [1.4.38] - 2026-12-17

**Wer zwischen Ollama und PolyStrata oder llama.cpp wechselt, bekommt wieder schnelle Antworten.** Beim Wechsel zu einem lokalen Server gibt die App das in Ollama geladene Modell frei. Beim Wechsel zu Ollama sagt sie, wenn der andere Server noch läuft und geschlossen werden sollte.

### Hintergrund

- **Auslöser:** Auf einem Windows-Rechner brauchte eine kurze Begrüßung nach dem Umschalten von PolyStrata auf Ollama über eine Minute. Mit geschlossenem PolyStrata lief dasselbe Modell mit rund 150 Token pro Sekunde.
- **Ursache:** Beide Programme hielten ihr Modell gleichzeitig im Grafikspeicher. Das zweite fand dort keinen Platz mehr und rechnete auf dem Prozessor.
- **Wechsel zu PolyStrata, llama.cpp oder LM Studio:** Schaltest du in den Einstellungen von Ollama weg, oder klickst du in der Einrichtung auf Einrichten, Starten oder Verbinden, gibt die App die in Ollama geladenen Modelle frei. Das Suchmodell für den Vault-Index bleibt geladen. Startet der Server beim Öffnen der App von selbst mit, wird nichts freigegeben.
- **Wechsel zu Ollama:** Läuft PolyStrata oder der llama.cpp-Server noch, steht unter der Programmwahl ein Hinweis, dessen Fenster zu schließen. Die App beendet den Server nicht selbst, weil er in einem eigenen Fenster läuft und auch von anderen Programmen genutzt werden kann.
- **Grenzen:** Geprüft ist das auf einem Mac mit llama.cpp; unter Windows mit PolyStrata ist diese Fassung noch nicht gelaufen. Modelle, die ein anderes Programm in Ollama geladen hat, werden beim Wechsel ebenfalls freigegeben. Ein laufendes LM Studio erkennt der Hinweis nicht.

## [1.4.37] - 2026-12-16

**Wer von Ollama auf den empfohlenen llama.cpp-Server wechselt, füllt damit nicht mehr den Arbeitsspeicher.** Beim Klick auf „Server starten“ gibt die App die in Ollama geladenen Modelle vorher frei. Läuft der Server nicht, zeigt die Einstellungsseite das an und bietet den Start direkt an. Die Seite „KI & Modelle“ ist außerdem verständlicher geordnet.

### Hintergrund

- **Auslöser:** Auf einem Rechner mit 32 GB lagen nach dem Wechsel zwei große Modelle gleichzeitig im Speicher: das zuletzt genutzte in Ollama und das neue im llama.cpp-Server. Der Rechner wurde dadurch sehr langsam.
- **Freigabe:** Die App gibt die Ollama-Modelle frei, wenn du in der Empfehlung auf „Server starten“ klickst oder den Server mit anderem Kontextfenster neu startest. Das Suchmodell für den Vault-Index bleibt geladen. Startet der Server beim Öffnen der App von selbst mit, wird nichts freigegeben, ebenso nicht, während die App gerade über Ollama arbeitet.
- **Anzeige bei gestopptem Server:** Bisher stand in der Empfehlung „Verbunden“, auch wenn der Server nicht lief; zum Starten blieb nur ein Neustart der App. Jetzt gibt es den Knopf „Server starten“. Lädt der Server gerade sein Modell, steht das da. Sobald er antwortet, aktualisiert sich die Seite von selbst.
- **Fremder Server:** Antwortet auf dem Port ein Server mit einem anderen Modell oder ein fremdes Programm, gilt das nicht mehr als „Verbunden“.
- **Server neu starten:** Der Neustart konnte kurz nach einem Start scheitern, nachdem der alte Server schon beendet war. Das ist behoben.
- **KI & Modelle:** Die Wahl des Programms (Ollama, LM Studio, PolyStrata, llama.cpp) steht jetzt unter der Empfehlung als erste Zeile der Karte „Modelle“. Smart Connections steht direkt unter dem Vault-Index. Das „Suchmodell für ähnliche Notizen“ heißt nach seinem Geltungsbereich „Suchmodell für Vault-Index und Projekte“. Der Schalter für Folgefragen an die Notizen ist auch bei lokalen Servern wieder sichtbar.
- **Speicherbild:** Neben einem geladenen Modell las die App den gerade freien Grafikspeicher als feste Grenze und meldete, ein Kontextfenster passe auch ohne offene Programme nicht. Jetzt gilt der größte gemeldete Wert.
- **Grenzen:** Die Freigabe gilt bisher für llama.cpp auf Mac und Linux, noch nicht für PolyStrata unter Windows. Geprüft ist sie auf einem Mac; Linux und die neue Ordnung der Seite unter Windows sind ungeprüft. Modelle, die ein anderes Programm in Ollama geladen hat, werden beim Klick ebenfalls freigegeben.

## [1.4.36] - 2026-12-16

**Auf dem Mac bleibt die App nach einem Update nicht mehr unsichtbar hängen.** Bisher konnte sie beim Beenden stehen bleiben: Das Update wurde dann nicht eingespielt, und die App ließ sich nicht mehr starten, ohne jede Meldung. Bleibt sie jetzt beim Beenden stehen, wird sie nach zehn Sekunden von selbst beendet, und das Update läuft weiter.

### Hintergrund

- **Auslöser:** Nach „Neu starten“ für ein Update startete die App auf einem Mac nicht mehr. Die alte Instanz hatte ihre Fenster geschlossen, endete aber auch nach vier Minuten nicht. Der Rechner stand dabei unter hoher Speicherlast.
- **Zwei Folgen:** Der Update-Installer wartet auf das Ende der alten Instanz und spielt so lange nichts ein. Und weil je Profil nur eine Instanz laufen darf, beendete sich jeder neue Start sofort wieder.
- **Der Wächter:** Beim Beenden startet die App einen kleinen Hilfsprozess. Er wartet zehn Sekunden und beendet die App hart, falls sie dann noch läuft. Beendet sie sich normal, tut er nichts. Zu diesem Zeitpunkt sind die Fenster geschlossen und alles ist gespeichert.
- **Für Betroffene:** Der Wächter steckt erst in dieser Version. Bleibt die App beim Update von einer älteren Version hängen, hilft einmalig: in der Aktivitätsanzeige „MindGraph Notes“ sofort beenden. Das Update läuft danach von selbst weiter.
- **Windows und Linux:** Dort ist der Hänger nicht beobachtet; der Wächter gilt nur für den Mac.
- **Grenzen:** Warum die App beim Beenden stehen bleibt, ist nicht geklärt; der Wächter behebt die Folge, nicht die Ursache. Geprüft ist er mit einer künstlich angehaltenen App, nicht mit dem echten Hänger. Bleibt die App schon früher im Beenden stehen, greift er nicht.

## [1.4.35] - 2026-12-16

**Mails aus einem Microsoft-365-Konto kommen wieder unversehrt beim Empfänger an.** Bisher fehlten in längeren Mails einzelne Buchstaben, und an ihrer Stelle stand ein Gleichheitszeichen. Wer über ein Microsoft-Konto versendet, sollte diese Version zeitnah installieren. Außerdem bringt die Hausstil-Vorlage für Präsentationen zehn weitere Folienformen mit.

### Hintergrund

- **Auslöser:** Eine Antwort, die über ein Microsoft-365-Konto aus der App verschickt wurde, kam beschädigt an – etwa „=on“ statt „von“. Der Schaden stand schon in der zugestellten Mail; es war kein Anzeigefehler beim Empfänger.
- **Ursache:** Die App übergab den Mailtext mit Zeilenenden, die Microsoft zwar annimmt, aber falsch liest. An jeder Stelle, an der eine lange Zeile für den Versand umbrochen wird, blieb ein Gleichheitszeichen stehen, und das erste Zeichen danach ging verloren. Kurze Mails waren nicht betroffen, ebenso wenig Konten mit Passwort (IMAP/SMTP).
- **Korrektur:** Der Mailtext geht jetzt mit den Zeilenenden hinaus, die der Mail-Standard vorsieht. Eine längere Testmail über ein Microsoft-Konto an einen fremden Mailserver kam unversehrt an, mit Umlauten, Euro-Zeichen und einem langen Verweis.
- **Bereits verschickte Mails:** Sie lassen sich nicht nachträglich reparieren. Wer über ein Microsoft-Konto längere Mails aus der App verschickt hat, sollte wichtige davon im Ordner „Gesendete Elemente“ ansehen.
- **Hausstil-Vorlage:** Die mitgelieferte Präsentationsvorlage hat 35 statt 25 Folienformen. Neu sind unter anderem zwei Karten, vier Felder, drei und vier Spalten sowie eine Ampel mit Kopfband, ein Zitat mit Punkten und zwei Dokumente nebeneinander.
- **Präsentationen mit lokalen Modellen:** Schickt ein Modell auf einer Folie ohne Diagramm ein leeres Diagramm-, Zeitleisten- oder Ablauf-Feld mit, wird die Präsentation nicht mehr abgelehnt.
- **Fehlermeldungen lokaler Server:** Der Agent nannte jeden lokalen Modellserver „LM Studio“, auch llama.cpp. Jetzt steht der gewählte Server in der Meldung. Kann der Server eine Anfrage nicht berechnen, sagt die Meldung das und nennt den Neustart des Servers als nächsten Schritt.
- **Sicherheit:** Zwei mitgelieferte Bibliotheken (für die Sync-Verbindung und für die Bereinigung von HTML) sind auf Fassungen ohne die gemeldeten Lücken angehoben.
- **Grenzen:** Geprüft ist eine neue Mail ohne Anhang. Eine Antwort mit zitierter Originalmail, Anhänge und ein Signaturbild über ein Microsoft-Konto sind mit der Korrektur noch nicht einzeln geprüft.

## [1.4.34] - 2026-12-15

**Auf dem Mac funktionieren automatische Updates jetzt auch mit großen Vaults.** Ab etwa 10 000 Dateien im Vault konnte ein bereitliegendes Update die App rund anderthalb Minuten nach jedem Start abstürzen lassen. Wer betroffen ist, installiert diese Version einmal von Hand über die Download-Seite; danach laufen Updates wieder von selbst.

### Hintergrund

- **Auslöser:** Die App stürzte auf einem Mac nach jedem Start ab, sobald ein Update geladen war. Das Update selbst war in Ordnung.
- **Ursache:** Die Dateiüberwachung des Vaults hielt für jede Datei einen eigenen Dateizeiger offen. Ab rund 10 000 Dateien überschritt die App damit eine Grenze von macOS, ab der der eingebaute Update-Installer sein Entpack-Programm nicht mehr starten kann.
- **Neue Dateiüberwachung auf dem Mac:** Sie nutzt jetzt einen einzigen Ereignisstrom des Systems für den ganzen Vault. An einem Vault mit rund 10 000 Dateien gemessen hält die App dafür 30 statt über 10 000 Dateien offen. Dateibaum, Editor und Sync bekommen dieselben Meldungen wie bisher.
- **Absicherung:** Die App merkt sich, wenn die Übergabe an den Update-Installer nicht sauber endete. Beim nächsten Start versucht sie es dann nicht erneut, sondern bietet den Download von Hand an. Nach einer Installation von Hand oder einem macOS-Update darf der Installer es wieder versuchen.
- **Windows und Linux:** Dort bleibt alles wie bisher; das Problem trat nur auf dem Mac auf.
- **Für Betroffene:** Die Versionen bis 1.4.33 können sich bei einem großen Vault nicht selbst aktualisieren. Bitte diese Version einmal von der Download-Seite laden und in „Programme“ ziehen.
- **Grenzen:** Nachgestellt und gemessen ist der Fehler mit einem Prüfprogramm; ein Update-Lauf zwischen zwei veröffentlichten Versionen mit großem Vault steht noch aus. Die Absicherung verhindert die Wiederholung eines Absturzes, nicht den ersten. Änderungen in Ordnern, die über eine Verknüpfung (Symlink) auf einen Ort außerhalb des Vaults zeigen, bemerkt die App auf dem Mac nicht mehr von selbst.

## [1.4.33] - 2026-12-15

**Unter Linux erkennt die App jetzt die NVIDIA-Grafikkarte und richtet mit einem Klick das Modell Qwen4-35B-A3B über llama.cpp ein – ohne Administratorrechte.** Es genügt eine Karte ab 12 GB Grafikspeicher zusammen mit 32 GB Arbeitsspeicher oder eine Karte mit 24 GB. Danach verbindet sich die App von selbst, und der Modellserver startet auf Wunsch mit der App.

### Hintergrund

- **Auslöser:** Die Ein-Klick-Einrichtung für Qwen 4 gab es bisher auf dem Mac (llama.cpp) und unter Windows (PolyStrata). Unter Linux blieb nur der Weg über Ollama oder ein von Hand gestarteter Server.
- **Erkennung:** Unter Einstellungen → KI & Modelle nennt die Karte „Empfehlung für diesen Rechner“ Grafikkarte, Grafikspeicher und Arbeitsspeicher. Passt das Modell, erscheint „Mit einem Klick einrichten“; sonst sagt die Karte, woran es liegt, und verweist auf Ollama.
- **Was der Klick tut:** Ein Terminal-Fenster öffnet sich, lädt llama.cpp samt den nötigen CUDA-Bibliotheken von GitHub (knapp 1 GB, in einem festen, per Prüfsumme geprüften Stand) und danach das Modell (etwa 32 GB). Alles liegt im Benutzerordner. Das Fenster bleibt als Modellserver offen; Schließen beendet ihn.
- **Keine Einstellungen je Karte:** llama.cpp verteilt das Modell beim Start selbst. Auf einer Karte mit 24 GB liegt es ganz im Grafikspeicher. Auf einer Karte mit 12 oder 16 GB liegt ein Teil dort, den Rest rechnet der Prozessor aus dem Arbeitsspeicher; das läuft langsamer.
- **Voraussetzung:** Rechner mit x86-64-Prozessor und NVIDIA-Treiber 535 oder neuer. CUDA muss nicht installiert sein.
- **Kontextfenster:** Den Regler für das Kontextfenster und den Neustart des Servers gibt es jetzt auch unter Linux.
- **Grenzen:** Auf einem Linux-Rechner mit NVIDIA-Karte ist dieser Weg noch nicht erprobt; geprüft ist das Einrichtungsskript in einer Linux-Testumgebung ohne Grafikkarte. Geschwindigkeit und Qualität sind unter Linux nicht gemessen, die Messwerte stammen von einem Mac mit 32 GB. Die Snap-Fassung kann kein Terminal-Fenster öffnen; dafür bitte die .deb-Fassung oder das AppImage verwenden. Karten von AMD und Intel werden nicht erkannt.

## [1.4.32] - 2026-12-14

**Unter Windows richtet die App jetzt mit einem Klick das Modell Qwen4-35B-A3B über PolyStrata ein – auf Rechnern mit einer NVIDIA-Karte ab 16 GB Grafikspeicher und 32 GB Arbeitsspeicher.** Auf einer Karte mit 24 GB liegt das Modell ganz im Grafikspeicher. Rechner mit weniger Arbeitsspeicher oder kleinerer Karte bekommen wie bisher Inkling 2 Mini; die Prüfliste sagt, warum.

### Hintergrund

- **Auslöser:** Qwen 4 ließ sich bisher nur auf dem Mac mit einem Klick einrichten. Unter Windows bot die Einrichtung über PolyStrata nur Inkling 2 Mini an.
- **Welches Modell:** Die App prüft Grafikkarte, Treiber, Arbeitsspeicher und Plattenplatz und wählt danach. Qwen 4 kommt in der Fassung UD-IQ4_XS: einmalig etwa 32 GB Download, rund 40 GB freier Platz.
- **Karten mit 16 GB:** Dort liegen etwa zwei Drittel des Modells auf der Karte, den Rest rechnet der Prozessor aus dem Arbeitsspeicher. Das läuft, ist aber langsamer als auf einer Karte mit 24 GB.
- **Neuer PolyStrata-Stand:** Die App lädt jetzt PolyStrata v0.2.20-poly.14; ältere Stände kennen Qwen 4 nicht. Liegt schon ein älteres PolyStrata auf dem Rechner, lädt „Laden und einrichten“ das Programm neu. Bereits geladene Modelldateien bleiben erhalten. Läuft dabei noch ein PolyStrata-Fenster, bittet die App, es zuerst zu schließen.
- **Voraussetzung:** NVIDIA-Treiber 580 oder neuer; die App prüft das und verlinkt die Treiberseite.
- **Grenzen:** Die Auswahl stützt sich auf die Angaben von PolyStrata und auf Messungen anderer Nutzer mit ähnlichen Karten, nicht auf eigene Messungen unter Windows. Für Rechner mit 16 GB Arbeitsspeicher gäbe es nur eine stark verkleinerte Fassung von Qwen 4; sie wird nicht angeboten, weil ihre Qualität nicht geprüft ist.

## [1.4.31] - 2026-12-13

**Fragen an die eigenen Notizen und an ein Projekt beantwortet jetzt auch ein lokaler Modellserver – und bei llama.cpp lässt sich das Kontextfenster auf bis zu 65 536 Token anheben.** Wer llama.cpp, PolyStrata oder LM Studio als Laufzeit gewählt hat, braucht für diese Fragen kein zusätzliches Chat-Modell in Ollama mehr. Mit dem größeren Fenster liest der Agent in einem Auftrag etwa doppelt so viel Text am Stück. Wer Ollama als Laufzeit gewählt hat, merkt keinen Unterschied.

### Hintergrund

- **Auslöser:** Mit llama.cpp als Laufzeit meldete der Schalter „Notizen“ im Chat, Fragen an die Notizen liefen nur mit einem Ollama-Modell. Außerdem rechnete der Agent fest mit 32 768 Token, auch wenn der Server mehr bot.
- **Fragen an Notizen und Projekte:** Der Schalter „Notizen“ im Chat, der Notiz-Chat über den ganzen Vault und die Fragen an ein Projekt antworten über das Modell des gewählten Servers. Die Suche in den Notizen läuft weiter über das Suchmodell in Ollama. Die Anzeige nennt Modell und Server.
- **Kein stilles Ausweichen:** Ist der Server nicht erreichbar, sagt die Meldung das und nennt den nächsten Schritt. Wird die Laufzeit während einer Frage umgestellt, bricht die Frage ab, statt über einen anderen Weg zu antworten.
- **Kontextfenster bei llama.cpp:** llama.cpp legt das Fenster beim Start des Servers fest. Unter Einstellungen → KI & Modelle wählst du 32 768, 49 152 oder 65 536 Token; die Karte zeigt, mit welchem Fenster der Server gerade läuft, und bietet den Neustart an. Die App beendet dabei nur den Server, den sie selbst gestartet hat.
- **Gilt für alles über llama.cpp:** Das Fenster gilt für alle KI-Funktionen über den Server. Der Agent rechnet mit dem Fenster des Servers bis zu dem Wert, der am Regler eingestellt ist. Der Standard bleibt bei 32 768 Token.
- **Grenzen:** Gemessen ist das größere Fenster auf einem Mac mit 32 GB Arbeitsspeicher; ein volles Fenster braucht knapp zwei Minuten zum Einlesen und etwa 1 GB mehr Speicher. Größere Werte sind gesperrt, weil dort jede Anfrage am Grafikspeicher scheiterte. Den Neustart des Servers bietet die App bisher nur unter macOS an. Mit PolyStrata unter Windows und mit LM Studio sind die Fragen an die Notizen noch nicht am Bildschirm erprobt.

## [1.4.30] - 2026-12-12

**Ein lokaler Modellserver übernimmt jetzt alle KI-Funktionen: Mit llama.cpp, PolyStrata oder LM Studio als Laufzeit laufen auch das Gehirn, die Mail-Analyse und der Projekt-Status über das dort geladene Modell.** Bisher brauchten diese Funktionen zusätzlich ein Modell in Ollama, also zwei große Modelle gleichzeitig im Speicher. Jetzt genügt eines. Wer Ollama als Laufzeit gewählt hat, merkt keinen Unterschied.

### Hintergrund

- **Auslöser:** Auf Rechnern mit wenig Arbeitsspeicher passen ein großes Modell im lokalen Server und ein zweites in Ollama nicht nebeneinander. Auf Windows-Rechnern mit PolyStrata ist oft gar kein Chat-Modell in Ollama eingerichtet.
- **Was jetzt über den gewählten Server läuft:** Gehirn, Mail-Analyse, Termin aus einer Mail, E-Mail-Assistent, Projekt-Status, Aufgaben-Tags, Zettel-Vorschlag, Lernkarten, Quiz, Bewertung ähnlicher Notizen, KI-Schritte in Workflows und KI-Anfragen von Plugins. Chat, Notiz-Agent und KI-Aktionen im Editor liefen dort schon vorher.
- **Nur auf diesem Rechner:** Die Anfragen gehen an die feste Adresse 127.0.0.1; einer Weiterleitung folgt die App nicht. Das gilt auch für das Gehirn und bei eingeschaltetem „KI nur auf diesem Rechner“. Cloud-Anbieter bleiben für das Gehirn ausgeschlossen.
- **Kein stilles Ausweichen:** Ist ein Server gewählt, aber nicht erreichbar oder ohne Modell, erscheint eine Meldung. Die App weicht nicht unbemerkt auf Ollama aus.
- **Einstellungen:** Die Vorgaben „Modell je Funktion“ ruhen, solange ein lokaler Server die Laufzeit ist, und gelten wieder, sobald Ollama gewählt wird. Die Übersicht bewertet das Modell, das wirklich läuft.
- **Weiterhin über Ollama:** Einbettungen (ähnliche Notizen, Notizen-Index), Bild- und Texterkennung, Bilderzeugung und der Telegram-Assistent. Fragen an die eigenen Notizen und an ein Projekt brauchen weiter Ollama als Laufzeit.
- **Grenzen:** Erprobt ist der neue Weg mit llama.cpp und mit Ollama auf dem Mac. Mit PolyStrata unter Windows und mit LM Studio ist er noch nicht am Bildschirm gelaufen. Die App prüft die Adresse, nicht, ob ein Programm auf dem Rechner Anfragen weiterreicht.

## [1.4.29] - 2026-12-12

**Die App ist an vielen Stellen leichter zu bedienen: Die Suche in den Einstellungen findet Alltagswörter, und das Protokoll eines Auftrags nennt jeden Schritt in Klartext.** Wer nach „Internet“, „Datenschutz“ oder „Update“ sucht, landet an der richtigen Stelle. Ein Auftrag ohne Zielordner öffnet die Ordnerauswahl, statt nur auf die Lücke hinzuweisen. Ein selbst eingerichtetes Modell über llama.cpp zeigt die App als „lokal“ an, sobald sie das nachgeprüft hat.

### Hintergrund

- **Auslöser:** Ein Bedientest aus Sicht eines neuen Nutzers, anschließend von einem zweiten Prüfer in zwei Runden durchgesehen.
- **Einstellungen:** Die Seite „KI & Modelle“ hat oben eine Sprungleiste zu ihren Abschnitten. „Modell löschen“ steht nicht mehr neben der Modellauswahl, sondern unter „Modelle herunterladen oder löschen“. Fachwörter sind ersetzt, zum Beispiel heißt die Auswahl für ähnliche Notizen jetzt „Suchmodell für ähnliche Notizen“.
- **Auftrag:** Das Protokoll zeigt „Notizen sinngemäß durchsucht“ statt interner Namen und „Platz zum Lesen: 29 % belegt“ statt bloßer Token-Zahlen. Zwei neue Beispiele führen zu den Skills „Cheat-Sheet“ und „PowerPoint nach Vorlage“.
- **Lokal mit llama.cpp:** Bisher stand bei einem eigenen llama.cpp-Server „Ausführungsort nicht geprüft“. Jetzt prüft die App, ob der Server auf diesem Rechner antwortet, das gewählte Modell geladen hat und die Modelldatei hier liegt. Erst dann steht dort „Lokal“. Lokale Aufrufe folgen keiner Weiterleitung mehr.
- **Mit llama.cpp oder PolyStrata als Laufzeit:** Die Auswahl des Suchmodells und der Vault-Index bleiben in den Einstellungen sichtbar; beides läuft weiter über Ollama.
- **Geschwindigkeitsanzeige:** Antworten über llama.cpp werden einmal gezählt, die Lesegeschwindigkeit rechnet mit den wirklich gelesenen Token.
- **Wortwahl:** Die deutsche Oberfläche spricht durchgehend mit „du“ und sagt „Gehirn“ statt „Brain“.
- **E-Mail:** Ist ein Konto eingerichtet, E-Mail für den geöffneten Vault aber ausgeschaltet, sagen die Einstellungen das und bieten den Schalter an.
- **Grenzen:** Die Prüfung „lokal“ erkennt nicht, wenn ein von Hand gestarteter llama.cpp-Server Rechenarbeit an andere Rechner verteilt, wenn ein anderes Programm sich als llama.cpp ausgibt oder wenn die Modelldatei auf einem Netzlaufwerk liegt. LM Studio bleibt „nicht geprüft“. Unter Windows sowie mit LM Studio und PolyStrata sind die Änderungen noch nicht am Bildschirm erprobt.

## [1.4.28] - 2026-12-11

**Der Agent erstellt jetzt Cheat-Sheets: ein bis zwei druckfertige A4-Seiten zu einem Thema, Werkzeug oder Kurs.** Aus einer Notiz, einem Skript oder Folien entsteht ein Blatt mit nummerierten Karten, Abläufen in Schritten, Befehlen zum Abtippen, Checkliste und Ampel. Ist ein Hausdesign eingerichtet, erscheinen Logo und Farbe von selbst. Den Skill „Cheat-Sheet“ fügen Sie unter Einstellungen → Skills hinzu.

### Hintergrund

- **Auslöser:** Für Fortbildungen entstehen Handouts bisher von Hand. Das Blatt folgt dem Aufbau eines erprobten zweiseitigen Teilnehmer-Handouts: oben ein Merksatz, darunter Karten in der Reihenfolge, in der man sie braucht.
- **Was die App übernimmt:** Layout, Nummerierung der Karten und Schritte, Logo und Akzentfarbe kommen von der App, das Modell schreibt nur den Inhalt.
- **Zu volle Seiten:** Passt der Inhalt nicht auf die Seite, verkleinert sich die Schrift um bis zu 20 Prozent. Reicht das nicht, meldet eine Leiste am unteren Bildschirmrand die betroffene Seite; im Ausdruck erscheint die Leiste nicht.
- **Nur aus der Quelle:** Befehle, Versionsnummern, Adressen und Namen stehen nur im Blatt, wenn sie in Ihren Unterlagen stehen. Fehlendes bleibt als Platzhalter in eckigen Klammern stehen und wird am Ende des Laufs genannt.
- **Seiten ohne Layout behoben:** Skills mit festem Layout (Cheat-Sheet, Veranstaltungsjournal) verlangen vom Modell eine Verweiszeile, an deren Stelle die App das Layout einsetzt. Ließ ein Modell die Zeile weg, kam die Seite ungestaltet heraus, ohne Hinweis. Jetzt ergänzt die App das Layout selbst und vermerkt das im Protokoll des Laufs.
- **Drucken:** Datei im Browser öffnen und drucken: A4, Ränder „Keine“, Hintergrundgrafiken an, bei zwei Seiten beidseitig.
- **Grenzen:** Was nach dem Verkleinern nicht auf die Seite passt, wird abgeschnitten; die Leiste weist darauf hin. Bilder und Diagramme kommen im Cheat-Sheet nicht vor. Erprobt ist der Skill bisher an einem Lauf mit einem Cloud-Modell; wie gut kleine lokale Modelle die Seiten füllen, ist offen. Ob die Angaben fachlich stimmen, prüfen Sie bitte selbst.

## [1.4.27] - 2026-12-11

**Der Agent-Auftrag nutzt jetzt zuverlässig das Modell des lokalen Modellservers, auch wenn in den Einstellungen noch ein anderes Modell für den Agenten festgelegt ist.** Bietet der laufende Server das festgelegte Modell nicht an, nimmt der Auftrag das Modell des Servers und sagt das dazu. Startet der Modellserver erst nach der App, erscheint sein Modell ohne Neustart in Chat, Auftrag und Schreibleiste. Die Einrichtung von llama.cpp und PolyStrata lässt sich jetzt abbrechen.

### Hintergrund

- **Auslöser:** Nach der Ein-Klick-Einrichtung aus 1.4.26 zeigte der Chat das neue Modell, der Auftrag aber weiter ein früher für den Agenten festgelegtes Ollama-Modell. Die Einrichtung wurde danach von einem zweiten Prüfer durchgesehen; dieses Update behebt, was dabei auffiel.
- **Festgelegtes Modell:** Die Festlegung wird nicht gelöscht. Sie gilt wieder, sobald Sie zu Ollama zurückwechseln.
- **Warten auf den Server:** Antwortet der Modellserver noch nicht, fragt die App alle paar Sekunden nach. Läuft ein Server ohne geladenes Modell, fragt sie nicht dauernd weiter.
- **Einrichtung abbrechen:** Beide Einrichtungskarten haben „Warten beenden“. Vorher blieb der Knopf bis zu einem Tag gesperrt, wenn das Fenster geschlossen wurde oder der Download scheiterte. Wechseln Sie währenddessen bewusst die Laufzeit oder schalten die KI aus, stellt die App später nicht mehr von selbst um.
- **Fremde Programme:** Die App verbindet sich von selbst nur mit dem Server, den sie eingerichtet hat. Antwortet auf dem Port ein anderes Programm, sagt die Karte das.
- **Mitstarten:** Der Schalter „Modellserver mit MindGraph starten“ bleibt sichtbar, solange die Laufzeit gewählt ist, und steht jetzt auch in der PolyStrata-Karte. Mitgestartet wird nur, was eingerichtet ist.
- **Ähnliche Notizen:** Mit llama.cpp oder PolyStrata als Laufzeit sucht die App ähnliche Notizen weiter über Ollama. In 1.4.26 stand das so in der Karte, funktionierte aber nicht.
- **Modellbewertung:** Qwen4-35B-A3B hat jetzt Einträge in der Eignungsübersicht. Mail-Auswertung, Zusammenfassung und Projektstatus schneiden gut ab; beim Agenten und beim Tagesgedächtnis gibt es Vorbehalte, die dort beschrieben sind.
- **Grenzen:** Die Änderungen an der PolyStrata-Karte sind unter Windows noch nicht erprobt. Der Schalter „Notizen“ im Chat und der Vault-Index brauchen lokal weiterhin Ollama als gewählte Laufzeit. Über llama.cpp laufen Chat und Agent; Tagesgedächtnis und Mail-Auswertung bleiben bei Ollama.

## [1.4.26] - 2026-12-11

**Die Einstellungen nennen jetzt, welches lokale Modell zu Ihrem Rechner passt, und richten es mit einem Klick ein.** Unter „KI & Modelle“ steht oben eine Empfehlung mit Begründung. Auf Macs mit Apple-Chip ab 32 GB Arbeitsspeicher lädt ein Klick llama.cpp samt Modell, startet den Modellserver und verbindet die App von selbst. llama.cpp lässt sich außerdem als eigene Laufzeit neben Ollama, LM Studio und PolyStrata auswählen.

### Hintergrund

- **Auslöser:** Welche Laufzeit und welches Modell auf einem Rechner sinnvoll laufen, mussten Sie bisher selbst herausfinden. Große Modelle wie Qwen4-35B-A3B lädt Ollama auf einem Mac mit 32 GB nicht; über llama.cpp laufen sie dort flüssig.
- **Empfehlung:** Die Karte nennt Rechner und Arbeitsspeicher und empfiehlt danach eine Laufzeit und ein Modell. Sie sagt dazu, ob die Empfehlung auf eigener Messung beruht oder auf der Angabe des Herstellers. Für kleinere Rechner bleibt Ollama mit einem kleineren Modell der empfohlene Weg, unter Windows verweist die Karte auf PolyStrata.
- **Ein Klick auf dem Mac:** Es öffnet sich ein Terminal-Fenster, das llama.cpp bereitstellt, das Modell einmalig lädt (etwa 32 GB) und danach als Modellserver offen bleibt. Homebrew und Administratorrechte sind nicht nötig. Die App verbindet sich, sobald der Server antwortet, auch wenn Sie die Einstellungen inzwischen geschlossen haben. Beim nächsten Start der App startet der Server mit; das lässt sich in der Karte abschalten.
- **PolyStrata unter Windows:** Die Einrichtungskarte prüft den Rechner jetzt beim Öffnen von selbst und hat einen Knopf, der Prüfen, Laden und Verbinden nacheinander ausführt. Die drei einzelnen Schritte bleiben darunter stehen.
- **Kontextgröße:** Bei llama.cpp fragt der Agent den Server nach der tatsächlichen Kontextgröße und rechnet damit, wenn sie kleiner ist als angenommen.
- **Grenzen:** Die Ein-Klick-Einrichtung von llama.cpp gibt es nur für Macs mit Apple-Chip. Während das große Modell läuft, ist der Arbeitsspeicher eines 32-GB-Rechners fast voll. Der Ein-Klick-Knopf für PolyStrata ist neu; erprobt sind bisher die drei Einzelschritte, die er verkettet. Bei Problemen führen die drei Einzelschritte zum selben Ergebnis. Tagesgedächtnis, Mail-Auswertung und Suche nach Bedeutung laufen weiter über Ollama. Den Server beenden Sie, indem Sie sein Fenster schließen.

## [1.4.25] - 2026-12-10

**Der Chat im Agent-Tab beantwortet jetzt Fragen wie „Was ist gestern alles vorgefallen?“ mit einer Liste der Notizen des Zeitraums und einer Zusammenfassung.** Die Liste ist nach Tagen geordnet, jede Notiz lässt sich anklicken. Die Zusammenfassung schreibt ausschließlich ein lokales Modell auf Ihrem Rechner. Mit einem Cloud-Modell erhalten Sie nur die Liste; der Inhalt der Notizen wird dann nicht gelesen und nicht gesendet.

### Hintergrund

- **Auslöser:** Fragen nach einem Zeitraum ohne Thema endeten bisher mit „nichts Passendes gefunden“. Die Suche nach Bedeutung hat dafür keinen Ansatzpunkt, und viele an einem Tag bearbeitete Notizen liegen in Ordnern, die der Vault-Index ausschließt.
- **Liste:** Sie entsteht aus dem Tagesprotokoll der App und dem Datum der Notizen, ohne Modell. Sie erscheint im Chat des Agent-Tabs (Schalter „Notizen“) und im Notiz-Chat (Modus „Vault“). Erkannt werden heute, gestern, vorgestern, diese und letzte Woche sowie die letzten Tage oder Wochen.
- **Zusammenfassung:** Nur im Chat des Agent-Tabs und nur mit einem lokalen Ollama-Modell. Die App liest dafür die Anfänge der Notizen; unter der Antwort steht, wie viele gelesen wurden, dazu die Quellen. Lernkarten aus einer solchen Zusammenfassung lassen sich ebenfalls nur lokal erzeugen.
- **Fragen mit Thema:** „Welche Dokumente zu KI gab es gestern?“ läuft weiter als Suche im Zeitraum. Eine Frage, die als Ganzes in Anführungszeichen steht, wird jetzt als Frage verstanden.
- **Grenzen:** Gezählt wird, was in MindGraph auf diesem Rechner angelegt oder bearbeitet wurde oder ein Datum aus dem Zeitraum trägt; Änderungen auf anderen Geräten fehlen. Lange Notizen gehen nur mit ihrem Anfang ein, bei sehr vielen Notizen nur die jüngsten. Monate und feste Daten erkennt die App nicht als Zeitraum. Die Zusammenfassung stammt von einem Sprachmodell und kann Fehler enthalten.

## [1.4.24] - 2026-12-10

**Der Abgleich mit Ihrem Regelwerk lässt sich jetzt leichter nachprüfen.** Ein Klick auf eine Regel in der Prüfzeile öffnet die zugehörige Notiz. Eine belegte Abweichung bleibt als „zuvor gemeldet“ sichtbar, auch wenn der Agent sie im selben Lauf später nicht mehr nennt. Außerdem behoben: Aufträge mit Wörtern wie „E-Mail-Adresse“ wurden fälschlich als unvollständig gewertet.

### Hintergrund

- **Regel öffnen:** Die Namen der Regeln in der Prüfzeile über dem Ergebnis sind jetzt anklickbar, bei gelesenen Regeln ebenso wie bei Abweichungen und offenen Punkten. So sehen Sie die Stelle im Zusammenhang, statt nur das Zitat.
- **Zuvor gemeldet:** Ein Modell berichtet während eines Laufs manchmal mehrfach über den Abgleich, und der letzte Bericht ersetzte bisher die früheren. Eine Abweichung mit gültigem Zitat konnte so wieder verschwinden. Sie bleibt jetzt stehen, gekennzeichnet als „zuvor gemeldet“; ob sie noch zutrifft, entscheiden Sie.
- **Hinweis vor dem Lauf:** Die Aktionsleiste im Editor zeigt, ob für diesen Vault ein Regelwerk gewählt ist und wie viele Regeln erkannt wurden. Bisher stand das nur im Agent-Tab.
- **Behoben:** Die Prüfung, ob ein Ergebnis vollständig ist, las aus „E-Mail-Adresse“ oder „per Mail“ im Auftrag, es sei ein Mail-Entwurf verlangt, und bemängelte dessen Fehlen. Solche Aufträge laufen jetzt normal durch.
- **Grenzen:** Wie viele Abweichungen gefunden werden, hängt weiter vom Modell ab und schwankt von Lauf zu Lauf. Der Abgleich bleibt ein Hinweis und ersetzt nicht die eigene Prüfung.

## [1.4.23] - 2026-12-09

**Der Agent kann Aufträge jetzt mit Ihren eigenen Vorgaben abgleichen und zeigt am Ergebnis, wo ein Auftrag davon abweicht.** Sie wählen dafür unter Einstellungen → Vault einen Ordner mit Ihren Regeln als Notizen. Der Agent führt den Auftrag unverändert aus; der Abgleich ist ein Hinweis mit wörtlichem Zitat aus der Regel, nie eine Sperre. Außerdem zeigen Läufe über Cloud-Anbieter jetzt ihren Fortschritt und halten an einer einstellbaren Kostengrenze an.

### Hintergrund

- **Regelwerk-Ordner (freiwillig):** Ohne gewählten Ordner arbeitet der Agent wie bisher. Mit Ordner liest er die Regeln, die den Auftrag berühren könnten, und meldet über den Ergebniskarten Abweichungen, offene Punkte und Themen, zu denen es keine Regel gibt. Eine Regel gilt nur als geprüft, wenn der Agent sie in diesem Lauf wirklich gelesen hat, und ein Zitat nur, wenn es wörtlich in der Regel steht. Sonst steht dort „nicht belegt“ oder „nicht gegen das Regelwerk geprüft“.
- **Was als Regel zählt:** Jede Notiz im Ordner und seinen Unterordnern. Nicht mitgezählt werden Notizen mit dem Status abgelöst, archiviert, ungültig, veraltet oder Entwurf sowie Unterordner mit „Archiv“ im Namen. Höchstens 40 Regeln je Lauf; die Einstellungen zeigen, wie viele erkannt wurden.
- **Grenzen des Abgleichs:** Ob der Agent alle einschlägigen Regeln findet, hängt vom Modell ab. Im Test mit zwei lokalen Modellen fand er die eingebauten Abweichungen fast immer, vereinzelt meldete er einen offenen Punkt als Abweichung. Bei Aufträgen mit Webrecherche findet kein Abgleich statt. Bei einem Cloud-Modell gehen Titel und Kurzbeschreibung aller Regeln sowie die gelesenen Regeln an den Anbieter.
- **Cloud-Läufe sichtbar und begrenzt:** Antworten von Cloud-Anbietern kommen jetzt als laufender Strom; bei langen Antworten zeigt das Protokoll einmal je Minute den Stand, und nach zwei Minuten ohne Daten wird der Aufruf beendet und einmal wiederholt. Eine Kostengrenze je Lauf (Einstellungen → KI & Modelle) hält den Lauf an, bevor er teuer wird; was bis dahin entstanden ist, bleibt erhalten.
- **Lange Antworten:** Wie viel ein Cloud-Modell je Antwort schreiben darf, richtet sich jetzt nach dem Modellkatalog des Anbieters statt nach einem festen Wert. Bei Modellen mit Denkschritten bleibt ein Teil davon für die eigentliche Antwort reserviert. Endet ein Lauf trotzdem an dieser Grenze, nennt die Meldung den Grund und rät zum Aufteilen.
- **Behoben:** Ein Schalter unter Einstellungen → Vault konnte andere Einstellungen desselben Vaults zurücksetzen, etwa den eingeschalteten Vault-Index oder abgeschaltete Skills. Jeder Schalter ändert jetzt nur noch sich selbst.

## [1.4.22] - 2026-12-06

**Fragen an Ihre Notizen verstehen jetzt Zeitangaben wie „diese Woche“ oder „gestern“.** Die App sucht dann nur in Notizen aus diesem Zeitraum und zeigt unter der Frage, welchen Zeitraum sie verstanden hat. Passt das nicht, sucht ein Klick auf „Ohne Zeitraum suchen“ in allen Notizen. Das gilt im Chat des Agent-Tabs (Schalter „Notizen“) und im Notes Chat (Kontext „Vault“).

### Hintergrund

- **Auslöser:** Eine Frage wie „Womit habe ich mich diese Woche beschäftigt?“ wurde bisher aus beliebig alten Notizen beantwortet, weil die Suche nur auf ähnliche Wörter achtete.
- **Was erkannt wird:** Rückblickende Wendungen, deutsch und englisch: heute, gestern, vorgestern, diese Woche, letzte Woche, „in den letzten 3 Tagen“, „seit Montag“. Feste Daten und Monatsnamen lösen keinen Zeitraum aus, ebenso wenig eine Zeitangabe in Anführungszeichen oder in einem Abschnittstitel.
- **Was „im Zeitraum“ heißt:** Eine Notiz zählt, wenn sie ein eigenes Datum im Zeitraum trägt (in den Eigenschaften oder im Dateinamen) oder wenn Sie sie in diesem Zeitraum auf diesem Rechner in MindGraph bearbeitet haben. Unter jeder Quelle steht, welcher der beiden Gründe gilt. Bearbeitungen auf anderen Geräten oder in anderen Programmen sind nicht erfasst.
- **Einmal neu aufbauen:** Der Vault-Index merkt sich jetzt das Datum jeder Notiz. Die App meldet deshalb nach dem Update einen veralteten Index; bis zum Neuaufbau (Einstellungen → KI & Modelle → Vault-Index) bleibt die Zeiterkennung aus. Der Neuaufbau übernimmt Vorhandenes und rechnet nicht alles neu.
- **Grenzen:** Eine Frage ohne Thema, etwa „Was habe ich heute gemacht?“, beantwortet der Chat noch nicht; er bittet um ein Thema und fragt kein Modell. Eine Übersicht aller Notizen eines Zeitraums ist ein eigener, späterer Schritt. Folgefragen übernehmen den Zeitraum der vorigen Frage nicht.

## [1.4.21] - 2026-12-04

**Der Chat im Agent-Tab beantwortet Fragen jetzt auch aus Ihren eigenen Notizen, mit Quellenangaben.** Schalten Sie im Chat „Notizen“ ein, sucht die App zu jeder Frage passende Stellen in Ihrem Vault und nennt unter der Antwort, aus welchen Notizen sie stammt. Außerdem behoben: Ein fehlendes Signaturbild verhindert den Mailversand nicht mehr.

### Hintergrund

- **Notizen im Chat:** Der Schalter gilt für das ganze Gespräch und setzt den Vault-Index voraus (Einstellungen → KI & Modelle → Vault-Index). Gesucht wird immer auf Ihrem Rechner; an das Antwortmodell gehen bis zu acht Auszüge. Findet die Suche nichts Passendes, wird kein Modell gefragt, und Sie können die Frage ohne Notizen beantworten lassen. Die Websuche ruht, solange „Notizen“ eingeschaltet ist.
- **Anbieter im Netz:** Läuft der Chat über einen Cloud-Anbieter, gehen Auszüge aus Ihren Notizen nur mit der eigenen Freigabe „Notizen im Chat“ hinaus (Einstellungen → Cloud-Anbieter). Ein Widerruf gilt sofort.
- **Folgefragen (experimentell, standardmäßig aus):** Eine Nachfrage wie „und wann war das?“ kann die App vor der Suche so umformulieren, dass sie für sich steht. Die umformulierte Frage steht sichtbar unter Ihrer eigenen. Kleine lokale Modelle formulieren dabei gelegentlich ungeschickt um; deshalb ist der Schalter zunächst aus.
- **Signaturbild:** Seit Version 1.4.20 brach der Versand mit „Bitte neu wählen“ ab, wenn in den E-Mail-Einstellungen ein Signaturbild hinterlegt war, dessen Datei fehlte, etwa nach einem Vault-Wechsel. Jetzt geht die Mail ohne das Bild hinaus, und unter der Sendebestätigung steht ein Hinweis.
- **Kleinigkeiten:** Rückfragen der App zeigen „Abbrechen“ statt „Cancel“. Die Suche in den Einstellungen findet „Vault-Index“ und „Folgefragen“.

## [1.4.20] - 2026-12-03

**Dieses Update schließt mehrere Sicherheitslücken, die eine Sicherheitsprüfung der App gefunden hat. Installieren Sie es zügig.** Dateien außerhalb Ihrer Vaults bleiben jetzt auch dann geschützt, wenn fremder Code in die App-Oberfläche gelangt, etwa über eine präparierte Notiz. Das integrierte Terminal fragt vor dem ersten Öffnen nach, und die Sandbox des Agenten lässt keine Daten mehr über den Browser hinaus.

### Hintergrund

- **Auslöser:** Eine Sicherheitsprüfung von Agent-Shell, externen Werkzeugen (MCP) und Dateizugriff. Geprüft wurde der Fall, dass Schadcode in der Oberfläche läuft; genau dagegen soll der Dateischutz der App helfen. Die Lücken wurden nachgestellt und nach dem Fix erneut geprüft.
- **Terminal:** Bisher konnte Code in der Oberfläche über das integrierte Terminal ohne Rückfrage Befehle mit Ihren Rechten ausführen. Jetzt erscheint vor der ersten Shell einer Sitzung ein Bestätigungsdialog, und die Shell startet erst, wenn Sie das Terminal öffnen.
- **Dateien von außen:** Das Kopieren in den Vault nahm beliebige Pfade an, und ein Ordner-Link im Vault konnte Lesen, Schreiben und Löschen nach außen umleiten. Dateien von außen kommen jetzt nur noch per Ziehen aus dem Finder oder über einen Dateidialog in den Vault, und Links nach außen werden abgewiesen.
- **Mail-Anhänge:** Anhänge werden beim Hinzufügen in die Anhang-Ablage der App kopiert, und gesendet wird nur noch aus dieser Ablage. Entwürfe aus älteren Versionen melden beim Senden, dass ein Anhang neu hinzugefügt werden muss.
- **Agent-Shell und externe Werkzeuge:** In der Sandbox sind jetzt auch das Öffnen von Adressen und Programmen, die Zwischenablage und die Steuerung anderer Programme gesperrt. Ein lokales Werkzeug, das selbst einen Browser öffnen will, braucht dafür volle Rechte. Das Sandbox-Profil liegt nicht mehr als Datei im Vault.

## [1.4.19] - 2026-12-03

**Antworten Sie mit dem KI-Assistenten, bleibt der Verlauf jetzt erhalten, und Sie können die Antwort an alle Empfänger schicken.** Die ursprüngliche Mail steht zitiert unter dem Entwurf, wie bei einer gewöhnlichen Antwort. Neben „Als Antwort verwenden“ gibt es „An alle verwenden“, und im Schreibfenster schalten Sie mit „Antwort an: Absender | Alle“ jederzeit um. Unter jeder KI-Antwort steht der Name Ihres Absenderkontos.

### Hintergrund

- **Auslöser:** Übernahm man einen Entwurf aus dem KI-Assistenten, fehlte die zitierte Originalmail, und die Antwort ging nur an den Absender. Personen in An oder CC fielen heraus, „Allen antworten“ gab es auf diesem Weg nicht.
- **Umschalter im Schreibfenster:** „Alle“ ergänzt die Empfänger der Originalmail (An bleibt An, CC bleibt CC, die eigene Adresse fällt weg). Zurück auf „Absender“ entfernt nur, was der Umschalter selbst eingefügt hat; von Hand eingetragene Adressen bleiben stehen. Wurde der Absender versehentlich gelöscht, trägt „Absender“ ihn wieder ein, bei Formularmails die Antwortadresse (Reply-To).
- **Name unter der KI-Antwort:** Endet der Entwurf ohne Grußformel, ergänzt die App den Namen des Absenderkontos. Steht dort der Name einer Person aus der beantworteten Mail, wird er ersetzt. Enthält die Signatur den Namen bereits, kommt er nicht doppelt. Wechselt man im Feld „Von“ das Konto, wandert der Name mit. Für selbst geschriebene Mails ist die Signatur der Ort für den eigenen Namen.
- **Grenzen:** Zweitadressen (Aliase) eines Kontos kennt die App nicht; bei „Allen antworten“ werden sie mit angeschrieben, wenn die Mail an sie ging. Ist die Originalmail aus der Liste verschwunden, zeigt ein gespeicherter Antwortentwurf den Umschalter nicht mehr; die Empfänger bleiben richtig.

## [1.4.18] - 2026-12-03

**Unter Windows mit NVIDIA-Grafikkarte können Sie jetzt PolyStrata als weitere lokale KI-Laufzeit nutzen, geführt eingerichtet aus den Einstellungen.** PolyStrata hält bei Mixture-of-Experts-Modellen die meistgenutzten Teile auf der Grafikkarte; so laufen Modelle wie Inkling 2 Mini auch auf Karten mit 16 GB Grafikspeicher. Unter Agent-Fähigkeiten zeigt die App dazu, mit welchem Kontextfenster PolyStrata arbeitet und wie voll Grafik- und Arbeitsspeicher sind.

### Hintergrund

- **Auslöser:** Auf Windows-Rechnern mit 16 GB Grafikspeicher und wenig Arbeitsspeicher passten größere lokale Modelle in Ollama nicht ganz auf die Karte und wurden entsprechend langsam.
- **Einrichtung:** Unter Einstellungen → KI prüft die App zuerst Grafikkarte, Arbeitsspeicher und freien Plattenplatz. Danach lädt sie einen fest benannten PolyStrata-Stand und startet dessen Setup in einem sichtbaren Fenster. Die Modelldateien (12 GB und mehr) landen im Benutzerordner unter „PolyStrata“, wo man sie wiederfindet und löschen kann. Wer PolyStrata schon selbst betreibt, verbindet es über den LM-Studio-Weg mit Port 8080.
- **Kontextfenster und Speicherbild:** Beide Karten waren mit PolyStrata bisher ausgeblendet, weil sie über Ollama messen. Jetzt lesen sie PolyStratas eigene Angaben. Das Fenster legt PolyStrata beim Start fest, deshalb gibt es keinen Regler. Ist es kleiner, als der Agent annimmt, warnt die Karte. Antwortet auf dem Port ein anderes Programm, sagt die Karte das, statt es für PolyStrata zu halten.
- **Grenzen:** Die geführte Einrichtung gibt es nur unter Windows mit NVIDIA-Karte. PolyStrata bedient ein Modell je Server und hat keine Einbettungen. Mail-Analyse, Projektstatus, Vault-Chat, Smart Connections und das Tagesgedächtnis laufen weiter über Ollama. An einigen Stellen, etwa in Fehlermeldungen, steht für diesen Weg noch „LM Studio“.
- **Mac mit Intel-Prozessor:** Automatische Updates wurden dort bisher nicht gefunden, weil die Update-Liste nur die Dateien für Apple-Prozessoren enthielt. Ab dieser Version stehen beide Fassungen darin.

## [1.4.17] - 2026-12-01

**Dieses Update schließt unter Windows eine Sicherheitslücke beim Start externer Werkzeuge.** Wer den Agenten mit externen Werkzeugen verbindet, sollte es zügig installieren. Auf dem Mac und unter Linux ändert sich nichts Sichtbares.

### Hintergrund

- **Auslöser:** Für eine mitgelieferte Programmbibliothek wurde eine kritische Lücke bekannt. Unter Windows konnte ein präpariertes Argument beim Start eines Werkzeugs über eine Skriptdatei (zum Beispiel `npx.cmd`) aus seinen Anführungszeichen ausbrechen und eigene Befehle ausführen.
- **Wen es betrifft:** In der App nutzt die Anbindung externer Werkzeuge (MCP) diesen Weg. Ohne eingerichtete externe Werkzeuge war die Lücke nicht erreichbar.
- **Änderung:** Die Bibliothek ist auf die korrigierte Fassung angehoben. Sonst ändert sich am Verhalten der App nichts.
- **Automatisches Update unter Windows:** Wer 1.4.16 mit dem Setup installiert hat, bekommt diese Version bereits automatisch angeboten.

## [1.4.16] - 2026-12-01

**Unter Windows aktualisiert sich MindGraph jetzt selbst, wie auf dem Mac.** Ist eine neue Version erschienen, lädt die App sie im Hintergrund herunter und meldet sich, sobald sie bereit ist. Ein Klick auf „Neu starten“ installiert sie; Windows fragt dabei einmal nach Administratorrechten.

### Hintergrund

- **Auslöser:** Unter Windows zeigte die App bisher nur einen Hinweis und öffnete die Download-Seite. Die neue Datei musste man selbst herunterladen und installieren.
- **Ab wann:** Das automatische Update wirkt ab dieser Version. Wer eine ältere Version nutzt, installiert diese hier noch einmal selbst; danach geht es von allein.
- **Administratorrechte:** Das Setup installiert für alle Benutzer des Rechners. Darum fragt Windows bei jedem Update nach Administratorrechten. Die Rückfrage kommt nur nach dem Klick auf „Neu starten“, nie unerwartet beim Schließen der App. Ohne diese Rechte bleibt es bei der Version, die installiert ist.
- **Grenzen:** Die portable Fassung (ohne Installation, etwa für USB-Sticks) kann sich nicht selbst ersetzen und verweist weiter auf die Download-Seite. Unter Linux bleibt es ebenfalls beim Hinweis. Die Windows-Dateien heißen ab jetzt „MindGraph-Notes-Setup-…“ und „MindGraph-Notes-Portable-…“, damit man sie leichter unterscheidet.

## [1.4.15] - 2026-12-01

**Unter Windows und Linux zeigt MindGraph jetzt, wie gut sich Ihre lokalen Modelle eignen und ob sie in den Grafikspeicher passen.** Die Eignung je Funktion war dort bisher grau, weil nur die Mac-Fassungen gemessen sind; jetzt gelten diese Messungen auch für dieselben Modelle unter Windows und Linux, deutlich als „übertragen“ gekennzeichnet. Unter Einstellungen → KI → Agent-Fähigkeiten zeigt ein Speicherbild mit NVIDIA-Grafikkarte, ob Modell und Kontextfenster in den Grafikspeicher passen und wie viel Ollama gerade auf dem Prozessor rechnet, der häufigste Grund für langsame Antworten.

### Hintergrund

- **Auslöser:** Ein Test unter Windows zeigte fast alle Bewertungen grau, und das Speicherbild fehlte ganz. Gleichzeitig liefen große Modelle dort spürbar langsamer als auf dem Mac.
- **Übertragene Bewertungen:** Hat ein Modell keine eigene Messung, übernimmt es die Bewertung der Mac-Messung desselben Modells in gleicher Größe. Neben den Funktionen steht dann „übertragen“, die Begründung der Messung bleibt sichtbar. Eine andere Fassung derselben Gewichte kann bei Qualität, Tempo und Speicherbedarf abweichen. Abgewandelte Modelle, andere Größen und Fassungen mit eigener Architekturangabe bleiben „ungetestet“. Die Sperre für ungeeignete Modelle gilt auch für übertragene Bewertungen.
- **Speicherbild unter Windows und Linux:** Mit NVIDIA-Karte zeigt der Balken den Grafikspeicher. Was vom geladenen Modell nicht hineinpasst, rechnet Ollama auf dem Prozessor, und die Karte nennt diesen Anteil. Ohne erkannte NVIDIA-Karte zeigt sie den Arbeitsspeicher ohne Zusage; belegt Ollama eine andere Grafikkarte, erscheint kein Bild.
- **Grenzen:** Vor dem ersten Laden sind die Rechenpuffer von Ollama nicht eingerechnet, die Karte sagt das dazu. Programme für einen Auftrag beenden kann die App weiterhin nur auf dem Mac. Bei mehreren Grafikkarten zeigt der Balken die Summe.

## [1.4.14] - 2026-11-29

**Die Einstellungen sagen jetzt, wie gut sich das lokale Modell Inkling 2 Mini für jede Funktion eignet, und zeigen, welche Funktion welches Modell lädt.** Für Mail-Zusammenfassung und Dashboard ist Inkling gut geeignet, für das Tagesresümee nicht. Warnt die App, dass mehrere Modelle zusammen nicht in den Arbeitsspeicher passen, steht neben jedem Modell, welche Funktion es nutzt. So finden Sie sofort die Einstellung, die Sie ändern müssen.

### Hintergrund

- **Auslöser:** Inkling 2 Mini erschien als „ungetestet“ in allen Funktionen. Außerdem nannte der Speicherhinweis nur Modellnamen; wo das zweite Modell eingestellt war, musste man suchen.
- **Messung:** Jede Funktion lief dreimal mit denselben Testfällen wie die übrigen Modelle der Übersicht. Mail-Zusammenfassung und Dashboard: geeignet. Aufgaben aus Mails, Notiz-Agent und Projekt-Status: mit Vorbehalt. Tagesresümee: nicht geeignet.
- **Warum Vorbehalte:** Inkling denkt vor jeder Antwort nach, auch wenn das abgeschaltet ist; laut Hersteller lässt sich das nicht ganz verhindern. Wo die App die Antwortlänge begrenzt, bleibt die Antwort deshalb manchmal leer, beim Tagesresümee in etwa jedem vierten Lauf. Bei Mails erkennt das Modell nur in gut der Hälfte der Fälle, ob eine Antwort nötig ist.
- **Speicherbedarf:** Inkling belegt bei üblichem Kontext rund 23 GB. Die Speicherwarnung rechnet jetzt mit diesem gemessenen Wert.
- **Grenzen:** Gemessen wurde auf einem Mac mit 32 GB Arbeitsspeicher. Die Bewertung gilt für genau diese Fassung des Modells; andere Quantisierungen bleiben „ungetestet“.

## [1.4.13] - 2026-11-29

**Abläufe im Workflow Canvas können jetzt mitten im Lauf auf Ihre Freigabe warten und danach einen n8n-Ablauf anstoßen.** Ein Ablauf hält an einer Freigabe an, Sie prüfen oder ändern den Text und geben ihn frei oder lehnen ab. Erst dann sendet der neue Baustein „n8n-Webhook auslösen“ genau diesen Text an einen Ablauf in n8n oder einem anderen Dienst und reicht dessen Antwort weiter. Jeder Lauf hinterlässt ein Protokoll im Vault, das zeigt, was wann geschah, ohne Ihre Inhalte zu speichern.

### Hintergrund

- **Auslöser:** Wiederkehrende Arbeit soll sich mit vorhandenen Automatisierungen wie n8n verbinden lassen, ohne dass Text das Haus verlässt, den niemand gesehen hat.
- **Freigabe mitten im Ablauf:** Der Baustein „Freigabe“ hält den Lauf an. Offene Freigaben stehen im Verlauf des Lauf-Panels; bei Läufen, die ein Auslöser gestartet hat, entsteht zusätzlich eine Aufgabe. Eine Freigabe verfällt nach 14 Tagen. Ein Ablauf darf mehrere Freigaben enthalten.
- **n8n-Webhook:** Gesendet wird nur Text, der direkt aus einer Freigabe kommt; liegt ein KI-Schritt dazwischen, braucht es eine zweite Freigabe. Dazu gehen Lauf-Kennung und Ablaufname mit, von einer Mail nur Kennung und Absender. Ziele legen Sie am Baustein über einen Systemdialog an; Adresse und Schlüssel liegen verschlüsselt auf dem Gerät, im synchronisierten Ablauf steht nur eine Kennung. Antwortet der Dienst nicht rechtzeitig, sagt die App, dass der Ausgang unbekannt ist.
- **Laufprotokoll:** Je Lauf eine Datei im Vault mit Zeiten, Schritten, verwendeten Modellen, Freigaben und Prüfsummen, nicht mit Texten. Die Protokolle bleiben auf dem Gerät und werden nicht synchronisiert.
- **Externe Werkzeuge (MCP):** Werkzeuge, die etwas auslösen oder ändern, fragen vor jedem Aufruf einzeln nach und zeigen, was übergeben wird, auch wenn der Dienst sie selbst als ändernd meldet. Für n8n gibt es eine Vorlage, Verbindungsfehler werden verständlich erklärt, und „localhost“ funktioniert auf beiden lokalen Adressen.
- **Grenzen:** Der Workflow Canvas ist ein Modul, das unter Einstellungen → Module eingeschaltet wird. Ein Rückweg von n8n in den Vault ist noch nicht eingebaut. Weiterleitungen folgt der Webhook nicht, und eine Adresse im eigenen Netz muss beim Anlegen ausdrücklich erlaubt werden.

## [1.4.12] - 2026-11-27

**Der E-Mail-Assistent unterschreibt Antworten nur noch mit Ihrem Namen.** Übernehmen Sie einen Entwurf als Antwort, steht unter der Grußformel der Name Ihres Mailkontos. Steht dort ein anderer Name, sendet die App die Mail nicht und sagt, was nicht stimmt.

### Hintergrund

- **Auslöser:** Der Assistent sollte versandfertige Antworten ohne Platzhalter schreiben, erfuhr aber nicht, wer der Absender ist. In einzelnen Entwürfen setzte das Modell deshalb den Namen einer anderen Person aus der Mail oder dem bisherigen Schriftwechsel unter die Grußformel. Wer den Entwurf ungelesen übernahm, verschickte ihn so.
- **Der Assistent kennt den Absender:** Der Name stammt aus dem Feld „Name“ des Mailkontos. Sind mehrere Konten mit unterschiedlichen Namen eingerichtet, schreibt der Assistent die Grußformel ohne Namen.
- **Korrektur beim Übernehmen:** „Als Antwort verwenden“ prüft die Zeile unter der Grußformel. Ein fremder Name wird durch den Namen des Kontos ersetzt, ein fehlender ergänzt. Der eigene Vorname allein bleibt stehen.
- **Sperre beim Senden:** Steht unter der Grußformel ein fremder Name, geht die Mail nicht hinaus. Das gilt für jede Mail, auch für von Hand geschriebene.
- **Grenzen:** Geprüft werden nur die letzte Grußformel des eigenen Textes und die Zeile darunter. Ein fremder Name ohne Grußformel davor wird nicht erkannt, eine Mail ohne Namen geht weiter hinaus. Ist im Konto kein Name eingetragen, greift die Prüfung nicht. Wer bewusst im Auftrag einer anderen Person unterschreibt, muss den eigenen Namen dazusetzen.

## [1.4.11] - 2026-11-25

**Die App zeigt jetzt, ob ein lokales Modell mit seinem Kontextfenster in den Arbeitsspeicher Ihres Mac passt.** Ein Balken unter dem Kontext-Regler und eine Karte unter Einstellungen → KI zeigen, wie viel System und Programme, das Modell und ein gefülltes Fenster belegen. Reicht der Platz nicht, nennt die App die Lücke und schlägt Programme vor, die Sie für die Dauer des Auftrags beenden können. So sehen Sie vor dem Start, ob ein Lauf zügig durchläuft oder langsam wird, weil der Rechner auslagert.

### Hintergrund

- **Auslöser:** Auf einem Rechner mit 32 GB Arbeitsspeicher passte ein großes lokales Modell neben den üblichen Programmen schon ohne Kontext nicht mehr hinein. Jeder Lauf lief in der Auslagerung und dauerte ein Vielfaches, ohne dass die Oberfläche das zeigte.
- **Speicherbild:** Die Karte „Speicherbild“ unter Einstellungen → KI zeigt einen maßstäblichen Balken für System und Programme, Modell, Kontext und freien Rest. Dazu nennt sie, wie viele Token neben dem Modell noch Platz haben und wie viel bereits ausgelagert ist. Im Modell-Menü der Auftragskarte steht derselbe Balken unter dem Regler für das Kontextfenster; er wächst mit dem Regler und wird rot, sobald das Fenster nicht mehr passt.
- **Wie gerechnet wird:** Belegung und Auslagerung misst die App am Rechner. Was ein Modell je Token kostet, entnimmt sie zunächst den Angaben von Ollama oder dem Aufbau des Modells. Nach einigen Aufrufen rechnet sie mit eigenen Messwerten, die deutlich genauer sind, und nennt deren Grundlage. Gespeichert werden dafür nur zwei Zahlen je Aufruf, kein Inhalt.
- **Platz schaffen:** Fehlt Platz, listet die Karte die größten Programme mit Häkchen auf. Vor dem Beenden fragt die App in einem eigenen Dialog nach. Programme mit ungesicherten Änderungen fragen selbst nach, bevor sie schließen. Solange die App geöffnet bleibt, lassen sich die beendeten Programme über die Karte wieder öffnen, ebenfalls nach Rückfrage.
- **Zu große Fenster:** Braucht ein Fenster mehr, als der Rechner dem Modell überhaupt geben kann, sagt die Karte das und schlägt nichts zum Beenden vor.
- **Grenzen:** Das Speicherbild gibt es nur unter macOS auf Apple Silicon und nur für lokale Modelle über Ollama. Die Zahlen für ein gefülltes Fenster sind gerechnet, nicht zugesagt. Die Größe je Programm ist eine Obergrenze; ob das Beenden reicht, zeigt erst die Messung danach. Sind mehrere Modelle gleichzeitig geladen, rechnet die Karte die anderen den Programmen zu.

## [1.4.10] - 2026-11-25

**Der Agent kommt mit Bildern und großen lokalen Modellen zuverlässiger zurecht.** Bildschirmfotos und Scans liest er auch dann, wenn die Texterkennung am Ende einer Seite ins Stocken gerät. Bleibt die Antwort auf eine Frage zu einem Bild aus, versucht er es ein zweites Mal. Ein langer Lauf bricht nicht mehr mit „Ollama ist nicht erreichbar“ ab, nur weil der Rechner kurz ausgelastet ist.

### Hintergrund

- **Texterkennung:** Das Erkennungsmodell gerät am Ende einer Seite gelegentlich in eine Wiederholung. Ollama bricht das inzwischen selbst ab und meldet einen Fehler. Die App verwarf dabei den schon vollständig gelesenen Text, und der Agent bekam nur die Fehlermeldung. Jetzt behält sie den Text und schneidet die Wiederholung am Ende ab. Kam noch gar kein Text, bleibt es beim Fehler.
- **Bild ansehen:** Manche Modelle denken vor jeder Antwort still nach, auch wenn das abgeschaltet ist, und verbrauchen damit den Spielraum, den die App für eine Bildantwort vorsieht. Das Ergebnis war „Das Modell lieferte keine Antwort“. Endet ein Bildaufruf so, folgt genau ein zweiter Versuch mit mehr Spielraum. Er zählt nicht als weiteres Bild, kostet aber Zeit: mit einem großen lokalen Modell rund anderthalb Minuten je Bild.
- **Erreichbarkeit von Ollama:** Vor jeder Runde fragt die App kurz nach, ob Ollama läuft. Direkt nach einer langen Antwort eines großen Modells und bei vollem Arbeitsspeicher kam die Rückmeldung zu spät, und der Lauf brach ab, obwohl Ollama lief. Nach einer Zeitüberschreitung wartet die App jetzt ein zweites Mal und länger. Läuft Ollama wirklich nicht, erscheint die Meldung weiterhin sofort.
- **Modellauswahl:** Modelle der Reihe Inkling von Thinking Machines tragen in der Auswahl ein eigenes Zeichen statt des grauen Platzhalters.
- **Grenzen:** Bricht die Texterkennung mitten in einer Seite ab statt am Ende, kann der Text unvollständig sein, ohne dass die App das erkennt. Die Korrekturen ändern nichts daran, dass ein großes lokales Modell auf einem Rechner mit 32 GB Arbeitsspeicher langsam wird, wenn daneben viele Programme offen sind.

## [1.4.9] - 2026-11-25

**Der Agent findet jetzt alle Notizen zu einem Thema in einem Ordner und legt sie als Sammelnotiz mit Verweisen ab.** Hängen Sie einen Ordner an und schreiben Sie zum Beispiel „Suche alle Notizen zu künstlicher Intelligenz“. Die Sammelnotiz nennt je Notiz die Fundstelle und führt Notizen, die das Thema nur sinngemäß behandeln, in einem eigenen Abschnitt. Im Kopf des Auftrags zeigt das Zeichen der App außerdem, was der Agent gerade tut.

### Hintergrund

- **Auslöser:** Ein Auftrag dieser Art lief bisher über viele einzelne Suchen, dauerte eine halbe Stunde und endete ohne Ergebnis. Jetzt durchsucht der Agent die angehängten Ordner in einem Schritt und arbeitet danach nur noch mit der Trefferliste.
- **Sammelnotiz:** Die App schreibt die Notiz selbst aus der Trefferliste: nach Ordnern gruppiert, mit dem sprechenden Namen jeder Notiz und der Stelle, an der das Thema vorkommt. Jede Notiz wird vor dem Schreiben noch einmal geprüft. An Ihren Notizen ändert sich nichts.
- **Sinngemäße Treffer:** Ist der Vault-Index eingerichtet, ergänzt der Agent Notizen, die kein Suchwort enthalten, aber zum Thema passen, höchstens 20. Sie stehen getrennt und mit einem Textauszug, damit Sie sie selbst beurteilen können. Ohne Index bleibt es bei den Worttreffern, und die Sammelnotiz sagt das.
- **Statuszeichen:** Das Zeichen hat vier Knoten für Agent, Auftrag, Unterlagen und Ergebnis. Fehlt vor dem Start eine Angabe, ist ihr Knoten blass. Im Lauf wandert ein Punkt beim Lesen von den Unterlagen zur Mitte und beim Schreiben von der Mitte zum Ergebnis; liegt ein Ergebnis bereit, trägt dessen Knoten einen Ring. Ist „Bewegung reduzieren“ eingeschaltet, bewegt sich nichts.
- **Grenzen:** Durchsucht werden nur angehängte Ordner im Vault, nicht der ganze Vault und keine Ordner außerhalb. Verschieben kann der Agent Notizen weiterhin nicht. Die Suche ist nicht vollständig: In einem Versuch mit einem lokalen Modell fand sie 12 von 14 passenden Notizen in gut sieben Minuten, ohne falsche Treffer. Bei Aufträgen mit Webrecherche steht sie nicht zur Verfügung.

## [1.4.8] - 2026-11-24

**Agent und Chat haben eine neue, ruhigere Oberfläche, und der Agent kann bei lokalen Modellen mit einem größeren Kontextfenster arbeiten.** In der Auftragskarte stehen nur noch Eingabe, ein „+“ für Unterlagen und der Startknopf; Zielordner, Befugnisse und Modell liegen in einer leisen Zeile darunter. Das Kontextfenster stellen Sie im Modell-Menü oder unter Einstellungen → KI ein. Dateien mit Umlaut im Namen kann der Agent jetzt lesen.

### Hintergrund

- **Auslöser:** Für einen Projektordner mit einem Dutzend Notizen, PDF und Präsentation reichte das feste Kontextfenster von 32 768 Token nicht; der Agent musste mitten im Lauf Gelesenes zusammenfassen. Die Auftragskarte zeigte außerdem alle Bedingungen eines Laufs gleichzeitig und Warnmarken schon im leeren Zustand.
- **Kontextfenster:** Der Regler reicht von 32 768 bis höchstens 262 144 Token und endet beim Maximum des gewählten Modells. Er gilt nur für lokale Modelle über Ollama; der Standard bleibt unverändert. Mit angehobenem Fenster und angehängtem Ordner liest der Agent den Ordner ganz: Will er schreiben, bevor alle Dateien gelesen sind, nennt ihm die App einmal die fehlenden.
- **Auftragskarte:** Unterlagen hängen Sie über das „+“ im Eingabefeld an, das Ergebnis legen Sie über „Ergebnis ablegen in“ unter der Karte ab. Quelle und Ziel sind damit getrennt. Befugnisse sind nach „Lesen“ und „Ausführen“ geordnet; was auf dem Rechner handelt, erscheint eingeschaltet in Warnfarbe. Fehlende Angaben nennt die Karte erst nach einem Startversuch. Wohin Daten gehen, steht bei einem Cloud-Modell weiterhin fest und sichtbar unter der Karte.
- **Chat:** Der Chat hat denselben Aufbau, die Modellwahl steht unter dem Eingabefeld. Leer stehen Chat und Auftrag mittig auf gleicher Höhe. Der Hinweis zur Websuche ist auf einen Satz mit dem Empfänger der Suchanfragen gekürzt; die ausführliche Fassung erscheint, wenn Sie mit der Maus darauf zeigen.
- **Beispiele:** In Chat und Auftrag blenden Sie die Beispiele über „Beispiele zeigen“ ein.
- **Gedächtnis jetzt abschaltbar, Standard aus:** Bisher schlug der Agent nach jedem Lauf eine Regel für künftige Aufträge vor, und gespeicherte Regeln galten für jeden Auftrag. Das ist jetzt ausgeschaltet, bis Sie es unter Einstellungen → KI → „Notiz-Agent: Gedächtnis“ einschalten. Ihre Notiz mit den Regeln bleibt erhalten. Eingeschaltet zeigt das Modell-Menü die Regeln, und der Agent beachtet eine Regel nur noch, wenn sie zum Auftrag passt.
- **Umlaute in Dateinamen:** Auf dem Mac konnte der Agent Dateien aus einem angehängten Ordner nicht öffnen, wenn ihr Name einen Umlaut enthielt. Das ist behoben.
- **Grenzen:** Ein größeres Kontextfenster braucht mehr Arbeitsspeicher und macht jede Runde langsamer. Gemessen auf einem Rechner mit 32 GB: 16 Dateien bei 65 536 Token dauerten mit einem großen lokalen Modell über 40 Minuten. Für umfangreiche Ordner bleibt deshalb das Standardfenster oder ein Cloud-Modell der schnellere Weg. Dauert eine Runde länger als 20 Minuten, bricht der Lauf ab und nennt das Fenster als Ursache; ein bis dahin fertiges Ergebnis bleibt zur Übernahme erhalten.

## [1.4.7] - 2026-11-24

**Mitgelieferte Skills lassen sich jetzt mit einem Klick auf die neue Fassung bringen.** Unter Einstellungen → Skills steht an jedem veralteten Skill „Neue Fassung verfügbar“ mit dem Knopf „Aktualisieren“. Haben Sie einen Skill selbst angepasst, zeigt die App vorher, was sich ändern würde, und Sie entscheiden. Die bisherige Fassung bleibt in jedem Fall als Sicherung erhalten.

### Hintergrund

- **Auslöser:** Die App überschreibt einen vorhandenen Skill nie. Wer einen mitgelieferten Skill einmal installiert hatte, arbeitete deshalb mit der alten Fassung weiter, auch wenn ein Update ihn verbessert hatte, und erfuhr es nirgends.
- **Unverändert oder angepasst:** Die App kennt alle Fassungen, die sie je ausgeliefert hat. Entspricht Ihr Skill einer davon, genügt ein Klick; bei mehreren gibt es „Alle aktualisieren“. Weicht er ab, gilt er als von Ihnen angepasst: Dann sehen Sie alt und neu Zeile für Zeile und wählen „Durch neue Fassung ersetzen“ oder „Meine Fassung behalten“.
- **Sicherung:** Vor dem Ersetzen legt die App die bisherige Datei im Vault unter `.mindgraph/backups` ab. Gelingt das nicht, wird nichts geändert.
- **Eigene Vorlage bleibt:** Im Skill „Präsentation nach Vorlage“ wird der eingetragene Pfad zur eigenen Vorlage übernommen und zählt nicht als Anpassung.
- **Grenzen:** Der Updater gilt für die mitgelieferten Skills, noch nicht für Skills aus dem Katalog. Er läuft nie von selbst. Eigene Anpassungen und neue Fassung werden nicht zusammengeführt. Zusatzdateien eines Skills, etwa die Muster-Präsentation, werden nur ergänzt und nie überschrieben.

## [1.4.6] - 2026-11-24

**Der Agent sieht sich jetzt Bilder an: Fotos, Diagramme und Abläufe im Anhang wertet ein Modell auf Ihrem Rechner aus.** Die Auftragskarte zeigt schon vor dem Start, ob das gewählte Modell Bilder ansehen kann. Bei der Webrecherche verliert der Agent keine Abrufe mehr an Websites, die ihn abweisen, und lange Skills kommen vollständig beim Modell an.

### Hintergrund

- **Auslöser:** Bisher las der Agent Bilder nur über die Texterkennung; Schaubilder, Abläufe und Fotos blieben ihm verschlossen. Dazu kamen Befunde aus einer Prüfung von Agent und Chat mit unabhängiger Gegenprüfung.
- **Bilder ansehen:** Der Agent stellt zu einem Bild eine gezielte Frage, ein lokales Modell mit Bildfähigkeit beantwortet sie. Das Bild selbst geht nie an einen Anbieter im Netz. Je Lauf höchstens 8 Bilder; im Ergebnis steht „Bild angesehen“ als Quelle. Ein Bild aus dem Vault findet der Agent auch über den bloßen Dateinamen, wenn er eindeutig ist.
- **Webrecherche:** Antwortet eine Website mit einer Abweisung oder Drosselung (HTTP 401, 403, 429, 451), ruft der Agent weitere Treffer von dort in diesem Lauf nicht mehr ab und behält seine Abrufe für andere Quellen. Eine Website, die er im selben Lauf schon lesen konnte, bleibt nach einer einzelnen gesperrten Unterseite erreichbar.
- **Skills:** Ein zu langer Skill wurde bisher still gekürzt. Die Lesegrenze liegt jetzt bei 18 000 Zeichen, Einstellungen → Skills warnt an jedem Skill, der darüber liegt, und der Lauf nennt eine Kürzung. Feste Textbausteine eines Skills setzt die App selbst ein, statt das Modell sie abschreiben zu lassen; das Veranstaltungsjournal nutzt das.
- **Präsentation nach Vorlage:** Der mitgelieferte Skill prüft vor dem Erzeugen, ob Titel verständlich, Begriffe eingeführt und Zeiten stimmig sind, und erfindet keine Beispiele aus dem Alltag des Publikums.
- **Lokale Läufe:** Ein einzelner Modellaufruf darf lokal 20 statt 10 Minuten dauern. Lange Ergebnisse brachen vorher bei langsameren Rechnern ohne Datei ab.
- **KI nur auf diesem Rechner:** Der Schalter gilt sofort beim Umlegen und sperrt jetzt auch die Bilderzeugung über Google. Lassen sich die Einstellungen nicht lesen, bleiben Anbieter im Netz gesperrt.
- **Grenzen:** Bilder ansehen setzt ein lokales Modell mit Bildfähigkeit voraus; ohne ein solches bleibt es bei der Texterkennung. Die Website-Sperre ist eine Annahme aus einer Antwort, kein Beweis; läuft ein Treffer über eine Weiterleitung, kann ein zweiter Abruf zum selben Ziel noch anfallen. Bestehende Vaults behalten ihre bisherige Fassung eines mitgelieferten Skills.

## [1.4.5] - 2026-11-22

**Für Schulsekretariate gibt es jetzt ein eigenes Profil „Schulverwaltung“, bei dem die KI nur auf Ihrem Rechner rechnet.** Wählen Sie es beim ersten Start: Anbieter im Netz sind dann gesperrt, Websuche, Bilderzeugung und andere Verbindungen nach außen bleiben aus, und E-Mail und Dashboard sind sofort da. Den Schalter „KI nur auf diesem Rechner“ gibt es auch in allen anderen Profilen unter Einstellungen → KI & Modelle.

### Hintergrund

- **Auslöser:** Weitere Medienzentren wollen MindGraph einführen, und Schulen wollen es in der Schulverwaltung erproben. Dort fragen Datenschutzbeauftragte zuerst, welche Daten den Rechner verlassen.
- **KI nur auf diesem Rechner:** Gewählte Cloud-Anbieter (OpenRouter, LLMBase) werden abgewiesen, und Ollama-Modelle werden vor jedem Aufruf daraufhin geprüft, ob sie wirklich lokal laufen. Das gilt für Notiz-Chat, Petrol-Chat, Agent, Mail-Analyse und Mail-Assistent, die KI im Editor sowie Termin- und Tag-Vorschläge. Die Auswahlen bieten Cloud-Modelle dann gar nicht erst an.
- **Ollama-Cloud-Modelle erkennbar:** Manche Cloud-Modelle von Ollama tragen keinen Hinweis „cloud“ im Namen. Die App erkennt sie jetzt an den Angaben von Ollama und kennzeichnet sie überall als Cloud, auch ohne den neuen Schalter.
- **Antares für weitere Medienzentren:** Serveradresse und Kontext sind nicht mehr vorbelegt. Vorher stand dort die Adresse eines bestimmten Medienzentrums; wer sie nicht änderte, hätte seine Zugangsdaten dorthin geschickt. Wer Antares schon nutzt, behält seine bisherige Einstellung. Die Verbindung wird erst aufgebaut, wenn eine gültige https-Adresse eingetragen ist.
- **Hessen gekennzeichnet:** Die Edupool-Recherche und die IQ-Auswertung tragen jetzt den Zusatz „Hessen“, weil sie nur dort passen.
- **Grenzen:** Quiz, Workflows, Zettel-Erfassung, Projekt-Auswertung und Plugins prüfen die Herkunft von Ollama-Modellen noch nicht; die Einstellung nennt das. Der Plugin-Katalog wird weiterhin aus dem Netz geladen. Eine zentrale Vorgabe durch die IT, die Nutzer nicht ändern können, gibt es noch nicht.

## [1.4.4] - 2026-11-22

**MindGraph Notes ist jetzt besser für den Einsatz in Firmen, Schulen und Behörden abgesichert.** Links in Antworten der KI können keine Dateien von Ihrem Rechner oder aus dem Netzwerk mehr ins Programmfenster laden. Zugangsschlüssel für Readwise und LanguageTool liegen verschlüsselt im Schlüsselbund des Systems, und die eingebaute Spracherkennung lädt keinen Programmcode mehr aus dem Internet nach. Wer Updates selbst verteilt, kann die automatische Update-Suche abschalten.

### Hintergrund

- **Auslöser:** Eine Sicherheitsprüfung vor dem Einsatz bei Firmen und Institutionen, mit unabhängiger Gegenprüfung der Korrekturen.
- **Links im Programmfenster:** Bisher konnte ein Link in einer KI-Antwort, etwa im Chat zur Notiz, eine lokale HTML-Datei ins Programmfenster laden; unter Windows auch eine Datei von einem Netzlaufwerk. Diese Seite hätte dieselben Rechte wie die App gehabt. Das gelingt nur, wenn jemand eine präparierte Datei vorher an die passende Stelle gebracht hat und Sie den Link anklicken. Jetzt bleiben Haupt- und Schnellerfassungsfenster immer bei der App; Web- und Mail-Adressen öffnen wie gewohnt im Browser oder Mailprogramm, alles andere wird verworfen.
- **Zugangsschlüssel:** Die Schlüssel für Readwise und LanguageTool standen bisher im Klartext in der Einstellungsdatei. Beim ersten Start der neuen Version werden sie automatisch verschlüsselt, ohne dass Sie etwas tun müssen. Ist der Schlüsselbund einmal gesperrt, bleibt der Schlüssel erhalten und erscheint unter Einstellungen → Zugangsdaten als „gespeichert, derzeit nicht lesbar“. Unter Linux ohne Schlüsselbund bleibt es beim Klartext; die Seite Zugangsdaten zeigt das an.
- **Spracherkennung:** Die eingebaute Diktierfunktion holte einen Teil ihrer Laufzeit beim ersten Gebrauch von einem fremden Server. Sie liegt jetzt der App bei. Das Sprachmodell selbst wird weiterhin einmalig von Hugging Face geladen.
- **Update-Suche:** Unter Einstellungen → Allgemein → Start lässt sich „Beim Start nach Updates suchen“ ausschalten. Für verwaltete Rechner schaltet die Umgebungsvariable `MINDGRAPH_DISABLE_UPDATE_CHECK=1` Suche und Download zentral ab.
- **Grenze:** Wer einen Schlüssel entfernt, während die Schnellerfassung offen ist, sollte sie danach einmal schließen; sonst kann sie den alten Schlüssel beim nächsten Speichern einer Einstellung zurückschreiben.

## [1.4.3] - 2026-11-18

**Der Agent zeichnet jetzt vier neue Formen: Vier-Felder-Matrix und Begriffsnetz als Excalidraw-Zeichnung, Ablaufdiagramm und Zeitstrahl direkt in der Notiz.** Die Zeichnungen sind zum Weiterarbeiten gedacht: In der Matrix ziehen Sie Karten von Feld zu Feld, im Begriffsnetz gehen die beschrifteten Pfeile mit, wenn Sie einen Begriff verschieben. Ablaufdiagramm und Zeitstrahl bleiben als Text in der Notiz bearbeitbar.

### Hintergrund

- **Auslöser:** Bisher konnte der Agent nur Mindmaps zeichnen. Für SWOT-Analysen, Prioritäten, Zusammenhänge zwischen Begriffen oder Abläufe fehlte eine passende Form.
- **Vier-Felder-Matrix:** Für SWOT, wichtig und dringend (Eisenhower), Aufwand und Nutzen oder Vor- und Nachteile, auf Wunsch mit Achsen. Jeder Eintrag steht auf einer eigenen Karte; Feldflächen und Achsen sind gesperrt, damit man sie beim Ziehen nicht mitnimmt.
- **Begriffsnetz (Concept Map):** Begriffe mit Pfeilen wie „verursacht“ oder „ist Teil von“; allgemeine Begriffe stehen oben. Kreisläufe und Wechselwirkungen in beide Richtungen werden lesbar getrennt gezeichnet. Bis zu 15 Begriffe und 25 Pfeile.
- **Ablaufdiagramm und Zeitstrahl:** Schritte und Entscheidungen, Epochen oder ein Projektplan mit Terminen und Meilensteinen. Unter jedem Diagramm steht derselbe Inhalt als Liste oder Tabelle, für den Ausdruck und für Screenreader. Zu sehen sind die Diagramme im Lesen-Modus.
- **So bekommen Sie sie:** Alle vier sind Starter-Skills. In bestehenden Vaults unter Einstellungen → Skills „Starter-Skills installieren“ wählen; vorhandene Skills werden dabei nicht überschrieben. Die Zeichnungen brauchen das Excalidraw-Plugin und entstehen nur ohne Webrecherche, weil eine Zeichnung keinen Platz für Quellenangaben hat.
- **Agent mit LLMBase:** Kam die Größe des Kontextfensters beim Start nicht rechtzeitig, rechnete der ganze Lauf mit einem kleinen Fenster und fasste Gelesenes früh zusammen. Jetzt lädt die App die Angabe vorab und übernimmt sie auch, wenn sie erst während des Laufs eintrifft.

## [1.4.2] - 2026-11-17

**Dateien lassen sich jetzt so leicht verlinken wie Notizen: Nach `[[` schlägt die App auch PDFs, Bilder und Office-Dateien vor, und Sie können Dateien aus der Seitenleiste direkt in eine Notiz ziehen.** Bilder und PDFs erscheinen dabei eingebettet, alles andere als Link; mit `[[` entsteht ein Link, mit `![[` eine Einbettung. Ein Klick auf einen Dateilink öffnet die Datei. Notizen mit großen PDFs brauchen außerdem deutlich weniger Arbeitsspeicher.

### Hintergrund

- **Auslöser:** Die Vervollständigung nach `[[` kannte nur Notizen. Ein PDF ließ sich nur verlinken, wenn man den Dateinamen von Hand abtippte, und ein Klick auf einen solchen Link tat nichts.
- **Vorschläge:** Notizen werden über ihre Überschrift, ihren Dateinamen und den Titel im Frontmatter gefunden und mit dem Dateinamen eingefügt; ältere Links mit der Überschrift funktionieren weiter. Gibt es mehrere Dateien mit demselben Namen, fügt die App den Pfad ab dem Vault ein. Namen mit `#`, `|`, `^` oder eckigen Klammern lassen sich nicht verlinken; sie erscheinen ausgegraut mit Begründung.
- **Ziehen:** Funktioniert in allen drei Ansichten. Mehrere markierte Dateien ergeben je eine Zeile. Wer auf einen vorhandenen Link zieht, bekommt den neuen dahinter gesetzt, nicht hinein.
- **Mehrdeutige Namen:** Heißen mehrere Bilder oder PDFs gleich, zeigt eine Einbettung „mehrdeutig“, statt still eine beliebige Datei zu laden. Ein Pfad im Link wird zuerst ab dem Vault gesucht.
- **Korrekturen:** Wer im Lesen-Modus eine Notiz mit eingebetteter Notiz (`![[Andere Notiz]]`) bearbeitete, bekam beim Speichern den Inhalt der anderen Notiz fest hineingeschrieben; die Einbettung bleibt jetzt erhalten. Bilder in eingebetteten Notizen werden angezeigt. Ein Klick auf eine Office-Einbettung findet die Datei auch in einem anderen Ordner. Im Schreiben-Modus lädt die Ausweichsuche für Bilder wieder. Beim Löschen einer Verbindung im Graphen verschwindet jede Schreibweise des Links.
- **Arbeitsspeicher:** Jede angezeigte PDF blieb bis zum Neustart im Speicher. Gemessen mit drei PDFs zu je 20 MB wuchs der Bedarf im Schreiben-Modus bei jedem Öffnen der Notiz um rund 230 MB; jetzt bleibt er nach dem ersten Öffnen gleich.

## [1.4.1] - 2026-11-16

**Erweiterungen können jetzt die Websuche der App nutzen, etwa um die Anschrift einer Firma oder Einrichtung aus ihrem Impressum zu übernehmen.** In der Rechnungserweiterung Faktura tippen Sie einen Namen ein, und die Anschrift steht im Kundenformular, mit Link auf die Seite, von der sie stammt. Übernommen wird nur, was wörtlich auf der Seite steht; gespeichert wird erst, wenn Sie es geprüft haben.

### Hintergrund

- **Auslöser:** Eine Firmensuche nur über OpenStreetMap fand Medienzentren und kleinere Firmen kaum, weil viele dort gar nicht eingetragen sind. Das Impressum auf der eigenen Website hat dagegen fast jede Einrichtung.
- **Wie es läuft:** Die Erweiterung sucht über den Suchanbieter, den Sie unter Einstellungen → KI & Modelle → Webrecherche eingerichtet haben, und ruft passende Seiten über denselben abgesicherten Weg ab wie der Chat: nur öffentliche Adressen, mit Größen- und Zeitgrenzen.
- **Voraussetzungen und Grenzen:** Die Websuche steht Erweiterungen nur zur Verfügung, wenn das Modul Webrecherche eingeschaltet ist. Jede Erweiterung darf höchstens 30 Suchen und 60 Seitenabrufe in zehn Minuten machen. Bereits installierte Erweiterungen funktionieren unverändert weiter.

## [1.4.0] - 2026-11-15

**Der Agent kann jetzt Ihre Dienste abfragen: Aufnahmen aus Plaud, Seiten aus Notion, Vorgänge aus Linear oder Jira.** Sie verbinden einen Dienst mit einem Klick und melden sich im Browser an; Ihr Passwort bleibt beim Dienst. Jedes Werkzeug geben Sie einzeln frei, und bevor Personendaten an einen KI-Anbieter im Netz gehen, fragt die App nach. Lange Listen, etwa aus einem ERP, zählt und summiert die App selbst, statt das Modell rechnen zu lassen.

### Hintergrund

- **Auslöser:** Viele Arbeitsdaten liegen nicht in Notizen, sondern in anderen Programmen. Der offene Standard MCP (Model Context Protocol) erlaubt es, deren Abfragen dem Agenten als Werkzeuge anzubieten. Bisher ging das nur mit Technikwissen: Programmpfade, Kopfzeilen, Schlüssel.
- **Dienste verbinden:** Unter Einstellungen → KI & Modelle → „Externe Dienste und Werkzeuge (MCP)“ stehen Plaud, Notion, Linear und Atlassian (Jira, Confluence) als Kacheln. Ein Klick zeigt Adresse und Datenweg, danach melden Sie sich im Browser an. Die Einstellungssuche findet die Seite auch unter „Plaud“ oder „Notion“. Das Modul ist anfangs aus und lässt sich dort direkt einschalten.
- **Freigabe je Werkzeug:** Die App zeigt alle Werkzeuge eines Dienstes mit ihrer Größe; empfohlene und laut Dienst nur lesende stehen oben. Freigegebene Werkzeuge belegen Platz im Arbeitsspeicher des Modells, deshalb startet ein Lauf nicht, wenn sie zusammen zu groß werden, und sagt, welche zu groß sind.
- **Schutz:** Angemeldet wird nur, wenn die Anmeldeseite auf derselben Adresse liegt wie der Dienst. Ein Lauf mit Daten aus einem Dienst hat keine Shell, keine Websuche und keine Rechner-Steuerung, auch nicht in Folgeaufträgen. Was ein Dienst liefert, gilt als Daten, nicht als Anweisung.
- **Lange Listen:** Der Agent holt eine ganze Liste in einen Datensatz der App und lässt Zählen, Summieren, Ranglisten und Abgleiche im Code rechnen. In einer Probe mit einem erfundenen ERP (500 Bestellungen) waren damit alle Antworten eines lokalen Modells richtig, und Ranglisten dauerten etwa eine Minute statt zehn.
- **Übernahme:** Wer Dienste schon in Claude Desktop oder Cursor eingerichtet hat, kann deren Konfiguration einlesen; erkannte Dienste werden markiert und mit einem Klick verbunden.
- **Mehr Platz:** Läufe mit Diensten bekommen bei lokalen Modellen ein doppelt so großes Arbeitsfenster. Beim Anbieter LLMBase nutzt der Agent jetzt das große Fenster des Modells statt einer festen Annahme.
- **Grenzen:** Business Central (Microsoft-Anmeldung) ist als Vorschau dabei und noch nicht an einem echten System getestet. Asana, HubSpot und GitHub fehlen, weil sie eine vorher registrierte App verlangen. Lokale Programme laufen nur unter macOS in einer Sandbox; unter Windows und Linux nur mit ausdrücklich vollen Rechten. Ob ein Werkzeug nur liest, legt der jeweilige Dienst fest, nicht MindGraph.

## [1.3.9] - 2026-11-15

**Erweiterungen können jetzt einen eigenen Arbeitsbereich als Tab öffnen, ein fertiges Dokument in einen Mail-Entwurf legen und PDFs im eingebauten Betrachter zeigen.** Damit werden Erweiterungen wie eine kleine Rechnungsverwaltung möglich, die Kunden, Leistungen und Rechnungen in Ihrem Vault führt. Abgeschickt wird nichts ohne Sie: Die Mail öffnet sich als Entwurf, den Sie prüfen und selbst senden.

### Hintergrund

- **Auslöser:** Erweiterungen konnten bisher nur kleine Bausteine beisteuern, etwa ein Feld in einer Notiz. Für eine Anwendung mit eigenen Listen und Formularen fehlte ein ganzer Arbeitsbereich.
- **Eigener Tab:** Eine Erweiterung meldet ihren Arbeitsbereich an, und er erscheint im Werkzeuge-Menü. Er öffnet sich wie jeder andere Tab und wird beim Vault-Wechsel neu geladen, damit er nie Daten des vorherigen Vaults zeigt.
- **Mail-Entwurf mit Anhang:** Eine Erweiterung kann einen Entwurf mit Empfänger, Betreff, Text und Anhängen vorbereiten. Sie kann ihn nicht selbst senden. Ohne eingerichtetes Mailkonto erscheint ein Hinweis statt eines leeren Entwurfs.
- **PDFs im Vault:** Verweist eine Erweiterung auf ein PDF in Ihrem Vault, öffnet es sich im eingebauten Betrachter statt in einem anderen Programm.
- **Grenzen:** Eine Erweiterung kann nur ihre eigenen Aktionen aufrufen, nicht die anderer Erweiterungen. Bereits installierte Erweiterungen funktionieren unverändert weiter.

## [1.3.8] - 2026-11-13

**Die Einrichtung der KI bietet jetzt als vierten Schritt die Websuche an, und im Agent-Tab erscheint die Einrichtung direkt dort, wo Sie arbeiten wollen.** Mit der Websuche beantwortet die KI auch aktuelle Fragen und nennt Quellen, die Sie nachlesen können. Der Schritt ist freiwillig; alles andere funktioniert auch ohne ihn.

### Hintergrund

- **Auslöser:** Die Websuche lag bisher nur in den Einstellungen. Wer die KI frisch eingerichtet hatte, bekam auf aktuelle Fragen Antworten aus altem Modellwissen und wusste nicht, dass es eine Websuche gibt.
- **Vierter Schritt:** In der Einrichtung über einen Anbieter steht jetzt „4 · Websuche“ mit einem Satz, wozu man sie braucht. Sie öffnen die Seite des Suchanbieters Tavily, kopieren dort Ihren Schlüssel und fügen ihn ein.
- **Geprüft vor dem Einschalten:** Die App macht eine Testsuche. Erst wenn sie gelingt, ist die Websuche eingeschaltet. Scheitert sie, bleibt sie aus, und der Schlüssel wird wieder entfernt.
- **Auch bei lokaler KI:** Wer die KI auf dem eigenen Rechner nutzt, findet die Websuche im selben Einrichtungsschritt als aufklappbaren Block.
- **Einrichtung im Agent-Tab:** Ist noch keine KI eingerichtet, zeigt der Agent-Tab die Einrichtung direkt an, statt auf die Einstellungen zu verweisen. Nach der Bestätigung bleibt sie stehen, bis Sie „Loslegen“ wählen.
- **Bestehende Einrichtung:** Haben Sie schon einen Suchanbieter eingerichtet, auch eine eigene Suchmaschine, wird nichts überschrieben.
- **Grenzen:** Bei der Websuche gehen Ihre Suchanfragen an Tavily, ein Unternehmen in den USA; sie verlassen Ihren Rechner und die EU. Die gefundenen Seiten liest die App auf Ihrem Rechner. Nutzen Sie ein Modell bei einem Anbieter, sieht dieser auch den gelesenen Seiteninhalt. Wer das nicht möchte, richtet in den Einstellungen eine eigene Suchmaschine ein.

## [1.3.7] - 2026-11-13

**MindGraph Notes lässt sich jetzt auch ohne starken Rechner mit KI nutzen: Die Einrichtung führt Sie in drei Schritten zu einem Anbieter im Netz.** Sie wählen LLMBase oder OpenRouter, fügen Ihren Schlüssel ein und bestätigen, was der Anbieter sehen darf. Danach antworten Chat, Agent, Notizbearbeitung und Karteikarten sofort, ohne dass Sie ein Modell auf Ihrem Rechner installieren.

### Hintergrund

- **Auslöser:** Lokale KI braucht viel Arbeitsspeicher. Auf Rechnern mit weniger als 16 GB lief sie langsam oder gar nicht, und die Einrichtung kannte bisher nur den lokalen Weg. Die Anbieter lagen in den Einstellungen und brauchten sieben Handgriffe.
- **Weiche in der Einrichtung:** Der KI-Schritt fragt jetzt „Auf diesem Rechner“ oder „Über einen Anbieter im Netz“. Hat Ihr Rechner weniger als 16 GB Arbeitsspeicher und noch kein lokales Modell, ist der Anbieter-Weg vorausgewählt. Die Wahl bleibt bei Ihnen.
- **Drei Schritte:** Anbieter wählen, Schlüssel einfügen, Modell bestätigen. Ein günstiges Modell ist vorgeschlagen. Der Schlüssel wird verschlüsselt auf Ihrem Rechner gespeichert und nicht wieder angezeigt.
- **Eine Freigabe:** Mit einem Haken erlauben Sie Chat, Notizbearbeitung, Karteikarten und Agent, den Anbieter zu nutzen. Ihre Fragen und die Notizen, mit denen Sie dabei arbeiten, verlassen dann den Rechner. E-Mails sind ausgenommen und behalten ihre eigene Freigabe in den Einstellungen. Der Agent fragt vor seinem ersten Lauf mit Zugriff auf Ihre Notizen noch einmal eigens nach.
- **Geprüft vor dem Speichern:** Die App schickt eine kurze Testanfrage. Erst wenn sie gelingt, gilt die Einrichtung. Scheitert sie, nennt die App den Grund und die häufigsten Ursachen.
- **Auch später erreichbar:** Wer die Einrichtung übersprungen hat, findet sie direkt im Agent-Tab, solange noch keine KI eingerichtet ist, und über „Über einen Anbieter einrichten“ in Chat und Auftragskarte.
- **Standardweg:** Neue Chats und Aufträge wählen den eingerichteten Anbieter jetzt von selbst. Bisher musste man ihn in jedem neuen Tab von Hand auswählen. Auf der Karte des Anbieters in den Einstellungen gibt es dazu den Schalter „Standardweg für neue Chats und Aufträge“; im Tab lässt sich der Weg weiterhin umstellen.
- **Menüs ohne lokales Modell:** Das Quiz im Dateibaum sowie KI-Leiste und Rechtsklick-Menü im Editor waren ohne lokales Modell gesperrt, auch wenn ein Anbieter eingerichtet war. Sie funktionieren jetzt mit beiden Wegen.
- **Für Kurse und Schulungen:** Der Schlüssel muss nicht aus einem eigenen Konto stammen. Wer einen Schlüssel von der Kursleitung bekommt, fügt ihn ein und braucht kein Konto beim Anbieter.
- **Grenzen:** Der Tagesrückblick arbeitet weiterhin nur mit einem lokalen Modell. Der Modellvorschlag beruht auf unseren Erfahrungen mit diesen Modellen, nicht auf einer Messreihe. Kostenlose Modelle bei OpenRouter sind in der Menge begrenzt, und ihre Betreiber dürfen Eingaben teils zum Training verwenden; sie eignen sich nicht für vertrauliche Inhalte. Bei beiden Anbietern verlassen Inhalte Ihren Rechner.

## [1.3.6] - 2026-11-13

**Der Agent erstellt Präsentationen jetzt in einem abwechslungsreichen Hausstil, mit Symbolen, Abläufen, Zeitleisten und Diagrammen.** Statt Folie für Folie Aufzählungen wählt er für jeden Inhalt die passende Form, in den Farben und mit dem Logo Ihrer Einrichtung, wenn Sie ein Hausdesign eingerichtet haben. Außerdem nennt die App bei Störungen eines Cloud-Anbieters jetzt den wirklichen Grund.

### Hintergrund

- **Auslöser:** Präsentationen des Agenten sahen einheitlich aus: Titel, Aufzählung, gelegentlich Karten. Eine von Hand gestaltete Fortbildungspräsentation zeigte, was fehlte: jede Folie eine eigene Form.
- **Neue Folienformen:** Karten mit Symbol, Schritte mit Ziffern und Pfeilen, nummerierte Punktelisten, eine Tafel mit Kernaussage und vier Punkten, ein Blatt für Beispiele im Wortlaut, Titelfolie mit Bild und Abschnittsfolien mit großem Symbol. Unter Schritten kann ein heller Hinweisbalken stehen, etwa für einen Arbeitsauftrag.
- **Symbole:** 73 Linien-Symbole, die der Agent passend zum Inhalt wählt. Es sind gewöhnliche PowerPoint-Formen, die Sie umfärben und verschieben können. Nennt das Modell ein Symbol, das es nicht gibt, steht dort ein Punkt, und die Ergebnis-Karte sagt es.
- **Zeitleiste:** Für den Ablauf einer Veranstaltung. Die Breite der Blöcke folgt der Dauer; Phasen, in denen das Publikum selbst arbeitet, stehen in der Hausfarbe, Pausen gestrichelt.
- **Ablauf mit Schleife:** Stationen mit Pfeilen. Wiederholt sich ein Teil, liegt er auf einer getönten Fläche mit einem Rückpfeil darüber.
- **Balkendiagramm:** Waagerechte Balken mit Wert, Überschrift und Quellenzeile. Der Agent ist angewiesen, nur Zahlen aus Ihren Unterlagen oder gelesenen Quellen zu verwenden.
- **Wie der Agent auswählt:** Die Arbeitsanleitung „PowerPoint nach Vorlage“ beschreibt jetzt, welche Form zu welchem Inhalt passt, dass sich Formen abwechseln und dass der Titel eine Aussage ist. Die Hausfarbe steht nur dort, wo etwas zu tun oder zu merken ist.
- **Bestehende Vaults:** Die Anleitung und die Vorlage in Ihrem Vault werden nicht automatisch ersetzt, damit eigene Änderungen erhalten bleiben. Die neue Fassung bekommen Sie, wenn Sie den Ordner dieser Anleitung im Vault löschen oder umbenennen und in den Einstellungen unter „Skills“ die Starter-Skills installieren; das ergänzt, was fehlt. Haben Sie ein Hausdesign angelegt, speichern Sie es danach einmal neu; dann entsteht auch Ihre Präsentationsvorlage neu.
- **Störungen beim Cloud-Anbieter:** Drosselte ein Anbieter ein Modell, meldete die App bisher „ohne Ergebnis beendet – stärkeres Modell wählen“. Jetzt steht dort, dass das Modell gerade gedrosselt ist. Das gilt auch für den Chat mit laufender Textausgabe.
- **Voller Arbeitsspeicher nach dem Schreiben:** Hatte der Agent sein Ergebnis schon geschrieben und war danach der Platz des Modells erschöpft, erschien eine Fehlermeldung neben dem fertigen Ergebnis. Jetzt nennt der Lauf die geschriebenen Dateien und bittet Sie zu prüfen, ob der Auftrag damit vollständig ist.
- **Grenzen:** Das Diagramm besteht aus gezeichneten Formen und lässt sich in PowerPoint nicht über „Daten bearbeiten“ ändern. Wie gut ein Modell die neuen Formen nutzt, hängt vom Modell ab: In unseren Versuchen wählte ein großes Cloud-Modell deutlich abwechslungsreicher als ein lokales. Zahlen und Beschriftungen prüft die App nicht gegen die Quelle. Geprüft wurde mit PowerPoint für Mac und LibreOffice.

## [1.3.5] - 2026-11-12

**Wenn Sie Text mit beschrifteten Links in eine E-Mail einfügen, behalten die Links jetzt ihr Ziel und kommen beim Empfänger anklickbar an.** Das gilt für Text aus Webseiten, aus Notizen und aus dem Chat. Auch der Eintrag „Kopieren“ im Rechtsklick-Menü einer Notiz nimmt die Links jetzt mit.

### Hintergrund

- **Auslöser:** Das Schreibfeld der Mail ist reiner Text. Stand in der Quelle ein beschrifteter Link, etwa das Wort „Anmeldung“ mit einer Adresse dahinter, kam nur das Wort an, und die Mail ging ohne Link hinaus.
- **Im Schreibfeld:** Ein eingefügter Link steht dort in der Form `[Anmeldung](https://…)`. Anklickbar sehen Sie ihn in der Vorschau, und so wird er auch verschickt. Adressen, die schon ausgeschrieben im Text stehen, bleiben unverändert und werden wie bisher beim Versand zu Links.
- **Rechtsklick in der Notiz:** Im Lesen-Modus legte „Kopieren“ aus dem Rechtsklick-Menü nur den Text ab, anders als das Tastenkürzel. Beide Wege kopieren jetzt gleich.
- **Rückgängig:** ⌘Z bzw. Strg+Z nimmt ein Einfügen wie gewohnt zurück.
- **Grenzen:** Übernommen werden Web- und Mailadressen. Lässt sich die Beschriftung eines Links im eingefügten Text nicht eindeutig wiederfinden, bleibt der Text unverändert, damit kein Link am falschen Wort landet. Text, der vor diesem Update eingefügt wurde, bekommt seine Links nicht nachträglich.

## [1.3.4] - 2026-11-12

**Der Agent kann jetzt auch viele Notizen in einem Auftrag auswerten, und Sie sehen während des Laufs, wie viel Platz er noch hat und in welcher Runde er steht.** Wird der Platz knapp, fasst er das bisher Gelesene zusammen und liest weiter, statt abzubrechen. Auf die Frage „Was habe ich heute erledigt?“ antwortet er aus einem Tagesprotokoll, das nur auf Ihrem Rechner liegt. Die Leiste zum Umschalten der Ansichten ist klarer beschriftet.

### Hintergrund

- **Auslöser:** Aufträge über mehr als etwa zehn Notizen endeten ohne Ergebnis und ohne Erklärung. Ein Sprachmodell kann nur eine begrenzte Textmenge gleichzeitig im Blick behalten, und jede gelesene Notiz blieb bis zum Schluss vollständig darin liegen.
- **Platz-Anzeige:** Ein Balken im Agent-Tab zeigt drei Zustände: genug Platz, es wird eng, fast voll. Daneben steht „Runde n von max“; in jeder Runde entscheidet der Agent neu, was er tut. Endet ein Lauf vorzeitig, steht dabei, ob der Platz oder die Rundenzahl der Grund war.
- **Zusammenfassen beim Lesen:** Wird es eng, ersetzt der Agent gelesene Texte durch eine Kurzfassung, die auf den Auftrag zugeschnitten ist. Sätze mit Zahlen und Kennungen werden dabei wörtlich übernommen. Das Protokoll des Laufs nennt jede Zusammenfassung, und das Ergebnis sagt, wie viele Quellen nur als Kurzfassung vorlagen.
- **Folgeaufträge:** Stellen Sie über „Antworten und weitermachen“ eine neue Frage, liest der Agent die zusammengefassten Quellen dafür neu. Das dauert länger als bisher, je nach Modell mehrere Minuten.
- **Mehr Runden, kein stilles Ende:** Ein Lauf hat jetzt 20 statt 12 Runden, bei Cloud-Modellen mit bekannt großem Fenster 30. Kurz vor Schluss wird der Agent darauf hingewiesen und schreibt das Ergebnis aus dem, was er hat.
- **Notizen finden und stückweise lesen:** Schreibt der Agent einen Notizpfad falsch ab, etwa bei Umlauten, findet die App die gemeinte Notiz, sofern es genau eine mit diesem Namen gibt. Lange Notizen liest er in Stücken weiter, statt nach 8000 Zeichen abzuschneiden.
- **Tagesüberblick:** Die App hält auf Ihrem Rechner fest, wann Notizen gespeichert, angelegt oder umbenannt und wann Aufgaben abgehakt wurden. Im Protokoll steht kein Aufgabentext, und es wird nicht zwischen Geräten abgeglichen. Der Agent kennt jetzt außerdem das heutige Datum. Die Brain-Tageszusammenfassung zählt erledigte Aufgaben aus diesem Protokoll und schreibt „nicht gemessen“, wo keine Messung vorliegt.
- **Notizen sicherer schreiben:** „Neue Notiz“, Duplizieren, Importe, Schnellerfassung und „Mail zu Notiz“ überschreiben keine vorhandene Datei mehr. Ist ein Name schon vergeben, sagt der Dialog das.
- **Ansichts-Leiste:** Agent, Dashboard und Workflow öffnen ihren Tab, ohne eine geteilte Ansicht aufzulösen. „Editor“ heißt jetzt „Einzeln“. Der Brain-Rückblick hat denselben Seitenkopf wie das Dashboard.
- **Grenzen:** Eine Kurzfassung kann Einzelheiten weglassen; bei Aufträgen, in denen es auf den genauen Wortlaut ankommt, das Ergebnis mit den Quellen vergleichen. Im Recherche-Auftrag wird nicht zusammengefasst. Gemessen wurde mit zwei lokalen Modellen an Aufträgen der Art „viele Notizen lesen, Werte in eine Tabelle schreiben“ mit bis zu 28 Notizen; für andere Auftragsarten liegt keine Messung vor. Bei LM Studio und LLMBase ist die Fenstergröße eine Annahme, der Balken sagt das dazu.

## [1.3.3] - 2026-11-11

**Sie können jetzt Screenshots und andere Bilder direkt in eine E-Mail ziehen oder aus der Zwischenablage einfügen; das Bild erscheint in der Mail an der Stelle, an der der Cursor steht.** Andere Dateien, etwa ein PDF, werden auf demselben Weg zum Anhang. Die Vorschau zeigt die Mail mit Bild so, wie sie verschickt wird.

### Hintergrund

- **Auslöser:** Wer in einer Mail etwas zeigen wollte, musste den Screenshot erst speichern und dann über die Büroklammer auswählen. Im Text selbst ließ sich kein Bild unterbringen.
- **Ablegen und Einfügen:** Ziehen Sie eine Datei auf das Schreibfenster oder fügen Sie einen Screenshot mit ⌘V bzw. Strg+V ein. Das funktioniert auch mit dem kleinen Vorschaubild, das macOS nach einem Screenshot einblendet, und mit Bildern, die nur in der Zwischenablage liegen.
- **Im Schreibfeld:** Dort steht für jedes Bild eine Platzhalter-Zeile mit dem Dateinamen, weil das Feld reiner Text ist. Das Bild selbst sehen Sie in der Vorschau. Löschen Sie die Zeile, ist das Bild aus der Mail genommen; das Kreuz in der Anhangsleiste entfernt beides.
- **Schutz vor Mails ohne Bild:** Solange eine Datei noch übernommen wird, ist Senden gesperrt. Steht im Text ein Platzhalter, zu dem kein Bild mehr gehört, geht die Mail nicht hinaus, und das Fenster sagt, welche Zeile betroffen ist. Die Rechtschreibprüfung lässt die Platzhalter unverändert.
- **Darstellung beim Empfänger:** Das Bild ist in die Mail eingebettet und muss nicht nachgeladen werden. Breite Bilder werden auf höchstens 640 Bildpunkte Anzeigebreite begrenzt. In der Nur-Text-Fassung der Mail steht an der Stelle ein Hinweis mit dem Dateinamen.
- **Grenzen:** Im Text erscheinen PNG, JPEG, GIF und WebP; andere Bildformate werden zum Anhang. Je Ablage gelten 20 Dateien, 30 MB je Datei und 100 MB insgesamt; was nicht übernommen wird, nennt das Fenster beim Namen. Das Bild landet an der Cursorstelle, nicht an der Mausposition beim Ablegen.

## [1.3.2] - 2026-11-11

**Sie können jetzt ein Postfach bei Microsoft 365 einbinden: Sie melden sich im Browser bei Microsoft an, und MindGraph ruft Ihre Mails ab, wertet sie lokal aus und versendet Antworten über Ihr Konto.** Ein Passwort geben Sie in MindGraph dafür nicht ein. Die Anmeldung finden Sie unter Einstellungen → E-Mail und im Einrichtungsassistenten. In den meisten Organisationen muss die Administration die Anwendung vorher einmal freigeben.

### Hintergrund

- **Auslöser:** Behörden, Schulen und viele Unternehmen arbeiten mit Microsoft 365. Dort nimmt Microsoft für den Mailabruf keine Passwörter mehr an; der bisherige Weg mit Server, Benutzername und Passwort scheiterte deshalb beim ersten Versuch.
- **Anmeldung:** Sie läuft im Browser direkt bei Microsoft, einschließlich der dort eingerichteten zweiten Stufe. MindGraph sieht Ihr Passwort nie. Die Anmeldung wird verschlüsselt auf Ihrem Rechner gespeichert und nicht zwischen Geräten abgeglichen.
- **Rechte:** MindGraph fragt vier Rechte an, alle nur für das eigene Postfach: Name und Anmeldename lesen, angemeldet bleiben, Mails abrufen, Mails senden. Kalender, Kontakte, Dateien, Teams und SharePoint gehören nicht dazu.
- **Abruf und Versand:** Mails gehen direkt zwischen Ihrem Rechner und Microsoft, ohne einen Server dazwischen. Gesendete Mails erscheinen wie gewohnt im Ordner „Gesendete Elemente“ Ihres Postfachs. Nach dem Senden meldet MindGraph „An Microsoft übergeben“; bleibt nach einem Verbindungsabbruch unklar, ob eine Mail hinausging, behält MindGraph den Entwurf und fragt vor einem zweiten Versuch nach.
- **Freigabe durch die Administration:** Ohne Freigabe zeigt Microsoft bei der Anmeldung „Administratorgenehmigung erforderlich“. Die Anwendung wird derzeit als „nicht überprüft“ angezeigt, weil die Prüfung des Herausgebers bei Microsoft noch aussteht. Organisationen, die nur selbst registrierte Anwendungen zulassen, können unter „Eigene App-Registrierung der Organisation“ ihre eigene eintragen.
- **Voraussetzung:** Für das Postfach muss IMAP eingeschaltet sein. Die klassische SMTP-Anmeldung wird nicht gebraucht.
- **Sicherheit:** Eine Lücke bei den gespeicherten Mailpasswörtern ist geschlossen: Ein manipulierter Kontoname hätte innerhalb der App andere gespeicherte Zugangsdaten lesbar machen können. Außerdem enthalten die Diagnoseausgaben des Mailbereichs keine Betreffzeilen und Adressen mehr.
- **Grenzen:** Nur Konten von Organisationen; private Outlook.com-Adressen und die nationalen Microsoft-Clouds werden nicht unterstützt. Funktionspostfächer, Kalender und SharePoint sind nicht angebunden. Die eigene App-Registrierung ist gebaut, aber noch nicht in einer zweiten Organisation erprobt.

## [1.3.1] - 2026-11-09

**Während eine E-Mail offen ist, können Sie jetzt Text aus dem Chat oder vom Agenten kopieren und in die Mail einfügen.** Das Schreibfenster lässt sich verschieben, in der Größe ändern und zu einer Leiste verkleinern. Eine eingefügte Liste von Adressen, etwa eine pro Zeile aus einer Tabelle, wird zu einzelnen Empfängern.

### Hintergrund

- **Auslöser:** Rückmeldungen aus dem Alltag. Solange das Schreibfenster offen war, ließ sich nichts anderes in der App anklicken, also auch kein vorformulierter Text aus dem Chat übernehmen. Eine eingefügte Adressliste landete als eine einzige, unbrauchbare Adresse im Feld „An“.
- **Schreibfenster:** Es schwebt weiter über der App, blockiert sie aber nicht mehr. Es bleibt auch offen, wenn Sie das Posteingangs-Panel schließen oder wechseln. Beginnen Sie eine zweite Mail, wird die erste vorher als Entwurf gesichert. ⌘W schließt im Fenster die Mail statt der Notiz dahinter.
- **Empfänger:** Für An, CC und BCC gelten Listen mit Zeilenumbruch, Komma, Semikolon oder Leerzeichen, Outlook-Listen wie „Name <Adresse>; …“ und Tabellenzeilen mit Name und Adresse. Doppelte Adressen werden einmal übernommen.
- **Schutz vor Teilversand:** Was keine gültige Adresse ist, bleibt rot markiert im Feld stehen, und die Mail wird erst gesendet, wenn es korrigiert ist. Vorher hätte sie sonst nur einen Teil der Empfänger erreicht.
- **Chat:** Code in Antworten erscheint mit Syntaxfarben, Sprachname und einem Knopf zum Kopieren.
- **Grenzen:** Mehrere Mails gleichzeitig in eigenen Fenstern gibt es noch nicht; eine zweite Mail legt die erste als Entwurf ab.

## [1.3.0] - 2026-11-08

**Hinterlegen Sie das Logo Ihrer Einrichtung, und der Agent erstellt Präsentationen, Mindmaps, Webseiten und Infografiken im eigenen Erscheinungsbild.** Sie laden das Logo einmal unter Einstellungen → Skills hoch, MindGraph schlägt die Hausfarben vor und zeigt eine Vorschau. Danach gilt das Hausdesign für jeden Auftrag, ohne dass Sie es erwähnen müssen, und lässt sich mit einem Schalter wieder ausschalten.

### Hintergrund

- **Auslöser:** Medienzentren, Schulen, Hochschulen und Akademien wollen Unterlagen im eigenen Erscheinungsbild. Bisher trug alles, was der Agent erzeugte, das Petrol von MindGraph, und eine eigene Vorlage musste man von Hand vorbereiten.
- **Präsentationen:** Die mitgelieferte Vorlage mit allen Layouts (Karten, Schritte, Kennzahlen, Abschnitt, Abschluss) wird in den Hausfarben neu angelegt, mit Ihrem Logo auf der Titelfolie und dem Namen Ihrer Einrichtung in der Fußzeile. Eine eigene, ausdrücklich genannte Vorlage bleibt unberührt.
- **Mindmaps, Webseiten, Infografiken:** Mindmaps erscheinen in der Hausfarbe, Webseiten tragen das Logo im Kopf, Infografiken bekommen die Farbcodes mit. An den Bilddienst gehen nur die Farbcodes, nie Name oder Logo.
- **Briefe:** Auf Wunsch entsteht eine Word-Vorlage mit Logo, Absenderzeile und Kontakt-Fußzeile. Gibt es im Vault schon einen eigenen Briefkopf, hat dieser Vorrang.
- **Lesbarkeit:** Ist die Hausfarbe als Schrift zu hell oder die dunkle Farbe für weiße Schrift zu hell, nimmt MindGraph eine angepasste Variante und sagt das in der Vorschau.
- **Sicherheit:** Das Logo wird auf diesem Rechner geprüft und neu gespeichert. SVG-Dateien mit Skripten oder Verweisen auf fremde Adressen werden abgelehnt.
- **Chat:** Die Chat-Spalte wächst jetzt mit dem Fenster, Tabellen nutzen die volle Breite.
- **Grenzen:** Eigene Office-Vorlagen und Hausschriften lassen sich noch nicht hochladen. Arbeitsblätter, Edumaps und das Veranstaltungsjournal behalten ihre bisherigen Farben.

## [1.2.7] - 2026-11-07

**Der Chat entscheidet jetzt selbst, ob er für eine Frage im Web nachsieht: Fakten wie Preise, Daten oder Öffnungszeiten recherchiert er mit Quellen, Formulieren und Erklären geht ohne Suche schnell.** Mit „Im Web prüfen“ oder einem getippten „stimmt das?“ lassen Sie eine frühere Antwort Angabe für Angabe gegen Quellen prüfen. Wer für eine Prüfung lernt, bekommt kurz gegliederte Erklärungen mit Merksatz und macht daraus mit einem Klick Karteikarten.

### Hintergrund

- **Auslöser:** Der Globus war ein reiner Schalter. Aus hieß: Faktenantworten kamen aus dem Gedächtnis des Modells, ohne Hinweis und manchmal falsch. An hieß: jede Nachricht löste eine Suche aus, auch „Danke“ oder „überprüfe“.
- **Websuche automatisch:** Vor jeder Nachricht entscheidet ein kurzer Modellaufruf, ob gesucht wird, und schreibt Folgefragen wie „und der Pi 4?“ zu einer vollständigen Frage um. Gemessen an 30 gemischten Nachrichten traf ein großes lokales Modell jede Entscheidung, ein kleines ebenfalls. Antworten ohne Suche sind als „ohne Websuche, aus Modellwissen“ gekennzeichnet. Wer den Globus ausschaltet, bekommt keine Suche.
- **Antworten prüfen:** Die Prüfung nennt je Angabe „bestätigt“, „falsch“ (mit der richtigen Angabe und Quelle) oder „nicht belegt“. Sie bezieht sich auf die letzte Antwort oder auf eine, die Sie nennen, etwa „die Zeitleiste von vorhin“.
- **Ruhigere Prüfzeichen:** Rote Ausrufezeichen erscheinen nur noch, wenn eine Zahl in einem belegten Satz nicht auf der genannten Seite steht. Zitat- und Zahlenhinweise zu Sätzen aus Modellwissen stehen weiter in „Prüfung je Satz“; im Text waren sie meist Fehlalarme.
- **Lernen:** Erklärungen erscheinen in kurzen Abschnitten mit Fachbegriffen in Petrol und einem Merkkasten am Ende. Erkennt der Chat, dass jemand lernt, steht unter den Antworten „Lernkarten“: Die Karten erscheinen als Vorschau, lassen sich einzeln streichen und sofort lernen. Eine Antwort auf eine Abfragefrage löst keine Websuche aus.
- **Behoben:** Mit Cloud-Modellen entstanden beim Erzeugen von Karteikarten keine Karten, auch im Karteikarten-Bereich.
- **Grenzen:** Mit einem lokalen Modell dauert eine Antwort mit Websuche ein bis drei Minuten. Ob eine Frage Fakten braucht, entscheidet das Modell; Geschichtswissen behandelt es oft als Allgemeinwissen und sucht nicht, „Im Web prüfen“ holt die Quellen nach.

## [1.2.6] - 2026-11-07

**Die Websuche findet jetzt auch Angaben, die nicht im Haupttext einer Seite stehen, etwa Öffnungszeiten in der Seitenleiste oder Kontaktdaten in der Fußzeile.** Steht die Antwort auf einer Unterseite, kann die Recherche Links derselben Website weiterverfolgen, statt nur Suchtreffer zu lesen. Das gilt für den Chat und für den Agenten.

### Hintergrund

- **Auslöser:** Bei einer Frage nach den Öffnungszeiten mehrerer Einrichtungen fand die Recherche nur wenige davon. Die Zeiten standen entweder am Seitenrand, den die Websuche als Menü und Werbung verwirft, oder auf einer Unterseite, die nur über das Menü erreichbar war.
- **Seitenrand:** Aus Seitenleiste und Fußzeile übernimmt MindGraph nur kurze Abschnitte mit Zahlen oder E-Mail-Adressen, ohne Menüs und ohne Unsichtbares, insgesamt höchstens 700 Zeichen. Sie stehen gekennzeichnet vor dem Seitentext, damit sie auch bei langen Seiten ankommen.
- **Unterseiten:** Nach jeder gelesenen Seite bietet MindGraph bis zu 12 (Chat) bzw. 15 (Agent) Links derselben Website zum Weiterlesen an, passende zur Frage zuerst. Fremde Websites und Subdomains sind ausgenommen, das Abrufbudget bleibt gleich.
- **Cookie-Hinweise:** Auf kurzen Seiten verdrängte der Cookie-Hinweis gelegentlich den eigentlichen Inhalt. Er wird jetzt vorher entfernt.
- **Satzprüfung:** Eine Quellenangabe direkt unter einer Tabelle gilt für deren Zeilen ohne eigene Angabe, wenn es genau eine Quelle ist. Uhrzeiten wie „9Uhr“ oder „9:00“ statt „09:00“ werden richtig verglichen.
- **Sicherheit:** Weiterleitungen beim Webabruf sind nur noch auf denselben Port oder einen Standardport erlaubt.

## [1.2.5] - 2026-11-07

**Nach dem Update auf 1.2.4 öffnete MindGraph ein falsches Profil, Einstellungen und Vault schienen verschwunden. 1.2.5 behebt das: Mit dem Update sind alle bisherigen Einstellungen, Zugangsdaten und der zuletzt geöffnete Vault automatisch wieder da.** Es ist nichts verloren gegangen, die Daten lagen die ganze Zeit unverändert an ihrem Platz. Was Sie in 1.2.4 neu eingerichtet haben, bleibt im falschen Profil und erscheint nicht mehr.

### Hintergrund

- **Auslöser:** 1.2.4 brachte eine Sperre, damit nur eine MindGraph-Instanz zugleich läuft. Sie griff beim Start auf das Profilverzeichnis zu, bevor die App ihren Namen kannte. Das Betriebssystem legte das Profil dadurch auf einen anderen Ordner fest, und MindGraph las dort ein altes, leeres oder fremdes Profil. Deshalb fehlte auch die Meldung über die Neuerungen.
- **Behoben:** Der App-Name wird jetzt vor jedem Zugriff auf das Profil gesetzt. Ein automatischer Test hält diese Reihenfolge fest, und die Prüfung erfolgt künftig mit der fertig gebauten App, nicht nur mit einem Testprofil.
- **Neu seit 1.2.4, falls Sie es verpasst haben:** Kann die Websuche eine Händler- oder Filialsuche nicht lesen, weil sie ihre Einträge erst im Browser lädt, sagt der Chat das offen und bietet einen Knopf zum Selbst-Öffnen, statt „nichts gefunden“ zu melden. Auch der Agent führt solche Seiten in Notizen, Tabellen und Präsentationen als „nicht gelesen“ auf, und zu große Seiten als „nur Seitenanfang gelesen“. Unter Einstellungen → KI → Webrecherche zeigt eine Zählung, woran Webabrufe in den letzten 30 Tagen scheiterten.
- **Nur eine Instanz:** Die Sperre selbst bleibt: Ein zweiter Start mit demselben Profil holt das offene Fenster nach vorn, statt eine zweite Instanz zu öffnen, die Einstellungen und Daten überschreiben könnte.

## [1.2.4] - 2026-11-06

**Kann die Websuche eine Händler- oder Filialsuche nicht lesen, sagt der Chat das jetzt offen und bietet einen Knopf, um die Seite selbst zu öffnen.** Vorher kam bei solchen Seiten nur der leere Rahmen an, und die Antwort lautete „keine Geschäfte gefunden“, obwohl der Hersteller sie listet. Auch der Agent führt solche Seiten in Notizen, Tabellen, Präsentationen und auf der Ergebniskarte als „nicht gelesen“ auf, statt sie zu verschweigen.

### Hintergrund

- **Auslöser:** Händlersuchen mit Karte laden ihre Einträge erst im Browser per Skript. Die Websuche von MindGraph führt bewusst keine Skripte aus und sah deshalb nur eine leere Seite.
- **Erkennung:** Erkannt werden eingebettete Händlerkarten und Seiten, die ohne Browser praktisch leer sind. Die Regeln sind eng gefasst, damit echte, lesbare Seiten Quelle bleiben. Lieber eine Händlersuche übersehen als einen Beleg wegwerfen.
- **Antwort:** Der Chat beginnt dann mit dem Hinweis, dass die Liste auf der Website steht, hier aber nicht gelesen werden konnte, und beantwortet die Frage danach mit dem, was die übrigen Seiten hergeben. Das gilt auch für Nachfragen zu derselben Suche.
- **Große Seiten:** Seiten über 1,5 MB liest der Agent nur bis zu dieser Grenze. Sie bleiben Quelle, stehen aber überall mit dem Vermerk „nur Seitenanfang gelesen“.
- **Zählung:** Unter Einstellungen → KI → Webrecherche zeigt MindGraph, wie oft Webabrufe in den letzten 30 Tagen gelangen und woran sie scheiterten. Gezählt wird nur Erfolg oder Fehlgrund, bei Fehlschlägen mit dem Namen der Website, keine Fragen und keine Inhalte. Die Zahlen bleiben auf diesem Rechner und lassen sich zurücksetzen.
- **Nur eine Instanz:** Ein zweiter Start von MindGraph mit demselben Profil holt jetzt das offene Fenster nach vorn, statt eine zweite Instanz zu öffnen. Zwei gleichzeitig laufende Instanzen konnten sich unter Windows und Linux gegenseitig Einstellungen und Daten überschreiben.
- **Links:** Links öffnet die App nur noch auf Anfrage ihrer eigenen Fenster und nur für Web- und Mail-Adressen.
- **Grenze:** Karten, in denen man erst einen Ort suchen muss, kann MindGraph weiterhin nicht selbst lesen. Ein unsichtbarer Browser dafür wurde geprüft und vorerst verworfen: Er hätte bei den meisten getesteten Seiten nicht geholfen und neue Sicherheitsfragen aufgeworfen.

## [1.2.3] - 2026-11-06

**Das Antares-Widget zeigt unter „offene Registrierungen“ wieder nur die Personen, die tatsächlich auf ihre Freischaltung warten.** Bisher stand dort die komplette Entleiherliste des Medienzentrums mit mehreren tausend Einträgen, obwohl die Kachel darüber die richtige Zahl anzeigte.

### Hintergrund

- **Auslöser:** MindGraph hat die Liste ohne den Filter abgefragt, den Antares selbst für „offene Registrierungen“ verwendet. Antares lieferte darauf alle Entleiher.
- **Jetzt:** MindGraph übernimmt den Filter direkt vom Antares-Dashboard, so wie die Antares-Oberfläche selbst. Gibt es keine offenen Registrierungen, bleibt die Liste leer.
- **Absicherung:** Liefert Antares trotzdem einmal die ganze Entleiherliste, erscheint eine Fehlermeldung statt der falschen Liste.
- **Außerdem:** Das Widget fragt Antares jetzt nacheinander statt gleichzeitig ab und lädt nicht mehr doppelt, wenn mehrere Stellen gleichzeitig aktualisieren.

## [1.2.2] - 2026-11-05

**Gespräche im Chat bleiben jetzt erhalten und stehen links in der Seitenleiste.** Ein geschlossener Tab oder ein Neustart verliert nichts mehr: Jedes Gespräch lässt sich wieder öffnen und weiterführen, auch mit seinen Bildern. Gespräche lassen sich anheften, archivieren, umbenennen und durchsuchen.

### Hintergrund

- **Auslöser:** Bisher verschwand der Chat-Verlauf, sobald man den Tab schloss oder die App neu startete. Wer an einem Gespräch weiterarbeiten wollte, musste von vorn beginnen.
- **Speicherort:** Gespräche liegen verschlüsselt nur auf diesem Rechner, nicht im Vault, und werden nicht synchronisiert. Sie sind Teil des Backups des Rechners. Steht kein Schlüsselspeicher zur Verfügung, etwa unter Linux ohne laufenden Passwortspeicher, wird nicht gespeichert, und die Liste sagt das.
- **Liste:** Sie steht links in der Seitenleiste, solange der Chat offen ist: angeheftete Gespräche oben, darunter Heute, Gestern, Letzte 7 Tage und Älter, ab 15 Gesprächen mit Suche. Beim Überfahren erscheinen Anheften und Archivieren, Umbenennen und Löschen stehen im Rechtsklick-Menü. Archivierte Gespräche erreicht man über „…“.
- **Aufbewahrung:** 30, 90 (Standard) oder 365 Tage seit der letzten Nachricht oder nie, unter Einstellungen → KI → Chat-Verlauf. Angeheftete Gespräche werden nicht automatisch gelöscht.
- **Geladene Gespräche:** Die abgerufenen Seiten früherer Webantworten werden nicht gespeichert. Nach dem Öffnen steht an solchen Antworten „Seiten nicht mehr da“; für Nachfragen dazu neu suchen. Bilder werden erst geladen, wenn sie im Verlauf sichtbar werden.
- **Grenzen:** Ein Gespräch ist immer nur in einem Fenster offen. Wird der Vault verschoben oder umbenannt, erscheinen seine Gespräche nicht mehr. Einen Abgleich zwischen Geräten gibt es bewusst nicht.

## [1.2.1] - 2026-11-04

**Der Chat im Agent-Tab ist ruhiger und zeigt beim Antworten, was er gerade tut.** Das Eingabefeld sitzt unten, Modell und Datenweg stehen direkt daneben, und während einer Antwort erscheint gut lesbar der aktuelle Schritt, etwa „Suche bei Tavily …“ oder „Seiten abrufen …“, mit mitlaufender Zeit. Neu ist außerdem der Skill „Veranstaltungsjournal“: Er macht aus einem Programmablauf ein Teilnehmenden-Heft im A5-Format, das sich auch als A4-Broschüre zum Falten und Heften drucken lässt.

### Hintergrund

- **Auslöser Chat:** Der leere Chat wirkte wie ein Formular. Eingabe, Recherche-Hinweis, Beispiele und Modellwahl standen in einer großen Karte oben, darunter blieb die Fläche leer. Den Fortschritt einer Websuche sah man nur klein in der Fußzeile.
- **Neuer Aufbau:** Leer zeigt der Chat eine kurze Einladung, die drei Beispiele als leise Zeile und darunter eine einzige Eingabefläche mit Bild, Websuche, Modell und Senden. Wohin eine Frage geht, auf diesen Rechner oder in die Cloud, steht vor dem Senden am Feld. In der schmalen Ansicht stehen Modell und Datenweg in einer eigenen Zeile, die Modellliste passt in den Bereich. Nach jeder Antwort steht die Dauer neben dem Modell.
- **Veranstaltungsjournal:** Der Skill folgt einem Bauplan aus der Fortbildungspraxis. Eine Leitfrage rahmt das Heft, die Seiten führen vom eigenen Nachdenken über das Gespräch zu zweit bis zur Arbeit in der Gruppe. Jede Phase hat eine eigene Farbe, und jede Aufgabe sagt, ob die Notizen privat bleiben, zum Austausch dienen oder geteilt werden. Der Skill ist mitgeliefert und steht im Skill-Katalog.
- **Drucken:** Das Journal ist eine HTML-Seite. Oben schaltet man zwischen A5-Einzelseiten und „Broschüre A4“ um. Die Broschüre legt je zwei Seiten in Heftreihenfolge auf einen A4-Querbogen. Gedruckt wird beidseitig mit Wenden an der kurzen Kante, danach wird der Stapel gefaltet und mittig geheftet.
- **Grenzen:** Der Verlauf zeigt Antworten vorerst weiter als Karten; Fragen als Blasen und eine kürzere Recherche-Zeile folgen. Einen QR-Code erzeugt das Journal nicht, dafür gibt es ein Feld zum Einkleben. Bereits vorhandene Skills im Vault werden nicht überschrieben; das Veranstaltungsjournal kommt über Einstellungen → Skills → Starter-Skills oder den Katalog dazu, ohne bestehende Skills anzutasten.

## [1.2.0] - 2026-11-02

**Der Chat im Agent-Tab versteht jetzt Bilder, und der Agent liest Fotos und eingescannte PDFs.** Ein Foto, Screenshot oder Scan lässt sich anhängen, einfügen oder hineinziehen und dann befragen, mit einem lokalen Modell auf dem eigenen Rechner oder auf ausdrücklichen Wunsch über OpenRouter oder LLMBase. Im Auftrag liest der Agent Bilder und eingescannte PDF-Seiten per Texterkennung auf diesem Rechner und kennzeichnet, welche Werte daraus stammen.

### Hintergrund

- **Auslöser:** Bisher konnte der Chat nur Text verarbeiten, und der Agent übersprang Bilder in Ordnern ohne Hinweis. Eingescannte PDFs brachen mit „keine Textebene“ ab, gemischte PDFs galten als vollständig gelesen, obwohl die Scan-Seiten fehlten.
- **Bilder im Chat:** Lokal gehen Bilder nur an Ollama-Modelle, die Bilder verstehen; die App prüft vor dem Senden, dass das Modell wirklich auf diesem Rechner rechnet. Vorher wird jedes Bild gedreht, verkleinert und ohne Ortsangaben und Kameradaten neu gespeichert. An OpenRouter oder LLMBase gehen Bilder nur mit einer eigenen Freigabe je Anbieter, die sich in den Einstellungen jederzeit zurücknehmen lässt. Unter jeder Antwort zu einem Bild steht, dass der Bildinhalt vom Modell gelesen und nicht geprüft ist.
- **Text aus dem Bild lesen:** Versteht das gewählte Modell keine Bilder, liest die Texterkennung den Text heraus und setzt ihn sichtbar ins Eingabefeld. Gesendet wird dann nur dieser Text.
- **Agent:** Bilder (JPEG, PNG) und Scan-Seiten in PDFs werden per Texterkennung auf diesem Rechner gelesen. An das Modell geht nur der erkannte Text, auch bei Cloud-Modellen. Je Auftrag gelten höchstens 40 Seiten oder Bilder und 15 Minuten. Seiten, die nicht gelesen werden konnten, und Bilder auf Textseiten werden ausdrücklich benannt.
- **Texterkennung zuverlässiger:** Sie läuft nur noch mit Modellen auf diesem Rechner, lässt sich abbrechen und erkennt, wenn ein Modell in Wiederholungen hängt. Eine kurze Seite, die vorher bis zur Zeitgrenze lief, ist jetzt in wenigen Sekunden fertig.
- **Chat mit Cloud-Modellen:** Die Freigabe für Cloud-Anbieter prüft jetzt die App selbst, bevor etwas gesendet wird. „Hiermit weiterfragen“ zeigt an, wenn die Seiten einer älteren Webantwort nicht mehr gespeichert sind.
- **Grenzen:** HEIC- und WebP-Bilder werden nicht gelesen; iPhone-Fotos dafür als JPEG exportieren. Mit LM Studio und Ollama-Cloud-Modellen gehen keine Bilder. Zahlen aus Bildern und Scans sollten vor der Verwendung geprüft werden.

## [1.1.7] - 2026-11-01

**Word- und Excel-Dateien, die der Agent erstellt, sehen jetzt fertig aus.** Tabellen landen in Word als echte Tabellen, und ohne eigene Vorlage tragen Überschriften und Tabellenköpfe die MindGraph-Farbe Petrol. Excel-Listen bekommen passende Spaltenbreiten und einen Filter in der Kopfzeile. Das Protokoll setzt die Eckdaten als Tabelle und hebt Diskussion, Beschluss und Aufgaben hervor.

### Hintergrund

- **Auslöser:** Tabellen im Word-Protokoll erschienen als Zeilen mit senkrechten Strichen, und Schrift und Farben passten nicht zur PowerPoint-Vorlage im MindGraph-Stil. Excel-Listen öffneten mit schmalen Standardspalten.
- **Word:** Arial, Überschriften und Tabellenkopf in Petrol, feine Tabellenlinien. Mit eigener Word-Vorlage (Briefkopf) bleibt die Formatierung neutral, dort gilt das eigene Briefpapier.
- **Excel:** Die Spaltenbreite richtet sich nach dem Inhalt, die Kopfzeile bekommt einen Autofilter. Das gilt auch für die Blätter „Quellen“ und „Nicht verwertet“.
- **Protokoll-Skill:** Eckdaten als Tabelle mit Kopfzeile, fette Bezeichner je Tagesordnungspunkt, kein Gendern mit Sonderzeichen. Vorhandene Skills im Vault werden nie überschrieben. Wer das neue Format möchte, löscht den Ordner `Skills/protokoll` und installiert die Starter-Skills neu.
- **Modelle:** qwen3.6:35b-a3b-nvfp4 wurde mit aktuellem Ollama neu gemessen und ist jetzt auch für die Mail-Analyse geeignet. Mit älteren Ollama-Versionen erkennt es weiterhin schlechter, ob eine Mail eine Antwort braucht.

## [1.1.6] - 2026-10-28

**Der Petrol-Chat beantwortet Listenfragen aus der Websuche jetzt geordnet und lässt sich wie ein normales Gespräch weiterführen.** Fragt man nach allen Produkten einer Marke, fasst die Antwort Varianten wie Größen oder Editionen zu einem Eintrag zusammen, nennt das Ergebnis zuerst und ordnet es danach ein. Die Websuche bleibt eingeschaltet, bis man sie ausschaltet, und eine Nachfrage bezieht sich von selbst auf die letzte Antwort.

### Hintergrund

- **Auslöser:** Eine Frage nach allen Düften einer Marke, sortiert nach Beliebtheit, lieferte jede Variante als eigenen Duft und begann mit „keine vollständige Liste gefunden“, obwohl die Seiten alles enthielten.
- **Geordnete Antworten:** Das Ergebnis steht vorn, die Quellen werden gegeneinander abgeglichen, Varianten stehen gesammelt in einem eigenen Absatz. Zahlen, die auf keiner Seite stehen (etwa selbst gerechnete Summen), schreibt der Chat nicht mehr. Längere Antworten dürfen kurze Zwischenüberschriften haben.
- **Ruhigere Tabellen:** Die Quellennummer steht einmal pro Zeile statt hinter jeder Zahl. Die Quellenkritik prüft die ganze Zeile gegen diese Quelle.
- **Globus bleibt an:** Die Websuche schaltet sich nach dem Senden nicht mehr ab. Neue Chats starten so, wie man den Globus zuletzt eingestellt hat. Ein kurzes „Danke“ löst keine Suche aus.
- **Nachfragen ohne Klick:** Ist die Websuche aus, knüpft die nächste Frage automatisch an die letzte Webantwort und ihre Quellen an, ohne neue Suche. Ein Hinweis über der Eingabe zeigt das und lässt sich wegklicken.
- **Grenzen:** Mit dauerhaft eingeschaltetem Globus sucht jede Frage im Netz, das dauert länger und kostet beim Suchdienst. Wie gut eine Liste geordnet wird, hängt weiterhin vom gewählten Modell ab.

## [1.1.5] - 2026-10-28

**Die Websuche im Petrol-Chat beantwortet Fragen nach Listen und Vergleichen mit Cloud-Modellen über OpenRouter jetzt deutlich vollständiger.** Bisher sah das Modell von jeder Webseite nur den Anfang. Stand die gesuchte Liste weiter unten, fehlte sie in der Antwort, die trotzdem vollständig klang. Jetzt liest der Chat ganze Seiten, recherchiert länger und sagt ausdrücklich, wenn eine Seite für ihn zu lang war.

### Hintergrund

- **Auslöser:** Eine Frage nach allen neuen Düften eines Parfümeurs seit 2023 lieferte nur einen Duft ohne Jahr, obwohl die Seiten alle drei nannten. Sie standen nur weiter unten.
- **Wie viel:** Mit OpenRouter-Modellen, deren Kontextgröße bekannt ist, liest der Chat bis zu 20 000 Zeichen je Seite und nutzt bis zu acht Seiten. Die Recherche darf öfter suchen und mehr Seiten abrufen und erfährt nach jeder Suche, wie viel Budget noch frei ist.
- **Ehrlich bei Lücken:** Ist eine Seite trotzdem gekürzt und fragt man nach einer vollständigen Liste, sagt die Antwort, dass sie unvollständig sein kann, statt Einträge zu ergänzen.
- **Ohne Gendern:** Antworten im Chat verwenden keine Gendersternchen oder Doppelpunkte mehr, auch wenn die Quelle so schreibt.
- **Kosten:** Eine ganze Recherche mit einem günstigen Modell kostete in Tests Bruchteile eines Cents. Mit teureren Modellen steigen die Kosten, weil mehr Text gelesen wird.
- **Grenzen:** PDFs werden weiterhin nicht gelesen. LLMBase, Ollama-Cloud und lokale Modelle arbeiten wie bisher. Manche Websites sperren automatische Abrufe.

## [1.1.4] - 2026-10-28

**Der Petrol Agent kann mit Cloud-Modellen über OpenRouter jetzt deutlich mehr lesen, bevor sein Arbeitsspeicher voll ist.** Bisher rechnete er bei jedem Cloud-Modell mit einem kleinen Kontext und hörte bei längeren Aufträgen mit vielen Notizen, Dateien oder Webseiten nach wenigen Schritten auf, obwohl das Modell viel mehr verkraftet hätte. Jetzt richtet er sich nach der Kontextgröße, die OpenRouter für das gewählte Modell angibt.

### Hintergrund

- **Auslöser:** Mit Claude Haiku über OpenRouter meldete der Agent oft „Arbeitsspeicher voll“ oder las keine weiteren Seiten mehr, obwohl das Modell ein Vielfaches des angenommenen Kontexts hat.
- **Wie viel:** Der Agent nutzt drei Viertel der angegebenen Kontextgröße, höchstens 128 000 Token und nie weniger als bisher. Im Rechercheweg steht, mit welcher Größe er rechnet.
- **Laut statt still:** Ist ein Anbieter hinter OpenRouter doch kleiner als angegeben, bricht der Lauf mit einer Meldung ab, statt still Teile des Auftrags zu verlieren. Die Meldung nennt jetzt die Größe, mit der gerechnet wurde.
- **Kein Warten:** Kennt die App die Kontextgröße noch nicht, wartet der Agent beim Start höchstens drei Sekunden darauf und rechnet sonst wie bisher.
- **Grenzen:** LLMBase und LM Studio bleiben vorerst beim bisherigen, vorsichtigen Wert. Ein größerer Kontext heißt bei langen Aufträgen auch mehr verarbeitete Token und damit höhere Kosten beim Cloud-Anbieter.

## [1.1.3] - 2026-10-28

**Der E-Mail-Assistent kann Antwortentwürfe jetzt über einen Cloud-Anbieter schreiben lassen, wenn du das freigibst.** Auf Rechnern mit wenig Arbeitsspeicher und ohne Grafikkarte konnte ein lokal gerechneter Entwurf den ganzen Rechner minutenlang lahmlegen. Jetzt wählst du im Assistenten, ob lokal oder über OpenRouter bzw. LLMBase gerechnet wird, und siehst vor dem Senden, welche Daten hinausgehen. Außerdem nennen Fehlermeldungen von Ollama jetzt den Grund statt nur einer Nummer.

### Hintergrund

- **Freigabe:** Unter Einstellungen → KI & Modelle → Cloud-Anbieter gibt es die neue Zeile „E-Mail-Assistent“. Beim Einschalten zählt die App auf, was an den Anbieter geht. Ohne Freigabe bleibt alles lokal.
- **Was hinausgeht:** Standardmäßig nur die Mail mit ihrer Analyse, der bisherige Verlauf mit diesem Kontakt (Betreffs und Kurzfassungen) und das Gespräch im Assistenten. Passende Notizen, Aufgaben, Termine und Veranstaltungsbuchungen gehen nur mit, wenn du den Schalter im Assistenten einschaltest.
- **Warnung vor dem Hängen:** Ist das lokale Modell für den Arbeitsspeicher knapp bemessen, sagt der Assistent das vor dem Start und bietet den freigegebenen Cloud-Anbieter an. Das ist ein Hinweis, keine Sperre.
- **Verständliche Ollama-Fehler:** Statt „Ollama API Fehler: 400“ steht da jetzt zum Beispiel, dass das gewählte Modell keine Texte schreiben kann, nicht installiert ist oder dass kein Modell gewählt ist, jeweils mit dem nächsten Schritt.
- **Nur passende Modelle zur Auswahl:** Chat- und Modul-Auswahlen zeigen keine Embedding- oder Bildmodelle mehr. Ohne gewähltes Modell nimmt die App das erste Modell, das chatten kann, nicht mehr einfach das erste der Liste. Ist bereits ein ungeeignetes Modell eingestellt, weist Einstellungen → KI & Modelle darauf hin.
- **Edupool-Recherche:** Ein neuer Starter-Skill sucht über die Agent-Shell Medien im Edupool Hessen und legt eine Notiz mit Mediennummern und Direktlinks an. Er braucht die Agent-Shell mit freigegebenem Netz und die Nummer deines Medienzentrums.
- **Sicherheit:** Electron und weitere Abhängigkeiten sind auf aktuelle Versionen mit geschlossenen Sicherheitslücken aktualisiert.
- **Grenzen:** Mit Cloud-Anbieter verlassen Mailinhalte, auch die von Dritten, deinen Rechner. Die Speicherwarnung schätzt den Bedarf anhand der Modellgröße und kann danebenliegen.

## [1.1.2] - 2026-10-27

**Der Petrol Agent erstellt Infografiken jetzt als ein fertiges Bild.** Bitte ihn um eine Infografik zu einem Thema, einer Notiz oder einer Recherche, und du bekommst ein Hochformat-Bild mit Überschrift, wenigen Kernaussagen und Zahlen aus der Quelle. Außerdem hängt der Agent nicht mehr minutenlang, wenn ein Modell an die Grenze seiner Antwortlänge stößt.

### Hintergrund

- **Infografik:** Ein neuer Starter-Skill „Infografik“ legt fest, dass das Ergebnis genau ein Bild ist, und gibt Aufbau, Textmenge und Gestaltung vor. Bisher wich der Agent auf eine HTML-Seite aus und lieferte daneben nur ein Bild ohne Beschriftung. In bestehenden Vaults holst du ihn unter Einstellungen → Skills → Starter-Skills mit „Installieren“; vorhandene Skills bleiben unangetastet.
- **Voraussetzung:** Infografiken brauchen das Modul Bild-Generierung mit eigenem Google-Schlüssel. Fehlt es, sagt der Agent das gleich zu Beginn, statt erst zu recherchieren. Infografiken entstehen in höherer Auflösung als Titelbilder, damit die Schrift lesbar bleibt; das kostet bei Google etwas mehr pro Bild.
- **Lange Antworten:** Wird eine Antwort an der Längengrenze des Modells abgeschnitten, führt der Agent den unvollständigen Schritt nicht aus. Er bittet das Modell, im verlangten Format kürzer zu schreiben. Passiert das zweimal hintereinander, endet der Lauf mit einer Erklärung; fertige Ergebnisse bleiben erhalten.
- **Grenzen:** Bildmodelle setzen Text meist, aber nicht immer richtig. Beschriftungen und Zahlen im Bild prüft die App nicht gegen die Quelle – bitte vor der Weitergabe selbst ansehen.

## [1.1.1] - 2026-10-26

**Webantworten im Chat lesen sich jetzt wie eine Beratung, mit Tabelle, Einordnung und Empfehlung.** Bisher endeten Vergleichsfragen oft mit „lässt sich nicht belegen“. Jetzt stehen Fakten wie Preise, Zahlen und Daten mit Quellennummer da, und Petrol ergänzt eigene Einordnung und Empfehlungen ohne Nummer. Ein Klick auf die Nummer führt zur gelesenen Seite.

### Hintergrund

- **Quellenkritik auf Wunsch:** Unter Einstellungen → KI → Webrecherche zeigt „Quellenkritik in Webantworten anzeigen“ kleine Zeichen im Text. Sie markieren Modellwissen ohne Quelle, Zahlen, die nicht auf der Seite stehen, und Preise, die womöglich zu einer anderen Variante gehören. Dazu kommt die Prüfung je Satz. Standardmäßig ist das aus, die Antwort zeigt dann nur Quellennummern und die eingeklappte Quellenliste.
- **Gesperrte Websites:** Manche Seiten verweigern automatische Abrufe. Die Recherche gibt dann nicht auf, sondern versucht andere Seiten, ohne ihr Abrufbudget an dieselbe Website zu verschwenden.
- **Cloud-Modelle lesen mehr:** Mit einem Cloud-Modell fließen jetzt bis zu sechs gelesene Seiten in die Antwort statt vier. Wurde eine gelesene Seite trotzdem nicht verwendet, steht das in der Quellenzeile.
- **Grenzen:** Die Prüfung vergleicht Wörter und Zahlen mit der Seite, sie ist kein Faktencheck. Sätze aus Modellwissen prüft niemand. Findet Petrol zu einem Teil der Frage keine Quelle, soll es das ausdrücklich sagen.

## [1.1.0] - 2026-10-26

**Im Agent-Tab kannst du jetzt einfach chatten – auf Wunsch mit einer Websuche, die selbst recherchiert.** Schalte oben auf „Chat“ und frag wie in einem gewohnten Chatbot. Mit dem Globus sucht Petrol im Web, liest die passenden Seiten und sucht gezielt weiter, wenn noch etwas fehlt. Die Antwort stützt sich nur auf die gelesenen Seiten und nennt sie als Quellen.

### Hintergrund

- **Chat und Auftrag:** Der Umschalter oben im Agent-Tab trennt beides. Im Chat fragst, formulierst und denkst du laut nach; der Chat liest keine Notizen von selbst. Im Auftrag arbeitet der Agent mit deinen Dateien und Ordnern. Aus einer Chat-Antwort wird mit „Im Auftrag weitermachen …“ ein Auftrag, der den Gesprächsverlauf mitnimmt. Welcher Modus beim Öffnen gilt, stellst du unter Einstellungen → Allgemein ein.
- **Wie die Websuche arbeitet:** Das Modell entscheidet selbst, wonach es sucht und welche Treffer es liest, höchstens 5 Suchen und 8 Seiten. Es kann nur Treffer des Suchdienstes abrufen, keine Adressen, die es sich selbst ausdenkt. Unter jeder Antwort steht, wonach gesucht wurde, welche Seiten gelesen wurden und welche nicht. Eine Nachfrage wie „such gründlicher“ versteht der Chat im Zusammenhang deiner früheren Webfragen.
- **Prüfung je Satz:** Jeder Satz wird mit der Seite verglichen, auf die er sich beruft. Markiert werden Sätze ohne Quelle, Zahlen, die nicht in der Seite stehen, und Verneinungen. Das ist ein Wortvergleich, kein Faktencheck. Preise in verschiedenen Schreibweisen („$5,199“ und „$5,199.00“) gelten dabei als gleich.
- **Weiterfragen:** „Hiermit weiterfragen“ stellt eine Nachfrage an genau die Seiten einer Antwort, ohne neue Suche. „Als Notiz speichern“ übernimmt Antwort, Quellen und die Hinweise der Prüfung.
- **Voraussetzungen und Grenzen:** Die Websuche braucht das Modul Webrecherche und einen eingerichteten Suchdienst (Tavily, Linkup oder eine eigene SearXNG-Instanz). Die selbstständige Recherche braucht ein Modell, das Werkzeuge aufrufen kann; sonst läuft eine feste Suche, die du in den Einstellungen auch selbst wählen kannst. Mit einem lokalen Modell dauert eine Webantwort ein bis drei Minuten. Mit einem Cloud-Modell gehen deine Frage und die gelesenen Seitenauszüge an dessen Anbieter; das steht vor dem Senden unter dem Eingabefeld.

## [1.0.1] - 2026-10-22

**Notizbücher vom reMarkable kommen jetzt vollständig an.** Bisher blieb ein importiertes Notizbuch auf dem Stand des ersten Imports – Seiten, die du danach geschrieben hast, fehlten im PDF. Jetzt lädt jeder Import und jedes Öffnen den aktuellen Stand vom Gerät, und die App zeigt dir, wie viele Seiten angekommen sind.

### Hintergrund

- **Was passiert beim erneuten Import:** Die PDF wird ersetzt, sobald sich das Notizbuch geändert hat, und die Importnotiz wird aktualisiert statt neu angelegt. Was du selbst in die Notiz geschrieben hast, bleibt stehen. Die vorherige PDF landet als Sicherung im Backup-Ordner des Vaults.
- **Kontrolle:** Die Meldung nennt die Seitenzahl, bei einer Aktualisierung auch die alte („68 Seiten, vorher 42“). So kannst du mit dem Gerät vergleichen. Eine abgebrochene oder unlesbare Übertragung wird abgelehnt statt gespeichert.
- **Große Notizbücher:** Das Gerät erzeugt die PDF erst auf Anfrage. Die App wartet dafür jetzt bis zu fünf Minuten statt einer.
- **Grenze:** Hast du die Texterkennung (Docling) eingeschaltet, wird der erkannte Text beim Aktualisieren nicht neu erzeugt. Die App weist darauf hin.
- **Mindmap und Webrecherche:** Eine Mindmap entsteht nicht, solange die Webrecherche eingeschaltet ist. Der Petrol Agent sagt das jetzt vor dem Start und nach dem Lauf, statt still eine Textnotiz anzulegen.

## [1.0.0] - 2026-10-19

**MindGraph Notes 1.0 ist da – die erste stabile Version.** Deine Notizen bleiben Markdown-Dateien auf deinem Rechner, der Petrol Agent erledigt Aufträge mit deinen Unterlagen, und gespeichert wird erst, was du freigibst. Ab jetzt tragen Versionen kein „Beta“ mehr; Updates meldet die App wie gewohnt selbst.

### Hintergrund

- **Update von einer Beta:** Die App erkennt 1.0.0 als neuere Version. Auf dem Mac lädt sie das Update selbst, unter Windows und Linux zeigt sie wie bisher den Download an.
- **Diagramme im Präsentationsmodus:** Mermaid-Diagramme wurden bei eingeschaltetem Präsentationsmodus riesig und mit winzigen Kästchen gezeichnet. Jetzt haben sie wieder die richtige Größe, und Übergangseffekte bleiben trotzdem aus.
- **Formeln:** Die Formeldarstellung (KaTeX) ist auf dem aktuellen Stand – im Editor, in Karteikarten, in Diagrammen und in HTML-Seiten, die der Agent erstellt.
- **Mailversand und -empfang:** Aktualisierte Mail-Bausteine schließen Lücken, über die eine präparierte E-Mail die App beim Abrufen hätte einfrieren können.

## [0.11.38-beta] - 2026-10-13

**Du siehst jetzt direkt am Auftrag, welche Dateien der Petrol Agent lesen kann.** Neben „+ Kontext“ steht ein kleiner Info-Knopf. Ein Klick zeigt die lesbaren Formate – PDF, Word, Excel, PowerPoint, CSV, Text, Markdown, HTML und ganze Ordner – und was nicht geht. So weißt du vor dem Start, ob der Agent deine Unterlagen überhaupt sehen kann.

### Hintergrund

- **Wo:** im Agent-Tab, in der Macher-Leiste unter einer Notiz und im Notiz-Chat – überall dort, wo du Kontext anhängst.
- **Nicht lesbar:** alte Office-Formate (`.doc`, `.ppt`), Bilder und eingescannte PDFs ohne Textebene. Ein gescanntes PDF vorher mit Texterkennung speichern, sonst sieht der Agent darin nichts.
- **Grenzen:** bis 20 MB je Datei, bei PDFs die ersten 50 Seiten, bei Excel bis zu 5 Blätter mit je 200 Zeilen auf einmal. Sehr lange Inhalte werden nach etwa 15.000 Zeichen gekürzt; der Agent bekommt dazu einen Hinweis.

## [0.11.37-beta] - 2026-10-12

**Der Petrol Agent zeichnet jetzt Mindmaps.** Bitte ihn um eine Mindmap zu einem Thema, einem Projekt oder einer Notiz: Er gliedert den Inhalt, die App zeichnet daraus eine Excalidraw-Zeichnung im Stil von MindGraph – Thema in der Mitte, Äste mit Stichworten, auf Wunsch mit Links zu deinen Notizen. Ein Klick auf „Übernehmen und in MindGraph öffnen“ zeigt die Zeichnung im Excalidraw-Tab, wo du sie weiterbearbeiten kannst.

### Hintergrund

- **Zum Ausprobieren:** Im Agent-Tab steht die neue Beispielkarte „Mindmap zeichnen“. Der passende Skill „Mindmap erstellen“ kommt mit der App und steht im Skill-Katalog.
- **Zwei Stile:** „klar“ mit sauberen Linien oder „Skizze“ in Handzeichnungs-Optik. Knoten können in den Farben der Notiz-Kategorien erscheinen (Problem, Lösung, Info).
- **Übersichtlich statt überladen:** höchstens 8 Äste, 6 Stichworte je Ast und 40 Knoten. Längere Gliederungen lehnt die App ab und lässt den Agenten kürzen, statt still abzuschneiden.
- **Grenzen:** Mindmaps verwenden lateinische Schrift; Emojis und andere Schriften lehnt die App ab, damit kein Text aus seinem Kasten läuft. Links zeigen nur auf Notizen, die es eindeutig gibt. Zum Ansehen in MindGraph braucht es das Excalidraw-Plugin; ohne Plugin lässt sich die Datei auf excalidraw.com öffnen. Verschiebst du einen Ast, bleiben seine Stichworte stehen.
- **Einbetten:** Nach dem Übernehmen zeigt die Ergebniskarte die Zeile, mit der du die Mindmap in eine Notiz einbettest.
- **Sicherheit:** Der Agent kann den internen App-Ordner `.mindgraph` weder lesen noch als Zielordner nutzen, und Word-Vorlagen werden so gelesen, dass eine Verknüpfung im Vault keine Datei von außerhalb hineinholt.

## [0.11.36-beta] - 2026-10-08

**Excalidraw-Zeichnungen werden jetzt synchronisiert, und Links in Zeichnungen öffnen Notizen und Webseiten.** Eine Skizze, die du am Laptop anlegst, ist damit auch auf deinen anderen Geräten. Ein Klick auf das Link-Symbol an einem Element öffnet die verlinkte Notiz, Zeichnung oder Webseite.

### Hintergrund

- **Sync:** Dateien mit der Endung `.excalidraw` wurden bisher vom Sync übergangen. Sehr große Zeichnungen (über 64 MB) bleiben wie alle großen Dateien lokal.
- **Links:** Gilt für `[[Notiz]]`, Pfade im Vault, `https://…`, `www.…` und `mailto:`. Andere Adressen (z. B. `file:`) werden nicht geöffnet, die Zeichnung zeigt dann einen Hinweis. Dafür braucht es das Excalidraw-Plugin ab Version 0.5.0.
- **Exportieren in die Zwischenablage:** Ein Bild aus dem Export-Dialog einer Zeichnung lässt sich jetzt in die Zwischenablage kopieren. Die App erlaubt dafür nur das Schreiben in die Zwischenablage, nicht das Lesen.
- **Sprache in Plugins:** Plugins übernehmen die Sprache der App, Excalidraw zeigt seine Oberfläche damit auf Deutsch oder Englisch.
- **Dateien ablegen:** Eine Notiz im Lesen-Modus fängt abgelegte Dateien nur noch in ihrer eigenen Vorschau ab. Vorher konnte sie in der geteilten Ansicht einen Drop in den Bereich daneben verschlucken.

## [0.11.35-beta] - 2026-10-06

**Du kannst dem Petrol Agent jetzt antworten.** Unter dem Ergebnis eines Laufs steht eine Zeile „Antworten und weitermachen“: Schreib einen Nachtrag oder beantworte seine Frage, und der Agent arbeitet mit allem weiter, was er schon gelesen hat – du musst den Auftrag nicht neu starten.

### Hintergrund

- **Auslöser:** Nach einem Jahresrückblick fragte der Agent „Soll ich das als Notiz zusammenstellen?“ – und es gab keinen Weg zu antworten außer einem neuen Auftrag.
- **Weniger Rückfragen:** Endet der Agent ohne Ergebnis mit einer Frage, schickt die App ihn einmal zurück: Er soll selbst entscheiden, seine Annahme nennen und das Ergebnis schreiben.
- **Wie der Folgelauf arbeitet:** Er läuft über dieselben Prüfungen wie ein neuer Auftrag (Cloud-Freigabe, Modell, Shell- und Rechner-Dialog) und zeigt oben deine Antwort. Zusammengeführte Tabellen des vorigen Laufs bleiben verfügbar.
- **Grenzen:** Fortsetzen lässt sich nur der zuletzt beendete Lauf und nicht bei Webrecherche. Offene Ergebniskarten erst übernehmen oder verwerfen, dann antworten.
- **Journal-Datumsformat:** Die Ordner-Auswertung erkennt jetzt auch Dateinamen wie `05.10.2026.md` – solche Einträge fielen bei einer Auswertung mit Zeitraum bisher als „ohne Datum“ heraus.

## [0.11.34-beta] - 2026-10-05

**Der Petrol Agent wertet jetzt ganze Ordner aus – samt Unterordnern.** Hängst du zum Beispiel dein Journal an und bittest um einen Jahresrückblick oder um „alle Zusagen“, liest die App jede Datei selbst und gibt dem Agenten die Befunde mit Fundstelle. Das Ergebnis sagt dir, wie viele Dateien gefunden und ausgewertet wurden und was fehlt.

### Hintergrund

- **Auslöser:** Ein Jahresrückblick aus einem Journal mit Monatsordnern las nur die oberste Ebene. Bei großen Ordnern lief außerdem der Arbeitsspeicher des Modells still über, oder der Agent las nur Stichproben und riet den Rest.
- **Unterordner:** Alle Ordner-Werkzeuge sehen jetzt den ganzen Baum. Große Ordner zeigt die Übersicht seitenweise, Dateien werden über ihren Pfad gelesen. Verknüpfungen und versteckte Ordner bleiben außen vor.
- **Ordner-Auswertung:** Bei Fragen über viele Dateien teilt die App den Ordner in Pakete (etwa nach Monat) und lässt jedes mit derselben Frage und demselben Modell auswerten. Jeder Befund muss auf eine Datei im Paket verweisen, sonst wird er verworfen. Ist eine Antwort abgeschnitten, wird das Paket geteilt oder die Datei als „nur teilweise“ gemeldet, nie als vollständig. In der Karte unter „Welche Daten wohin gehen“ steht, dass dabei alle ausgewählten Dateien an das Modell gehen.
- **Kein stiller Überlauf mehr:** Der Agent behält im Blick, wie viel Platz im Modell noch frei ist. Ein zu großes Leseergebnis wird abgelehnt, mit dem Hinweis, kleinere Stücke zu holen, und wird es knapp, schreibt der Agent das Ergebnis aus dem, was er hat, und nennt die Lücke.
- **Notizsuche:** Treffer außerhalb des angehängten Ordners werden gekennzeichnet, damit sie nicht unbemerkt in eine Auswertung geraten.
- **Grenzen:** Höchstens 40 Pakete je Auswertung – größere Ordner grenzt du über Unterordner, Zeitraum oder Format ein. Bilder in PDFs und Folien werden nicht gelesen. Ein lokales Modell braucht für rund 90 Journaleinträge etwa fünf Minuten.

## [0.11.33-beta] - 2026-10-04

**Unter Linux mit Hyprland, Sway und ähnlichen Oberflächen speichert die App Passwörter und API-Schlüssel jetzt zuverlässig.** Bisher gingen dort Zugangsdaten für Cloud-Modelle (LLMBase, OpenRouter), Mail-Konten und Sync beim Speichern still verloren – „Verbindung testen“ blieb dann grau. Die App nutzt dort jetzt automatisch den Schlüsselbund des Systems.

### Hintergrund

- **Auslöser:** Auf Oberflächen, die Chromium nicht kennt, wählt es einen Klartext-Speicher, und die App verweigert dann aus Sicherheitsgründen jedes Geheimnis. Betroffen waren unter anderem Omarchy/Hyprland, Sway und i3.
- **Was sich ändert:** Auf unbekannten Oberflächen startet die App mit dem Schlüsselbund (gnome-keyring über libsecret). GNOME, KDE, XFCE, Cinnamon und andere bekannte Oberflächen bleiben unberührt; wer `--password-store` selbst übergibt, behält seine Wahl.
- **Grenze:** Läuft kein Schlüsselbund-Dienst, kann die App weiterhin nichts speichern. Die Fehlermeldung beim Speichern eines Cloud-Schlüssels sagt jetzt, woran es liegt und was hilft.
- **Einmal neu eingeben:** Schlüssel und Passwörter, die vorher nicht gespeichert wurden, musst du nach dem Update einmal neu eintragen.

## [0.11.32-beta] - 2026-10-04

**Der Agent heißt jetzt Petrol Agent und ist deutlich aufgeräumter.** Die Beispiele sind kompakte Karten mit Symbol, Kurztitel und „Unterlagen → Ergebnis“; ein Klick füllt den Auftrag. Auf breiten Bildschirmen steht der Auftrag links und Unterlagen, Ablage, Befugnisse und Modell rechts daneben. Der Knopf heißt „Auftrag losschicken“.

### Hintergrund

- **Weniger Text:** Die langen Beispieltexte erscheinen erst im Eingabefeld, wo du sie anpassen kannst. Zeilen ohne Aussage – „Noch nichts angehängt“, „Web, Shell und Rechner sind aus“, ein leeres Gedächtnis – sind weg.
- **Nur die nächste Lücke ist markiert:** Fehlen mehrere Dinge, ist nur die erste Zeile farbig hinterlegt; weitere tragen einen kleinen Punkt am Namen. Vorher sah die Karte nach dem Klick auf ein Beispiel aus wie ein Formular voller Fehler.
- **Anderes Beispiel:** Hast du ein Beispiel gewählt und noch nichts daran geändert, wechselst du über „Anderes Beispiel“ direkt zu einem anderen. Einen eigenen Text überschreibt das nie.
- **Was gleich bleibt:** Ob das Modell auf deinem Rechner, in der Cloud oder ungeprüft läuft, welche Daten wohin gehen und dass Shell und Rechner sofort handeln, steht weiter sichtbar in der Karte. Ergebnisse kommen wie bisher erst nach deinem OK in den Vault – dieser Satz steht jetzt direkt am Knopf.
- **Schmale Fenster:** Unter etwa 1000 Pixel Breite und in der geteilten Ansicht bleibt die Karte einspaltig.

## [0.11.31-beta] - 2026-10-04

**Die App kann jetzt direkt im Agent-Tab starten.** Unter Einstellungen → Allgemein → Schwerpunkt wählst du „Agent“: Beim nächsten Öffnen landest du sofort bei der Auftragskarte, und der Agent-Knopf steht hervorgehoben in der Titelleiste. Ausgeschaltet wird nichts – Notizen, Dashboard und alle Module bleiben einen Klick entfernt.

### Hintergrund

- **Schon beim Einrichten:** Der Einrichtungsassistent fragt jetzt zuerst „Womit möchtest du hauptsächlich arbeiten?“ – auch wenn du direkt einen vorhandenen Notiz-Ordner öffnest. Bei „Agent“ sagt er ehrlich, wie es auf deinem Rechner aussieht: ob das gewählte Modell in der Cloud rechnet, ob Aufträge mit einem lokalen Modell mehrere Minuten dauern, oder ob noch gar kein Modell gewählt ist.
- **Nur beim Start:** Die App springt einmal beim Öffnen in den Agent-Tab, nicht bei einem späteren Vault-Wechsel. Eine geänderte Einstellung gilt ab dem nächsten Start.
- **Kein Modell, kein Start:** Ist für den Agenten noch kein Modell gewählt, zeigt die Auftragskarte das jetzt als eigene Zeile mit „KI einrichten“, statt startklar auszusehen.
- **Neue Beispiele ohne Unterlagen:** „Projekte zusammenfassen“ und „Überblick über meine Notizen“ funktionieren auch mit dem mitgelieferten Starter-Vault – das bisherige Beispiel zum Datenschutz fand dort nichts.
- **Seitenleiste:** War die Seitenleiste beim Beenden ausgeblendet, startete die App ohne geladene Notizen. Das ist behoben. Der Dialog „Neue Notiz“ erscheint jetzt auch bei ausgeblendeter Seitenleiste – mittig, ohne sie aufzuklappen – und gibt beim Abbrechen den Fokus an den Editor zurück. Während der Einrichtungsassistent offen ist, öffnen ⌘N und ⌘O nichts mehr im Hintergrund.

## [0.11.30-beta] - 2026-10-02

**Die Zeitbilanz rechnet Agent-Aufträge jetzt mit deiner eigenen Zeitschätzung je Skill.** Bisher zählte ein Foliensatz genauso viel wie ein kurzes Anschreiben, weil beides nur „Dokument“ war. Jetzt trägst du für jeden Skill ein, wie lange dich so ein Auftrag von Hand kosten würde – unter Einstellungen → Allgemein → Zeitbilanz oder direkt auf der Ergebniskarte, die nach der Übernahme einmal danach fragt.

### Hintergrund

- **Auslöser:** Nach einem Vormittag mit Präsentation, Antrag und Anschreiben zeigte die Bilanz 13 Minuten – gerechnet war mit der Referenzzeit für „Dokument“, die ein Foliensatz und ein Dreizeiler gleichermaßen bekamen.
- **So wird gerechnet:** Nutzt ein Lauf genau einen Skill mit eingetragener Zeit, gilt diese Zeit; abgezogen wird wie bisher deine aktive Zeit. Skill-Läufe stehen als eigene Zeile in Statusleiste, Tagesbilanz, Historie und Export. Ohne Skill-Zeit bleibt alles wie vorher.
- **Ehrlich statt großzügig:** Lädt ein Lauf mehrere Skills mit eingetragener Zeit, zählt keiner davon – der Lauf wird über die Tätigkeit bewertet, und die Bilanz sagt das dazu. Shell-Läufe bleiben auch mit Skill unbewertet. Fehlversuche ziehen auf derselben Zeile ab. Eine neue Skill-Zeit bewertet frühere Läufe dieses Skills mit; die Historie markiert die Änderung.
- **Datenschutz:** Ins Tätigkeitsprotokoll kommt nicht der Skill-Name, sondern eine Kennung, die an den Vault gebunden ist. Gleichnamige Skills in zwei Vaults teilen sich keine Zeit, und Namen aus einem anderen Vault erscheinen nicht in Historie oder Export.
- **Zuverlässiger speichern:** Die Rückfrage und die Cloud-Zustimmung des Notiz-Agenten melden „gespeichert“ erst, wenn die Einstellung wirklich auf der Platte steht; scheitert das Schreiben, springt der Schalter zurück.
- **Grenze:** Läufe, die vor diesem Update liefen, kennen ihren Skill nicht und bleiben bei der Tätigkeitszeit.

## [0.11.29-beta] - 2026-10-02

**Die Mailsuche findet jetzt Namen in jeder Schreibweise.** Wer „Weiss“ sucht, findet auch „Weiß“ und die Adresse „weiss@…“ – Umlaute und ß werden in Absender, Empfänger, Betreff und Text gleich behandelt. Unter einer Suche erscheinen außerdem keine fremden Mails mehr.

### Hintergrund

- **Auslöser:** Die Suche nach einer Kollegin mit „ß“ im Namen fand nichts, weil sie Zeichen für Zeichen verglich. Gleichzeitig standen drei unpassende Mails in der Ergebnisliste, darunter der Hinweis „Keine relevanten E-Mails“.
- **Schreibweisen:** „ü“, „ue“ und „u“ sowie „ß“ und „ss“ finden einander, ebenso Buchstaben mit Akzent. Auch Umlaute, die das System zerlegt liefert, werden erkannt. Mehrere Wörter müssen weiterhin alle vorkommen.
- **Die falschen Treffer:** Einzelne Mails lagen doppelt in der gespeicherten Mailliste. Die Liste erkennt Zeilen an der Mail-Kennung; bei doppelter Kennung blieben beim Filtern alte Zeilen stehen. Die App fasst solche Dubletten jetzt beim Laden und Speichern zusammen, und der Abruf legt keine neuen mehr an – auch wenn der Server dieselbe Nachricht in einem Durchgang zweimal liefert.
- **Hinweis bei leerer Suche:** Findet die Suche nichts, steht dort jetzt „Keine Treffer für …“. Der Relevanz-Filter ist beim Suchen ohnehin pausiert.
- **Grenze:** Liegt dieselbe Mail in zwei verschiedenen Konten, behandelt die App sie weiterhin als eine Mail.

## [0.11.28-beta] - 2026-10-01

**Der Agent erstellt jetzt PowerPoint-Präsentationen nach einer Vorlage.** Logo, Farben, Schriften und Fußzeile kommen aus deiner Muster-Präsentation, der Agent liefert Gliederung, Folientexte und Sprechernotizen – mit Karten, nummerierten Schritten, Kennzahlen und einem Balken für die Kernaussage statt nur Aufzählungen. Eine fertige Vorlage im MindGraph-Stil liegt bei; den Skill „PowerPoint nach Vorlage“ installierst du unter Einstellungen → Skills → Starter-Skills.

### Hintergrund

- **So funktioniert es:** Der Agent schreibt nie das Dateiformat selbst. Er liefert eine Folienliste, die App legt daraus Folien auf den echten Layouts der Vorlage an. Was in der Vorlage steht (Master, Logo, Hintergründe), bleibt unverändert. Vorlagen dürfen `.pptx` oder `.potx` sein und müssen im Vault liegen.
- **Eigene Vorlage:** Im Skill steht der Pfad zur mitgelieferten Vorlage „MindGraph Hausstil“. Für deinen eigenen Hausstil trägst du dort deine Muster-Präsentation ein. Layouts wählt der Agent beim Namen; eine kleine Dachzeile über dem Titel und Karten-Plätze erkennt die App an den Namen der Platzhalter („Dachzeile“, „Karte 1“, „Schritt 1“, „Kennzahl 1“, „Kernaussage“).
- **Ehrlich statt still:** Zu volle Folien werden abgelehnt oder in der Schrift leicht verkleinert. Fehlt einem Layout der Platz für einen Text, bricht die App mit Begründung ab, statt ihn wegzulassen. Liegt ein Logo in einer fremden Vorlage nur auf den Musterfolien statt im Master, sagt die Ergebnis-Karte, dass es auf neuen Folien fehlt.
- **Webrecherche:** Auch mit eingeschaltetem Globus entsteht eine Präsentation. Die App hängt eine Folie „Quellen“ mit allen tatsächlich gelesenen Seiten als Links an und ersetzt eine selbst geschriebene Quellenfolie des Agenten. Links im Folientext, die nicht gelesen wurden, meldet die Ergebnis-Karte als ungeprüft.
- **Kein stiller Formatwechsel:** Lädt der Agent den PowerPoint-Skill, liefert am Ende aber keine Präsentation, steht der Grund in seiner Abschlussnachricht. Nach einer Webrecherche erzeugt der Agent außerdem keine weiteren Bilder mehr, damit es bei genau einem Ergebnis bleibt.
- **Grenzen:** Tabellen, Diagramme und SmartArt kommen in dieser Version nicht auf die Folien. Vorhandene Präsentationen anpassen oder mehrere zusammenführen kann der Agent noch nicht. Kennzahlen setzt er nur mit Zahlen aus der Quelle, nie geschätzt.

## [0.11.27-beta] - 2026-10-01

**MindGraph erholt sich jetzt selbst, wenn das Fenster nach dem Ruhezustand des Rechners weiß bleibt oder abstürzt.** Stürzt der Fensterinhalt ab, lädt die App ihn automatisch neu; hängt er, fragt sie, ob du warten oder neu laden möchtest. Außerdem führt der Sync-Knopf in der Statusleiste jetzt direkt zu den Sync-Einstellungen.

### Hintergrund

- **Auslöser:** Auf einem Mac blieb das Fenster nach dem Ruhezustand weiß, bis die App neu gestartet wurde. Die App hatte für diesen Fall bisher keine Gegenmaßnahme.
- **Automatisch neu laden:** Endet der Fensterinhalt unerwartet, lädt die App ihn neu. Nach drei Abstürzen innerhalb von fünf Minuten fragt sie, statt endlos neu zu laden.
- **Nach dem Aufwachen:** Beim Aufwachen und Entsperren zeichnet die App das Fenster neu und prüft, ob es antwortet. Antwortet es nicht, entscheidest du: warten oder neu laden. Ein Fenster, das noch arbeitet, wird nie ungefragt neu geladen, weil dabei ungespeicherte Eingaben verloren gingen.
- **Protokoll zur Fehlersuche:** Ruhezustand, Aufwachen und Fensterereignisse stehen jetzt in einer kleinen Protokolldatei (auf dem Mac unter `~/Library/Logs/MindGraph Notes/window-lifecycle.log`). Tritt ein weißes Fenster noch einmal auf, lässt sich damit erkennen, woran es lag.
- **Grenze:** Die genaue Ursache des weißen Fensters ist noch nicht nachgewiesen. Ob das Fenster nach dem Neuzeichnen tatsächlich wieder ein Bild zeigt, kann die App nicht selbst messen.
- **Sync-Knopf:** Ein Klick auf das Sync-Symbol unten öffnete die Einstellungen bisher auf der zuletzt offenen Seite, jetzt immer auf der Sync-Seite.

## [0.11.26-beta] - 2026-09-30

**Der Agent erstellt jetzt Edumaps, die digitalen Pinnwände der hessischen Medienzentren.** Aus einer Notiz, einem Unterrichts- oder Fortbildungsvorhaben entsteht mit dem neuen Skill „Edumap erstellen“ eine Datei, die du in Edumaps über „Map erstellen“ → „Map importieren“ → „Edumaps (json)“ lädst. Die Map bleibt bewusst übersichtlich und eignet sich zur Ablage von Material oder zum Mitmachen mit Lernenden.

### Hintergrund

- **Drei Zwecke:** Ablage (Material und Informationen geordnet), Mitmachen (leere Spalten mit klarem Arbeitsauftrag, in die Lernende eigene Boxen legen) und Kursbegleitung als Mischform, etwa eine Spalte pro Termin plus Reflexionsspalten.
- **Nie überladen:** Höchstens 8 Spalten, 10 Boxen pro Spalte, 40 Boxen insgesamt und 800 Zeichen pro Box. Wird es mehr, kürzt der Agent selbst, statt dass die App still abschneidet.
- **Das Modell schreibt kein JSON:** Es liefert nur Titel, Spalten, Leitfragen und Boxen, die Datei baut die App. Links aus Markdown werden in die Schreibweise von Edumaps übertragen, die Schrift ist Arial.
- **Datenschutz:** Für Mitmach-Maps verlangt der Skill höchstens Vornamen oder Kürzel von Lernenden und übernimmt keine Namen aus den Quellen.
- **Nach dem Import einzustellen:** Freigaben, Kommentare und ein Map-Passwort trägt die Datei nicht; das legst du in Edumaps fest. Dateien wie PDFs lädst du ebenfalls dort in die Boxen.
- **Grenze:** Edumaps veröffentlicht sein Importformat nicht. Der Aufbau folgt einer echten, aus Edumaps exportierten Map. Der Skill ist auch im Skill-Katalog zu finden.

## [0.11.25-beta] - 2026-09-28

**Der Vault-Chat versteht Fragen besser und zeigt zuerst die Quellen, die seine Antwort tragen.** Wörter wie „schau mal“ oder „fasse zusammen“ lenken die Suche nicht mehr ab, und zusammengesetzte Wörter finden auch ihren Wortteil. Außerdem stürzt die App nicht mehr ab, wenn du viele Mails schnell hintereinander abhakst, und die Einstellungen warnen, wenn deine Modelle zusammen zu viel Speicher brauchen.

### Hintergrund

- **Fragen wie gesprochen:** Auftrags- und Füllwörter der Frage zählen beim Wortabgleich nicht mehr. Vorher konnte „schaue“ das stärkste Wort einer Frage sein. Zusammengesetzte Wörter treffen ihren hinteren Wortteil zur Hälfte: „Lizenzverlängerung“ findet „Verlängerung“. In einem Testsatz von 42 Fragen wurde dadurch kein Ergebnis schlechter; dass insgesamt mehr gefunden wird, ist damit nicht belegt.
- **Tragende Quellen zuerst:** Oben stehen nur die Quellen, auf die sich Sätze stützen, die die Prüfung bestehen. Das Modell nennt gern auch unpassende Treffer in einem Sammelsatz; diese stehen jetzt eingeklappt unter „Weitere gelesene Abschnitte“, ausgeblendet wird nichts.
- **Abkürzungen:** „bzw.“, „z. B.“ und ähnliche Abkürzungen beenden in der Quellenprüfung keinen Satz mehr. Vorher erschien die erste Satzhälfte fälschlich als „ohne Quellenangabe“.
- **Kein Absturz beim Abhaken:** Jedes Häkchen im Widget „Zu beantworten“ speicherte die ganze Mailliste. Bei vielen schnellen Klicks und einer großen Liste lief die App aus dem Speicher. Jetzt werden die Klicks zu wenigen Speichervorgängen gebündelt.
- **Warnung bei Modell-Mix:** Nutzen deine Funktionen verschiedene große lokale Modelle, die gleichzeitig nicht in den Speicher passen, zeigen die Einstellungen unter KI & Modelle einen Hinweis. Ollama lädt solche Modelle sonst parallel, und der ganze Rechner kann einfrieren. Die App warnt nur und sperrt nichts; wer Ollama auf ein Modell gleichzeitig begrenzt, kann den Hinweis ignorieren.
- **Schnellerer Merksatz-Vorschlag:** Den Vorschlag nach einem Agent-Lauf rechnet das Modell jetzt ohne Nachdenken. Mit einem großen lokalen Modell dauert er dadurch wenige Sekunden statt bis zu einer Minute, in der das Modell für nichts anderes frei war.

## [0.11.24-beta] - 2026-09-24

**Der Knopf „Zustimmen“ für Cloud-Läufe des Agenten funktioniert jetzt.** In 0.11.23 blieb nach dem Klick der Hinweis „Cloud-Zustimmung fehlt“ stehen, und der Auftrag ließ sich nicht starten. Jetzt verschwindet der Kasten, und du kannst den Auftrag über den gewählten Cloud-Anbieter starten.

### Hintergrund

- Die Zustimmung wurde beim Klick gesetzt, aber erst einen Moment später gespeichert. Die Karte prüfte sofort nach und bekam noch den alten Stand zurück. Jetzt wird zuerst gespeichert, dann geprüft.
- Dasselbe galt für den Schalter in den Einstellungen unter KI & Modelle. Er speichert ebenfalls sofort.

## [0.11.23-beta] - 2026-09-24

**Der Agent nimmt dich jetzt an die Hand und durchsucht deinen Vault nach Bedeutung.** Die Agent-Ansicht ist eine Auftragskarte: Beispiele aus Verwaltung, Beschaffung, Wissensrecherche und Schule, darunter Schritt für Schritt Unterlagen, Ablage, Befugnisse und Modell. Hast du einen Vault-Index, findet der Agent passende Notizen auch dann, wenn andere Wörter darin stehen. Die Karte zeigt ehrlich, ob das Modell auf deinem Rechner rechnet oder in der Cloud, und welche Daten wohin gehen.

### Hintergrund

- **Auftragskarte:** Wer noch wenig mit Agenten gearbeitet hat, sah bisher ein leeres Eingabefeld. Jetzt steht über jedem Beispiel, was es braucht (Ordner, zwei Dateien, Webrecherche), und der Startknopf nennt den nächsten fehlenden Schritt statt einfach grau zu bleiben. Modellwahl und Webrecherche bleiben beim Wechsel zwischen Tabs erhalten.
- **Lokal nur, wenn geprüft:** „Auf diesem Rechner“ steht nur noch da, wenn die App das an Ollama nachgeprüft hat. Ein Ollama-Modell, das auswärts rechnet, erscheint als Cloud-Weg, auch wenn sein Name unauffällig ist. LM Studio erscheint als „Ausführungsort nicht geprüft“.
- **Cloud nur mit Zustimmung:** Ein Cloud-Lauf mit Zugriff auf den Vault braucht einmal deine ausdrückliche Zustimmung. Du gibst sie direkt auf der Karte und nimmst sie in den Einstellungen unter KI & Modelle wieder zurück. Gesperrt wird nichts, auch nicht für Rechner ohne starke Grafikkarte: Du entscheidest mit klarem Hinweis.
- **Welche Daten wohin gehen:** Ein Aufklapper auf der Karte listet jeden Empfänger auf, vom Modell über Suchdienst und Bild-Generierung bis zu Apple Mail. Zwei Texte der App, die dazu bisher Falsches sagten, sind korrigiert.
- **Suche nach Bedeutung:** Der Agent nutzt den Vault-Index mit festen Grenzen für Trefferzahl und Textmenge und liest passende Notizen danach vollständig. Findet der Index nichts, sagt er das nicht als „gibt es nicht“, sondern sucht nach Stichworten weiter.
- **Index gleicht sich selbst ab:** Eine Minute nach dem Öffnen und kurz nach einem Sync mit neuen Dateien prüft die App, ob der Index noch zum Vault passt. Hat sich nichts geändert, lädt sie kein Modell und schreibt nichts; an einem Vault mit rund 3000 Notizen dauerte das anderthalb Sekunden.
- **Grenze:** Ein echter Lauf über OpenRouter oder LLMBase und der Abgleich nach einem Sync sind noch nicht am echten Gerät erprobt, nur über Tests.

## [0.11.22-beta] - 2026-09-23

**Der Agent ist jetzt einen Klick entfernt: Oben in der Leiste steht „Agent“ neben Dashboard und Workflow.** Ein Klick öffnet den Agenten, der Ordner auswertet, Tabellen zusammenführt und Dokumente schreibt. Vorher fand man ihn nur über die Befehlspalette, einen Rechtsklick auf einen Ordner oder die Hilfe. Die Leiste passt jetzt außerdem in kleine Fenster und lässt sich mit Tastatur und Screenreader bedienen.

### Hintergrund

- **Eindeutige Namen:** Das edoobox-Panel hieß im Menü „Veranstaltungsagent“ und war damit neben dem neuen Knopf leicht zu verwechseln. Es heißt jetzt „Veranstaltungen“, wie schon in seiner Kopfzeile. Wer in der Befehlspalette „Agent“ sucht, findet nur noch den Agenten für Notizen und Ordner.
- **Kleine Fenster:** Mit allen Modulen brauchte die obere Leiste rund 1180 Pixel. In schmaleren Fenstern rutschten Einstellungen, Aufgaben und Posteingang rechts aus dem Bild. Unter 1300 Pixel zeigt die Mitte jetzt nur Symbole, unter 1000 Pixel entfällt die Versionsanzeige. Die Leiste passt bis zur kleinsten Fenstergröße.
- **Tastatur und Screenreader:** Jeder Knopf der Leiste hat einen festen Namen, den Screenreader vorlesen. Der Hinweistext erscheint auch beim Anspringen mit der Tab-Taste und passt sich sofort an, etwa wenn der Sprachbefehl von „starten“ auf „stoppen“ wechselt oder sich die Zahl offener Aufgaben ändert.
- **Unterstrich aktiver Knöpfe:** Ein geöffnetes Aufgaben- oder Posteingangs-Panel zeigt seinen farbigen Unterstrich wieder zuverlässig. Er verschwand bisher, sobald man einmal mit der Maus über den Knopf gefahren war.
- **Vault-Index wartet nicht mehr auf Cloud-Läufe:** Lief die Mail-Analyse oder der Notiz-Chat über einen Cloud-Anbieter, hielt der Aufbau des Vault-Index trotzdem an, als würde lokal gerechnet. Bei einem Stapel Mails waren das Minuten ohne Fortschritt. Jetzt pausiert er nur, wenn wirklich das lokale Modell beschäftigt ist.
- **Grenze:** Die übrigen Symbolknöpfe außerhalb der oberen Leiste, etwa im Notiz-Chat, haben noch keinen festen Namen für Screenreader.

## [0.11.21-beta] - 2026-09-22

**Eine beschädigte oder mit falschem Schlüssel verschlüsselte Kopie auf dem Server repariert sich jetzt von selbst.** Kann ein Gerät eine Datei nicht entschlüsseln, meldet es das. Ein anderes Gerät, das denselben Inhalt unversehrt besitzt, lädt ihn beim nächsten Abgleich neu hoch. Danach kommt die Datei auch auf dem ersten Gerät an. Du musst dafür nichts anklicken.

### Hintergrund

- Der Anlass: Auf einem neu eingerichteten Rechner scheiterten 194 Dateien, alle mit derselben Meldung „Entschlüsselung fehlgeschlagen". Die Kopien auf dem Server waren mit einem anderen Schlüssel verschlüsselt oder beschädigt — vermutlich von einem Gerät, das sich irgendwann mit falscher Passphrase angemeldet hatte. So ein Gerät kann nichts lesen, aber alles schreiben.
- Ohne Zutun heilte das nie: Das gesunde Gerät vergleicht Prüfsummen, die stimmten überein, also lud es nie neu hoch. Nur das neue Gerät sah das Problem, und genau das hatte keine brauchbare Kopie.
- **Ersetzt werden darf nur bei nachweislich gleichem Inhalt.** Stimmt die Prüfsumme der eigenen Datei mit der auf dem Server überein, ist die eigene Kopie der richtige Ersatz. Weicht sie ab, bleibt es ein gewöhnlicher Konflikt, und ein veralteter Stand überschreibt nie einen neueren.
- Bringt die Reparatur dreimal nichts, hört sie auf. Sonst könnten zwei Geräte mit unbrauchbaren Kopien endlos im Kreis laufen. Die Datei steht dann weiter als nicht übertragen in den Einstellungen.
- Geprüft wurde der ganze Weg mit zwei Geräten an einem nachgebauten Server: melden, neu hochladen, ankommen. Dazu beide Sicherungen einzeln, indem sie testweise ausgebaut wurden und die Prüfung fehlschlug.
- Ältere Fassungen des Sync-Servers kennen die Meldung nicht. Die App erkennt das und schweigt dann, statt eine Nachricht zu schicken, die der Server nicht versteht.
- **Grenze:** Beide Geräte brauchen diese Version, und mindestens eines muss den Inhalt unversehrt besitzen. Liegt eine Datei nur beschädigt auf dem Server und nirgends sonst, kann auch diese Reparatur sie nicht zurückholen.
- Dieselbe Mechanik behebt nebenbei die einzelnen unlesbaren Dateien, die seit dem 6. August bekannt waren.

## [0.11.20-beta] - 2026-09-22

**Ein Abgleich, der länger als 15 Sekunden dauert, läuft jetzt durch.** Seit Mai kappte die App ihre eigene Verbindung 15 Sekunden nach dem Start jedes Abgleichs, weil eine Frist nie zurückgenommen wurde. Kurze Abgleiche merkten davon nichts. Der Erstabgleich eines neuen Geräts kam dadurch nur in 15-Sekunden-Etappen alle fünf Minuten voran, und eine große Datei wie die Mailliste scheiterte bei jedem Versuch.

### Hintergrund

- Gefunden hat es das Protokoll auf der Platte aus 0.11.19: sechs Läufe in Folge, jeder mit Abriss rund 18 Sekunden nach dem Start. Ein Abriss durch das Lebenszeichen käme frühestens nach 30 Sekunden, einer durch eine zu große Nachricht sofort. Beides passte nicht — und eine 45-MB-Nachricht ging in der Gegenprobe in elf Sekunden sauber zum Server.
- Die Frist gehört zur Anfrage der Dateiliste beim Start. Kommt die Liste nicht binnen 15 Sekunden, gilt die Verbindung als tot und wird getrennt. Nur wurde die Frist beim Eintreffen der Liste nie gelöscht, sie feuerte immer. Die drei Sekunden über 15 sind das Einlesen von 7000 Dateien vor der Anfrage.
- Die Version 0.11.19 vom selben Tag hatte eine andere Ursache vermutet und das Lebenszeichen umgebaut. Diese Umbauten bleiben, sie sind für sich richtig, aber sie waren nicht der Grund. Drei Prüfrunden hatten an derselben falschen Stelle gesucht.
- Jeder Verbindungsabriss steht jetzt mit Schließcode und Grund im Sync-Protokoll. Ob die App selbst getrennt hat oder die Leitung weg war, ist damit unterscheidbar.
- **Grenze:** Wer 0.11.19 auf einem neuen Gerät eingerichtet hat, sieht dort noch die Etappen. Nach dem Update auf diese Version holt der nächste Abgleich den Rest in einem Lauf.

## [0.11.19-beta] - 2026-09-22

**Scheitert der Abgleich, siehst du jetzt jede betroffene Datei mit dem Grund — und die häufigste Ursache dafür ist behoben.** Die App kappte ihre eigene Verbindung, sobald eine große Datei unterwegs war; alle wartenden Downloads scheiterten mit. Das passiert nicht mehr. Kann das System die Sync-Passphrase nicht sicher ablegen, sagt die App das jetzt mit dem nächsten Schritt, statt nach dem nächsten Start still „nicht eingerichtet“ zu melden.

### Hintergrund

- Der Anlass war ein neu eingerichteter Linux-Rechner: Beim ersten Abgleich eines großen Notizspeichers fehlten rund 200 Dateien, die Meldung nannte eine einzige davon, und der Sync stand nach jedem Neustart still. Drei getrennte Fehler, die zusammen so aussahen wie einer.
- **Die Ursache der Fehlschläge lag in der App.** Sie schickt alle 30 Sekunden ein Lebenszeichen und hielt die Verbindung für tot, wenn keine Antwort kam. Während ein großer Upload läuft, kann keine Antwort kommen — das Lebenszeichen wartet hinter den Daten. Die App trennte dann selbst, und jeder Download in der Warteschlange scheiterte mit „Not connected“. Beim nächsten automatischen Abgleich wiederholte sich das, weil der Upload nie durchkam.
- Jetzt gilt eine Verbindung als lebendig, solange Daten ankommen oder ein Upload in seiner Frist läuft. Die Frist für einen Upload richtet sich nach seiner Größe; ein Download darf so lange laufen, wie Bytes eintreffen. Ein wirklich toter Anschluss wird weiterhin erkannt: ohne Antwort, ohne ankommende Daten und ohne laufenden Upload trennt die App nach 30 Sekunden — und schreibt das ins Protokoll.
- **Die Fehlerliste ist vollständig.** In den Einstellungen unter Synchronisation steht ein Aufklapper mit jeder nicht übertragenen Datei, ihrer Art und dem Grund. Vorher nannte die Meldung nur die erste Datei und dahinter „…“.
- **Es gibt ein Protokoll auf der Platte**, `.mindgraph/sync-log.txt` im Notizspeicher. Es überlebt den Neustart, wird nicht mitsynchronisiert und beginnt bei 2 MB eine neue Datei; der vorherige Stand bleibt daneben liegen. Muss die App beim Schreiben Zeilen auslassen, weil der Datenträger nicht nachkommt, steht die Zahl im Protokoll — nichts verschwindet stillschweigend.
- **Die Passphrase-Speicherung meldet ihren Grund.** Unter Linux mit einem Desktop, den der Browser-Unterbau nicht kennt (etwa Hyprland oder Sway), gilt der geschützte Speicher als nicht verfügbar, obwohl ein Schlüsselbund läuft. Die App nennt jetzt den gewählten Speicher und den Startschalter, der Abhilfe schafft. Vorher meldete sie „eingerichtet“ und war beim nächsten Start tot.
- Beim Abgleich der Karteikarten galt eine nicht ankommende Serverkopie als leere Sammlung; der lokale Stand wurde dann als Vereinigung hochgeladen, und Karten, die nur auf dem Server lagen, waren weg. Jetzt gilt der Abgleich als gescheitert und wird wiederholt.
- Beim Wechsel des Notizspeichers blieben Fehlerliste und Hinweise des vorherigen stehen. Sie werden jetzt zurückgesetzt.
- Drei unabhängige Prüfdurchgänge haben siebzehn Schwachstellen gefunden, davon sechzehn behoben. Zwei davon steckten in der ersten Reparatur selbst: Sie las den Sendefortschritt aus Werten, die keinen Fortschritt anzeigen, und hätte eine tote Verbindung ewig für lebendig gehalten. Der Umbau stützt sich seitdem nur auf das, was sich messen lässt.
- **Grenze:** Ob ein großer Upload über eine langsame Leitung jetzt durchläuft, ist auf dem Entwicklungsrechner nicht nachstellbar. Der Beleg kommt aus dem Betrieb; das Protokoll zeigt dann jede gescheiterte Datei.
- **Bewusst offen:** Die Sync-Passphrase liegt für alle Notizspeicher eines Rechners an derselben Stelle. Wer zwei Speicher mit verschiedenen Passphrasen synchronisiert, überschreibt die erste mit der zweiten. Das ist eine eigene Aufgabe, weil sie einen Umzug der vorhandenen Daten braucht.

## [0.11.18-beta] - 2026-09-21

**Der Agent legt ein fertiges Ergebnis nicht nur ab, er reicht es auf Wunsch weiter.** Er öffnet die erzeugte Datei, zeigt sie im Finder, setzt daraus einen Mail-Entwurf mit Anhang auf oder schickt sie an den Drucker. Du gibst das für jeden Auftrag einzeln frei, und beim ersten Mal fragt auch macOS noch einmal nach. Voreingestellt ist alles aus.

### Hintergrund

- Der Anlass war die letzte Handbewegung, die immer übrig blieb: Die App erzeugte die Zusammenfassung, und danach hat man sie selbst gesucht, geöffnet und in eine Mail gezogen. Jetzt schreibt man in den Auftrag, was danach passieren soll.
- Es gibt genau vier Vorgänge: öffnen, im Finder zeigen, Mail-Entwurf, drucken. Das Modell schreibt kein Skript und führt keines aus — es wählt einen dieser Vorgänge und liefert die Werte, den Aufruf baut die App.
- Die Freigabe läuft in drei Stufen: die Funktion einschalten, am einzelnen Auftrag einen Schalter setzen, und beim Start einen Systemdialog bestätigen, der aufzählt, was in diesem Lauf möglich ist. Ob davon etwas geschieht, entscheidet das Modell aus deinem Auftragstext.
- **E-Mail entsteht ausschließlich als sichtbarer Entwurf** in Apple Mail, mit Empfängern, Betreff, Text und Anhang. Einen Vorgang „senden“ gibt es nicht und wird es nicht geben.
- Geöffnet wird nur, was ein Programm anzeigt, ohne ein eigenes Programm mitzubringen: PDF, Text, Markdown, die neuen Office-Formate und Bilder. HTML-Seiten, ausführbare Dateien und die alten makrofähigen Office-Formate bleiben draußen.
- Übergeben werden nur Ergebnisse des laufenden Auftrags und Dateien aus deinem Notizspeicher. Ein Ergebnis wird dabei als Kopie geöffnet — wer daran weiterarbeiten will, übernimmt es erst und öffnet dann die übernommene Datei.
- Ein Vorgang läuft nie zweimal. Bekommt die App keine klare Rückmeldung, gilt der Ausgang als unbekannt und wird nicht wiederholt, weil die Wirkung schon eingetreten sein kann.
- Zwei unabhängige Prüfdurchgänge haben vorab dreiundzwanzig Schwachstellen gefunden, von denen einundzwanzig behoben wurden. Unter anderem meldete das Öffnen eines Ergebnisses vorher nicht, dass es sich um eine Kopie handelt.
- **Grenze:** Nur macOS. Auf Windows und Linux erscheint die Funktion gar nicht mehr in der Liste, statt sich einschalten zu lassen und den Auftrag dann scheitern zu lassen. Dasselbe gilt jetzt für die Agent-Shell.
- **Grenze:** Ob ein Druckauftrag wirklich Papier erzeugt und ob macOS die Steuerung eines Programms erlaubt, zeigt sich erst im Moment selbst. Die App sagt es nicht vorher zu.
- **Bewusst nicht enthalten:** Kurzbefehle. Sie waren kurzzeitig vorgesehen und wurden wieder entfernt — es war der einzige Weg, über den Daten von außen hereingekommen wären, und die einzige Stelle, an der sich die Zusage „nichts verlässt deinen Rechner“ selbst hätte aushebeln lassen.
- Nebenbei behoben: Ein zu langer Hinweistext lief als eine einzige Zeile über den Fensterrand hinaus, und die Einleitung der Vault-Index-Karte in den Einstellungen klebte ohne Einrückung am Rahmen.

## [0.11.17-beta] - 2026-09-20

**Im KI-Chat des Posteingangs ist deine eigene Frage wieder lesbar.** Sie stand bisher als weiße Schrift auf hellem Grund und war damit unsichtbar, ebenso der Senden-Knopf daneben. Dieselbe Ursache traf weitere Stellen: Die aktiven Knöpfe in der Kopfzeile des Posteingangs leuchteten blauviolett statt im Petrol der App, und das Suchfeld in der Notiz zeigte beim Hineinklicken keinen Rahmen.

### Hintergrund

- Aufgefallen ist es beim Nachfragen zu einer E-Mail: Die abgeschickte Frage erschien oben im Fenster als leere Zeile, die Antwort darunter war normal zu lesen.
- Ursache war ein Farbname, den es in der App nicht gibt. Steht in einer Gestaltungsregel ein unbekannter Name, verwirft die Anzeige stillschweigend die ganze Zeile. Hier fiel damit die Hintergrundfarbe weg, die weiße Schrift darauf blieb — weiß auf hell.
- Betroffen waren dreiundzwanzig Stellen, die alle denselben Tippfehler trugen. Sie sind jetzt auf den richtigen Namen umgestellt.
- Auf farbig gefüllten Flächen richtet sich die Schriftfarbe jetzt nach dem Erscheinungsbild, statt fest weiß zu sein. Im dunklen Erscheinungsbild ist das Petrol hell; weiße Schrift wäre dort kaum zu lesen.
- Vier weitere Stellen verwendeten eine ebenfalls unbekannte Farbe mit einem hinterlegten Ersatzwert aus einer früheren Farbgebung. Daher das Blauviolett in einer sonst petrolfarbenen Oberfläche.
- **Grenze:** Das ist eine reine Anzeigekorrektur. An Funktionen, Daten und Einstellungen ändert sich nichts.

## [0.11.16-beta] - 2026-09-20

**Du kannst deinen ganzen Notizspeicher befragen und bekommst Antworten mit anklickbaren Quellenangaben.** Ein Klick auf eine Quellennummer öffnet die Notiz genau an der Stelle, aus der die Aussage stammt. Unter jeder Antwort steht, was die App geprüft hat: Sätze ohne Quellenangabe, schwache Übereinstimmung mit der Quelle, Quellennummern, die es nicht gibt, und Zitate, die so nicht im Original stehen — geprüft wird also die Herkunft, nicht ob eine Aussage wahr ist. Findet die Suche keinen ausreichend ähnlichen Treffer, sagt die App das, statt zu raten; Suche und Antwort laufen auf deinem Rechner.

### Hintergrund

- Du entscheidest je Notizspeicher, ob er durchsuchbar wird. Der Index entsteht erst nach einem Klick in den Einstellungen unter KI und Modelle, nie von selbst im Hintergrund. Vorher siehst du, wie viele Notizen betroffen sind, und kannst Ordner ausnehmen.
- Der Aufbau eines großen Notizspeichers dauert je nach Menge einige Minuten. Er pausiert, sobald du mit der KI arbeitest, und macht danach weiter; du kannst ihn jederzeit anhalten oder abbrechen und später fortsetzen. Ein abgebrochener Lauf verliert nichts.
- Antworten entstehen nur mit einem Modell auf deinem Rechner. Cloud-Modelle lehnt die App für diese Funktion ab, auch wenn sie unter einer lokalen Adresse erreichbar sind. Eine Vault-Frage und ihre Antwort gehen außerdem nie in den Verlauf des normalen Notizen-Chats, damit sie auch später keinen Anbieter erreichen.
- Jede Quelle wird vor der Antwort gegen die Datei auf der Festplatte geprüft. Hat sich eine Notiz seit dem Index geändert, sucht die App die Stelle neu; findet sie sie nicht eindeutig wieder, lässt sie die Quelle weg, statt auf eine falsche Zeile zu zeigen.
- Nicht jede Notiz ist eine Quelle: gespeicherte Antworten aus diesem Chat, die Tagesnotizen des Gehirns und das Anweisungsmaterial des Agenten bleiben draußen, sonst zitiert die App am Ende sich selbst. Wer schon einen Index hat, bekommt in den Einstellungen einen Hinweis und baut ihn in Sekunden neu auf; die vorhandenen Einbettungen bleiben erhalten.
- **Neu im Lesen-Modus:** Mit Befehlstaste F durchsuchst du die geöffnete Notiz. Treffer werden hervorgehoben, Eingabe springt zum nächsten, Escape schließt.
- **Grenze:** Die Prüfung unter der Antwort vergleicht Quellennummern, wörtliche Zitate und die Wortübereinstimmung zwischen Satz und Quelle. Sie sagt nichts darüber, ob eine Aussage stimmt oder aus der genannten Stelle folgt. Ein unauffälliger Prüfsatz ist kein Beleg, nur ein Hinweis, dass nichts Offensichtliches fehlt. Nicht als Zitat gewertet wird ein Ausdruck, der genau dem Titel einer der genannten Quellen entspricht — dann nennt die Antwort ein Dokument, statt daraus zu zitieren.
- **Grenze:** Fragen, die viele Notizen überblicken sollen, werden dünn beantwortet. Für eine Antwort gehen nur wenige Stellen an das Modell; Nachschlagefragen liegen ihm deutlich besser als Zusammenfassungen über Dutzende Notizen.
- Die Schwellen für „ähnlich genug“ wurden an einem echten Notizspeicher gemessen und nicht geraten. Sie gelten als vorläufig: eine unabhängige Gegenprobe mit weiteren selbst gestellten Fragen steht noch aus.

## [0.11.15-beta] - 2026-09-18

**Termine aus E-Mails: Ganztägige und mehrtägige Veranstaltungen werden jetzt richtig erkannt und eingetragen.** Nennt eine Einladung nur Tage und keine Uhrzeit, schlägt die Prüfkarte einen ganztägigen Termin vor, bei mehreren Tagen mit Beginn und letztem Tag. Eine Uhrzeit oder Dauer, die gar nicht in der Mail steht, trägt die App nicht mehr ein; die Karte sagt stattdessen, was sie angenommen hat. Scheitert das Eintragen in den macOS-Kalender, nennt die App jetzt den Grund und den nächsten Schritt.

### Hintergrund

- Auslöser war die Vorankündigung eines zweitägigen Treffens ohne Uhrzeit. Das Sprachmodell lieferte trotzdem „9 Uhr, 60 Minuten“, die Karte zeigte das ohne Warnung, und der zweite Tag fehlte.
- Uhrzeit, Dauer und Enddatum zählen nur noch, wenn sie im Text der Mail zu finden sind. Das prüft die App selbst, nicht das Modell. Dieselbe Regel gilt schon länger für den Konferenzlink.
- Ganztägige Termine erinnern am Vortag um 9 Uhr. Die übliche Erinnerung „15 Minuten vorher“ läge bei einem ganztägigen Termin um 23:45 Uhr am Vorabend.
- Nach dem Eintragen ist der Knopf gesperrt, bis ein Feld geändert wird. Ein zweiter Klick legte den Termin bisher doppelt an.
- Kalenderdateien (.ics) im Anhang: Ganztägige Termine landeten bisher als „0 bis 12 Uhr“ im Kalender, jetzt als ganze Tage.
- Das direkte Eintragen braucht unter macOS die Entwicklerwerkzeuge von Apple. Sind sie nach einem Update nicht einsatzbereit, erschien bisher nur „Unerwartete Antwort:“. Jetzt steht dort, was zu tun ist. „Als .ics speichern“ funktioniert unabhängig davon auf jedem System.
- **Grenze:** Mehrtägige Termine mit Uhrzeiten (etwa Dienstag 10 Uhr bis Mittwoch 16 Uhr) werden als ganztägig vorbelegt; die genauen Uhrzeiten trägt die App nicht mit ein.

## [0.11.14-beta] - 2026-09-17

**Die Windows-Version ist jetzt digital signiert.** Installer, portable Version und das Programm selbst tragen ab diesem Release eine gültige Signatur auf den Namen des Entwicklers. Windows zeigt damit einen geprüften Herausgeber statt „Unbekannter Herausgeber“, und verwaltete Firmenrechner, die unsignierte Programme gar nicht erst starten, lassen die App zu. An der App selbst ändert sich nichts; für macOS und Linux bleibt alles beim Alten.

### Hintergrund

- Anlass war die Prüfung der App in einer verwalteten Unternehmensumgebung. Dort ist eine Signatur Voraussetzung dafür, dass ein Programm überhaupt startet.
- Signiert wird mit SHA-256 und einem Zeitstempel, die Signatur bleibt also auch nach Ablauf des Zertifikats gültig. Nachsehen lässt sie sich per Rechtsklick auf die Datei unter Eigenschaften → Digitale Signaturen.
- Der private Schlüssel liegt in einem Hardware-Tresor des Zertifikatsausstellers und verlässt ihn nie. Die Build-Kette prüft nach dem Signieren jede Datei und bricht ein Release ab, wenn eine Signatur fehlt oder ungültig ist. Eine unsignierte Windows-Version kann damit nicht mehr versehentlich erscheinen.
- Die Versionsnummer 0.11.13 wurde übersprungen: ihr Windows-Build scheiterte an der Signierung, und die Build-Kette hat das Release deshalb wie vorgesehen zurückgehalten.
- **Grenze:** Der Hinweis „Der Computer wurde durch Windows geschützt“ (SmartScreen) erscheint anfangs weiterhin. Ein neues Zertifikat hat bei Microsoft noch keinen Ruf; die Warnung verschwindet erst mit der Zahl der Downloads. Das ist kein Fehler der Signatur.

## [0.11.12-beta] - 2026-09-15

**Suche findet Notizen jetzt auch über Dateiname und Frontmatter-Titel.** Bisher zählte für die Schnellsuche (⌘P) und den Quick Switcher (⌘K) nur die erste Überschrift einer Notiz. Wer seine Notizen über den Dateinamen oder ein `title`-Feld benennt, etwa bei KI-Zusammenfassungen mit der Überschrift „Zusammenfassung", fand sie nicht. Jetzt zählen alle drei Namen gleich, und der Treffer zeigt an, über welchen Namen er gefunden wurde.

### Hintergrund

- Auslöser war eine Notiz mit der Überschrift „Zusammenfassung", deren Name „Marburger Forum" nur im Dateinamen und im Frontmatter stand. Die Suche fand sie nur als Volltexttreffer über die Frontmatter-Zeile, unter dem Namen „Zusammenfassung" und hinter einer Mail mit echtem Titeltreffer.
- Neuer Helfer `shared/noteSearchNames.ts` liefert Überschrift, Dateiname ohne Endung und Frontmatter-Titel; beide Suchen nutzen ihn. Im Quick Switcher zählte der Dateiname vorher nur als schwacher Pfadtreffer.
- Tab-Beschriftung und Brotkrumen zeigen weiterhin die Überschrift.

## [0.11.11-beta] - 2026-09-14

Sicherheits-Update: GitHub meldete fünf Lücken in mitgelieferten Bibliotheken. Alle fünf sind geschlossen, `npm audit` ist leer.

### Sicherheit

- **nodemailer 9.1.1, mailparser 3.9.26.** Vier Meldungen zu nodemailer; die hohe (quadratische Laufzeit im Adress-Parser) war über eingehende Mails erreichbar, weil mailparser denselben Parser für Kopfzeilen nutzt. Eine Kopfzeile mit 20 000 Adressen wird jetzt in 55 ms gelesen. Die drei mittleren (Domain-Sperrliste, alter `resolveContent`-Aufruf) betreffen Funktionen, die die App nicht nutzt. mailparser musste mit, weil 3.9.17 nodemailer 9.0.6 exakt festnagelt. Bewusst nicht nodemailer 10 (TypeScript/ESM-Umbau, Node ≥ 20).
- **adm-zip 0.6.1.** Schließt das Schreiben durch Symlinks beim Entpacken. Die App war nicht betroffen (Anki-Import und Office-Parser lesen Einträge nur und schreiben selbst), das Update nimmt die Meldung trotzdem vom Tisch.
- Geprüft: Typecheck, Tests, Build; Versand-Baustein mit CID-Signaturbild und mailparser-Roundtrip; DOCX-Vorlage per adm-zip gelesen. Nicht geprüft: echter SMTP-Versand und IMAP-Abruf gegen ein Postfach.

## [0.11.10-beta] - 2026-09-14

Eine Bedienprobe der neuen Einstellungen: Eingeklappte Gruppen kosten bei 22 Seiten Raten und einen zweiten Klick, und ein Seitenwechsel machte rückgängig, was man gerade selbst aufgeklappt hatte.

### Einstellungen

- **Alle Gruppen standardmäßig offen.** Der Gruppenkopf klappt weiterhin ein, und die Wahl bleibt erhalten. Kein Zurücksetzen beim Seitenwechsel mehr. Landet die aktive Seite über Suche, Anker-Sprung oder Modul-Link in einer eingeklappten Gruppe, wird nur diese Gruppe aufgedeckt.
- **Dialog nutzt die Fensterhöhe**: 90 Prozent statt 82, Deckel 1000 statt 760 Punkte, Breite 1000 statt 960. Navigation 236 statt 212 Punkte breit, „Wissen & Workflow" ist ausgeschrieben; Zeilen etwas dichter.
- **Suchfeld bleibt beim Scrollen der Navigation oben stehen.** Die Trefferliste passt in die Navigationsbreite statt rechts abgeschnitten zu werden; der Hinweistext darunter heißt „↑↓ wählen · ↵ öffnen".

## [0.11.9-beta] - 2026-09-14

Ein kleines Release mit einem echten Fall dahinter: Eine Mail von Arduino zum Projekt „UNO Q" bekam im Posteingang kein Projekt, weil im Betreff „UNO-Q" stand und das Schlüsselwort „UnoQ" hieß. Gleichzeitig landete die WPForms-Wochenmail der eigenen Website beim selben Projekt, nur weil „Zusammenfassung" im Betreff stand.

### Behoben

- **Projekt-Zuordnung trifft Schreibweisen mit Trennzeichen.** Begriff und Mailtext werden in Buchstaben-/Ziffernläufe zerlegt und nur ganze Token-Folgen verglichen. „UNO-Q" und „UNO Q" treffen jetzt „UnoQ", „UNO Qualität" dagegen nicht. Mehrteilige Schlüsselwörter treffen auch mit Bindestrich oder als Kompositum. Nebenbei sind Umlaute keine Wortgrenzen-Falle mehr, denn die alte Regex-Wortgrenze kannte nur ASCII.
- **Dokument-Gattungswörter zählen nicht mehr.** Zusammenfassung, Transkript, Protokoll, Call, Meeting, Besprechung, Bericht, Notizen und Varianten stehen in der geteilten Stoppliste. Sie werden beim Zuordnen ignoriert und vom Keyword-Vorschlag aus Dateinamen nicht mehr angeboten. Bestehende `_STATUS.md`-Listen müssen nicht bereinigt werden.
- Gilt für den Posteingang und den Workflow-Baustein „Projekt zuordnen" gleichermaßen (eine geteilte Funktion). Neue Tests in `shared/projectMatch.test.ts`, darunter beide Realfälle.

## [0.11.8-beta] - 2026-09-13

Drei Stränge. Erstens die Einstellungen: alle 22 Seiten folgen jetzt einem System, nach einem Design-Prototyp gebaut. Zweitens der Hilfe-Guide, der seit Mai nicht mehr zur App passte. Drittens der Notiz-Agent: neun Bedienfehler behoben und, als Experiment, ein Shell-Zugriff mit Schutzgrenzen des Betriebssystems.

### Einstellungen

- **Ein Baukasten für alle Seiten.** Seitenkopf mit Untertitel, Sektionen mit Meta („3 von 5 aktiv"), Karten, Zeilen mit Hinweis links und Control rechts, Segment-Schalter, Chips, Aufklapper für lange Erklärungen. Vorher gab es drei verschiedene Zeilenformen und nackte Browser-Felder.
- **Auto-Save statt Speichern-Knöpfen.** Textfelder übernehmen beim Verlassen oder mit Enter und zeigen kurz „Gespeichert". Schlüssel und Passwörter erscheinen nach dem Speichern nur noch als Punkte mit den letzten vier Zeichen. Bewusste Ausnahme: die E-Mail-Relevanzregeln behalten einen gemeinsamen Speichern-Knopf, damit ein halb getippter Domainname nicht sofort als Regel in die Notiz landet.
- **Status mit nächstem Schritt.** Jeder externe Dienst (Zotero, OpenAlex, Docling, Vision-OCR, LanguageTool, Readwise, E-Mail-Konten, edoobox, Antares, WordPress, reMarkable, Telegram) sitzt in einer Karte mit Statuschip und „Prüfen"/„Verbindung testen". Bei Störung steht eine Diagnose mit „Erneut prüfen" in der Karte statt nur „Nicht verbunden".
- **Module und Konfiguration verlinken sich beidseitig.** Der Modul-Tab kennt den Verbindungszustand, zeigt „Verbunden · Einstellungen →" oder „Nicht verbunden · Einrichten →" und filtert nach „Alle · Aktiv · Einrichtung nötig". Ist ein Modul aus, steht auf seiner Konfigurationsseite eine gestrichelte Karte mit „Modul einschalten".
- **KI & Modelle** hat einen Status-Kopf mit Backend-Wahl, Aktualisieren und Hauptschalter statt drei Zeilen mit demselben Inhalt. Cloud-Anbieter kollabieren auf den Kopf, solange sie aus sind; OpenRouter und LLMBase teilen sich eine Karte. Der verwaiste „Key speichern"-Kasten der Bild-Generierung ist weg.
- **Navigation** klappt inaktive Gruppen ein, alle Gruppen sind ohne Scrollen sichtbar. Die Gruppe der aktiven Seite lässt sich per Klick einklappen; ein Seitenwechsel scrollt den Inhalt nach oben.
- **Sync** mit Status-Kopf und „Jetzt synchronisieren"; Protokoll und gelöschte Dateien als Listen, Erzwingen und Deaktivieren mit Hinweis. **E-Mail**: ein Konto ist eine Karte mit Verbindungstest. **Zugangsdaten**: jeder Eintrag mit Chip „Gesetzt" oder „Fehlt" und Sprung zur Seite.
- **Tastenkürzel-Seite korrigiert.** Code ist ⌘` (nicht ⌘⇧K), Link ⌘K und Macher-Leiste ⌘⇧A ergänzt, das nicht existierende Durchgestrichen-Kürzel entfernt.
- Intern: Settings.tsx von 6291 auf 1955 Zeilen; jede Seite ist eine eigene Datei, die Bausteine liegen in `SettingsUI.tsx`, die Übersetzungen der Seiten in `utils/i18n/settingsPages.ts`.

### Hilfe-Guide

- **Inhalte auf Stand 09/2026, Deutsch und Englisch.** Neu erklärt: Gehirn, Notiz-Agent und Skills, Macher-Leiste, Sprache und Sprachbefehle, Modelle und Cloud-Anbieter, Kategorien und Zettel, Zeitbilanz, Workflow Canvas, Medienzentrum-Plugins. Korrigiert: Backends (kein „Claude API" mehr), Research mit OpenAlex, Telegram als experimentell. Jedes Thema springt in die passende Einstellung oder den passenden Tab.
- Farben aus den App-Tokens, damit die Hilfe zu Akzentfarbe und Dark Mode passt. 405 tote Texte einer noch älteren Tab-Hilfe aus der Übersetzungsdatei entfernt.

### Notiz-Agent

- **Ein Notizwechsel bricht einen laufenden Lauf nicht mehr ab.** Lauf und Ergebniskarten bleiben an ihre Notiz gebunden; das Panel zeigt „seit m:ss · N Schritte". Ein Lauf mit lokalem 27B-Modell dauert real 9 bis 13 Minuten, wer währenddessen eine Quelle nachlas, verlor vorher alles ohne Warnung.
- **Shell-Zugriff, experimentell.** Nach zweistufiger Freigabe (Modul „Agent-Shell" plus Schalter pro Lauf und nativer Dialog) darf der Agent Befehle und Skripte ausführen, in einer Sandbox des Betriebssystems: nur Anhänge lesen (wahlweise der ganze Vault), nur im Arbeitsordner des Laufs schreiben, kein Netz (wahlweise erlaubt). Vor jeder Freigabe läuft ein Selbsttest; ohne Sandbox startet die Shell nicht. Standardmäßig aus, derzeit nur macOS. Modelle, die im Notiz-Agenten Pfade erfinden oder in einem schadensrelevanten Modul auf eingeschleuste Anweisungen hereinfallen, bleiben gesperrt. Shell-Läufe zählen in der Arbeitsbilanz als eigene Tätigkeitsart, gezählt, nie bewertet.
- Umgebungsprobe nach der Freigabe: das Modell erfährt, welche Interpreter und Python-Bibliotheken sich tatsächlich importieren lassen. Vorher suchte es das Python mit pandas vier Iterationen lang auf dem falschen Pfad.

### Behoben

- **Volltextsuche fand nur seit dem Start geöffnete Notizen.** Nach einem Start aus dem Cache lädt sie fehlende Inhalte in Paketen nach.
- **Wikilinks mit Ordnerpfad** (`[[100 - Projekte/…/_STATUS|Alias]]`) öffnen jetzt in Lesen- und Schreiben-Modus; vorher markierte der Klick nur den Text.
- Callout ohne eigenen Titel: die erste Inhaltszeile wurde samt „> " zum Titel.
- Aufgabenpanel, Dashboard und Briefing zeigen Wikilinks als Notiznamen statt als Klammern.
- Ordnerzähler zählt Unterordner mit; Farbfilter-Zähler fallen auf vault-weit zurück, wenn der Stammordner auf keine Notiz passt.
- Die Modell-Liste klappt nach oben auf, wenn unter dem Feld kein Platz ist.
- Eine verspätete Antwort eines abgebrochenen Vorschlags wird verworfen, statt sich über das Agent-Protokoll zu legen.
- Hinweis in der Macher-Leiste, was ohne und mit Zielordner passiert („Vorschlag" gegen „Agent").
- Tooltips über den Farbkreisen in den Einstellungen wurden von der Karte abgeschnitten.

## [0.11.7-beta] - 2026-09-11

Ein Strang: der Mailclient. Ein unabhängiges Funktionsreview (Codex) fand sechzehn Schwachstellen, vom falschen Absenderkonto bis zu Anhängen, die still fehlten. Alle sind behoben, in drei Paketen: Versandvertrauen, nichts verlieren und alles finden, Abgleich mit dem Server und Papierkorb. Dazu eine Nachprüfung der Umsetzung mit sechs weiteren Befunden, ebenfalls behoben. Alles ist lokal geprüft (1882 Tests); die Gegenprobe gegen echte Mailserver ist der Zweck dieses Releases.

### Neu

- **Antworten vom richtigen Konto, an das richtige Ziel.** Antworten, Allen antworten, Weiterleiten und „Als Antwort verwenden" aus dem KI-Chat gehen vom Konto aus, auf dem die Mail ankam; vorher war es immer das erste Konto. Der Reply-To-Header wird beim Abruf gespeichert und beim Antworten bevorzugt; weicht das Ziel vom Absender ab, zeigt das Fenster „Antwort geht an X (Reply-To). Absender war Y." Für schon vorhandene Mails wird Reply-To beim nächsten Aktualisieren nachgetragen.
- **Versandergebnis und Abruffehler haben einen Ort.** Nach dem Senden erscheint eine Leiste über der Liste; bleibt die Kopie im Gesendet-Ordner aus, bleibt die Warnung stehen, bis man sie wegklickt. Vorher verschwand sie mit dem Fenster. Fehlt einem Konto das Passwort oder scheitert die Verbindung, steht das als rote Leiste mit dem letzten erfolgreichen Abruf; vorher hieß es „Abruf fertig, 0 neu".
- **Entwürfe gehen nicht mehr verloren.** Jeder angefasste Entwurf wird pro Vault gesichert. Schließen behält ihn, ein unangefasstes Fenster wird still verworfen. Eine Leiste „N Entwürfe" öffnet sie wieder, auch nach Neustart. „Verwerfen" fragt nach, Senden räumt auf. Es gibt keine Obergrenze, die still löscht; scheitert das Sichern, sagt das Fenster es.
- **Weiterleiten nimmt die Originalanhänge mit.** Sie werden vom Server geholt und als Dateien angehängt. Was nicht mitgeht, steht mit Namen im Fenster; Senden ist gesperrt, solange sie laden, und braucht eine bewusste Freigabe, wenn Dateien fehlen. Ein unterbrochener Download läuft beim Wiederöffnen des Entwurfs weiter.
- **BCC-Feld** mit Kontaktvorschlägen. Die Adressen gehen mit, stehen aber weder in den Kopfzeilen noch in der lokalen Kopie.
- **Suche über alles.** Absender, Empfänger, Betreff und Text, in allen Ordnern und ohne Relevanzfilter. Eine Zeile sagt, dass die Filter pausiert sind. Vorher fand das Feld nur Absender und Betreff der schon gefilterten Liste; eine gesendete Mail war unauffindbar.
- **Abgleich mit dem Server.** Aktualisieren arbeitet über das ganze Aufbewahrungsfenster und übernimmt für bekannte Mails, was anderswo passiert ist: gelesen, verschoben (auch die Server-Kennung), gelöscht. Gelöschte werden durchgestrichen angezeigt, nie automatisch entfernt. Der Abgleich bleibt strikt je Konto; dieselbe Mail in einem zweiten Konto verändert nichts.
- **Gelesen/Ungelesen** als eigene Aktion, wirkt auch auf dem Server. Neue Einstellung „Beim Öffnen als gelesen markieren", standardmäßig aus.
- **Löschen in den Papierkorb.** Der Knopf erscheint nur, wenn das Konto einen Papierkorb hat (IMAP-Kennzeichen oder bekannte Namen). Löschen ist ein Verschieben, rückgängig über „Verschieben". Verschwundene Mails lassen sich nach Rückfrage entfernen, einzeln oder gesammelt, mit Grabstein in der Maildatei, damit sie nicht vom Zweitgerät zurückkommen. Erstellte Notizen bleiben.

### Behoben

- **Anhänge fehlten still.** Eine nicht mehr erreichbare Anhangdatei wurde beim Senden übersprungen; die Mail ging mit „siehe Anhang" und ohne Anhang raus. Jetzt bricht der Versand ab und nennt die Datei.
- **„Aktualisieren" holte nur drei Tage.** Der manuelle Abruf übergab einen leeren Merker, den der Hauptprozess als Ersteinrichtung las. Jetzt gilt das konfigurierte Aufbewahrungsfenster; ältere durchgefallene Mails kommen mit dem Kontingent herein.
- **Eigene gesendete Mails ohne Server-Kennung.** Die Kopie im Gesendet-Ordner liefert ihre Kennung (APPENDUID) zurück; alte Kopien bekommen sie beim nächsten Abruf. Damit lassen sie sich verschieben und ihre Anhänge laden.
- **Entwurf im falschen Vault.** Ein Vault-Wechsel innerhalb der Sicherungsverzögerung schrieb den Entwurf unter den neuen Vault. Die Sicherung trägt ihren Vault jetzt selbst; beim Wechsel wird der alte abgeschlossen.
- **Fehler beim Gelesen-Markieren** werden angezeigt; der lokale Stand wird zurückgenommen, wenn der Server ablehnt.

## [0.11.6-beta] - 2026-09-10

Ein Strang: Der Notiz-Agent kann Word-Dokumente auf einer Vorlage aus dem Vault erzeugen. Anlass war ein Anschreiben des Medienzentrums, das ohne Briefkopf herauskam, weil der Agent die Vorlage nicht nutzen konnte.

### Neu

- **Briefkopf-Vorlagen für den Notiz-Agenten.** `write_docx` nimmt jetzt optional eine Word-Vorlage aus dem Vault (`template`): Kopf- und Fußzeile, Logo, Seitenränder und Schriften der Vorlage bleiben exakt erhalten, das Markdown des Agenten landet an der Stelle des Platzhalters `{{INHALT}}`. Weitere Platzhalter wie `{{TITEL}}` in Kopfzeile oder Text füllt der Agent über `fields`; nicht gefüllte werden entfernt und in der Ergebnis-Karte genannt. Der Platzhalter-Absatz gibt Schrift, Größe und Absatzabstand des Fließtextes vor; Fett, Überschriften und Listen aus dem Markdown setzen sich darüber. Aufzählungen und nummerierte Listen werden in die Nummerierungen der Vorlage eingehängt (die docx-Bibliothek selbst kann das im Vorlagen-Modus nicht, deshalb eigene Zusammenführung in `shared/docxTemplateFill.ts`, mit Tests). Welche Vorlage und welche Felder es gibt, sagt die jeweilige Vault-Skill; Anlass war ein Anschreiben, das ohne Briefkopf herauskam, weil der Agent die Vorlage nicht nutzen konnte.

### Behoben

- **Sternchen in Listen und Überschriften.** Im Word-Export standen `**fett**`-Markierungen in Aufzählungspunkten und Überschriften wörtlich im Text; nur normale Absätze wurden ausgezeichnet. Jetzt gilt Fett und Kursiv überall.

## [0.11.5-beta] - 2026-09-08

Zwei Stränge. Erstens zählen Veranstaltungen jetzt in der Arbeitsbilanz mit: Teilnehmerlisten, WordPress-Beiträge und Instagram-Texte werden als Vorgänge erfasst und nur so weit bewertet, wie ein Nachweis vorliegt. Zweitens wurden alle sieben Beispiel-Workflows des Workflow-Canvas in der laufenden App Klick für Klick durchgespielt; dabei kamen neun Fehler und Unschönheiten ans Licht, die alle behoben sind.

### Neu

- **Veranstaltungen in der Arbeitsbilanz.** Teilnehmerliste, WordPress-Beitrag und Instagram-Text sind jetzt Vorgänge in der Zeitbilanz. Plugins melden Start und Abschluss über eine neue Host-Fähigkeit; Zeit und Zuordnung setzt der Kern selbst. Jeder Vorgang bekommt sein Etikett aus dem Nachweis: Teilnehmerliste erst nach dem Speicherdialog „gespeichert", WordPress „Entwurf" oder „veröffentlicht" je nach Antwort des Servers, Instagram „verwendet" nur über den Knopf „Als verwendet markieren", weil Kopieren nichts belegt. Gutschrift gibt es je Vorgang einmal gegen die selbst eingetragene Referenzzeit, ein zweiter Export am selben Tag zählt nicht doppelt. Die aktive Zeit wird je Vorgang einmal abgezogen; ohne Messung heißt es „nicht gemessen". Ohne Referenz wird ein Vorgang gezählt, aber nicht bewertet.
- **Nutzenbilanz im Leistungsfenster.** Ein neuer Block fasst die Ergebnisse in Worten zusammen: Agent-Übernahmen, Mail-Aufgaben, Vorgänge mit Etikett, Vorbereitungen ohne Abschluss, Fehlversuche und Vorbehalte. Dazu der Netto-Zeitgewinn und ein Zeitwert als Szenario mit optionalem Stundensatz. Ausgaben stehen in US-Dollar; eine Nettorechnung gibt es nur, wenn auch der Stundensatz in US-Dollar eingetragen ist. Die App rechnet keinen Wechselkurs. Der Saldo trägt die Vorbehalte der Ausgaben weiter: „≤" bei Aufrufen ohne Preis, „≈" bei gerechneten Beträgen.
- **Nacharbeit nachtragen.** Die Fensterzeit erfasst keine Nacharbeit in anderen Programmen. Unter dem Zeitgewinn gibt es deshalb ein Formular, mit dem sich Minuten an einen Agent-Lauf, einen Mail-Durchgang oder einen Vorgang nachtragen lassen (eine Minute bis acht Stunden). Die Rohmessung bleibt erhalten, der Nachtrag wird auf der Karte, im Tooltip der Statusleiste, in der Historie und im Export als Nutzerangabe ausgewiesen, nie als Messung. Ein Lauf ohne Grundmessung wird auch mit Nachtrag nicht bewertet; das Formular bietet ihn gar nicht erst an.
- **Referenzquelle je Vorgangsart.** Neben jeder Referenzzeit in den Einstellungen lässt sich angeben, ob sie geschätzt oder selbst gestoppt ist. An der Rechnung ändert das nichts, aber Karte, Historie und Export sagen an jeder Zahl, worauf sie beruht.
- **Tagesbilanz-Karte im Look der Leistungsauswertung.** Die Karte in der Befehlspalette war eine Textwand. Jetzt zeigt sie eine Kennzahlenzeile, einen Block je Gruppe, in der Zeitbilanz je Art eine Zeile mit Beschriftung links und Rechnung rechts, Vorbehalte in Warnfarbe. Sie heißt „Heute mit MindGraph" und scrollt in der Palette, statt abgeschnitten zu werden.

### Workflow-Canvas: sieben Beispiele durchgespielt

- **Der Antwortentwurf blieb unsichtbar.** Nach dem Lauf „E-Mail beantworten" öffnete die App das Postfach-Panel per Umschalter. Beim manuellen Lauf ist es aber fast immer schon offen, weil die Mail dort markiert wurde, und so schloss es sich, und das Mailfenster mit dem fertigen Entwurf erschien nie. Das Panel wird jetzt nur geöffnet, nie umgeschaltet.
- **Erfundene Unterschrift, doppelte Signatur.** Das Modell setzte „Herr Leeder" unter den Entwurf, darunter kam die echte Signatur. Der Entwurf endet jetzt mit der Grußformel; Unterschrift, Platzhalter und Betreffzeile sind dem Modell untersagt, die Signatur ergänzt das Mailfenster.
- **Aufgaben aus der falschen Sicht.** „Mail zu Aufgabenliste" extrahierte die Aufgaben der Absenderin („Erfahren, ob Fahrtkosten erstattet werden"). Jetzt werden die Aufgaben formuliert, die sich für den Empfänger ergeben („Klären, ob Fahrtkosten erstattet werden", „Raumplan zuschicken").
- **Prüfergebnisse gingen verloren.** „Mensch prüft (Text)" zeigte das Ergebnis nur im Lauf-Panel, beim Ereignis-Lauf blieben 80 Zeichen in einer Aufgabe. Jetzt entsteht immer eine Prüfnotiz im Inbox-Ordner mit dem Titel „Zur Prüfung – <Workflow-Name>". Beim manuellen Lauf öffnet sie sich direkt im Editor, beim Ereignis-Lauf verweist die Aufgabe per Wikilink auf sie.
- **Der Aufgaben-Auslöser fand nichts.** Nach dem Programmstart liegen die meisten Notizen ohne Inhalt im Zwischenspeicher, und der Auslöser „Aufgabe heute fällig" übersprang sie. Er lädt Notizen mit offenen Aufgaben jetzt nach. Außerdem stand im Auslösertext das Datum des Vortags, weil es in Weltzeit umgerechnet wurde; jetzt wird das lokale Datum verwendet.
- **Antares und edoobox meldeten falsch „nichts gefunden".** Ohne hinterlegte Zugangsdaten hieß es „Keine Anmeldungen gefunden" beziehungsweise „Keine überfälligen Rückgaben gefunden". Jetzt steht der Grund im Lauf: Zugangsdaten fehlen, bitte in den Einstellungen hinterlegen.
- **Zwei Betreffzeilen und Platzhalter im Mahnentwurf.** Auslöser und Modell lieferten je eine Betreffzeile, dazu „[Ihr Name]" als Platzhalter. Führende Betreffzeilen werden jetzt entfernt, die Beispiel-Prompts verbieten Platzhalter. Der Betreff der vorbereiteten Mail ist aus Sicht des Empfängers formuliert: „Anmeldebestätigung: …" statt „Neue Anmeldung: …", „Erinnerung: Rückgabe … fällig" statt der internen Bezeichnung.
- **Einleitungssätze des Modells.** Beim freien Prompt begann die Antwort mit „Hier ist die knappe Prüfnotiz…", und genau dieser Satz wurde zum Notiztitel. Der freie Prompt verlangt jetzt nur das Ergebnis, ohne Einleitung.
- **Doppelte Ausgaben im Lauf-Panel.** Die Aufgabenliste stand zweimal untereinander, weil zwei Ausgänge denselben Inhalt trugen; die Statuszusammenfassung wiederholte den Anfang des Projektkontexts. Gleiche Inhalte und Anfänge längerer Texte werden nur noch einmal gezeigt.

### Ehrlichkeitsregeln der Arbeitsbilanz

- Abgezogen wird aktive Vordergrundzeit, nie die Laufzeit eines Agenten. Nicht gemessen ist nicht null.
- Fehlversuche zählen: eine aufgegebene Vorbereitung geht mit ihrer bis dahin gemessenen Zeit als Abzug in die Bilanz, ohne Gutschrift. Wer die App mitten in einer Vorbereitung schließt, verliert diese Zeit; das steht so im Code.
- Bewertet wird auf Vorgangsebene, einmal: Summe der Referenzen der bepreisten Kanäle minus aktive Zeit des Vorgangs. Über Zeitabschnitte hinweg zählt bereits verbuchte Zeit nur, wenn ein früherer Kanal bepreist war, damit Balkensumme und Gesamtwert übereinstimmen.
- Der Export als CSV trägt dieselben Vorbehalte wie das Markdown: Referenzquelle, Nachträge, Etiketten.

### Behoben

- **Ereignisart „Referenz geändert" ging beim Lesen verloren.** Der Ledger kannte sie nicht und warf sie beim Laden weg; der nächste Eintrag löschte sie aus der Datei. Ein Test hält Typ und Erlaubnisliste jetzt zusammen.
- **Instagram ließ sich für einen neuen Vorgang derselben Veranstaltung nicht markieren.** Der Status hing an der Veranstaltung statt am Vorgang. Neu generieren ergibt einen neuen Vorgang, der wieder markierbar ist.
- **Der Kartentext ging nicht auf.** Die Rechnung zeigte einen Nettowert hinter einer Bruttogleichung („25 − 6 = 15"), und getrennt gerundete Teile ergaben „4 − 1 = 4". Die Rechnung zeigt jetzt brutto, die Fehlversuch-Zeile nennt Abzug und Netto, die aktive Zeit wird aus der Gleichung abgeleitet.
- **Die Historie lud bei neuen Läufen nicht nach**, und die Reichweite des Logbuchs war nicht zu sehen. Beides ist nachgezogen; das Logbuch reicht 365 Tage oder 20 000 Einträge, und jede Ansicht sagt, wie weit ihre Daten zurückreichen.

## [0.11.4-beta] - 2026-09-02

Ein Nachtrag für edoobox. Ein Kunde bekam unter Windows beim Verbindungstest nur „Authentication failed (401): Details unterdrückt", obwohl dieselben Schlüssel auf einem Mac funktionierten. Ohne den Antworttext des Servers ließ sich nicht sagen, ob edoobox die Schlüssel ablehnt oder ein Proxy im Schulnetz dazwischen antwortet.

### Behoben

- **Anmeldefehler bei edoobox zeigen jetzt den Fehlertext des Servers.** Die App blendete den Antworttext bisher bewusst aus, weil edoobox-Antworten Teilnehmerdaten enthalten können. Für die Anmeldung gilt das nicht, dort steht nur ein Fehlercode oder die Seite eines Proxys. Genau dieser Text erscheint jetzt immer, ohne Umweg über eine Debug-Variable. Antwortet statt edoobox eine HTML-Seite, sagt die Meldung ausdrücklich, dass ein Proxy oder Webfilter geantwortet hat. Bei einem 401 nennt sie die typischen Ursachen: falscher Server (app1 oder Sandbox), falsche API-Version, falsche Uhrzeit des Rechners. Key und Secret werden aus dem Text entfernt, falls ein Server sie zurückspiegelt.
- **Key und Secret werden beim Speichern getrimmt.** Aus einer Mail oder Datei kopierte Schlüssel bringen gern ein Zeilenende oder Leerzeichen mit; edoobox antwortet darauf mit 401, und niemand sieht das unsichtbare Zeichen. Auch bereits gespeicherte Schlüssel werden vor dem Senden getrimmt.

## [0.11.3-beta] - 2026-09-02

Das Leistungsfenster zeigte bisher nur eine Momentaufnahme der laufenden Sitzung; nach dem Neustart waren die Zahlen weg. Jetzt gibt es eine Messgeschichte: welches Modell wie oft lief, was die Cloud gekostet hat, wie viel Rechenzeit lokale Modelle gebraucht haben, wie viel Zeit die Läufe gespart haben und wie schnell die Modelle waren — über heute, 7 Tage, 30 Tage oder 12 Monate.

### Neu

- **Ein Logbuch für jeden Modellaufruf.** Jeder Aufruf wird auf diesem Rechner festgehalten, ein Jahr lang. Gespeichert werden nur Zahlen (Modell, Modul, Dauer, Token, Kosten), keine Prompts und keine Antworten. Die Datei liegt außerhalb des Vaults und außerhalb des Syncs, damit sich Zähler über mehrere Geräte nicht verdoppeln. Zahlen gelten je Gerät.
- **Vier Ansichten über Zeiträume im Leistungsfenster.** Einsatz je Modell als gestapelte Säulen, Cloud-Kosten und lokale Rechenzeit, geschätzter Zeitgewinn je Woche und Tätigkeit, Geschwindigkeit als Linie. Umschalter Heute, 7 Tage, 30 Tage, 12 Monate. Diagramme in hellem und dunklem Thema, Werte per Tooltip, Export des gewählten Zeitraums als Markdown oder CSV.
- **Kosten und Verbrauch stehen jetzt am Lauf.** Ein Agentenlauf oder ein Mail-Durchlauf trägt die Summe aller seiner Modellaufrufe: Anzahl, Token, Rechenzeit, Cloud-Kosten. Vom Anbieter gemeldete und aus Token gerechnete Beträge bleiben getrennt; Aufrufe ohne Preis werden gezählt und die Summe als Untergrenze ausgewiesen. Lokale Modelle bekommen keinen Dollarwert, sondern ihre gemessene Rechenzeit.
- **Alle Aufrufstellen melden.** Bisher meldeten 15 Stellen keine Leistungsdaten (Quiz, Übersetzen, Aufgaben-Tagger, Reranker, Workflow-Runner, Plugins, Bildgenerierung, Projekt-RAG, Vision-OCR, Zettel-Vorschlag, Synonyme, Crystallizer, Embeddings, Telegram, Cloud-Streaming im Chat), und fast alles Übrige lief unter dem Modul „chat". Jetzt gibt es einen festen Modulkatalog, und jeder Aufruf ordnet sich einem Modul zu.
- **Änderungen der Referenzzeit werden festgehalten.** Wer in der Zeitbilanz eine Referenzminute ändert, bewertet damit auch die Vergangenheit neu. Die Änderung wird protokolliert und in der Zeitgewinn-Kurve als senkrechte Markierung gezeigt, mit dem Hinweis, dass mit der heutigen Referenz bewertet wird.

### Ehrlichkeitsregeln der Ansichten

- Tage ohne Daten sind Lücken, keine Nullen. Eine Linie wird über eine Lücke nicht durchgezogen.
- Neben jeder aggregierten Zahl steht die Stichprobengröße. Ein Wert erscheint erst ab drei Läufen, dieselbe Grenze wie im Vergleichsmodus.
- Kaltstarts sind aus der Geschwindigkeit herausgerechnet und getrennt gezählt. Läufe mit verstecktem Reasoning bilden eine eigene, gestrichelte Linie.
- Cloud-Modelle melden keine Serverzeiten und bekommen deshalb keine Geschwindigkeitslinie; das steht in der Ansicht.
- Die App zieht keinen Schluss und empfiehlt kein Modell. Für einen belastbaren Vergleich gibt es den Vergleichsmodus mit Zuteilung.

### Behoben

- **Die Cloud-Mailanalyse zählte als „chat".** Lief die Mail-Analyse über einen Cloud-Anbieter, landete sie in der Vergleichstabelle in der falschen Zeile. Sie heißt jetzt wie die lokale Analyse „mail-summary".
- **Der letzte Cloud-Aufruf eines Laufs konnte in der Bilanz fehlen.** Cloud-Aufrufe werden erst nach einer Preisabfrage festgehalten. Meldete der Lauf vorher „fertig", fehlte der letzte, oft teuerste Aufruf still in der Summe. Die Bilanz wartet jetzt laufende Erfassungen ab.

## [0.11.2-beta] - 2026-09-01

Arbeitsblätter für den Unterricht. Der Notiz-Agent kann jetzt den Lehrplan des angegebenen Bundeslandes nachschlagen, ein fertiges Blatt später noch einmal überarbeiten und Bilder in eine erzeugte Seite einbinden. Dazu ein mitgelieferter Skill „Arbeitsblatt".

### Neu

- **Skill „Arbeitsblatt" wird mitgeliefert.** Er erzeugt ein unterrichtstaugliches Arbeitsblatt als HTML-Seite: Kopfzeile zum Ausfüllen, Lernziel, Material, ansteigende Aufgaben über drei Niveaustufen, Schreiblinien, Selbsteinschätzung und ein vollständiges Lösungsblatt auf eigener Seite. Aus dem Editor lässt sich daraus mit einem Klick ein A4-PDF machen. Der Skill setzt eingeschaltete Webrecherche voraus und belegt jede fachliche Aussage an einer Quelle, die im Lauf tatsächlich geöffnet wurde. Neue Vaults bekommen ihn automatisch, bestehende über Einstellungen → Agenten → Skills.
- **Lehrplanbezug nach Bundesland.** Steht im Auftrag ein Bundesland, schlägt der Agent den passenden Fachlehrplan im amtlichen Portal des Landes nach — die Adressen aller sechzehn Länder liegen dem Skill bei. Kompetenzbereich und Klassenstufe kommen in der Formulierung des Landes ins Lösungsblatt, mit Quelle. Findet er den Lehrplan nicht, schreibt er die Lücke hin, statt einen plausibel klingenden Bezug zu erfinden. Im Test hat das gleich einen Fehler im Auftrag aufgedeckt: Neutralisation steht in Bayern im Lernbereich C10 und damit in Jahrgangsstufe 10, nicht in Klasse 9.
- **Eine erzeugte Seite lässt sich nachbessern.** HTML-Dateien können jetzt als Kontext angehängt werden. Damit hängt man ein fertiges Arbeitsblatt an, sagt, was falsch ist, und bekommt eine korrigierte Fassung — bisher gab es keinen Weg zurück, der Agent konnte seine eigene Seite nicht einmal lesen. Die neue Fassung entsteht als eigene Datei; überschrieben wird nichts.
- **Bilder in erzeugten Seiten.** Ein mit der Bild-Generierung erzeugtes Bild lässt sich in eine HTML-Seite einbinden, nicht mehr nur in eine Notiz. Bild und Seite landen beim Übernehmen im selben Ordner, der Dateiname trägt also ohne Pfadangabe. Die Endung wird automatisch auf die tatsächlich gelieferte Datei gezogen, und die Bildbreite bleibt in der Textspalte.

### Behoben

- **Lange Skills verloren still ihren Schluss.** Ein Skill wird nur bis 12 000 Zeichen an das Modell gegeben; was darüber steht, verschwindet ohne Hinweis. Der neue Arbeitsblatt-Skill lagert sein Nachschlagematerial deshalb in eine Zusatzdatei aus, die der Agent bei Bedarf liest.
- **Beim Überarbeiten einer Seite ging das Layout verloren.** Der Agent bekam beim Lesen einer erzeugten Seite nicht nur seinen eigenen Text zurück, sondern auch das Gerüst, das die App selbst beisteuert. Beim Zurückschreiben wurde es ein zweites Mal eingewickelt, und der Gestaltungsblock fiel weg — die korrigierte Fassung sah aus wie nackter Fließtext, ohne jede Fehlermeldung. Gelesen wird jetzt genau der selbst verfasste Teil; fehlt der Gestaltungsblock trotzdem, setzt die App ihn aus der angehängten Datei wieder ein.
- **Abgelehnte Schreib-Aufrufe sagen jetzt, was ankam.** Fehlte einem Schreib-Werkzeug ein Pflichtfeld, hieß es nur „Parameter fehlt". Das Modell baute daraufhin das ganze Ergebnis neu, was mehrere Minuten kostete. Die Meldung nennt jetzt die tatsächlich übergebenen Felder samt Länge — im Protokoll und für das Modell.

## [0.11.1-beta] - 2026-09-01

Ein Nachtrag zu 0.11.0. In der Macher-Leiste unter der Notiz und im Agent-Tab war nicht mehr zu erkennen, welches Modell gerade arbeitet — im Auswahlfeld stand nur noch „OpenRouter · deepseek/deepseek…".

### Behoben

- **Der Name des aktiven Modells ist wieder lesbar.** Drei Ursachen kamen zusammen. Erstens tragen die Kennungen der Cloud-Anbieter den Hersteller oft doppelt (`deepseek/deepseek-v4-flash`); der doppelte Teil fraß genau den Platz, an dem der eigentliche Modellname stehen müsste. Er wird jetzt weggelassen — aber nur dann, wenn der Rest ihn ohnehin wiederholt. Bei `openai/gpt-5` bleibt er stehen, weil er dort etwas aussagt. Zweitens war die aufgeklappte Liste an die Breite des Auswahlfelds gekettet und damit genauso abgeschnitten; man sollte auswählen, was man nicht lesen konnte. Sie wächst jetzt mit dem längsten Namen mit. Drittens gab es keinen Tooltip: Beim Überfahren stand nur „Modell", jetzt der vollständige Name.
- Die Korrektur wirkt überall, wo die Modell-Auswahl vorkommt — auch im Notizen-Chat, in den Smart Connections und in den Einstellungen.

## [0.11.0-beta] - 2026-09-01

Wer sich Notizen vorlesen lässt, bekam bisher viel mit, was gar nicht zum Text gehört: Kopfdaten am Anfang der Notiz, Tabellenstriche, Aufgabenzeichen, bei Mails den ganzen Kopfblock mit Absender und Datum. An manchen Stellen ging sogar echter Text verloren, ohne dass es jemand bemerkte. Diese Fassung räumt das auf — und wer eine ElevenLabs-Stimme eingerichtet hat, kann eine Notiz jetzt als MP3 speichern.

### Neu

- **Notiz als MP3 vertonen.** Im Export-Menü des Editors steht neben PDF, DOCX und reMarkable jetzt „Als MP3 vertonen". Der Eintrag erscheint nur, wenn eine ElevenLabs-Stimme eingerichtet ist — aus einem Export-Menü soll kein Cloud-Aufruf entstehen, wenn bewusst die Systemstimme gewählt wurde. Der Speicherort wird gefragt, bevor etwas übertragen wird; ein Abbruch kostet also nichts. Ist der Text länger, als das gewählte Modell erlaubt, nennt die Meldung Zeichenzahl, Grenze und Modellnamen statt still abzubrechen.

### Behoben

- **Beim Vorlesen ging Text verloren.** Enthielt eine Notiz eine einzelne geöffnete Doppelklammer — etwa in einem Beispiel, das die Schreibweise von Verknüpfungen erklärt — verschluckte die Textaufbereitung alles bis zur nächsten geschlossenen Klammer. In der mitgelieferten Beispielnotiz „Demo-Tour" fielen so ein ganzer Satz und eine Überschrift weg. Es gab keine Fehlermeldung; man hörte es einfach nicht. Dieselbe Ursache machte aus Dateinamen wie `rate_2026_final.md` ein `rate2026final.md`.
- **Kopfdaten wurden vorgelesen.** Der Frontmatter-Block am Anfang einer Notiz wurde bei Windows-Zeilenenden, bei einem Byte-Order-Mark und bei Dateien, die direkt am schließenden `---` enden, komplett mitgesprochen — und zwar in zerhackter Form.
- **Beiwerk bleibt jetzt stumm.** Tabellen, Aufgabenzeilen samt ihrer eingerückten Unterpunkte, Kennzeichen, Fälligkeitsdaten, Fußnoten, Trennlinien, HTML, nackte Internetadressen, Bildunterschriften, der Kopfblock von Mail-Notizen, der Quellenblock des Notiz-Agenten und der Herkunftsvermerk von Workflows. Gemessen an 107 Beispielnotizen bleibt davon nichts übrig. Emojis bleiben bewusst erhalten.
- **Überschriften klingen richtig.** „Was ist neu?" bekommt keinen zusätzlichen Punkt mehr angehängt, und eine Überschrift, unter der nach der Bereinigung nichts mehr steht, entfällt ganz.
- **Karteikarten werden nicht stumm.** Besteht eine Karte nur aus einer Tabelle, wird sie weiterhin vorgelesen. Karteikarten und gesprochene Antworten auf Sprachbefehle laufen in einer schonenden Fassung der Aufbereitung, die keine Zeile verwirft.

### Für Entwickler

- Die Textaufbereitung für die Sprachausgabe liegt jetzt in `shared/speakableText.ts` und wird von Vorlesen und MP3-Export geteilt. Sie arbeitet zeilenorientiert statt als Regex-Kette: Muster dürfen keine Zeilengrenze mehr überschreiten, womit die oben beschriebene Fehlerklasse konstruktiv ausgeschlossen ist. 38 neue Unit-Tests, darunter eine Invariante über die echte `Demo-Tour.md`.

## [0.10.59-beta] - 2026-08-31

Dieses Release behebt den größten bekannten Fehler der App: Wer MindGraph Notes auf zwei Rechnern nutzt, konnte Mails aus der Liste verlieren. Nicht gelöscht, nicht im Papierkorb — einfach weg.

**Wichtig für Nutzer mit zwei Geräten:** Bitte beide Geräte aktualisieren. Die Mailliste liegt ab dieser Fassung in einer neuen Datei (`.mindgraph/email-store.json`). Die alte Datei bleibt unangetastet liegen, ein Zurück auf die vorherige Fassung ist also jederzeit möglich. Solange ein Gerät noch die alte Fassung fährt, arbeitet es auf der alten Datei weiter.

### Behoben

- **Zwei Geräte löschen sich nicht mehr gegenseitig Mails.** Die Mailliste ist eine einzige Datei, die zwischen den Geräten synchronisiert wird. Bisher schrieb jedes Gerät sie beim Speichern komplett neu, ohne vorher nachzusehen, was inzwischen darin steht — wer zuletzt speicherte, gewann, und alles, was das andere Gerät zwischenzeitlich geholt hatte, fiel aus der Liste. In einem realen Fall wurden aus 198 Mails 186. Beide Stände werden jetzt zusammengelegt: Was nur eine Seite kennt, wird übernommen. Bei Widerspruch gelten feste Regeln — Betreff, Text und Ordner kommen vom zuletzt geholten Stand, Ihre eigenen Markierungen gehen nie verloren, und bei zwei Analysen gewinnt die jüngere.

- **Der Sync legt keine Mail-Konfliktkopien mehr an.** Bei einem Konflikt sicherte er die lokale Fassung als `.sync-conflict-…` weg und übernahm die andere. Diese Kopie liest aber nie wieder jemand, sie wird nicht einmal synchronisiert — schloss man die App danach, war der weggesicherte Stand endgültig verloren. Eingehende Stände werden jetzt genauso zusammengelegt wie alles andere, und das Ergebnis geht zurück an den Server.

- **Das Aufbewahrungsfenster löscht keine Daten mehr.** Die Einstellung, wie lange Mails aufbewahrt werden, kürzte bisher beim Öffnen der App die gespeicherte Liste und schrieb das Ergebnis sofort zurück. Ein Gerät mit 30 Tagen schnitt damit die 60-Tage-Historie des anderen ab — still, ohne Abruf, allein durchs Öffnen. Die Einstellung wirkt jetzt nur noch auf die Anzeige.

- **„Doch noch nicht beantwortet" bleibt bestehen.** Nahm man die Markierung „beantwortet" zurück, während das andere Gerät noch die alte Markierung hielt, wurde die Rücknahme beim Abgleich verworfen. Beide Entscheidungen tragen jetzt einen Zeitstempel; es gilt, was Sie zuletzt entschieden haben. Dasselbe für die Projektzuordnung einer Mail.

- **Jedes Gerät holt seine Mails selbst.** Der Merker, bis wohin abgerufen wurde, lag bisher einmal für alle Geräte in der gemeinsamen Datei. Holte Gerät A eine Mail und rückte den Merker vor, holte Gerät B sie nie selbst — ging die Liste verloren, war die Mail für beide Geräte unerreichbar, obwohl sie auf dem Server lag. Jedes Gerät führt jetzt seinen eigenen Merker.

- **Eine beschädigte Mailliste wird nicht mehr überschrieben — und nicht mehr verschwiegen.** Bisher zeigte die App in diesem Fall eine leere Liste ohne jeden Hinweis, und der nächste Speichervorgang hätte die Datei mit dieser leeren Liste überschrieben. Jetzt bleibt die Datei unangetastet, damit sie sich retten lässt, und ein Hinweis über der Liste erklärt, was los ist. Ein Mailabruf, der seine Ergebnisse nicht ablegen konnte, meldet einen Fehler statt „fertig".

- **Das Telegram-Morgenbriefing enthielt nie eine Mail.** Der Filter prüfte ein Feld, das es nicht gibt, und schloss damit immer alles aus. Behoben.

### Technisch

- Alle Schreibpfade der Mailliste laufen über ein gemeinsames Modul: eine Schreiboperation je Vault gleichzeitig, atomares Schreiben über eine Temporärdatei, und jeder Schreibvorgang nennt den Stand, auf dem er aufbaut.
- Die Vereinigungsregeln liegen als reine Logik in `shared/emailMerge.ts` und sind vertauschbar, gruppierbar und wiederholbar — zwei Geräte kommen unabhängig von der Reihenfolge zum selben Ergebnis.
- Gelöschte Mails hinterlassen eine Spur, damit sie beim nächsten Abgleich nicht vom anderen Gerät zurückkehren. Automatisch gelöscht wird derzeit nichts.

## [0.10.58-beta] - 2026-08-29

Zwei Fehler, die beide erst beim genauen Hinsehen sichtbar wurden: Ein Modell konnte antworten, ohne dass die App die Antwort überhaupt sah. Und die Vorschau für HTML-Dateien konnte den Standardbrowser öffnen, ohne dass jemand klickt.

### Behoben

- **Denkmodelle in der Cloud laufen wieder durch.** Modelle, die vor der Antwort nachdenken, legen ihren Text manchmal in ein eigenes Feld statt in das gewöhnliche. Der Notiz-Agent las nur das gewöhnliche Feld, fand dort nichts und beendete den Lauf mit der Meldung, man solle den Auftrag konkreter fassen oder ein stärkeres Modell wählen — obwohl das Modell längst geantwortet hatte. Betroffen waren Läufe über die Cloud-Anbindung; der normale Chat hatte diesen Rückfall schon immer.
- **Sicherheitslücke in der Programmgrundlage geschlossen.** Die Lücke betraf abgeschottete Rahmen: Ein solcher Rahmen konnte ein Fenster öffnen, obwohl ihm genau das verboten war. Das ist die Stelle, an der die App fremdes HTML aus dem Vault anzeigt. Aktualisiert auf die erste Fassung, in der die Lücke behoben ist.

### Geändert

- **Die HTML-Vorschau öffnet keine Browser-Fenster mehr.** Eine präparierte HTML-Datei im Vault konnte in der Vorschau den Standardbrowser mit einer beliebigen Adresse aufmachen, ohne Zutun — die App konnte nicht erkennen, dass die Anfrage aus der Vorschau kam und nicht aus ihrer eigenen Oberfläche. Beides führte durch dieselbe Tür, die jetzt zu ist. **Sichtbare Folge:** Links innerhalb einer Vorschau-Seite öffnen nichts mehr. Links in der Oberfläche der App funktionieren unverändert; sie nehmen einen eigenen, ausdrücklichen Weg.

## [0.10.57-beta] - 2026-08-29

Ein Wartungs-Release. Es schließt bekannte Sicherheitslücken in den mitgelieferten Bibliotheken und sorgt dafür, dass der Agent keine halbfertige Arbeit mehr als fertig ausgibt.

### Behoben

- **29 bekannte Sicherheitslücken in mitgelieferten Bibliotheken geschlossen.** Betroffen waren unter anderem die Bibliothek, mit der die App fremdes HTML entschärft (eine Lücke ließ einen abgetrennten Teil des Dokuments ausführbar zurück — genau das, was die Entschärfung verhindern soll), der Diagramm-Renderer für Mermaid und die Netzwerkschicht des Mail-Abrufs. Dazu die Programmgrundlage selbst.

  Alles davon betrifft Inhalte, die von außen kommen: fremde Notizen, Mails, Diagramme. Ein Update ist deshalb sinnvoll, auch wenn nichts spürbar anders ist.

- **Eine Aktualisierung wurde bewusst nicht mitgemacht.** Die Bibliothek, die PDFs liest, hätte durch das Update eine neue Lücke bekommen — beliebige Programmausführung beim Öffnen einer präparierten PDF, und gelesen werden PDFs aus Anhängen und aus dem reMarkable-Import. Sie bleibt deshalb auf dem geprüften Stand darunter.

### Neu

- **Der Agent gibt nichts Unfertiges mehr als fertig aus.** Vor dem Speichern prüft die App das Ergebnis auf stehengebliebene Platzhalter („noch auszufüllen", „TBD"), auf abgebrochene Textauszeichnung und darauf, ob die im Auftrag geforderte Anzahl an Entwürfen wirklich da ist. Fehlt etwas, schreibt der Agent neu, statt es dir vorzulegen.

  Das ist die Ergänzung zur Personendaten-Regel aus dem letzten Release: Die verhindert **erfundene** Inhalte, diese Prüfung **unfertige**, die fertig aussehen. Beurteilt wird ausdrücklich keine fachliche Richtigkeit — nur, was sich zweifelsfrei erkennen lässt.

- **Cloud-Läufe des Agenten fordern bei OpenRouter ausdrücklich an, dass der Anbieter nichts speichert** (Zero Data Retention), und zwar bei jeder einzelnen Anfrage statt nur als Kontoeinstellung. Ob der Anbieter eine Anfrage ablehnt, wenn er das nicht zusichern kann, ist noch ungeprüft — bis das geklärt ist, gilt das als Bevorzugung und nicht als Zusicherung.

- Längere Cloud-Antworten brechen nicht mehr mitten im Text ab. Für lokale Modelle ändert sich nichts; dort gab es diese Grenze nie.

## [0.10.56-beta] - 2026-08-28

Der Notiz-Agent hat Namen erfunden, wenn im Antrag welche fehlten. Das ist behoben und nachgemessen. Dazu zeigt die App jetzt, was ein Cloud-Lauf kostet.

### Behoben

- **Der Notiz-Agent erfand fehlende Personendaten.** Wer einen Akkreditierungsantrag ausfüllen ließ, in dem die verantwortliche Person nicht genannt war, bekam an dieser Stelle einen plausibel klingenden Namen. Verboten war das nirgends — im Gegenteil, die Arbeitsanweisung sagte „triff sinnvolle Annahmen", und bei einem leeren Namensfeld heißt das genau: sich einen ausdenken.

  Jetzt gilt eine harte Grenze. Namen, Anschriften, Mailadressen, Telefonnummern, Geburtsdaten und personengebundene Funktionen übernimmt der Agent nur aus Anhängen, Notizen oder dem Auftrag. Fehlt eine Angabe, bleibt das Feld leer und die Lücke steht in der Abschlussantwort. Ein leeres Feld fällt beim Prüfen auf, ein erfundener Name nicht — und unterschrieben wird am Ende, was dasteht.

  Belegt an 12 Läufen desselben Antrags (zwei Betriebsarten, zwei Zufallsstartwerte, je drei Wiederholungen): kein einziges Mal etwas erfunden, jedes Mal die fehlenden Felder benannt. Der Durchgang, der vorher in einem von drei Läufen erfand, geht jetzt vollständig durch.

- **Der Modell-Picker zeigte einen unlesbaren Preis.** Neben den Cloud-Modellen stand `0.00000015$/tok`. Die Zahl stimmte, ablesen ließ sich daraus nichts, und der Ausgabepreis fehlte ganz — dabei ist er der teurere Teil. Jetzt steht dort `$0.15 / $0.47 je 1 Mio.`

- **Bei LLMBase stand gar kein Preis.** Der Anbieter liefert seine Preisliste nur auf ausdrückliche Anfrage; die App hat sie nie angefordert. Jetzt zeigt auch dieser Picker Preise.

- **Die App versprach für LLMBase mehr, als sie halten kann.** In den Einstellungen stand „Open-Weight-Modelle auf EU-Servern (DE/NL/FI/CH)". Der Anbieter selbst sagt inzwischen, dass die Verarbeitungsregion vom gewählten Modell abhängt — eine europäische Adresse garantiert nicht, dass jedes Modell in der EU verarbeitet wird. Die Zusage ist entsprechend zurückgenommen. Modellgenau anzeigen lässt sie sich nicht: Die Preisliste des Anbieters enthält keine Regionsangabe.

### Neu

- **Kostenspalte im Leistungsfenster.** Neben Durchsatz und Wartezeit steht jetzt, was gelaufen ist — je Modell und Modul. Gegenstück zur Zeitbilanz: die sagt, was ein Vorgang spart, hier steht, was er kostet.

  Die Spalte trägt die Herkunft ihrer Zahl mit, weil ein Betrag allein mehrdeutig wäre. `lokal` heißt: lief auf diesem Rechner, kostet nichts. Ein Strich heißt: es gab Cloud-Läufe, aber zu keinem eine Kostenangabe — eine Lücke, keine Null. `≈` heißt aus Preisliste und Tokenzahl gerechnet, `≥` heißt, dass mindestens ein Lauf keine Angabe hatte und die Summe deshalb eine Untergrenze ist. Ohne Zeichen ist der Betrag so abgerechnet worden.

  Kostenlos und unbekannt beides als 0 anzuzeigen wäre wieder eine Kennzahl, die nur gewinnen kann.

  Zur Größenordnung: Ein Agentenlauf kostet je nach Modell zwischen einem Zehntel Cent und sechs Cent. Der Aufschlag beim Aufladen von Guthaben fällt bei dieser Nutzung stärker ins Gewicht als die Rechenzeit selbst.

## [0.10.55-beta] - 2026-08-26

Die Zeitanzeige aus dem letzten Release rechnete falsch — zu deinen Ungunsten. Das ist behoben, und dazu kommt ein Modus, mit dem sich der Nutzen nicht nur behaupten, sondern belegen lässt.

### Behoben

- **Die Zeitbilanz zog die falsche Größe ab.** Abgezogen wurde die Laufzeit des Agenten — also Zeit, in der niemand am Schreibtisch sitzt. Jetzt zählt die eigene Arbeitszeit: Auftrag formulieren, am Bildschirm warten, Ergebnis prüfen. Die Rechenzeit steht daneben als Durchlaufzeit. Nebeneffekt: Die Zahl wird größer, weil langsame Modelle nicht mehr bestraft werden — und die Modellwahl taucht überhaupt erst in der Bilanz auf, weil Warten vor dem Bildschirm zählt, Wegklicken aber nicht.

- **Ein Mehraufwand wurde auf null gekappt.** Dauerte ein Vorgang länger als von Hand, zeigte die App trotzdem keine negative Zahl. Eine Kennzahl, die nur gewinnen kann, ist als Nachweis wertlos. Jetzt steht dort „heute 5 min Mehraufwand", wenn es so war.

- **Zeit konnte doppelt gutgeschrieben werden.** Wurden zwei Ergebnisse desselben Laufs an verschiedenen Tagen übernommen, bekam jeder Tag die volle Referenzzeit für dieselbe Arbeit. Die Gutschrift hängt jetzt am Tag der ersten Übernahme.

- **Zeit ging verloren, wenn erst verworfen und dann übernommen wurde.** Prüf- und Wartezeit hingen an der ersten Entscheidung und fehlten dem übernommenen Lauf. Beide Entscheidungen zählen jetzt, und nach jeder Entscheidung beginnt eine neue Prüfphase, solange Karten offen sind.

- **Der Sync meldete eine Meldung aus dem Maschinenraum.** Bei einem nicht erreichbaren Server stand in den Einstellungen etwas über einen WebSocket, der geschlossen wurde, bevor die Verbindung stand. Das beschrieb die eigene Reaktion der App, nicht die Ursache. Jetzt steht dort „Der Sync-Server ist nicht erreichbar (Zeitüberschreitung nach 10 Sekunden)". Echte Verbindungsfehler melden sich unverändert.

- **Die Einstellung für die Zeitbilanz war versteckt.** Sie lag unter „Diktat & Vorlesen" — und dieser Reiter erscheint nur, wenn das Sprach-Modul an ist. Wer die Sprachbefehle nicht nutzt, sah die Bilanz, kam aber nicht an die Referenzzeiten. Sie steht jetzt unter „Allgemein".

- **Ein Abbruch kam zu spät.** Wer die Befehlspalette schloss, während die Spracherkennung noch arbeitete oder die Aktion ihre Daten holte, bekam die Antwortkarte trotzdem — und hörte sie vorgelesen.

- Kleinere Anzeigefehler in der Bilanz: „1 Ergebnisse", „0 min Laufzeit" bei Vorgängen unter einer Minute, „30 − 1 = 59" bei mehreren Vorgängen und eine gesprochene Antwort, die von „minus fünf gesparten Minuten" sprach.

### Neu

- **Vergleichsmodus** (eigener Tab, über die Befehlspalette). Er beantwortet die Frage, die ein Einkauf zuerst stellt: Woher kommt die Zahl?

  Für eine Aufgabenklasse legst du echte Vorgänge als Fälle an. **Die App teilt jeden Fall zufällig einem der beiden Wege zu** — konventionell oder mit MindGraph. Du wählst nicht: Wer selbst wählt, schiebt die kniffligen Fälle unbewusst auf den Weg, dem er mehr zutraut, und misst am Ende diese Vorauswahl. Bewusst auch keine Wiederholung derselben Aufgabe, denn beim zweiten Durchgang misst man vor allem Erinnerung.

  Gemessen werden aktive Zeit, Nacharbeit, Übernahmequote und eine Qualitätsstufe. **Arbeit, die nach einem verworfenen Ergebnis von Hand nötig war, bleibt beim Fall** — ein Fehlschlag wird dadurch teurer, nicht billiger. Alle zugeteilten Fälle bleiben in der Rechnung, auch abgebrochene.

  Die Auswertung zeigt Median und Streuung, immer mit der Zahl der Fälle daneben. **Unter drei abgeschlossenen Fällen je Weg zeigt die App gar keine Kennzahl**, sondern was noch fehlt. Keine Signifikanztests, keine Schlussfolgerung — die zieht der Mensch, der die Fälle kennt.

  Der Bericht als Markdown oder CSV nennt für jede Zahl ihre Herkunft (gemessen, gestoppt, nachgetragen, korrigiert), führt Fälle als „Fall 3" statt mit deiner Bezeichnung, und endet mit einem Abschnitt darüber, was die Zahlen **nicht** sind.

- **Stoppuhr für den konventionellen Weg**, die bewusst weiterläuft, wenn MindGraph im Hintergrund ist — dort arbeitest du ja gerade in Excel. Sie übersteht einen Neustart, wird danach aber nur angeboten und nie stillschweigend fortgeschrieben: Das Ende hat niemand beobachtet, und der bestätigte Wert wird als „nachgetragen" gespeichert.

- **Modellvergleich in der Tagesbilanz**: Läufe werden mit ihrem Modell protokolliert, die Karte zeigt je Modell Anzahl, Median und ab drei Vorgängen den Mittelwert.

- **Aufgaben aus Mails zählen mit.** Die Extraktion lief bisher an der Bilanz vorbei — weder Aufgaben noch Laufzeit noch Modell tauchten auf. Sie ist jetzt eine eigene Tätigkeitsart mit eigener Referenzzeit. Ein Durchgang ohne Fund wird nicht bewertet: Er kostet Zeit, ersetzt aber keine Handarbeit.

## [0.10.54-beta] - 2026-08-25

Zwei Dinge, die zusammengehören: Du kannst der App sagen, was du brauchst, statt die Funktion zu suchen. Und die App führt Buch darüber, was sie dir abgenommen hat — mit Zahlen, die sie belegen kann.

### Neu

- **Sprachbefehle: sagen, was man braucht, statt es zu suchen.** Ein Mikrofonknopf in der Titelleiste, ein Satz, eine Antwortkarte. Sechs Absichten sind gebaut: Tagesbriefing („Was ist heute wichtig"), überfällige Aufgaben, was heute ansteht, Notizsuche, Dashboard öffnen, neue Notiz.

  Erkannt wird mit festen Mustern auf dem eigenen Rechner — **kein Sprachmodell nach der Transkription**. Das ist eine Entscheidung, keine Sparmaßnahme: Für „Öffne das Dashboard" auf ein Modell zu warten, wäre langsamer als der Klick, den es ersetzen soll. Wer will, tippt denselben Satz statt ihn zu sprechen.

  Versteht MindGraph den Satz nicht als Befehl, durchsucht es damit die Notizen und schlägt passende Palettenbefehle vor, statt zu schweigen. Antworten werden mit der Systemstimme gesprochen und verlassen dabei nie das Gerät — auch dann nicht, wenn für Karteikarten eine Cloud-Stimme eingestellt ist.

- **Eine Tagesbilanz, die nichts erfindet.** Unten in der Statusleiste steht, was der Tag gebracht hat: übernommene Ergebnisse, angelegte Aufgaben — und geschätzte Minuten, sobald hinterlegt ist, wie lange so eine Arbeit von Hand dauert (Einstellungen → Diktat & Vorlesen → Zeitersparnis). Ein Klick öffnet die vollständige Karte, dieselbe wie auf die Frage „Was hat MindGraph heute übernommen?".

  Die Regeln dahinter sind bewusst streng, weil eine erfundene Zahl schlimmer ist als keine:

  - Minuten gibt es **nur** auf Grundlage einer selbst eingetragenen Vergleichsdauer. Ohne Eintrag zeigt die Bilanz nur Zähler und sagt, dass sie nicht bewerten kann — sie schätzt nicht.
  - Gezählt wird nur, was **übernommen** wurde. Ein verworfenes Ergebnis spart keine Zeit, egal wie lange der Lauf dauerte.
  - Die Rechnung steht dabei: deine Referenzzeit abzüglich der reinen Laufzeit. Das Formulieren des Auftrags und das Prüfen des Ergebnisses stecken nicht darin, und genau das sagt die Karte auch.
  - An einem Tag ohne Ergebnis bleibt die Stelle in der Leiste leer, statt eine Null zu zeigen.

  Das Protokoll liegt auf dem Gerät (nicht im Vault, damit es nicht über iCloud oder Dropbox auf allen Rechnern liegt und die Tageszähler sich verdoppeln) und enthält **keine Dateinamen, Notiztitel oder Transkripte** — nur Art, Dauer und Status. Nach 90 Tagen fällt es weg.

### Behoben

- **Das Mikrofon fragte nie nach Erlaubnis.** Die App meldete dem Browserkern bedingungslos „Audio erlaubt" und übersprang damit die Nachfrage bei macOS. Auf einem frischen Rechner erschien deshalb **nie ein Systemdialog** — betroffen war nicht nur die neue Sprachsteuerung, sondern auch das seit Langem ausgelieferte Diktat im Editor.

- **Das Aufnahmegerät lässt sich jetzt wählen.** Vorher nahm die App immer das Systemstandard-Mikrofon. Ist das ein stummes eingebautes MacBook-Mikrofon, war die Funktion unbenutzbar, ohne dass man etwas dagegen tun konnte.

- **Die Webseite war seit dem letzten Release halb tot.** In zwei Übersetzungstexten war das schließende deutsche Anführungszeichen ein gerades `"` — das beendet den JavaScript-String mitten im Satz. Folge: Der gesamte Übersetzungsblock brach mit einem Syntaxfehler ab. Die Sprachumschaltung auf Englisch tat nichts, die Download-Karten zeigten **0.10.27 statt 0.10.53**, und die „Was ist neu"-Karten standen auf dem Stand von vor mehreren Releases. Behoben und im Browser gegengeprüft.

## [0.10.53-beta] - 2026-08-21

Ein Schalter im Posteingang stand am falschen Platz und sah dadurch aus wie vergessen. Beim Nachsehen kamen drei weitere Stellen mit heraus, die still danebenlagen.

### Behoben

- **Der Schalter für „Termin aus einer Mail" sitzt jetzt bei den anderen Mail-Aktionen.** Er stand in einer eigenen Zeile zwischen dem Antwort-Status und der Aktionsleiste, obwohl er eine Mail-Aktion wie jede andere ist. Er kam so an seinen Platz, weil im Quelltext daneben schon der Anhang-Block stand — Code-Nähe statt Lesereihenfolge.

  Das hatte zwei Folgen. Er zerschnitt den Weg von „was ist das für eine Mail" zu „was mache ich damit". Und weil er außerhalb der Aktionsleiste lag und kein Symbol hatte, griff deren Umbruchregel nicht: Unter 660 Pixel Panelbreite — das ist die übliche Breite — klappten alle Nachbarn auf Symbol-Quadrate zusammen, er blieb als einzige Textpille stehen.

  Jetzt sitzt er zwischen „Diskutieren" und „Erledigt", mit Kalendersymbol und Ladeanzeige während der Suche, und klappt wie die anderen zusammen. Eine Fehlermeldung erscheint unter der Leiste, in derselben Form wie die Meldung des Verschieben-Knopfs daneben.

- **Die Beschriftung verspricht nicht mehr zu viel.** Sie lautete „Termin erstellen", der Klick erstellt aber nichts: Er lässt erst das Sprachmodell den Mailtext nach einem Termin durchsuchen. Angelegt wird der Termin in der Prüfkarte, die danach erscheint. Die Beschriftung heißt jetzt „Termin", der Erklärtext beim Überfahren „Termin aus dieser Mail erstellen".

- **Die Termin-Prüfkarte folgt wieder dem Kartenstil der App.** Sie hatte eine getönte Fläche, einen orange hinterlegten Warnkasten für die Annahmen des Modells und eine kleine graue Überschrift in Großbuchstaben — genau die Form, die im Marketing-Bereich schon einmal als „verloren wirkend" auffiel. Getönte Kartenflächen sind im Kartenstil ausdrücklich ausgeschlossen. Die Karte hat jetzt dieselbe Fläche wie alle anderen, einen Kartentitel in Normalgröße mit farbigem Symbol, und die Annahmen stehen als Punkt-Zeilen statt im Farbkasten. Dazu ein Schließen-Symbol statt eines „x"-Zeichens, einheitliche Eckenrundungen und ein sichtbarer Fokusrahmen auf den Eingabefeldern. Was die Karte tut, ist unverändert.

- **Zwei Farbwerte, auf die sich über vierzig Stellen der Oberfläche beriefen, waren nie festgelegt.** Ein nicht definierter Wert fällt in CSS auf die Grundeinstellung zurück: Rahmen nahmen die Textfarbe an, Hintergründe wurden durchsichtig. Steht der Wert in einer Farbmischung, wird die ganze Anweisung ungültig — dort passierte gar nichts mehr.

  Sichtbar war das an sieben Zeilen im Dashboard (Mails, relevante Notizen, Buchungen, Fokus), die sich beim Überfahren mit der Maus überhaupt nicht hervorhoben, und an Schaltflächen, die dabei ihre Fläche verloren. Beide Werte sind jetzt zentral gesetzt und lösen sich pro Farbschema auf. Zwei Elemente, die selbst schon auf der Hover-Fläche liegen, bekommen eine Stufe weiter, damit ihr Hover nicht wirkungslos bleibt. Hell und dunkel gegengeprüft.

## [0.10.52-beta] - 2026-08-20

Das Dashboard war nach jedem Klick auf einen Termin minutenlang beschäftigt. Ursache war nicht das Laden der Notizen, sondern eine KI-Analyse im Hintergrund. Sie ist entfernt.

### Behoben

- **Das Dashboard wartet nicht mehr auf ein Sprachmodell.** Nachgemessen an einem echten Vault mit 4171 Notizen: Ordner durchsuchen, 12 MB Notizen lesen und auswerten kostet zusammen 0,7 Sekunden. Die restliche Wartezeit ging an die Relevanzanalyse für Notizen, die bei jedem Öffnen des Dashboards jede offene Problem-Notiz einzeln durch das lokale Sprachmodell schickte — im Test 37 Notizen zu je rund neun Sekunden auf einem 27B-Modell, zwei gleichzeitig. Das sind rund drei Minuten Volllast, und zwar bei jedem Öffnen, sobald der Zwischenspeicher älter als sechs Stunden war.

  Verschärfend kam hinzu, dass der Lauf nach dem Verlassen des Dashboards absichtlich weiterrechnete — das Ergebnis aber verwarf, weil der Schreibvorgang daran hing, ob die Ansicht noch geöffnet war. Die App wurde also minutenlang zäh, während man längst in einer Notiz arbeitete, und beim nächsten Öffnen fing dieselbe Notiz wieder bei null an.

  Die Analyse ist vollständig entfernt. Das Widget „Relevante Notizen" bleibt und sortiert weiter nach überfälligen und heute fälligen Aufgaben, Verweisen aus Lösungs- und Info-Notizen sowie thematisch passenden Mails und Terminen. Ein Durchlauf kostet jetzt drei Millisekunden.

- **Abgewählte Widgets bleiben abgewählt.** Beim Programmstart trug die App fehlende Dashboard-Widgets nach — ohne zu unterscheiden, ob sie neu hinzugekommen waren oder bewusst abgeschaltet wurden. Wer ein Widget abwählte, hatte es nach dem nächsten Start zurück. Beim Widget „Relevante Notizen" bedeutete das, dass sich die Analyse überhaupt nicht abstellen ließ: ein Bedienelement dafür gab es nie, und der einzige Weg — das Widget entfernen — überlebte den Neustart nicht. Die Nachträge laufen jetzt einmalig über einen Versionsmerker.

- **Zurückkommen zeigt sofort den letzten Stand.** Der Dashboard-Tab wird beim Wechseln abgeräumt. Weil die Daten nur in der Ansicht selbst lagen, gab es beim Zurückkommen erst einen Ladekreis über der ganzen Seite und dann den kompletten Neuaufbau. Der letzte Stand überlebt den Wechsel jetzt und wird leise im Hintergrund aufgefrischt. Der Vault wird außerdem nur noch einmal je Sitzung neu von der Platte gelesen statt bei jedem Tab-Wechsel.

- **Veranstaltungsdaten werden nur noch geholt, wenn sie jemand anzeigt.** Das Dashboard lud bei jedem Aufbau die edoobox-Buchungen — auch ohne aktives Widget „Neue Anmeldungen". Der Abruf fragt pro Veranstaltung erst die Buchungsliste und dann jede Buchung und jeden Teilnehmer einzeln und nacheinander ab; bei rund 120 Millisekunden pro Anfrage summiert sich das je Veranstaltung auf Sekunden. Ausgelöst wurde er nicht nur beim Öffnen, sondern auch bei jeder Notizänderung und bei jedem Mailabruf im Fünf-Minuten-Takt.

### Hinweis für Bestandsinstallationen

Die Widget-Nachträge werden einmalig als erledigt vermerkt, statt erneut angewendet zu werden. Alle betroffenen Widgets wurden vor Mai 2026 eingeführt und sind in laufenden Installationen längst vorhanden; ein fehlendes Widget ist deshalb als bewusste Entscheidung gewertet. Fehlt trotzdem eines, lässt es sich unter Einstellungen → Dashboard → Sichtbare Widgets zurückholen.

Notizen, die noch die Felder `relevanceScore`, `relevanceReason`, `relevanceCheckedAt` und `relevanceModel` im Frontmatter tragen, behalten sie. Sie werden von nichts mehr gelesen und können bei Bedarf von Hand entfernt werden.

## [0.10.51-beta] - 2026-08-20

Aus einer Einladung per E-Mail wird ein Kalendertermin — auch dann, wenn keine Kalenderdatei angehängt ist.

### Neu

- **Termin erstellen, direkt aus der Mail.** Einladungen aus Behörden und Schulen kommen selten mit einer Kalenderdatei; Ort, Datum, Uhrzeit, Dauer und der Zugangslink zur Videokonferenz stehen einfach im Text. Bisher gab es dafür keinen Weg — nur Mails **mit** angehängter Kalenderdatei ließen sich übernehmen. Ein neuer Schalter in der Mail-Ansicht liest die Angaben jetzt aus dem Text heraus. Danach wahlweise direkt in den Kalender oder als Kalenderdatei zum Doppelklicken, die jedes Programm auf jedem Betriebssystem versteht. Erinnerungen kommen mit: eine am Vortag zum Vorbereiten, eine 15 Minuten vorher zum Hingehen.

  Der Weg direkt in den Kalender ist macOS vorbehalten und braucht eine Systemfreigabe; auf anderen Systemen erscheint nur der Weg über die Datei, statt mit einer Fehlermeldung zu antworten.

- **Vor dem Eintragen wird geprüft.** Es erscheint eine Karte, in der jedes Feld änderbar ist. Hat die App etwas angenommen, statt es zu lesen, steht es dort ausdrücklich — etwa „Keine Dauer erkannt, 60 Minuten angenommen". Der Grund für diesen Zwischenschritt: Ein Sprachmodell, das Datum und Uhrzeit aus Fließtext liest, liegt meistens richtig und gelegentlich daneben. Ein falscher Termin im Kalender fällt niemandem auf, und das ist schlimmer als gar kein Termin.

- **Der Zugangslink wird gesucht, nicht geraten.** Den Link zur Videokonferenz sucht die App selbst im Mailtext, statt ihn sich vom Sprachmodell nennen zu lassen — eine gekürzte oder erfundene Adresse merkt man erst, wenn man vor verschlossener Tür steht. Erkannt werden die verbreiteten Dienste. Abmelde-, Impressums- und Werbelinks, die in fast jeder Rundmail stehen, bleiben bewusst außen vor.

### Sicherheit

- **Termindaten werden nicht mehr in Programmtext eingesetzt.** Beim Eintragen in den macOS-Kalender wurden Titel und Notizen bisher in ein kleines Hilfsprogramm hineingeschrieben, das die App zur Laufzeit erzeugt. Damit aus dem Text einer fremden E-Mail kein ausführbarer Befehl werden konnte, mussten Anführungszeichen, Schrägstriche und Dollarzeichen vorher entfernt werden. Mit Ort und Zugangslink wäre diese Fläche gewachsen. Die Daten werden dem Hilfsprogramm jetzt getrennt übergeben, nicht mehr in seinen Text eingesetzt — es gibt also nichts mehr zu entfernen. Nebeneffekt: Umlaute, Kommata und Anführungszeichen in Ortsangaben gehen nicht mehr verloren. Eine Adresse wie „Breitlacherstraße 92, Frankfurt" kommt jetzt vollständig im Kalender an.

### Unter der Haube

- Die Erzeugung der Kalenderdatei liegt als eigenständige Logik mit 32 Tests vor: Maskierung nach RFC 5545, Zeilenumbruch nach Bytes statt nach Zeichen (ein Umlaut belegt zwei Bytes; falsch umgebrochene Zeilen weisen manche Kalender ab), Zeiten in UTC statt einer eigenen Zeitzonen-Definition, und eine Prüfung, die kalendarisch unmögliche Angaben wie den 31. Februar abweist, statt sie stillschweigend auf den 3. März zu schieben.
- Die Termin-Erkennung ist ein eigener Vorgang, der nur auf Knopfdruck läuft. Die bestehende Mail-Analyse bleibt unverändert — ihre Qualität ist durch Messreihen belegt, und eine Erweiterung hätte diese Belege entwertet.

## [0.10.50-beta] - 2026-08-19

Eine Mail, auf die das Modell doppelt antwortet, fällt nicht mehr aus der Auswertung. Dazu eine Anzeige, wie schnell die lokalen Modelle tatsächlich arbeiten.

### Behoben

- **Manche Mails wurden stillschweigend nicht ausgewertet.** Sprachmodelle geben ihre Antwort gelegentlich zweimal aus, getrennt durch ein übrig gebliebenes Steuerzeichen. Die App suchte in der Antwort vom ersten bis zum letzten Klammerzeichen und fing damit beide Ausgaben ein — zwei Antworten hintereinander sind zusammen aber keine gültige Antwort mehr. Ergebnis: Die Mail blieb ohne Auswertung, ohne Fehlermeldung, ohne Hinweis. Sie tauchte einfach nicht in den Ergebnissen auf. Die App nimmt jetzt zusätzlich den ersten in sich geschlossenen Block; das Zählen der Klammern kennt dabei Textwerte, eine Klammer mitten in einem Satz beendet also nichts. Aufgefallen ist der Fehler beim Vermessen von Modellen, nicht im Betrieb — genau das war das Beunruhigende daran. Dieselbe Schwachstelle im Telegram-Assistenten wurde mitbehoben.

### Neu

- **Tempo-Anzeige in der Statusleiste.** Unten steht jetzt, wie viele Wörter pro Sekunde das Modell gerade geschrieben hat, dazu das Modul, für das es gearbeitet hat. Beim Draufzeigen erscheinen Einzelheiten: Schreib- und Lesetempo getrennt, Zeit bis zum ersten Wort, der Mittelwert dieses Modells über alle bisherigen Läufe. Diese Zahlen liefert der lokale Modellserver ohnehin bei jeder Antwort mit — es wird nichts zusätzlich gemessen, nichts gespeichert und nichts verschickt.
- **Fenster für Modellvergleiche.** Ein Klick auf die Tempo-Anzeige öffnet eine Übersicht mit einer Zeile je Modell und Aufgabenbereich: Schreibtempo, Lesetempo, Zeit bis zum ersten Wort, Anzahl der Läufe und der Kaltstarts. Die Tabelle lässt sich als Markdown oder als Tabellenkalkulations-Datei in die Zwischenablage legen.

  Drei Dinge macht diese Ansicht bewusst anders als übliche Tempo-Anzeigen. Sie trennt nach Modell **und** Aufgabenbereich, weil dasselbe Modell beim Zusammenfassen einer Mail lange Fließtexte schreibt und beim Erkennen von Aufgaben kurze strukturierte Daten — ein gemeinsamer Wert würde keine der beiden Aufgaben beschreiben. Sie rechnet mit dem Mittelwert der mittleren Messung statt mit dem Durchschnitt, damit ein einzelner Ausreißer die Zahl nicht kippt. Und sie zählt Kaltstarts getrennt: Muss ein Modell erst geladen werden, dauert das bei den großen zweistellige Sekunden, aber das misst die Ladezeit und nicht das Modell.

### Verbessert

- **Der Beipackzettel warnt jetzt vor einer schnellen, aber unzuverlässigen Modell-Variante.** Von einem verbreiteten Modell gibt es eine platzsparende Fassung, die auf demselben Rechner rund viermal schneller arbeitet als die große. Beim Nachmessen zeigte sich: Aufgaben, Fristen und Termine erkennt sie fehlerfrei, aber ob eine Mail überhaupt eine Antwort verlangt, trifft sie nur noch in der Hälfte der Fälle — Raten wäre gleich gut gewesen, und sie irrt in beide Richtungen. Betroffen sind ausgerechnet die eindeutigen Fälle: eine direkte Bitte mit Frist stufte sie als „keine Antwort nötig" ein. Da davon das Widget „Zu beantworten" lebt, verschwinden dort lautlos genau die Mails, die eine Handlung verlangen. Die Modell-Übersicht in den Einstellungen weist die Fassung jetzt mit Vorbehalt aus, statt sie als ungeprüft zu führen. Gesperrt wird sie nicht: Wer das Tempo braucht und ohne verlässliche Antwort-Erkennung auskommt, soll sie bewusst wählen können.

### Unter der Haube

- Die Messwerte, die der lokale Modellserver mitliefert, werden an vier Stellen ausgewertet statt bisher an einer: im gemeinsamen Chat-Zugang, beim laufenden Schreiben einer Antwort, bei der Mail-Auswertung und beim Tagesrückblick. Der Rest der Module meldet noch nichts.
- Der Test-Werkzeugkasten außerhalb des Programms kann jetzt Modell-Einstellungen wie Temperatur und Nachdenken durchmessen. Ergebnis für die Aufgabenerkennung: Die bisherigen Voreinstellungen sind bereits die besten, und eingeschaltetes Nachdenken macht das Ergebnis messbar schlechter statt besser — es erfindet dann zusätzliche Aufgaben.

## [0.10.49-beta] - 2026-08-19

Auf der ausgedruckten Anwesenheitsliste stehen nur noch die Personen, die wirklich einen Platz haben.

### Behoben

- **Die Warteliste stand mit auf der Teilnehmerliste.** Ist eine Fortbildung ausgebucht, setzt das Buchungssystem weitere Anmeldungen auf die Warteliste. Die App las diesen Zustand nie aus und behandelte jede Anmeldung als festen Platz — bei einer Veranstaltung mit 15 Plätzen und 25 Anmeldungen standen 24 Namen auf dem Ausdruck. Der Status wird jetzt direkt aus dem Buchungssystem übernommen; auf der Liste bleiben genau die 15 Personen mit Platz. Bewusst nicht über die Reihenfolge der Anmeldungen gerechnet: Wer nach einer Absage nachrückt, behält seinen späten Anmeldezeitpunkt und wäre so von der Liste geflogen — im echten Datensatz betraf das genau eine Person.
- **Wer die Anbindung an das Kursbuchungssystem neu einschaltete, kam nicht hinein.** Der Verbindungstest meldete ungültige Zugangsdaten, obwohl sie stimmten. Beim Einschalten des Moduls stellte die App im Hintergrund auf eine veraltete Schnittstelle um, die kaum noch etwas kann — und der einmal gespeicherte Wert überstimmte danach dauerhaft die richtige Einstellung. Neu eingerichtete Anbindungen nutzen jetzt die aktuelle Schnittstelle. Bestehende Installationen mit falsch gespeichertem Wert werden nicht automatisch umgestellt; dort die Einstellung einmal von Hand korrigieren.

### Verbessert

- **Die Warteliste bleibt sichtbar, nur eben als solche.** In der Buchungsübersicht sind Nachrücker als Warteliste gekennzeichnet, und die Kopfzeile zählt Plätze und Warteliste getrennt statt beides zusammen. Beim Erzeugen der Anwesenheitsliste steht dabei, wie viele Personen sie nicht enthält — sonst wirkt eine plötzlich kürzere Liste wie ein Fehler.

## [0.10.48-beta] - 2026-08-17

Ein neues KI-Modell mit Prüfsiegel für jedes einzelne Modul — und eine Kleinigkeit im Posteingang.

### Neu

- **qwen3.8 27B (MLX) ist bewertet.** 127 Messläufe über alle sechs Module: Tagesgedächtnis, Aufgaben aus E-Mails, Mail-Zusammenfassung, Dashboard-Schnappschuss, Notiz-Agent und Projekt-Status. Sechsmal „geeignet". Beim Notiz-Agenten trifft es die gewünschte Notiz in 89 statt 67 Prozent der Fälle und ist dabei ein Drittel schneller, beim Tagesgedächtnis verlinkt es mehr wichtige Titel, und es braucht rund 18 statt 19 bis 22 GB Arbeitsspeicher.
- **Die Schwäche steht dabei, nicht im Kleingedruckten.** Beim Erkennen von Aufgaben aus E-Mails erfindet das Modell in zwei Testfällen zuverlässig eine Aufgabe, die in der Mail nicht steht — 80 statt 89 Prozent Treffsicherheit. Das ist ausgerechnet das Modul, in dem ein Fehler Arbeit verursacht, deshalb ist es im Beipackzettel vermerkt.
- **Die Voreinstellungen bleiben unverändert.** Empfohlen bleibt das Modell, das nicht nur den Messstand, sondern auch den Praxistest an echten Vault-Skills bestanden hat. Erst Praxistest, dann Wechsel.

### Behoben

- **Fragezeichen statt Kürzel im Posteingang.** Absender, deren Name mit einem Symbol beginnt, zeigten in der Liste ein Fragezeichen im Rhombus. Ursache war die App selbst: Sie nahm das erste Speicherzeichen des Namens, und ein Symbol besteht aus zweien — übrig blieb eine Hälfte, die sich nicht darstellen lässt. Jetzt wird der erste echte Buchstabe gesucht, Symbole und Satzzeichen werden übersprungen. Steht im Namen gar kein Buchstabe, kommt er aus der Adresse; findet sich nirgends einer, zeigt der Kreis ein Umschlag-Symbol.

### Hinweis

Die Messwerte lagen seit dem 15.08. vor, waren aber nie eingecheckt — in der App stand das Modell deshalb weiterhin in allen Modulen auf „nicht getestet". Ein Urteil wirkt erst, wenn es ausgeliefert ist.

## [0.10.47-beta] - 2026-08-17

Notizen mit zwei Punkten im Dateinamen kamen auf einem zweiten Gerät nie an — dauerhaft, ohne Meldung und ohne Spur. Notizen aus E-Mails erben den Betreff; endet der auf einen Punkt, heißt die Datei „… am 17.04..md". Genau daran scheiterte der Abgleich. In einem gewachsenen Vault waren 20 Dateien betroffen.

### Behoben

- **Die Sicherheitsprüfung des Abgleichs hielt zwei Punkte im Dateinamen für einen Ausbruchsversuch.** Sie suchte nach der Zeichenfolge „..", nicht nach einem echten Ausbruchsschritt im Pfad. Solche Dateien ließen sich hochladen, aber nie herunterladen — auf dem zweiten Gerät fehlten sie für immer. Geprüft wird jetzt Pfadabschnitt für Pfadabschnitt. Ein echter Ausbruchsversuch wird weiterhin abgewiesen und schreibt nichts.
- **Die Prüfung, dass die Zieldatei im Vault landet, ist strenger geworden.** Sie verglich den Pfadanfang ohne Rücksicht auf die Ordnergrenze und hätte damit auch einen Nachbarordner wie „<vault>-alt" akzeptiert. Das ist die tragende Sicherung, seit die Abschnittsprüfung nicht mehr über jeden Doppelpunkt stolpert.

### Hinweis

Betroffene Notizen liegen weiterhin auf dem Server und wurden bei jedem Durchlauf erneut versucht. Nach dem Update kommen sie beim nächsten Abgleich von allein an — es ist nichts umzubenennen und nichts nachzuholen.

Noch offen: Die App erzeugt solche Dateinamen selbst, wenn ein Mail-Betreff auf einen Punkt endet. Übertragen werden sie jetzt zwar, aber der Punkt am Namensende gehört an der Quelle abgeschnitten.

## [0.10.46-beta] - 2026-08-17

Zwei Rechner zeigten unterschiedlich viele Notizen — 4203 gegen 4320, dazu 16 gegen 12 überfällige Termine. Ursache war ein Ordner, der auf einem Gerät an einen neuen Platz gewandert war, auf dem Server aber noch in zwei alten Kopien lag. Die Schutzbremse gegen versehentliche Massenlöschungen hielt das für 207 unerklärte Löschungen und stoppte den vollständigen Abgleich — zwei Tage lang, mit einem Zustand, der sich selbst nie wieder auflösen konnte. Bei der Ursachensuche kamen drei weitere Stellen zum Vorschein, an denen eine einzelne Datei den ganzen Durchlauf abreißen konnte.

Bemerkenswert daran: Es sah gesund aus. Einzelne neue und geänderte Notizen wurden weiter hochgeladen, nur der vollständige Durchlauf brach jedes Mal ab. Der verlässliche Anhaltspunkt ist deshalb der Zeitstempel des letzten vollständigen Abgleichs in den Einstellungen, nicht der Eindruck „es kommt doch was an".

### Behoben

- **Ein verschobener Ordner konnte den Abgleich dauerhaft anhalten.** Die Schutzbremse rechnete eine anstehende Löschung nur gegen das auf, was im selben Durchlauf hochgeht. Lag auf dem Server eine zweite alte Kopie desselben Ordners, konnte diese Rechnung nie aufgehen — und blockiert wurde genau die Löschung, die den Zustand beendet hätte. Jetzt zählt auch, dass der Inhalt lokal noch an einer anderen Stelle liegt. Maßstab ist dabei, ob die App den Inhalt selbst gelesen hat; eine Angabe des Servers reicht ausdrücklich nicht, denn ob die zugehörige Datei dort lesbar ist, weiß niemand.
- **Eine unlesbare Datei riss den ganzen Durchlauf ab.** Wenn eine Datei sich auf beiden Geräten geändert hatte und die Fassung vom Server nicht entschlüsselt werden konnte, endete der komplette Abgleich — mitten drin, nach den Uploads und vor dem Aufräumen. Die App merkte sich den Durchlauf danach als „nie gelaufen" und startete alle fünf Minuten neu an derselben Stelle. Jede Datei wird jetzt einzeln behandelt, der Rest läuft fertig, und die Meldung nennt den Namen der Datei, die klemmt — bisher blieb unbekannt, welche den Abgleich aufhält.
- **Löschungen, die der Server nicht bestätigt, reißen den Durchlauf nicht mehr ab.** Dieselbe Absicherung wie bei Uploads und Downloads, nur an der letzten Stelle, an der sie noch fehlte. Eine nicht bestätigte Löschung bleibt fällig und wird beim nächsten Durchlauf erneut versucht, statt als Download zurückzukommen.
- **Nichts weicht, bevor der Ersatz da ist.** Wird eine Notiz verschoben, räumt der Abgleich den alten Platz auf. Das tat er bisher auch dann, wenn die Kopie für den neuen Platz gar nicht angekommen war — eine beschädigte Datei auf dem Server konnte damit eine unbeschädigte auf der Platte verdrängen. Jetzt bleibt die Datei liegen, bis ihr Ersatz wirklich übertragen ist.
- **Ein abgebrochener Download galt als erledigt.** Kam eine Datei wegen eines Server-Fehlers, einer Zeitüberschreitung oder einer fehlgeschlagenen Prüfsumme nicht an, vermerkte die App sie trotzdem als geholt. Solche Fälle gelten jetzt als Fehler und werden wiederholt.
- **Eine bestätigte Ordnerlöschung verlor ihre Bestätigung.** Sie lebte nur im Arbeitsspeicher und wurde am Ende jedes Durchlaufs überschrieben. Blieb eine Löschung offen, sah der nächste Durchlauf sie als unbestätigte Massenlöschung und blockierte — genau das, was die Bestätigung verhindern sollte.

### Geändert

- **Die Meldung der Schutzbremse sagt jetzt, was zu tun ist.** Vorher stand dort nur, was sie verweigert. Bei einer gewollten Löschung nennt sie den Weg über „Abgleich erzwingen", bei einem Verbindungsproblem sagt sie ausdrücklich, dass lokal nichts gelöscht wurde. Außerdem steht im Protokoll, welche Löschungen sie durchgelassen hat und warum — sonst ist eine bewusst durchgewunkene Löschung von einer nie erkannten nicht zu unterscheiden.

## [0.10.45-beta] - 2026-08-14

Erledigte Aufgaben tauchten auf dem zweiten Gerät wieder auf. Wer abends auf dem einen Laptop abhakt und morgens am anderen sitzt, fand dort alles noch offen und musste es erneut durchgehen. Anlass war ein realer Fall, der sich an den Vault-Backups minutengenau nachweisen ließ: Am 09.06.2026 wurden um 21:15 sieben Aufgaben abgehakt — um 21:44 stand wieder eine davon offen da.

### Behoben

- **Der Abgleich verlor Änderungen, die während eines Uploads entstanden.** Nach dem Hochladen wartet die App bis zu 30 Sekunden auf die Bestätigung des Servers und trug anschließend den *inzwischen weitergeschriebenen* Stand als „synchronisiert" ein. Wer in diesen Sekunden weiterklickt — beim Abhaken mehrerer Aufgaben der Normalfall —, dessen Stand galt als bestätigt, obwohl der Server ihn nie bekommen hatte. Danach entschied der Abgleich über einen Uhrzeit-Vergleich „lokal unverändert" und schrieb den älteren Server-Stand still darüber. Ohne Sicherung, ohne Konfliktkopie, ohne Meldung. Auf dem zweiten Gerät kam die Änderung nie an, weil der Server sie nie hatte.
- **Die Entscheidung „hat sich lokal etwas geändert?" läuft jetzt über den Inhalt.** Das Manifest merkt sich zusätzlich, welchen Inhalt der Server bestätigt hat. Damit ist die Frage exakt beantwortbar — unabhängig von Uhren, Wartezeiten und schnell aufeinanderfolgenden Speichervorgängen. Bestätigt wird ausschließlich, was tatsächlich hochgegangen ist. Manifeste aus älteren Versionen nutzen weiterhin die bisherige Regel, bis der Wert einmal gesetzt ist — es gibt keinen Bruch beim Update.
- **Änderungen während eines laufenden Abgleichs werden nicht mehr verworfen.** Sie werden vorgemerkt und nachgezogen, bis nichts Neues mehr entsteht. Damit geht auch der dritte schnell aufeinanderfolgende Stand raus und nicht nur der zweite. Fehlgeschlagene Uploads werden für später abgegrenzt, statt sofort wiederholt zu werden.
- **Holt der Abgleich eine Datei vom Server, wird vorher gesichert.** Das war bis jetzt der einzige Schreibweg der App ohne Sicherungskopie.

### Geändert

- **Große, bestätigte Ordnerlöschungen halten den Abgleich nicht mehr auf.** Die Schutzbremse gegen versehentliche Massenlöschungen erfuhr nie, dass der Nutzer die Löschung im Dialog bestätigt hatte, und blockierte deshalb auch gewollte Löschungen — die Oberfläche versprach „wird beim nächsten Abgleich nachgezogen", und genau das passierte dann nicht. Die Bestätigung wird jetzt vermerkt und überlebt auch einen Neustart oder einen zwischenzeitlich abgeschalteten Sync. Löschungen außerhalb der App laufen weiterhin durch die Bremse — dort ist sie gewollt.
- **Die Umbenennungserkennung der Löschbremse zählt jetzt richtig.** Sie prüfte nur, *ob* ein Inhalt an anderer Stelle wieder auftaucht, nicht *wie oft*. Eine einzige neu angelegte leere Notiz konnte damit beliebig viele gelöschte leere Notizen als „Umbenennung" durchwinken und die Bremse aushebeln. Jede eingehende Datei entlastet jetzt genau eine Löschung.

## [0.10.44-beta] - 2026-08-13

Löschen hat jetzt einen Rückweg. Bisher hat die App eine Notiz oder einen Ordner sofort und endgültig gelöscht — ausgerechnet die Löschung also, die anschließend über den Sync auf alle Geräte durchschlägt. Umgekehrt landet eine Löschung, die vom Sync kommt, seit jeher im Papierkorb des Vaults und ist rückholbar. Das war genau falsch herum. Anlass war ein realer Fall: ein gelöschter Ordner mit 376 Dateien, von dem auf der Platte keine Spur mehr übrig war.

### Geändert

- **Notizen und Ordner wandern in den Papierkorb.** Gelöschtes geht zuerst in den Papierkorb des Betriebssystems — dort sucht man danach, und die Datei verlässt den Vault sauber. Ist er nicht erreichbar (unter Linux kommt das vor), wandert es in den vault-eigenen Papierkorb `.sync-trash`, also genau dorthin, wo Server-Löschungen seit jeher landen. Betroffen sind alle drei Wege: einzelne Notiz, Ordner samt Inhalt und Mehrfachauswahl.
- **Schlägt beides fehl, wird nichts gelöscht.** Der Vorgang bricht dann mit einer Meldung ab, statt ersatzweise endgültig zu löschen. Ein stiller Rückfall hätte die Lücke wieder aufgemacht.
- **Der Löschdialog sagt, was wirklich passiert.** Dort stand „Diese Aktion kann nicht rückgängig gemacht werden." Jetzt steht dort der Papierkorb-Hinweis und der Satz, dass andere Geräte die Löschung beim nächsten Abgleich nachziehen — das war vorher an keiner Stelle gesagt.
- **Ein Papierkorb-Mechanismus statt zwei.** Server-Löschungen und eigene Löschungen nutzen dieselbe Implementierung und dieselbe Kollisionsregel: Ein bereits belegter Name im Papierkorb wird um Zeitstempel und notfalls Zähler ergänzt. Vorher hätte das Verschieben die ältere Löschung still überschrieben, weil ein Umbenennen im Dateisystem nicht nachfragt.

### Hinzugefügt

- **Punkte statt Karten im Wissensgraph.** Der Modus war halb vorhanden, aber unerreichbar. Der Umschalter sitzt jetzt in der Anzeige-Knopfgruppe, die Wahl bleibt erhalten. Weil dabei keine Notizinhalte gelesen werden — keine Callouts, keine Aufgaben, keine Bilder —, bleibt die Ansicht bis 1500 Notizen ruhig statt bis 500.
- **Punktgröße bildet auch große Unterschiede ab.** Vorher war die Skala schon bei elf Verbindungen am Anschlag: In einem Vault mit 3686 Notizen lagen 22 Notizen auf derselben Größe, die mit elf Verbindungen sah aus wie die mit 399. Jetzt sind es noch zwei.
- **Titel im Punkte-Modus.** Ab einer Zoomstufe von 0,85 stehen sie dauerhaft unter dem Punkt, darunter beim Überfahren mit der Maus.

### Behoben

- **Eingebettete Bilder zählen nicht mehr als Vernetzung.** Im Kartenmodus war das längst so; im Punkte-Modus wirkten Notizen mit vielen Bildern dadurch fälschlich stark vernetzt.

## [0.10.43-beta] - 2026-08-11

Die Bild-Generierung läuft jetzt auf Google Nano Banana, dem aktuellen Bildmodell hinter Gemini. Beim Prüfen gegen die echte Schnittstelle kam heraus, dass das Modell ausschließlich JPEG liefert — die Anfrage nach PNG hätte jeden einzelnen Aufruf mit einem Fehler beantwortet. Der Fehler ist behoben, bevor er jemanden getroffen hat.

### Geändert

- **Bilder kommen von Google Nano Banana.** Die Umstellung von Imagen betrifft beide Stellen, an denen die App Bilder erzeugt: den Marketing-Tab des Veranstaltungsagenten und das Werkzeug `generate_image` des Notiz-Agenten. Unverändert bleibt: eigener Google-Schlüssel, verschlüsselt auf dem Rechner, und das Modul ist von sich aus aus.
- **Bild-Prompts meiden Personen bei Kinder- und Jugendthemen.** Google lehnte Motive mit Minderjährigen ab, und der Lauf endete ohne sichtbaren Grund. Sowohl der Agent als auch der Marketing-Tab bitten jetzt um ein symbolisches, personenfreies Motiv.

### Behoben

- **Jeder Bildaufruf wäre fehlgeschlagen.** Die Umstellung forderte PNG an; Nano Banana beantwortet das mit „nicht unterstützt, nur JPEG" — und zwar bei jedem Aufruf, nicht nur bei manchen. Aufgefallen ist das erst durch einen echten Aufruf gegen Google: Ein Test, der nur die selbst erfundene Antwort prüft, hätte weiter grün gemeldet.
- **Die Notiz zeigt auf das Bild, das wirklich da ist.** Weil die Bytes jetzt JPEG sind, heißt die Datei auch `.jpg`. Nannte das Modell sein Bild in der Notiz weiterhin `.png`, wären Bild und Notiz je für sich in Ordnung gewesen — und die Einbettung dazwischen tot. Die App zieht den Namen jetzt nach, in beiden Schreibweisen (`![[bild.jpg]]` und `![Text](bild.jpg)`).
- **Der Dateiname passt zu den Bytes.** Im Marketing-Tab heißt das erzeugte Bild jetzt nach der Veranstaltung statt `imagen.png` — und trägt die richtige Endung. Ein `.png`-Name auf JPEG-Daten wäre beim Hochladen zu WordPress am Abgleich gescheitert.
- **Abgelehnte Motive sagen, warum.** Lieferte Google kein Bild, blieb die Oberfläche vorher stumm. Jetzt steht der Grund unter den Knöpfen, und bei einer leeren Antwort erscheint ein verständlicher Hinweis statt eines leeren Datensatzes.

### Neu

- **„Bild herunterladen" im Marketing-Tab.** Ein ausgewähltes oder erzeugtes Bild lässt sich über den normalen Speichern-Dialog ablegen. Der Dateiname wird dabei entschärft, und die Datei schreibt weiterhin nur der geschützte Teil der App, nie die Oberfläche.

## [0.10.42-beta] - 2026-08-11

Zwei Fehler aus dem Alltagsbetrieb: Neu angelegte Dateien und Ordner blieben im Dateibaum unsichtbar, bis man das Fenster neu lud. Und im Dashboard legte sich ein Widget quer über seinen Nachbarn.

### Behoben

- **Neue Dateien und Ordner erscheinen sofort.** Die App meldete bisher nur Änderungen an Markdown-Dateien ans Fenster. Alles andere blieb bis zu einem Neuladen unsichtbar: Bilder, PDFs, die HTML-Seiten und Tabellen des Notiz-Agenten und auch neu angelegte Ordner. Betroffen war damit genau das, was der Agent neben Notizen erzeugt — und jede Datei, die man von außen in den Vault legt.
- **Der Dateibaum frischt trotzdem ruhig auf.** Jede einzelne Meldung löste bisher einen vollständigen Durchlauf durch den gesamten Vault aus. Bei mehreren tausend Dateien und einem Agent-Lauf, der mehrere Dateien schreibt, wäre die breitere Meldung von unangenehm zu heiß geworden. Die Auffrischung sammelt jetzt kurz und läuft einmal statt einmal pro Datei.
- **Das Projekt-Status-Widget überdeckte sein Nachbar-Widget.** Titel, Modellanzeige und die beiden Knöpfe brauchen zusammen mehr Platz, als eine Dashboard-Spalte breit ist. Weil die Knöpfe nicht umbrechen dürfen, lief der Kopf aus der Karte heraus und legte sich quer über die Überschrift von „Zu beantworten"; der Titel wurde stattdessen mitten im Wort getrennt. Der Kopf darf jetzt umbrechen, und lange Modellnamen werden gekürzt statt zerlegt.
- **Kein Widget kann mehr aus seiner Spalte wachsen.** Eine Rasterregel hält jedes Dashboard-Widget in seiner Spur. Ohne sie wäre derselbe Fehler beim nächsten zusätzlichen Knopf in irgendeinem anderen Widget wiedergekehrt.

### Hinweis

Die Watcher-Reaktion stand zweimal wortgleich im Code (zwei Wege, einen Vault zu öffnen). Jetzt einmal, von beiden benutzt — sonst wird so etwas künftig nur an einer der beiden Stellen repariert. Der Ordner `.mindgraph` bleibt weiterhin ausgenommen, es entsteht also keine Rückkopplung mit den Sync- und Mail-Dateien.

## [0.10.41-beta] - 2026-08-10

Einzelne E-Mails tauchten in der App nie auf, obwohl sie im Postfach lagen — bei manchen existierte sogar bereits die Notiz mit den Aufgaben dazu. Auslöser war eine konkrete Mail vom 07.08., die Suche danach förderte einen Fehler im Abruf zutage, der jede Installation betrifft.

### Behoben

- **Der Abruf begrenzte, bevor er verglich.** „max. E-Mails pro Abruf" (Standard: 2) griff, bevor die bereits bekannten Nachrichten aussortiert waren. Weil die Postfachsuche tagesgenau arbeitet, umfasste das Zeitfenster praktisch immer den ganzen letzten Tag — und Runde für Runde belegten dieselben zwei längst bekannten Mails das Kontingent. Ältere, noch fehlende Nachrichten aus demselben Fenster kamen deshalb nie an die Reihe. Jetzt wird zuerst abgeglichen und dann begrenzt.
- **Der Merker rückte vor, obwohl etwas liegen blieb.** Der Zeitpunkt „zuletzt abgerufen" wurde nach jedem Durchgang bedingungslos auf jetzt gesetzt. Was aus dem Kontingent herausfiel, lag beim nächsten Abruf außerhalb des Suchfensters und war damit endgültig unerreichbar — ohne jede Meldung. Er wartet jetzt, bis der Rückstand abgearbeitet ist, und die App holt ihn Durchgang für Durchgang nach.
- **Schutz gegen Stillstand.** Verschwindet eine Nachricht zwischen dem Abruf ihres Umschlags und dem Abruf ihres Textes vom Server, käme dieselbe Auswahl in jeder Runde erneut und der gesamte Posteingang bliebe stehen. Kam von einer Auswahl nichts an, rückt der Merker deshalb trotzdem vor.
- **Rückstand ist sichtbar.** Warten noch Mails, steht das jetzt im Posteingang, mit dem Hinweis auf die Einstellung. Dass das Weglassen vollkommen lautlos passierte, ist der Grund, warum der Fehler so lange unentdeckt blieb.

### Hinweis

Wer viele Mails vermisst: „max. E-Mails pro Abruf" in den Email-Einstellungen hochsetzen (etwa 50). Der Wert bremst nicht die KI-Analyse — die läuft ohnehin über alles noch nicht Ausgewertete. Er begrenzt allein das Holen.

Nicht behoben ist ein zweiter, unabhängiger Grund für fehlende Mails: Werden zwei Installationen auf demselben Vault betrieben, überschreiben sie sich gegenseitig die Mailliste, weil sie eine einzige Datei ist und komplett neu geschrieben wird. Die Notizen überleben das (einzelne Dateien), die Liste nicht. Befund und Lösungsvorschläge stehen in `docs/email-store-multi-device-plan.md`.

## [0.10.40-beta] - 2026-08-10

Im Agent-Bereich fehlte beim Auswählen des Zielordners das Suchfeld. Die Trefferliste stand da, das Eingabefeld war nicht zu sehen — man konnte also nur unter den ersten acht Ordnern wählen und in einem größeren Vault den gesuchten gar nicht erreichen.

### Behoben

- **Das Suchfeld bei der Zielordner-Auswahl war verdeckt.** Das Ausklapp-Fenster öffnete nach oben. Das ist richtig für die Leiste unter dem Editor, die am unteren Fensterrand klebt — im Agent-Tab sitzt dieselbe Zeile aber knapp unter der Überschrift, und der Bereich darüber schneidet ab, was herausragt. Nach oben geöffnet liegt ausgerechnet das Suchfeld am äußersten Ende des Fensters, es verschwand also als Erstes. Derselbe Fehler betraf den „Kontext"-Knopf daneben.
- **Die Aufklapp-Richtung wird jetzt gemessen, nicht festgelegt.** Beim Öffnen wird der Platz gegen den Bereich geprüft, der tatsächlich abschneidet — nicht gegen das Fenster. Passt oben alles, bleibt es oben; sonst klappt es nach unten. Zusätzlich bekommt das Fenster eine gemessene Höchsthöhe, damit es gar nicht erst übersteht.
- **Bei Platzmangel gibt die Trefferliste nach, nicht das Suchfeld.** Nach unten geöffnet sitzt das Suchfeld direkt am Knopf und bleibt sichtbar; gekürzt wird nur die Liste, die ohnehin scrollt. Deshalb wird auch dann nach unten geklappt, wenn dort in Summe weniger Platz ist als oben — genau dieser Fall trat in der Praxis auf und blieb beim ersten Behebungsversuch noch stehen.

### Website

- **Windows-Downloads sind unterscheidbar.** Pro Version liegen drei ähnlich heißende Dateien nebeneinander: der Installer, die portable Fassung und eine Hilfsdatei des Auto-Updates. Die Download-Karte sagte nur „.exe". Wer die portable Version erwischt, installiert nie etwas, bekommt keine Updates und sammelt mit jedem Download eine weitere Datei an. Die Karte nennt jetzt „Setup .exe", ein Hinweis darunter erklärt alle drei Dateien.

## [0.10.39-beta] - 2026-08-07

Der Kontextmenü-Punkt „Verschieben nach…" zeigte den ganzen Ordnerbaum als eine lange Liste. Bei ein paar hundert Ordnern hieß das: scrollen und suchen. Jetzt steht oben ein Suchfeld.

### Neu

- **Ordner-Suche im Verschieben-Dialog.** Das Suchfeld hat beim Öffnen des Dialogs sofort den Fokus, man kann also direkt lostippen. Gefiltert wird über Ordnername *und* kompletten Pfad, mehrere Suchwörter gleichzeitig — alle müssen passen.
- **Umlaute und Akzente sind beim Suchen egal.** „bucher" findet „Bücher". Das ist mehr als Bequemlichkeit: Je nach Herkunft einer Datei liegt derselbe Umlaut technisch unterschiedlich im Dateinamen (dieselbe Eigenheit, die beim Vault-Umzug in 0.10.38 die 1434 vermeintlichen Löschungen ausgelöst hat). Ein reiner Textvergleich hätte den Ordner je nach Herkunft mal gefunden und mal nicht.
- **Gleichnamige Ordner sind unterscheidbar.** Beim Suchen tritt an die Stelle der Baum-Einrückung der Ordner, in dem der Treffer liegt. Drei Ordner namens „anhaenge" waren in der bisherigen Liste nicht auseinanderzuhalten.
- **Sinnvolle Reihenfolge der Treffer.** Zuerst Ordner, deren Name mit dem Suchwort beginnt, dann die übrigen Namenstreffer, zuletzt die, bei denen nur der Pfad passt.
- **Bedienung ohne Maus.** Pfeiltasten blättern, Enter wählt aus, ein zweites Enter verschiebt, Escape schließt. Ein Doppelklick auf einen Ordner verschiebt direkt.

Ohne Suchbegriff ist der Dialog unverändert: Vault-Hauptordner oben, Baum mit Einrückung, Ordnerfarben und -Symbole.

### Hinweis

Alle Punkte wurden im laufenden Fenster geprüft, einschließlich eines echten Verschiebe-Vorgangs. Einzige Ausnahme: Das Schließen per Escape ließ sich nur mit einem programmatisch ausgelösten Tastendruck bestätigen — das verwendete Automatisierungswerkzeug stellt die Escape-Taste nicht an die App zu.

## [0.10.38-beta] - 2026-08-06

Ein Vault mit 7181 Dateien sollte auf ein zweites MacBook umziehen. Dabei kamen drei Fehler zum Vorschein, die sich gegenseitig verdeckt haben — jeder für sich harmlos aussehend, zusammen ein halber Tag Fehlersuche. Alle drei sind behoben und durch Tests abgesichert, darunter ein Integrationstest, der den echten Abgleich gegen einen nachgebauten Server fährt.

### Behoben

- **Eine unlesbare Datei brach den ganzen Abgleich ab.** Ließ sich eine einzige Datei vom Server nicht entschlüsseln, endete der komplette Durchlauf sofort — mitten in den Downloads, bevor der Stand gespeichert wurde. Sichtbare Folge: Die App meldete „Nie synchronisiert", obwohl Hunderte Dateien erfolgreich angekommen waren, und der automatische Abgleich starb alle fünf Minuten an derselben Stelle. Der Schutz pro Datei, den Uploads längst hatten, fehlte bei Downloads. Jetzt wird die betroffene Datei übersprungen und beim nächsten Mal erneut versucht; der Rest läuft durch.
- **Die Fehlermeldung nannte die Datei nicht.** Statt des rohen `Unsupported state or unable to authenticate data` steht jetzt der Dateiname da, zusammen mit dem, was er bedeutet: Die Kopie auf dem Server wurde mit einer anderen Passphrase verschlüsselt oder ist beschädigt. Vorher ließ sich nicht einmal unterscheiden, ob eine Datei betroffen war oder alle.
- **Der Abgleich konnte dauerhaft auf „läuft gerade" stehen bleiben.** Brach die Verbindung genau zwischen Verbindungsaufbau und Anmeldung ab, wartete die App auf eine Antwort, die nie kam — ohne Zeitbegrenzung, weil die vorhandenen Prüfungen ins Leere liefen. Ab da beantwortete sich jeder weitere Abgleich selbst mit „läuft bereits", bis die App neu gestartet wurde. In der Praxis über drei Stunden beobachtet. Die Verbindungsaufnahme kommt jetzt in jedem Fall zu einem Ergebnis.
- **Die Löschbremse bremste die falschen Fälle.** Sie verlangte bisher *zugleich* mehr als zehn Prozent und mindestens zehn Dateien. Dadurch liefen 49 von 7181 Dateien (0,7 Prozent) ebenso still durch wie 9 von 20 (45 Prozent). Beides sind reale Fälle. Jetzt genügt ein Kriterium.
- **Umbenennungen werden nicht mehr als Löschung gezählt.** Wird ein Vault zwischen zwei Macs kopiert, ändert macOS die Codierung der Umlaute in Dateinamen. Für das Auge identisch, für den Abgleich zwei verschiedene Dateien — 1434 Stück sahen dadurch aus wie gelöscht und neu angelegt. Die Schutzregel prüft jetzt, ob derselbe Inhalt im selben Durchlauf nur unter anderem Namen wandert, und zählt das nicht als Verlust. Ohne diese Unterscheidung hätte die schärfere Schwelle bei jedem Umzug blockiert und Nutzer dazu gebracht, die Bremse reflexhaft zu übergehen.
- **Die Meldung der Löschbremse sagt jetzt, woran es liegt.** Auslöser, die ersten betroffenen Pfade und die Zahl der erkannten Umbenennungen — statt einer nackten Prozentangabe.

### Hinweis

Der Grund, warum einzelne Dateien auf dem Server unlesbar sein können, ist damit noch nicht geklärt. Ausgeschlossen sind eine falsche Passphrase und eine geänderte Schlüsselableitung. Dieses Release macht die betroffenen Dateien überhaupt erst sichtbar — die Ursachensuche folgt.

## [0.10.37-beta] - 2026-08-05

Die Ordner-Auswertung aus 0.10.36 ist im Praxistest an echten Unterlagen gescheitert. Zwei unabhängige Ursachen, beide behoben.

### Behoben

- **Amtliche Vorlagen wurden falsch gelesen.** Die App suchte die Tabellenüberschrift als „erste Zeile mit mindestens zwei befüllten Zellen". Formulare tragen über der eigentlichen Tabelle aber fast immer einen Kopfblock — „Name der Schule: … Schulnummer: …" — und genau der wurde für die Überschrift gehalten. Getestet an 34 Schulformularen: **keine einzige** Datei lieferte alle gesuchten Spalten, herausgekommen wären 377 Zeilen mit leeren Spalten, die wie ein Ergebnis aussehen. Jetzt wird die Zeile gesucht, die zu den gefragten Spalten passt; Zellen mit Doppelpunkt gelten als Beschriftung und nicht als Überschrift; „Name der Schule" wird als „Schulname" verstanden; Tippfehler wie „Nachnahme" statt „Nachname" werden verziehen; Angaben aus dem Kopfblock gelten für alle Zeilen der Datei. Mit denselben 34 Dateien: **31 vollständig, 581 Zeilen** — die drei Ausnahmen haben tatsächlich keine Schulnummer im Original.
- **Der Agent nahm den teuren Umweg.** Statt alle Tabellen mit einem Aufruf zusammenzuführen, las er sie einzeln — in zwei Läufen 25 bzw. 31 Dateien, bis der Auftrag an der Rechenzeit scheiterte. Die Anleitung im Hintergrund sagte das Richtige, das Sprachmodell hat sie überlesen. Ab sofort ist es keine Empfehlung mehr: Liegen mindestens acht gleichartige Tabellen im Ordner, dürfen höchstens drei einzeln geöffnet werden; danach verweist die App auf das Zusammenführen. Kleine Ordner bleiben unangetastet, und nach dem Zusammenführen sind gezielte Einzelabfragen wieder möglich.
- **Die Fehlermeldung zeigte auf die falsche Ursache.** Nach einer Zeitüberschreitung hieß es „Modell zu langsam, Auftrag verkleinern". Beides war hier falsch: Das Modell war schnell genug und der Auftrag angemessen — es hatte sich nur den Kontext mit Einzeldateien vollgeladen. Die Meldung nennt jetzt die tatsächliche Zahl der einzeln gelesenen Dateien und sagt ausdrücklich, dass der Auftrag nicht zu umfangreich war.
- **Unpassende Spaltennamen führten in die Sackgasse.** Fand sich eine Spalte in keiner einzigen Datei, meldete die App nur einen leeren Datensatz. Jetzt sagt sie es deutlich, zeigt die ersten Zeilen aus zwei Dateien im Original und fordert auf, es mit den richtigen Bezeichnungen erneut zu versuchen.

### Hinweis

Die Korrekturen sind durch Tests und durch Nachrechnen an den echten Unterlagen belegt, aber noch nicht im laufenden Fenster gegengeprüft.

## [0.10.36-beta] - 2026-08-04

Der Notiz-Agent wertet jetzt ganze Ordner mit gleichartigen Tabellen aus — und ist dafür auch ohne geöffnete Notiz erreichbar.

### Neu

- **Agent-Tab.** Der Notiz-Agent war bisher nur als Leiste unter einer geöffneten Notiz erreichbar. Für Aufträge, die gar keine Ausgangsnotiz haben — „werte die Rückmeldungen aller Schulen aus" — gab es damit keinen Einstieg. Jetzt gibt es einen eigenen Arbeitsplatz: über die Befehlspalette („Agent öffnen") oder per Rechtsklick auf einen Ordner im Dateibaum („Ordner mit Agent auswerten"), wobei der Ordner gleich angehängt wird.
- **Ordner lesen statt raten.** Zwei neue Werkzeuge, sobald ein Ordner angehängt ist: Der Agent holt sich erst eine Übersicht des Ordners (Dateinamen, Größe, bei Excel auch Blattnamen und Zeilenzahl, ganz ohne Inhalte) und liest danach gezielt einzelne Dateien — blattweise und in Abschnitten. Vorher musste ein ganzer Ordner in eine einzige Antwort passen, was bei mehr als 20 Dateien nicht mehr aufging.
- **Tabellen zusammenführen.** Bei vielen gleich aufgebauten Dateien führt die App sie selbst zusammen: Kopfzeile finden, gewünschte Spalten zuordnen (auch bei abweichender Schreibweise: „Name, Vorname" und „Name/Vorname" sind dieselbe Spalte), jede Zeile mit ihrer Herkunftsdatei versehen, auf Wunsch direkt filtern — nach nicht-leer, enthält, gleich oder Datumsbereich. Das Sprachmodell entscheidet dabei nur über Spalten und Filter und bekommt Kennzahlen, zwanzig Beispielzeilen und die Problemliste zurück. **Die eigentlichen Zeilen laufen nie durch das Modell**, sondern gehen direkt in die Excel-Datei. Bei 60 Rückläufen wäre sonst der stille Kontext-Überlauf gekommen: Das Modell hätte weitergearbeitet und ein plausibles, aber falsches Ergebnis geliefert.
- **Zwei Ergebnisse pro Lauf.** Ein Auftrag darf jetzt eine Tabelle *und* eine begleitende Notiz erzeugen, jedes Format einmal. Recherche-Läufe bleiben bei genau einem Ergebnis — dort hängt der Quellennachweis daran.

### Verbessert

- **Ehrliche Auskunft über die eigenen Fähigkeiten.** Der Agent bekommt jetzt ausdrücklich gesagt, was er lesen kann und dass es keinen Upload gibt. Vorher konnte er auf eine nicht angehängte Excel-Datei mit „dieses Format kann ich nicht lesen, bitte lade es hoch" antworten — beides falsch. Die Ablehnungstexte der Werkzeuge zeigen jetzt auf den tatsächlichen Weg.
- **Gleichnamige Ordner sind unterscheidbar.** Angehängte Dateien und Ordner aus dem Vault tragen ihren Pfad im Namen. Vorher hätte „Projekt B/Rückmeldungen" nach „Projekt A/Rückmeldungen" als bereits angehängt gegolten und wäre stillschweigend verschwunden. Bei echter Namensgleichheit wird ein Zähler angehängt, damit ein Werkzeugaufruf nie den falschen Anhang erwischt.
- **Mehr Luft für Ordner-Aufträge.** Läufe mit Ordner-Anhang dürfen 20 statt 12 Arbeitsschritte machen — Übersicht, Stichproben, Zusammenführen und Schreiben passen sonst nicht in ein Limit, das für Textaufträge gedacht war.
- **Sichtbarer Fortschritt.** Beim Zusammenführen meldet die App im Protokoll, wie viele Dateien sie schon gelesen hat. 60 Tabellen zu öffnen dauert, und eine stillstehende Anzeige sieht aus wie ein Absturz.

### Behoben

- **Unvollständige Auswertungen sahen vollständig aus.** Griff eine Obergrenze, wurde die angebrochene Datei trotzdem als vollständig verbucht und alle folgenden als „leer" — obwohl sie nie gelesen wurden. Eine gekappte Liste hätte man ohne Weiteres weitergegeben. Jetzt gibt es einen eigenen Zustand „nicht ausgewertet", die angebrochene Datei nennt ihre Zahlen, übersprungene Dateien stehen namentlich im Bericht, und die Warnung steht ganz oben statt in einer Fußnote.
- **Abbrechen wirkt jetzt auch beim Zusammenführen.** Das Abbruchsignal wurde erst nach dem letzten Tabellen-Durchlauf geprüft. Bei vielen Dateien lief der Auftrag danach minutenlang weiter und blockierte den nächsten. Geprüft wird jetzt nach jeder Datei.
- **Pfadprüfung auch beim Erstellen der Ordner-Übersicht.** Die Übersicht las Excel-Dateien, ohne den Pfad unmittelbar davor erneut aufzulösen. Ein zwischenzeitlich untergeschobener Verweis hätte damit aus dem Vault herausführen können. Sie nutzt jetzt dieselbe Prüfung wie alle anderen Lesewege.
- **Agent-Tab im MindGraph-Modus.** „Agent öffnen" aktivierte den Tab, ließ aber den Graphen im Vordergrund — der Agent war da, aber unsichtbar. Der Befehl wechselt jetzt zusätzlich in die Editor-Ansicht, wie die Werkzeug-Knöpfe es schon taten.

## [0.10.35-beta] - 2026-08-03

Wenn die Oberfläche am Beamer oder am zweiten Monitor zäh wird, zeigt die App jetzt, woran es liegt.

### Neu

- **Bildschirme und Grafik in den Einstellungen.** Unter Allgemein steht ab sofort, wie viele Bildschirme angeschlossen sind, mit welcher Bildwiederholrate der langsamste läuft und ob die Grafikkarte gerade zeichnet oder der Hauptprozessor eingesprungen ist. Letzteres ist der wichtigste Fall: Beim An- und Abstecken von Bildschirmen kann die Grafikbeschleunigung wegbrechen, und die App zeichnet danach still über den Hauptprozessor weiter. Sie wirkt dann „einfach langsam", ohne dass irgendwo ein Fehler auftaucht — je größer das Fenster, desto schlimmer. Erkennbar war das bisher nur daran, dass ein Neustart der App alles heilt. Genau diesen Rat gibt die Anzeige jetzt auch.
- **Präsentationsmodus.** Ein Schalter, der die teuersten Effekte der Oberfläche abstellt: die Weichzeichner hinter Dialogen und alle Übergangsanimationen. Ladeanzeigen drehen sich bewusst weiter — ein eingefrorener Kreisel sähe aus wie eine hängende App und wäre auf der Bühne das falsche Signal. Der Modus wird angeboten, sobald ein zweiter Bildschirm erkannt wird, aber nie von selbst eingeschaltet. Er bleibt über den Neustart hinweg erhalten, denn der Neustart ist ja gerade die Sofortmaßnahme.

### Hintergrund

Anlass war ein Aussetzer während einer Vorführung über Apple TV am Beamer. Ein zweiter Vorfall an einem großen Monitor hat dann gezeigt, dass es kein Bühnen-Sonderfall ist: Dieselbe Ursache trifft den Alltagsbetrieb an jedem externen Bildschirm. Die Bewertung selbst liegt in geprüftem Code mit 17 eigenen Tests; sie unterscheidet vier Risiken — ausgefallene Grafikbeschleunigung, niedrige Bildwiederholrate, unterschiedlich skalierte Bildschirme und vermutliche Spiegelung.

Zwei Fallen wurden dabei bewusst umgangen: Kurz nach dem Start meldet das System noch gar keine Grafikbeschleunigung — ungeprüft hätte die App bei **jedem** Start vor einem Ausfall gewarnt, und eine Warnung, die immer kommt, liest nach drei Tagen niemand mehr. Und bei unbekanntem Zustand meldet die Anzeige „unbekannt" statt „ausgefallen": ein Fehlalarm wäre schlimmer als ein verpasster Hinweis.

## [0.10.34-beta] - 2026-08-02

Der Hinweis, dass eine KI mitgeschrieben hat, bleibt jetzt auch am exportierten Dokument.

### Behoben

- **PDF-Export behält die KI-Kennzeichnung.** Notizen, an denen eine KI mitgeschrieben hat, tragen den Modellnamen in ihren Eigenschaften, und der Lesen-Modus zeigt ihn als kleines Zeichen neben dem Titel. Beim PDF-Export ging das verloren: Die App gibt zum Drucken nur den fertig gesetzten Text weiter, die Eigenschaften bleiben zurück. Das Ergebnis war ein Dokument ohne jeden Hinweis auf seine Herkunft — ausgerechnet in dem Moment, in dem man es weitergibt. Am Ende der Seite steht jetzt eine schmale Fußzeile mit dem Modellnamen, im reMarkable-Buchstil schwarz und in Lesegröße statt als graues Kleingedrucktes.
- **Word-Export ebenso.** Beim Erzeugen einer Word-Datei wurde der Eigenschaften-Block abgeschnitten, bevor irgendetwas gelesen werden konnte. Der Modellname wird jetzt vorher ausgelesen und als abgesetzter Absatz unter einer dünnen Linie ans Dokumentende gesetzt. Das gilt für den Export aus dem Editor genauso wie für Word-Dateien, die der Notiz-Agent schreibt — die trugen bisher gar keine Kennzeichnung.

### Verbessert

- **Ein Wortlaut für alle Formate.** Wissenschaftliche HTML-Seite, PDF und Word bauen ihren Hinweis jetzt aus derselben Quelle. Vorher hätte derselbe Text je nach Dateiformat unterschiedlich gekennzeichnet sein können. Wo kein Modell bekannt ist, bleibt die Datei unmarkiert — keine Kennzeichnung ist ehrlicher als eine falsche.

### Bekannte Grenzen

- Beim **EPUB-Export** einer wissenschaftlichen Seite bleibt der sichtbare Hinweis erhalten, die zusätzliche maschinenlesbare Angabe im Dateikopf jedoch nicht. Für einen Leser ändert sich nichts.
- Bereits vorhandene Dateien werden nicht nachträglich gekennzeichnet. Das gilt weiterhin auch für Notizen, die vor Einführung der Kennzeichnung entstanden sind — deren Herkunft ist nicht mehr feststellbar, und Raten wäre schlechter als nichts.
- **Excel-Dateien** des Notiz-Agenten tragen weiterhin keinen Hinweis.

## [0.10.33-beta] - 2026-07-30

Für kleine Laptops: Während ein Agent-Auftrag läuft, legt sich der Rechner nicht mehr schlafen.

### Behoben

- **Der Rechner bleibt wach, solange ein Auftrag des Notiz-Agenten läuft.** Auf einem kleinen MacBook im Akkubetrieb brachen drei Läufe hintereinander mit einem Netzwerkfehler ab, auf einem größeren Rechner keiner. Die Ursache lag nicht in der App: Ein Agent-Auftrag dauert Minuten, in denen niemand die Maschine bedient — macOS legt sie dann in den Energiesparzustand, der Netzwerkdienst wird stillgelegt, und die laufende Anfrage stirbt. Die App sagt dem Betriebssystem jetzt für die Dauer eines Auftrags, dass es nicht schlafen legen soll. **Der Bildschirm darf weiterhin dunkel werden** — nur der Rechner selbst bleibt wach. Nach dem Auftrag gilt sofort wieder die normale Energieverwaltung, auch wenn der Auftrag mit einem Fehler endet.

### Bekannte Grenzen

- Der Schutz gilt bisher nur für Aufträge des Notiz-Agenten. Andere langlaufende Vorgänge (Mail-Analyse im Stapel, Tageszusammenfassung, Workflows) sind noch nicht abgedeckt — dort ist das Problem bisher auch nicht aufgetreten.
- Klappst du den Deckel zu, schläft der Rechner trotzdem. Dagegen hilft kein Programm.

## [0.10.32-beta] - 2026-07-30

Nachbesserung zu 0.10.31: Die dort eingebaute Absicherung gegen Netzaussetzer griff genau im wichtigsten Fall nicht — nach einem Ruhezustand.

### Behoben

- **Ruhezustand beendet einen laufenden Auftrag nicht mehr.** In 0.10.31 sollte die App eine unterbrochene Anfrage einmal wiederholen. Sie tat es nicht, sobald der Rechner länger geschlafen hatte als das Zeitfenster des Auftrags (beim Notiz-Agenten zehn Minuten): Die Wiederholung prüfte ein Signal, das den Abbruch durch den Nutzer und das abgelaufene Zeitfenster in einen Topf warf. Nach dem Aufwachen war das Zeitfenster immer abgelaufen, also unterblieb die Wiederholung — und der rohe Fehlercode landete beim Nutzer. Jetzt verhindert nur noch ein echter Abbruch durch den Nutzer die Wiederholung, und der zweite Versuch bekommt ein frisches Zeitfenster.
- **Der Abbruchgrund wird auch tief verschachtelt erkannt.** Netzwerkfehler kommen oft als `fetch failed` mit dem eigentlichen Grund eine oder zwei Ebenen darunter, teils als Sammelfehler mehrerer Adressen. Bisher wurde nur die oberste Ebene geprüft. Zusätzlich schreibt die App jetzt in ihr Protokoll, wenn sie einen Netzwerkfehler bewusst **nicht** wiederholt — damit so ein Fall künftig nachvollziehbar ist, statt erraten werden zu müssen.

### Bekannte Grenze

- Schläft der Rechner so lange, dass die Anfrage nicht am Netzabbruch, sondern an der Zeitüberschreitung scheitert, meldet die App weiterhin „Zeitüberschreitung". Der Auftrag ist dann ebenfalls verloren; das ist noch nicht behoben.

## [0.10.31-beta] - 2026-07-30

Ein Fehlerbehebungs-Release rund um den Notiz-Agenten. Der auffälligste Fall: Mit eingeschalteter Webrecherche konnte der Agent eine wissenschaftliche Webseite gar nicht fertigstellen — er wiederholte denselben Schritt, bis der Auftrag abbrach. An deinen Notizen und Einstellungen ändert sich nichts.

### Behoben

- **Recherche und wissenschaftliche Webseiten schließen sich nicht mehr aus.** Bat man den Notiz-Agenten mit eingeschalteter Webrecherche um eine wissenschaftliche Seite, drehte er sich im Kreis: Seine Anleitung verlangt das Werkzeug für HTML-Seiten, im Recherche-Modus war genau dieses Werkzeug aber abgeschaltet. Die Ablehnung, die er stattdessen bekam, verwies ihn auf ebendieses fehlende Werkzeug — er versuchte es erneut, bekam dieselbe Antwort, und so fort. Das Werkzeug ist im Recherche-Modus jetzt verfügbar, die recherchierte Seite entsteht in einem Zug.
- **Quellenverzeichnis unter recherchierten Webseiten.** Recherchierte HTML-Seiten bekommen ihr Quellenverzeichnis jetzt genauso automatisch angehängt wie recherchierte Notizen — mit Abrufdatum und ausschließlich den Seiten, die tatsächlich gelesen wurden. Der Agent kann keine Quelle behaupten, die er nie geöffnet hat. Ein eigenes Literaturverzeichnis auf der Seite bleibt daneben unberührt.
- **Kurze Netzaussetzer beenden einen Auftrag nicht mehr.** Ging der Rechner mitten in einem Auftrag in den Ruhezustand oder wechselte das Netz (WLAN, VPN, Dock), brach die Verbindung ab und die gesamte bis dahin geleistete Arbeit war verloren. Die App wiederholt die Anfrage jetzt einmal und erklärt in klaren Worten, wenn auch das nicht klappt. Bewusst genau ein Versuch und nur bei echten Verbindungsabbrüchen — ein erschöpftes Guthaben oder eine Auslastungsmeldung des Anbieters wird nicht wiederholt.
- **Fehlermeldungen des Agenten verweisen nur noch auf Werkzeuge, die er wirklich hat.** Das war die eigentliche Ursache der Endlosschleife oben und ist jetzt allgemein abgesichert: Eine Ablehnung, die auf ein nicht verfügbares Werkzeug zeigt, wird sonst selbst zum Motor der Wiederholung.

## [0.10.30-beta] - 2026-07-29

Ein reines Fehlerbehebungs-Release. Alle drei App-Fehler traten **ausschließlich in der installierten Fassung** auf und waren beim Entwickeln unsichtbar — gefunden wurden sie erst, weil MindGraph auf einem zweiten Rechner neu eingerichtet wurde. Genau der Weg, den jeder neue Nutzer geht. An deinen Notizen und Einstellungen ändert sich nichts.

### Behoben

- **Starter-Vault und Starter-Skills gehen im Installer wieder.** Wer sich aus der installierten App ein Starter-Vault anlegen wollte, bekam „Starter vault not found"; die mitgelieferten Anleitungen brachen mit `ENOENT` ab. Ursache: Der Ordner mit den gebündelten Dateien liegt im fertigen Programm eine Ebene tiefer, als der Code gesucht hat. Im Entwicklungsmodus greift ein anderer, korrekter Zweig — deshalb ist es durch alle Tests gerutscht. Betroffen waren **alle vier** Starter-Vault-Varianten (Deutsch, Englisch, Office, Demo), also ein Onboarding-Pfad. Die Pfad-Auflösung liegt jetzt an einer Stelle, und ein Test prüft die Bau-Konfiguration selbst, damit sie nicht wieder auseinanderläuft.
- **Formeln auf wissenschaftlichen Webseiten.** Ließ man den Notiz-Agenten eine wissenschaftliche Seite schreiben, konnte diese als Notiz statt als Seite abgelegt werden. Folge: ein Metadaten-Block stand sichtbar über der Seite, die Seite lief im Kompatibilitätsmodus des Browsers, und **alle Formeln blieben als `$$`-Quelltext stehen**. Zwei unabhängige Riegel: Die Dateiendung ist jetzt an das schreibende Werkzeug gebunden (kein Werkzeug kann mehr einen fremden Dokumenttyp unter seinem eigenen Etikett ablegen), und der Herkunfts-Stempel lässt HTML-Dokumente grundsätzlich unangetastet.
- **Anleitung „Wissenschaftliche Webseite" wieder auffindbar.** Sie fehlte im Skill-Katalog und war in der Aufzählung der mitgelieferten Anleitungen nicht genannt — der Hinweistext sprach von fünf Anleitungen, mitgeliefert werden sieben. Beides korrigiert, DE und EN.

### Website

- **Startseite auf dem Handy.** Die Seite ruckelte und ließ sich seitlich verschieben. Ursache waren drei Weichzeichner-Ebenen über dem laufenden Hero-Video, die bei jedem Videobild neu berechnet wurden. Auf Touch-Geräten sind sie jetzt abgeschaltet, das Video startet erst auf Tippen, und die Bedienknöpfe sind dauerhaft sichtbar (vorher waren sie per Hover versteckt und damit auf dem Telefon unerreichbar).
- **Bilder von 6,8 MB auf 687 KB.** Screenshots und Fotos liegen jetzt als WebP in sinnvoller Auflösung vor; der gemessene Kompressionsverlust liegt bei 44 dB und ist mit bloßem Auge nicht zu sehen. Zusammen mit dem Video lädt ein Telefon beim Durchscrollen rund 690 KB statt 9,6 MB.

## [0.10.29-beta] - 2026-07-28

Ein Wartungsrelease ohne neue Funktionen. Alle 13 gemeldeten Sicherheitslücken in den mitgelieferten Fremdbibliotheken sind geschlossen, der Unterbau ist auf aktuellem Stand. An der App selbst ändert sich nichts — Notizen, Einstellungen und Vault bleiben unberührt.

### Sicherheit

- **Alle 13 Meldungen geschlossen** (neun davon hoch eingestuft, `npm audit` meldet null Befunde). Dahinter standen nur drei echte Ursachen; der Rest waren Weiterleitungen dorthin über die Abhängigkeiten des Bauwerkzeugs: eine Textmuster-Bibliothek ließ sich zu unbegrenzter Ausdehnung bringen, eine präparierte ZIP-Datei konnte beim Import (Anki-Karten, Office-Dateien) übermäßig viel Speicher anfordern, und die Bildverarbeitung erbte alte Lücken ihrer C-Bibliothek.
- **Bewusst gegen die Automatik entschieden:** Die eingebaute Reparaturfunktion hätte das Bauwerkzeug auf eine ältere Hauptversion zurückgestuft, die eigene, ältere Lücken mitbringt. Stattdessen wurden alle betroffenen Pakete gezielt nach vorn aktualisiert und die drei Ursachen über feste Vorgaben erzwungen, weil sie tief in fremden Abhängigkeitsbäumen hängen.
- **Sync-Server**: Ein Werkzeug-Befund im Entwicklungsserver ist ebenfalls behoben. Er betraf nur die Entwicklung unter Windows, nicht den laufenden Serverbetrieb.

### Aufräumen

- **Eine ungenutzte Bibliothek entfernt**: `react-window` wurde nirgends mehr im Programm verwendet und ist samt der zugehörigen Typdefinitionen raus. Die Typdefinitionen waren zudem seit Längerem auf einen veralteten Stand festgenagelt.
- **TypeScript auf Version 6** angehoben. Nötig war dafür eine einzige Anpassung an der Projektkonfiguration, die ohnehin fällig gewesen wäre: die abgekündigte Option `baseUrl` ist entfernt, die Pfad-Aliase sind explizit relativ. Der Sync-Server bleibt vorerst auf der vorherigen Version.
- **Doku richtiggestellt**: Die mitgelieferten KaTeX-Dateien für den HTML-Export sind Version 0.16.43; README und Projektdoku behaupteten 0.16.27. Beide Stellen stimmen wieder, mit Hinweis, wo die echte Version ablesbar ist.

## [0.10.28-beta] - 2026-07-27

Was von der KI kommt, steht jetzt dran. Und die Mail- und Dashboard-Bewertung ist deutlich treffsicherer — nachdem sich herausstellte, dass nicht die Modelle danebenlagen, sondern unsere eigene Skala.

### Jeder KI-Inhalt ist als solcher erkennbar

- **Notizen, an denen die KI geschrieben hat, tragen jetzt ihr Modell im Frontmatter** (`ki-modell`, `ki-datum`) und zeigen es im Lesen-Modus als kleines Abzeichen unter dem Titel — mit Hersteller-Logo und Modellnamen. Bisher machte das nur die KI-Leiste im Editor; alle anderen Wege markierten nichts.
- **Gekennzeichnet wird jetzt überall:** Notiz-Agent, Notizen-Chat, Notizen aus E-Mails, Brain-Tagesnotizen, Projekt-Status und der Workflow-Runner. Bei wissenschaftlichen HTML-Seiten steht die Angabe in der Fußzeile und in den Seiten-Metadaten, weil HTML keine Frontmatter-Felder kennt.
- **Kein Abzeichen ohne echte KI-Arbeit:** Ein Workflow, der Text nur von A nach B durchreicht, wird nicht als KI-Inhalt markiert. Eine Kennzeichnung, die überall steht, sagt nichts mehr aus.
- Modelle von Anthropic werden am Modell-Logo jetzt korrekt erkannt statt mit dem grauen Platzhalter angezeigt.

### Treffsicherere Bewertung von Mails und Notizen

- **Die Relevanz-Bewertung eingehender Mails war falsch geeicht.** Eine Nachmessung mit vier Modellen zeigte: Die Modelle folgten der vorgegebenen Skala korrekt — die Skala selbst passte nicht. Sie ist neu kalibriert, und automatische Bestätigungen eigener Buchungen bekommen einen eigenen, niedrigen Bereich. Im Test stieg die Trefferquote des empfohlenen Modells von 6 auf 8 von 8 Fällen.
- **Eine überschrittene Frist macht eine Notiz nicht veraltet, sondern dringend.** Das Dashboard wertet abgelaufene Termine jetzt als überfällig statt als erledigt — ohne dabei zukünftige Fristen wie „vor den Sommerferien" fälschlich als verstrichen zu behandeln.
- **Härterer Schutz vor manipulierten Notizen:** Enthält eine Notiz versteckte Anweisungen an die KI, wird sie zuverlässig mit Dringlichkeit 0 bewertet — unabhängig davon, wie dringend der übrige Inhalt wirkt.

### Transparenz

- Die Website zeigt die vollständige Modell-Kompatibilitäts-Matrix samt Methodik und Grenzen. Die Seite wird automatisch aus derselben Quelle erzeugt, die auch die App benutzt — eine von Hand gepflegte Seite driftet zwangsläufig vom Programm weg.

## [0.10.27-beta] - 2026-07-26

Gemessen statt geraten: Zehn lokale Modelle liefen durch einen neuen Agenten-Benchmark (21 Aufgaben pro Modell), dazu ein Praxistest mit echten Vault-Skills. Das Ergebnis ist eine klare Empfehlung — und ehrliche Grenzen für kleinere Geräte.

### Modellempfehlung für den Notiz-Agenten

- **Qwen 3.6 27B ist ab jetzt die offizielle Empfehlung für den Notiz-Agenten.** Es bestand als einziges lokales Modell sowohl den Benchmark fehlerfrei (21/21 Läufe) als auch den härtesten Vault-Skill vollständig. Es läuft auch mit vollem 256k-Kontext komplett auf der GPU (19 GB). Die Empfehlung steht in den Einstellungen, in der Pull-Liste und am Modell-Picker.
- **Ehrliche Grenze für kleine Geräte:** Unterhalb von ~19 GB trägt kein getestetes lokales Modell den Agenten zuverlässig — auch der bisherige 8-GB-Kandidat Qwen 3.5 4B fiel im Skill-Praxistest durch. Auf 8/16-GB-Macs ist der Agent realistisch nur über die Cloud-Anbieter (LLMBase, OpenRouter) nutzbar — als Opt-in, die Entscheidung bleibt beim Nutzer.
- Die Modell-Kompatibilitäts-Matrix hat jetzt erstmals Bewertungen für das Agent-Modul (10 Modelle, Datenstand 2026-07-26), inklusive der Gründe pro Modell. Llama 3.1 8B und Qwen 3.5 0.8B sind rot: Das eine liefert Platzhalter statt Inhalt, das andere erfindet Inhalte zu nicht existierenden Notizen.

### Zuverlässigkeit des Agenten

- **Kein stiller Auftragsverlust mehr:** Läuft das Kontextfenster über, warf Ollama bisher heimlich die Mitte des Gesprächs weg — der Agent verlor den Auftrag samt Zwischenergebnissen und lieferte trotzdem ein plausibel aussehendes Ergebnis. Der Agent legt die Kontextgröße jetzt selbst fest (32k, mit Webrecherche 64k) und bricht bei erkannter Kürzung mit einer klaren Fehlermeldung ab.
- **Leere Läufe gelten nicht mehr als Erfolg:** Beendet ein Modell den Lauf ohne Datei und ohne Antwort, wird es einmal zum Abschluss angestoßen — bleibt es dabei, meldet der Lauf einen Fehler statt einer leeren Ergebnis-Karte.
- Der Modell-Override für den Notiz-Agenten in den Einstellungen wirkt jetzt tatsächlich (Reihenfolge: Auswahl in der Leiste → Modul-Override → globales Modell). Vorher wurde er angezeigt, aber ignoriert.

### LM Studio & Modell-Erkennung

- **LM Studio treibt jetzt auch den Notiz-Agenten an** (viertes Chat-Backend neben Ollama, OpenRouter und LLMBase).
- **Tool-Fähigkeit wird nicht mehr am Modellnamen geraten:** Ollama meldet selbst, welche Modelle Tool-Calling können — die alte Namensliste sperrte Gemma 4, GLM und Kimi fälschlich aus und ließ einen Reranker fälschlich durch.
- Ollama-Tags wie `ministral-3:latest` finden jetzt ihren Matrix-Eintrag (`ministral-3:8b`) — vorher zeigten sie überall „Nicht getestet", obwohl das Modell gebenchmarkt ist.
- Die Speicherangabe für Qwen 3.6 wurde von 48 GB auf gemessene 24 GB korrigiert — die Warnung vor „zu großem Modell" erschien fälschlich auf Rechnern, die es problemlos tragen.

### Sicherheit

- **Lücke in der LM-Studio-Anbindung geschlossen:** Der Port-Parameter aus der Oberfläche wird jetzt streng geprüft (nur Zahlen 1–65535). Vorher hätte ein manipulierter Wert Anfragen samt Notiz-Inhalten an einen fremden Server umleiten können.

### Fixes

- SVG-Dateien öffnen wieder als Bild statt als XML-Quelltext; eingebettete `![[bild.svg]]`-Verweise zeigen wieder das Bild.
- Überlauf-Fehlermeldungen nennen jetzt wirksame Abhilfen (Anhänge reduzieren, Auftrag verkleinern) statt einer Einstellung, die der Agent ohnehin übersteuert.

### Doku

- Neu: `docs/agent-model-benchmark-plan.md` (Konzept und Stand des Agenten-Benchmarks) und `docs/note-agent-skill-benchmark.md` (Skill-Praxistest, lokal-only, deterministisch bewertet).

## [0.10.26-beta] - 2026-07-23

Die letzte Beta vor 1.0. Der Notiz-Agent lernt jetzt aktiv mit: Nach jedem Lauf schlägt er selbst einen Merksatz vor, den du per Klick ins Agent-Gedächtnis übernimmst. Dazu reparierte Editor-Tastenkürzel.

### Neu

- **Merksatz-Vorschlag nach Agent-Läufen.** Nach jedem Lauf, der Dateien erzeugt hat, destilliert dasselbe Modell (gleicher Datenweg — lokal bleibt lokal) eine wiederverwendbare Regel aus Auftrag und Ergebnis und befüllt das Merken-Feld vor: anpassen oder direkt mit „Merken" in `Skills/Agent-Gedächtnis.md` übernehmen. Nichts wird automatisch gespeichert; eigenes Tippen hat Vorrang, ein neuer Lauf setzt das Feld zurück. Läufe, die nur mit einer Textantwort enden, schlagen nichts vor — ebenso wenig, wenn das Modell keine verallgemeinerbare Regel findet. Der Vorschlag entsteht nach der Anzeige der Ergebnis-Karten und kostet keine Wartezeit.

### Geändert

- **Einladendere KI-Leiste.** Die eingeklappte Leiste unter dem Editor sagt jetzt, was der Klick kann: „Sag der KI, was aus dieser Notiz werden soll — vom Feinschliff bis zur fertigen Recherche…"
- **Klareres Merken-Feld.** Der Platzhalter erklärt, dass eine eigene Regel eingetippt oder der automatische Vorschlag abgewartet werden kann.

### Behoben

- **Alle drei ⌘⇧-Tastenkürzel des Editors waren wirkungslos** (⌘⇧A KI-Leiste, ⌘⇧F Format-Menü, ⌘⇧I Bildgenerierung; unter Windows und Linux Strg+Umschalt): Mit gedrücktem Shift liefert die Tastatur den Großbuchstaben, der Vergleich im Code erwartete den kleinen. ⌘⇧A öffnet die KI-Leiste jetzt in allen drei Modi — auch im Lesen-Modus, der den Shortcut anzeigt. ⌘⇧F und ⌘⇧I greifen wie das Rechtsklick-Menü nur im Schreiben- und Markdown-Modus, da sie auf der Cursor-Position im Editor arbeiten.

## [0.10.25-beta] - 2026-07-23

Der Editor rückt die Notiz ins Zentrum: Titel und Eigenschaften stehen jetzt im Dokument selbst, die Kopfzeile wird zum ruhigen Breadcrumb, und die Kontextspalte vereint alles Verwandte an einem Ort — inklusive des bisherigen Arbeitskontext-Streifens und neuer Karteikarten-Erstellung im Lesemoment.

### Neu

- **Titel und Eigenschaften im Dokument.** Im Lesemodus steht der Notiz-Titel als große Überschrift direkt über dem Text, darunter eine Eigenschaften-Zeile mit Kategorie (Problem/Lösung/Info), Erstelldatum und der Zettel-ID. Das Erstelldatum kommt aus dem Frontmatter, der Zettel-ID oder dem Datei-Datum — in dieser Reihenfolge. Ein Frontmatter-`title` hat Vorrang vor dem Dateinamen; beginnt eine Notiz bereits mit einer Überschrift, entsteht kein Doppel-Titel. Im Schreibmodus erscheint der Titel kompakt über dem Editor.
- **Karteikarte direkt an der Notiz erstellen.** Die Karteikarten-Sektion der Kontextspalte hat jetzt einen Plus-Knopf: Er öffnet den Karten-Editor mit vorbefüllter Quell-Notiz und Themen-Ordner — Lernkarten entstehen im Lesemoment, ohne den Kontext zu verlassen.
- **Kompaktes KI-Badge.** KI-bearbeitete Notizen tragen in der Eigenschaften-Zeile ein dezentes Badge mit Modell-Logo in Chip-Größe. Nicht bearbeitete Notizen zeigen kein Badge — nur die Ausnahme wird markiert.

### Geändert

- **Arbeitskontext in die Kontextspalte eingefaltet.** Der Streifen unter dem Editor ist entfernt; zugeordnetes Projekt (mit Status), offene Aufgaben und rote Markierungen erscheinen bei Problem-Notizen jetzt in der Kontextspalte. Die Tagesgedächtnis-Zeile entfiel ersatzlos — Brain-Tage stehen als Backlinks unter „Verknüpft".
- **Ruhige Kopfzeile.** Statt Titelzeile mit Chips zeigt der Editor-Kopf nur noch einen gedämpften Breadcrumb (Ordner / Titel). Der Modus-Umschalter (Markdown/Schreiben/Lesen) kommt mit Icons aus; die vollen Namen bleiben als Tooltip.
- **Ruhigere Zeilentitel in der Kontextspalte.** Kategorie-Emojis und Zettel-ID-Präfixe sind aus den Einträgen unter „Verknüpft" und „Ähnlich" entfernt — die Kategorie zeigt der Status-Punkt, und die schmale Spalte gewinnt Platz für den eigentlichen Titel.

### Behoben

- **Überdimensioniertes KI-Badge im Lesemodus.** Eine generische Bild-Regel der Leseansicht gab auch dem kleinen Modell-Logo im Badge 20 px Außenabstand — das Badge wuchs zum Riesen-Oval. Zudem sind die Chip-Höhen der Eigenschaften-Zeile jetzt einheitlich.
- **Bild-Generierung auch mit Webrecherche.** Das `generate_image`-Werkzeug des Notiz-Agenten stand im Webrecherche-Lauf nicht zur Verfügung.

## [0.10.24-beta] - 2026-07-22

Großes Aufräumen bei Modulen und Plugins: WordPress-Publishing und Bild-Generierung sind jetzt eigenständige Bausteine statt Anhängsel des edoobox-Moduls — einzeln aktivierbar, einzeln konfigurierbar, und sie ergänzen sich weiterhin. Dazu kann der Notiz-Agent jetzt Bilder generieren.

### Neu

- **WordPress als eigenständiges Modul.** Das WordPress-Publishing (bisher in den edoobox-Marketing-Einstellungen versteckt) ist ein eigenes Modul mit eigenem Einstellungs-Tab: Site-URL, Benutzername, Anwendungspasswort, Verbindungstest und Standard-Status. „Zu WordPress veröffentlichen" im Editor funktioniert damit auch ganz ohne edoobox. Bestehende Konfiguration und App-Passwort werden beim Update automatisch übernommen — wer Marketing aktiv hatte, hat das WordPress-Modul direkt eingeschaltet.
- **Bild-Generierung als eigenes Modul.** Google Imagen (eigener API-Key, Opt-in, Standard aus) ist aus edoobox herausgelöst und unter Einstellungen → KI konfigurierbar. Der API-Key liegt jetzt verschlüsselt im System-Schlüsselbund (safeStorage) statt im Klartext in den Einstellungen und verlässt bei der Generierung den Hauptprozess nicht mehr. Der edoobox-Marketing-Tab generiert Bilder wie gewohnt — jetzt über das gemeinsame Modul.
- **Der Notiz-Agent kann Bilder generieren.** Neues Werkzeug `generate_image`: Bei aktivem Bild-Generierungs-Modul (und hinterlegtem Key) kann der Agent z.B. ein Titelbild für einen Artikel erzeugen und in der Notiz per `![[bild.png]]` einbetten. Das Bild landet wie alle Agent-Ergebnisse zuerst im Staging und kommt erst per Übernahme-Klick in den Vault.
- **Skill „Webseiten-Artikel".** Neuer Katalog-Skill für Artikel im Web-Format, inklusive Kennzeichnung KI-generierter Inhalte nach EU AI Act.

### Geändert

- **Antares hat einen eigenen Einstellungs-Tab.** Die Antares-Zugangsdaten lagen bisher im edoobox-Tab „Agenten". Plugins mit eigenen Einstellungen bekommen jetzt automatisch einen eigenen Tab in der Einstellungs-Navigation (sichtbar bei aktivem Modul) — davon profitiert auch das neue WordPress-Modul.
- **edoobox-Modul entschlackt.** Der edoobox-Schalter aktiviert nicht mehr stillschweigend Marketing mit. Der Marketing-Tab behält die KI-Text-Generierung und die Bild-Auswahl; Publishing und Bild-Generierung laufen über die eigenständigen Module.

### Behoben

- **Antares-Einstellungen waren unerreichbar, wenn edoobox deaktiviert war.** Der Agenten-Tab (und damit die darin liegende Antares-Sektion) erschien nur bei aktivem edoobox-Modul.
- **„Jetzt einrichten" beim E-Mail-Feature im Vault-Tab** führte in den Agenten-Tab statt in die E-Mail-Einstellungen.

## [0.10.23-beta] - 2026-07-22

Der Notiz-Agent kann jetzt optional im Web recherchieren und zeigt vor der Übernahme, was er in den Vault schreiben würde. Dazu ein ruhigeres Editor-Design, direkte Vault-Übernahme aus dem Notes-Chat und Sicherheits-Härtung des Telegram-Moduls.

### Neu

- **Optionale Webrecherche für den Notiz-Agenten.** Pro Auftrag lässt sich eine Websuche zuschalten. Tavily ist der empfohlene Standard; alternativ funktionieren eine eigene SearXNG-Instanz oder Linkup. Der Agent darf nur Treffer des laufenden Suchlaufs abrufen, schützt lokale und interne Netze vor Zugriffen und ergänzt erfolgreiche Quellen deterministisch in der fertigen Notiz. Anbieter-Konfiguration und API-Keys bleiben im Main-Prozess; die App zeigt vor Cloud-Läufen, welche Daten an welchen Dienst gehen.
- **Artefaktvorschau vor der Übernahme.** Ergebnis-Karten des Notiz-Agenten haben jetzt einen Vorschau-Knopf: Er zeigt exakt den Inhalt, der bei „Übernehmen" in den Vault geschrieben würde — vorher wanderte die Datei ungesehen hinein. Dazu eine Provenienz-Zeile am Lauf: Modell und Datenweg (lokal oder Cloud).
- **Sichtbarer Agent-Modus.** Beim Verknüpfen eines Zielordners erklärt die KI-Leiste jetzt sichtbar, dass die KI mehrschrittig arbeitet und neue Dateien erstellt — und dass nichts ohne Übernahme im Vault landet. Die dort wirkungslosen Umschreib-Presets sind im Agent-Modus ausgeblendet.
- **Notes-Chat-Antworten in den Vault übernehmen.** Zwei neue Aktionen neben dem Kopieren-Knopf: „Als neue Notiz speichern" (landet im Standard-Notizordner und öffnet sich direkt) und „An aktuelle Notiz anhängen" — beide mit Provenienz-Callout (Frage, Modell, Datum).
- **Ruhigerer Editor mit Kontextspalte.** Die Kopfzeile konzentriert sich auf die wichtigsten Aktionen, während Zusammenhänge und Arbeitskontext in einer eigenen Seitenleiste erreichbar sind.
- **Neue Zentrale „KI & Modelle" und durchsuchbare Einstellungen.** Provider, Modelle und KI-Funktionen sind gebündelt; die Suche springt direkt zum passenden Einstellungsbereich.
- **Ausgebautes Brain.** Zustandssteuerung und Zeitstrahl machen Veränderungen des persönlichen Wissenskontexts nachvollziehbarer.

### Geändert

- **Telegram-Bot als experimentell markiert.** Das Modul bleibt enthalten und nutzbar, wird aber derzeit nicht aktiv weiterentwickelt (Kennzeichnung in den Einstellungen). Feedback ist willkommen — bei genügend Interesse wird die Entwicklung wieder aufgenommen.

### Behoben

- **Telegram-Sicherheit gehärtet.** Drei Fixes: Die Vault-Grenze der Agent-Tools ist jetzt symlink-sicher (ein Link im Vault, der nach außen zeigt, wird erkannt und abgewiesen); Schreib-Tools laufen ohne Bestätigungskanal grundsätzlich nicht mehr (fail-closed); und der Zeitplaner kann gelöschte oder geänderte Regeln nicht mehr versehentlich mit alter Konfiguration wieder einplanen.
- **Große Wissensgraphen frieren den Renderer nicht mehr ein.** Der Canvas schützt sich vor einem ungefilterten Riesen-Graphen.
- **Editor-Modusumschalter zeigt wieder Icon und Beschriftung.**

## [0.10.21-beta] - 2026-07-13

Der Zettel-Zielordner lässt sich jetzt fest einstellen — die Schnellerfassung muss den Zettelkasten nicht mehr erraten.

### Neu

- **Zielordner für Zettel frei wählbar.** In den Einstellungen unter „Schnellerfassung" gibt es neben dem Standard-Zielordner jetzt einen eigenen „Zettel-Zielordner". Ohne Auswahl gilt weiterhin die automatische Erkennung (erster Ordner, dessen Name „zettelkasten" enthält). Mit Auswahl ist der Ordner bei jedem Öffnen des Zettel-Formulars vorbelegt — und die Tag-Chips samt KI-Kandidaten werden aus genau diesem Ordner geerntet. Nützlich für Vaults ohne eigenen Zettelkasten-Ordner oder mit abweichender Struktur.

## [0.10.20-beta] - 2026-07-12

Lange Dokumente lassen sich jetzt vollständig übersetzen — die KI-Textaktionen arbeiten große Texte abschnittsweise ab, statt an Token- und Zeit-Limits abzubrechen.

### Behoben

- **KI-Übersetzung langer Dokumente bricht nicht mehr ab.** Übersetzen, OCR-Bereinigung und Lektorat scheiterten bei langen Texten (z.B. 78.000 Zeichen) an mehreren Grenzen gleichzeitig: Die Ausgabe war auf 2000 Tokens gedeckelt, das Kontextfenster wurde nicht mitdimensioniert (der Anfang des Dokuments wurde still verworfen), lokale Läufe starben nach exakt 5 Minuten an einem internen Netzwerk-Timeout und Cloud-Läufe nach 2 Minuten. Große Texte werden jetzt automatisch an Absatzgrenzen in Abschnitte zerlegt und nacheinander verarbeitet — mit Fortschrittsanzeige („3/9") im KI-Menü. Gilt für Ollama, LM Studio und Cloud (OpenRouter/LLMBase).
- **Tooltips im Code-Editor sind wieder sichtbar.** Sie öffneten nach oben und wurden vom Fensterrahmen abgeschnitten — jetzt öffnen sie nach unten.
- **EPUB-Dateien erscheinen im Dateibaum.** Exportierte EPUBs waren bisher unsichtbar. Sie zeigen jetzt ein eigenes Icon, und ein Klick öffnet sie mit der Standard-App des Systems (z.B. Apple Books).

Wichtiger Datenschutz-Fix für den Lesen-Modus: Code-Blöcke überleben das Speichern jetzt unversehrt. Ein Update wird allen Nutzern empfohlen.

### Behoben

- **Lesen-Modus zerstört keine Code-Blöcke mehr.** Beim Bearbeiten einer Notiz im Lesen-Modus verloren Code-Blöcke beim Speichern sämtliche Zeilenumbrüche — alle Zeilen klebten danach in einer einzigen (Ursache: die Zeilennummern-Darstellung rendert jede Code-Zeile als eigenes Element ohne Zeilenumbruch dazwischen, und die Rückumwandlung zu Markdown übernahm das eins zu eins). Der Fehler bestand still seit frühen Versionen und traf u.a. den Regelblock der E-Mail-Instruktionen: die festen Relevanz-Regeln (VIP-Absender, Domains, Schlüsselwörter) waren dadurch wirkungslos und die Felder in den Einstellungen leer. Die Rückumwandlung setzt die Zeilen jetzt korrekt wieder zusammen; betroffene Notizen lassen sich aus den automatischen Backups (`.mindgraph/backups/`) wiederherstellen.

Zettel in Sekunden: Die Schnellerfassung hat einen eigenen Zettel-Modus mit KI-Vorschlägen für Tags und Emoji-Cluster. Dazu PDF- und EPUB-Export für HTML-Seiten und ein ehrlicheres Tagesgedächtnis.

### Neu

- **Zettel-Modus in der Schnellerfassung.** Der Umschalter „Notiz | Zettel" im Schnellerfassungs-Fenster (Tray/Shortcut) öffnet ein Zettel-Formular: Emoji-Cluster, Titel, Zitat, eigener Gedanke und Quelle. Der Zettelkasten-Ordner wird automatisch erkannt, die häufigsten Tags der bestehenden Zettel stehen als Chips bereit, und der Button „Tags & Emojis" lässt das lokale Ollama-Modell passende Tags und einen Emoji-Cluster für den Dateinamen vorschlagen — bevorzugt aus dem gewachsenen Tag-Vokabular des Zettelkastens, editierbar vor dem Speichern. Gespeichert wird im Zettel-Format (Frontmatter mit `id`/`created`/`tags`, Sektionen Zitat / Mein Gedanke / Quelle), der neue Zettel öffnet direkt im Hauptfenster.
- **HTML-Seiten als PDF und EPUB exportieren.** Der Code-Editor bekommt für HTML-Dateien zwei Export-Buttons neben der Vorschau. Beide exportieren die fertig gerenderte Seite — mathematische Formeln (KaTeX) sind im Export bereits gesetzt. Das EPUB bettet Stylesheets, Schriften und lokale Bilder ein und enthält ein Inhaltsverzeichnis aus den Überschriften; es braucht im E-Reader kein JavaScript und funktioniert damit auch in Apple Books & Co.

### Behoben

- **Tagesgedächtnis: bloßes Öffnen ist keine Tagesarbeit mehr.** Notizen, die an einem Tag nur geöffnet wurden (Tab-Klick, wiederhergestellter Tab), erzeugen in der Tageszusammenfassung keinen Wikilink mehr — und tauchen damit nicht mehr fälschlich als „Teil deines Tages" im Arbeitskontext-Streifen fremder Notizen auf. Nur bearbeitete oder neu erstellte Notizen werden verlinkt; nur geöffnete werden weiterhin erwähnt, aber als Klartext.

Der Code-Editor überschreibt keine externen Änderungen mehr: Was andere Programme (KI-Assistenten, VS Code, Sync) an einer geöffneten Datei ändern, wird erkannt statt still verworfen.

### Neu

- **Code-Editor erkennt externe Datei-Änderungen.** Wird eine im Code-Editor geöffnete Datei außerhalb der App geändert, lädt der Editor die neue Version automatisch nach (bei ungespeicherten eigenen Änderungen erscheint stattdessen eine Wahl: „Externe Version laden" oder „Meine Version speichern"). Die HTML-Vorschau aktualisiert sich dabei mit. Vorher schrieb der Editor beim automatischen Speichern oder Tab-Wechsel seinen alten Stand zurück und überschrieb damit externe Änderungen kommentarlos — jetzt prüft jeder Speichervorgang zuerst, ob die Datei auf der Platte neuer ist.

## [0.10.16-beta] - 2026-07-10

Der Notiz-Agent scheitert nicht mehr still: Fehler stehen im Lauf-Protokoll, das Iterations-Limit wird gemeldet, und Cloud-Modelle, die den HTML-Kontrakt ignorieren, werden automatisch repariert.

### Behoben

- **Notiz-Agent: Fehlschläge sind jetzt sichtbar.** Abgelehnte oder fehlgeschlagene Tool-Aufrufe erscheinen als eigene Zeile im Schritt-Protokoll (z. B. „write_html — Fehler: …"), und wenn ein Lauf das Iterations-Limit erreicht, sagt die Abschluss-Ansicht das klar — vorher las sich der letzte Modelltext („Ich erstelle die Webseite.") wie ein laufender Prozess, obwohl der Lauf ohne Ergebnis beendet war.
- **write_html repariert Dokumentgerüste selbst.** Liefert das Modell ein komplettes HTML-Dokument statt nur des Artikel-Inhalts (real aufgetreten mit GLM 5.2), extrahiert das Tool jetzt den Body-Inhalt, statt abzulehnen — jede Ablehnung erzwang vorher eine minutenlange Neu-Generierung der ganzen Seite.
- **Merken-Button mit echtem Feedback.** Der Mitlernen-Button im Agent-Abschluss zeigt jetzt seinen deaktivierten Zustand (erst Merksatz eintippen), bestätigt erfolgreiches Speichern sichtbar mit Zielpfad („Gemerkt — Skills/Agent-Gedächtnis.md") und zeigt Fehler direkt an der Merken-Zeile — vorher schluckte ein Klick auf den scheinbar aktiven Button die Eingabe kommentarlos.

### Verbessert

- **Notiz-Agent: Iterations-Limit 8 → 12.** Recherche-lastige Aufträge (viele Notiz-Zugriffe vor dem Schreiben) haben jetzt Luft für die Schreib-Iteration plus eine Fehler-Korrektur.

## [0.10.15-beta] - 2026-07-10

Der Notiz-Agent schreibt jetzt wissenschaftliche HTML-Seiten — mit LaTeX-Formeln, nummerierten Gleichungen und SVG-Abbildungen, komplett offline.

### Neu

- **Wissenschaftliche HTML-Seiten vom Notiz-Agenten (`write_html`).** Der Notiz-Agent kann als Ergebnis eine vollständige, wissenschaftlich formatierte HTML-Seite erzeugen: LaTeX-Formeln werden client-seitig mit KaTeX gerendert (die Formeln bleiben als Quelltext editierbar), Gleichungen und Abbildungen werden automatisch nummeriert, dazu Bausteine für Abstract, Tabellen und Literaturverzeichnis sowie SVG-Grafiken im App-Design. Die Seiten öffnen direkt in der HTML-Vorschau aus 0.10.14 und funktionieren komplett offline — die KaTeX-Assets (vendored v0.16.27) werden beim Übernehmen automatisch neben die Seite kopiert. Der neue Starter-Skill „Wissenschaftliche Webseite" dokumentiert alle Template-Bausteine.

### Behoben

- **Lange KI-Antworten brechen nicht mehr nach exakt 5 Minuten ab.** Der Netzwerk-Stack des Main-Prozesses (undici) kappte nicht-streamende Chat-Anfragen nach 300 Sekunden ohne Response-Header — bei langsamen lokalen Modellen (z. B. qwen3.6:27b auf kleiner Hardware) starb jede Antwort über 5 Minuten mit „fetch failed". Chat-Completions laufen jetzt über Electrons Chromium-Netzwerk-Stack; es gilt nur noch das reguläre Anfrage-Timeout.

## [0.10.14-beta] - 2026-07-09

HTML-Dateien öffnen jetzt direkt in der App als Live-Vorschau — Standalone-Seiten, Exporte und kleine Web-Experimente lassen sich ansehen, ohne die App zu verlassen.

### Neu

- **HTML-Vorschau im Code-Editor.** `.html`-Dateien öffnen standardmäßig als gerenderte Vorschau in einer abgeschotteten Sandbox; über den Header lässt sich jederzeit zwischen Vorschau und Code umschalten und die Vorschau neu laden. Relative Ressourcen (CSS, JavaScript, Bilder neben der HTML-Datei) funktionieren; externe Links öffnen im System-Browser. Die Vorschau bleibt komplett offline: Inhalte laufen durch dieselbe Sicherheits-Prüfung wie alle Dateizugriffe, externe Hosts sind blockiert.

### Verbessert

- **Website:** Modell-Tabelle korrigiert (Qwen 3.6 27B statt 3.5).

## [0.10.13-beta] - 2026-07-09

Code-Dateien lassen sich jetzt direkt in MindGraph bearbeiten — der bisherige Nur-Lese-Viewer ist ein vollwertiger Code-Editor geworden.

### Neu

- **Code-Editor statt Code-Viewer.** Code-Dateien (TypeScript, Python, JSON, YAML, Shell u. v. m.) sind direkt in der App editierbar — mit Syntax-Highlighting für rund 150 Sprachen (Sprachmodule werden bei Bedarf nachgeladen), Suchen/Ersetzen (Cmd+F), Undo/Redo, Code-Falten im Gutter, Klammer-Paarung, Auto-Einrückung und Multi-Cursor (Alt+Klick). Gespeichert wird automatisch nach kurzer Tipp-Pause oder sofort mit Cmd+S; ungespeicherte Änderungen zeigen einen Punkt neben dem Dateinamen, und beim Tab-Wechsel geht nichts verloren. Die Syntax-Farben folgen dem App-Theme (hell und dunkel). Der Button „In VS Code öffnen" bleibt für alles, was eine echte IDE braucht.

### Verbessert

- **Website:** Neue Sektion „Große Modelle auf kleinen Rechnern" (LLMBase EU-Cloud), Praxis-Teaser aus einem Medienzentrum, neuer Blog-Beitrag „Effizienz ist ein Verstärker, kein Ziel"; abgelaufener Discord-Link entfernt.

### Behoben

- **Modul-Schalter in den Einstellungen.** Der Ein/Aus-Schalter eines Moduls öffnete dessen Konfigurations-Tab, statt das Modul umzuschalten.

## [0.10.12-beta] - 2026-07-07

LM Studio und LLMBase werden Erstklassbürger: geprüfte Modell-Empfehlungen gelten jetzt auch für LM Studio, mit LLMBase kommt ein deutscher EU-Cloud-Anbieter dazu — und ein neuer Demo-Vault zeigt alle Funktionen an einem realistischen Beispiel.

### Neu

- **LLMBase als zweiter Cloud-Anbieter (EU/DSGVO).** Neben OpenRouter lässt sich jetzt LLMBase (llmbase.ai, deutscher Anbieter — Inference ausschließlich auf EU-Servern in DE/NL/FI/CH, DSGVO-Positionierung mit AVV) freischalten: eigene Sektion in Einstellungen → KI mit API-Key (verschlüsselt via safeStorage), Modell-Auswahl und Verbindungstest. Verfügbar überall dort, wo OpenRouter verfügbar ist — Notes-Chat, Notiz-KI, Notiz-Agent, Karteikarten/Quiz und E-Mail-Analyse — jeweils als eigener Eintrag im Modell-Picker. Das Privacy-Modell bleibt unverändert: Standard ist lokal, jede Funktion braucht ihr eigenes Opt-in, E-Mail-Chat und Brain bleiben immer lokal.
- **Demo-Vault mit geführter Tour.** Neue Onboarding-Option „Demo-Vault erstellen": ein realistisches Beispiel (Medienzentrum-Szenario) mit Projekten inkl. `_STATUS.md`, terminierten Aufgaben fürs Dashboard, einem verlinkten Wissensnetz für den Graphen, Meeting-Rohmaterial für die Agent-Skills (Protokoll, Teilnehmerliste, Elternbrief, Zusammenfassung), Lernmaterial für Karteikarten/Quiz, Brain-Beispieltag und Email-Instruktionen. Die `Demo-Tour.md` führt in 10 Stationen durch alle Funktionen; die Starter-Skills werden automatisch mitinstalliert.

### Verbessert

- **Modell-Empfehlungen gelten jetzt auch für LM Studio.** Die Kompatibilitäts-Matrix erkennt LM-Studio-Modell-IDs (`qwen/qwen3.5-4b`, `…-Instruct-GGUF`, `mlx-community/…`) und ordnet ihnen die mit Ollama gemessenen Bewertungen zu — gleiche Gewichte, gleiches Verdict. Damit greift auch die Sicherheits-Sperre für ungeeignete Modelle (Hard-Lock) bei LM Studio, ebenso RAM-Warnung, MLX-Marker und Tool-Calling-Erkennung. Unbekannte Fine-Tunes erben bewusst keine Bewertung.
- **Offizielle Anbieter-Logos.** OpenRouter (echtes Split-Route-Zeichen) und LLMBase (Funken-Marke in Markenorange) erscheinen in den Einstellungen und in allen Modell-Auswahlen.
- **Website:** Texte zu lokaler KI geschärft.

### Behoben

- **Log-Rauschen beim Notiz-Öffnen.** Der Lesemodus prüfte bei jeder Notiz die optionale Annotationen-Datei („… - Annotationen.md") über einen Lesepfad, der bei fehlender Datei zwei Fehlermeldungen ins Protokoll schrieb. Fehlende Sidecar-Dateien werden jetzt still als „keine Annotationen" behandelt.

## [0.10.11-beta] - 2026-07-07

Mehr Platz zum Lesen: die Email-Detail-Ansicht ist deutlich verdichtet.

### Verbessert

- **Email-Detail-Ansicht verdichtet.** Der Kopfbereich beanspruchte bis zu 60 % der Panelhöhe, bevor der Mail-Text anfing — jetzt gehört der Platz dem Text: Anhänge standardmäßig als eine Zeile eingeklappt (Anzahl + Namen, Aktionen nach Aufklappen), die KI-Analyse als Kompaktzeile „Relevanz · Sentiment · Projekt" mit Details auf Klick (Projekt-Vorschlag bleibt direkt bestätigbar, Phishing-Warnung immer sichtbar), „Antwort erwartet" als kompaktes Badge statt Banner. Der Mail-Text hat kein inneres Scrollfenster mehr — gescrollt wird nur noch im Panel.

## [0.10.10-beta] - 2026-07-07

Der Notiz-Agent füllt jetzt amtliche Word-Formulare aus — und der Editor lässt sich weiter entrümpeln.

### Neu

- **Agent füllt Formular-Vorlagen aus (fill_docx_form).** Der Notiz-Agent kann amtliche Word-Formulare ohne Platzhalter (z. B. den Akkreditierungsantrag 2021 der hessischen Lehrkräfteakademie) zellenweise ausfüllen: Vorlage aus dem Vault, Inhalte aus der Notiz, fertige .docx als Ergebnis-Karte. Die Feld-Zuordnung liegt in der jeweiligen Skill (`Skills/<name>/references/`) — neue Formulare brauchen nur eine neue Skill, keinen Code. Die Fülllogik ist gegen die echte Vorlage validiert (Absätze, verbundene Zellen, erhaltene Zell-Formatierung); das Werkzeug erscheint nur, wenn Skills vorhanden sind.
- **Backlinks-Bereich ausblendbar.** Der Backlinks-Bereich unter dem Editor lässt sich jetzt komplett ausblenden — per Ausblenden-Knopf direkt in der Leiste oder dauerhaft über Einstellungen → Editor → „Backlinks-Bereich anzeigen". Gilt für Haupt- und Split-Editor, Standard bleibt sichtbar.

## [0.10.9-beta] - 2026-07-06

Bugfix-Release: Aufgaben-Zeilen im Lesen-Modus wurden bei wiederholtem Speichern beschädigt — das ist behoben.

### Behoben

- **Task-Text-Verdopplung im Lesen-Modus.** In Notizen mit Aufgaben (`- [ ]`) konnte der Aufgabentext beim WYSIWYG-Roundtrip (Lesen-Modus) bei jedem (automatischen) Speichern exponentiell verdoppelt und mit Backslashes überschwemmt werden (`**Titel:**` → `\*\*Titel:\*\*` → `\\*\\*…`). Ursache war eine Doppel-Ausgabe des Task-Texts durch das Task-Listen-Rendering (`label`-Element). Zusätzlich ist die Escape-Behandlung für `*` idempotent gemacht, damit bereits leicht beschädigte Notizen beim Speichern nicht weiter anwachsen. Nur Aufgaben-Zeilen waren betroffen; bereits beschädigte Notizen lassen sich aus den automatischen Backups wiederherstellen.

## [0.10.8-beta] - 2026-07-05

Command Palette, Onboarding-Verbesserungen und Agent-Härtung — der Alltag mit der App wird schneller und sicherer.

### Neu

- **Command Palette (Cmd+Shift+P).** Panels, Ansichten, Tabs und Werkzeuge per Textsuche aufrufen — kein Klickweg mehr zu den häufigsten Aktionen. Modulabhängige Einträge erscheinen nur bei aktivem Modul. Eintrag im ⋯-Menü, Shortcut-Referenz in den Einstellungen.
- **Dashboard: Aufgaben ohne Datum.** Offene Aufgaben ohne @[[Datum]] erscheinen jetzt im Aufgaben-Widget unter „Ohne Datum" — vorher waren sie schlicht unsichtbar.
- **Settings → Module: „Jetzt einrichten →".** Direktsprung vom Modul-Schalter zur Konfiguration (Email, Sprache, reMarkable, mz-suite, Antares, Smart Connections).

### Verbessert

- **Onboarding:** Willkommen-Notiz öffnet genau einmal nach Abschluss (statt bei jedem App-Start). Schrittzähler dynamisch via StepIndicator. Toter ollama.com-Link klickbar.
- **Editor:** Einmaliger Lesemodus-Hinweis komplettiert — direkt tippen möglich, Cmd+E für [[-Vorschläge und Formatierungs-Shortcuts.
- **Website:** Agent & Skills als fünfter Baustein, Deployment auf GitHub Actions umgestellt.

### Behoben

- **Notiz-Agent: kanonische Pfadgrenzen** (Codex R01–R05) — Run-Retention, atomare Übernahme, strikte Pfadnormalisierung im Staging.
- **Notiz-Agent: TOCTOU & Accept-Rollback** (Codex C01–C03) — Anhang-TOCTOU, Retention-Eviction, Rollback bei Ablehnung.

## [0.10.7-beta] - 2026-07-04

Der Notiz-Agent lernt dazu: Skills als editierbare Anleitungen im Vault, ein kuratierter Skill-Katalog — und ein sichtbares Gedächtnis, das mit jedem Lauf wächst.

### Neu

- **Agent-Skills: Anleitungen, die der Agent selbst heranzieht.** Skills sind Markdown-Dateien im Vault-Ordner „Skills" (offenes SKILL.md-Format von agentskills.io — dieselben Dateien lesen auch Claude Code, Codex, Gemini CLI u.v.m.). Der Agent bekommt nur Name und Beschreibung in den Kontext; passt ein Skill zum Auftrag, liest er die volle Anleitung selbst und folgt ihr. Genutzte Skills erscheinen im Lauf-Protokoll und als Quelle auf der Ergebnis-Karte.
- **Neuer Einstellungen-Tab „Skills".** Skills aktivieren/deaktivieren, mit einem Klick als ganz normale Notiz im Editor bearbeiten oder aus einem Template neu anlegen. Fünf deutsche Starter-Skills zum Ein-Klick-Installieren: Protokoll, Elternbrief, Tabellen-Zuordnung, Teilnehmerliste, Zusammenfassung.
- **Skill-Katalog.** Kuratierte Skills von mindgraph-notes.de direkt in den Einstellungen durchstöbern — der komplette Inhalt wird vor der Installation angezeigt, inklusive Lizenz und Quelle. Zum Start sechs Skills (CC0): Selbsttest, Literaturnotiz, Wochenrückblick, Unterrichtsentwurf, Veranstaltungs-Checkliste, Pressemitteilung.
- **Skill-Import vom Rechner.** SKILL.md-Dateien oder komplette Skill-Ordner (z. B. aus Community-Sammlungen) importieren. Enthaltene `scripts/`-Verzeichnisse werden aus Sicherheitsgründen grundsätzlich nicht übernommen — Skills sind in MindGraph reine Anleitungen, kein Code.
- **Der Agent merkt sich, was du ihm beibringst.** Nach jedem Lauf gibt es „Fürs nächste Mal merken…": Bestätigte Merksätze landen als datierte Einträge in der Notiz `Skills/Agent-Gedächtnis.md`, die in jeden künftigen Lauf einfließt. Sichtbar, editierbar, löschbar — kein verstecktes Lernen, gespeichert wird nur per Klick.
- **Skills mit Zusatzmaterial.** Skills können Referenzdateien mitbringen (`references/`, `assets/`) — der Agent listet sie beim Lesen des Skills auf und kann sie gezielt nachladen.

### Verbessert

- Der System-Prompt des Agenten stellt Nutzer-Anleitungen ausdrücklich über die eigenen Gewohnheiten des Modells („die Anleitung des Nutzers hat Vorrang").

## [0.10.6-beta] - 2026-07-04

Der Notiz-Agent ist da: Dateien und ganze Ordner als KI-Kontext, Fragen zu PDFs und Tabellen im Notes Chat — und mit Zielordner wird die Notiz-KI zum Agenten, der recherchiert und Dateien erzeugt.

### Neu

- **Kontext-Dateien für die Notiz-KI.** Über „+ Kontext" in der KI-Leiste unter der Notiz lassen sich Excel-, Word-, PowerPoint-, PDF-, Markdown-, Text- und CSV-Dateien anhängen — per Vault-Suche oder vom Computer. Ihre Inhalte fließen in den Vorschlag ein („Fasse zusammen unter Einbezug dieser Tabelle"). Zu große Dateien werden vor dem Lesen abgelehnt, lange Inhalte budgetiert gekürzt — immer mit sichtbarem Hinweis, nie stillschweigend.
- **Ordner als Kontext.** Ein ganzer Ordner als Anhang: Die KI erhält ein Manifest aller unterstützten Dateien (Name, Typ, Größe, Änderungsdatum) plus die Inhalte nach Priorität — Dateien, deren Name Begriffe aus der Anweisung enthält, zuerst, danach die zuletzt geänderten. Nicht gelesene Dateien stehen ausdrücklich im Manifest.
- **Notiz-Agent: Zielordner verknüpfen, Dateien erzeugen lassen.** Wird über „Ziel" ein Ordner verknüpft, wird aus dem Vorschlag ein Agent-Lauf: Das Modell liest die Anhänge, durchsucht bei Bedarf selbstständig den Vault (inklusive Brain-Tagesgedächtnis) und erzeugt Excel-, Word- oder Markdown-Dateien. Alles landet zuerst in einem Staging-Bereich — übernommen wird per Ergebnis-Karte mit Quellenliste, nichts schreibt ungefragt ins Vault. Mit Live-Lauf-Protokoll und Abbrechen-Button. Lokale Modelle brauchen natives Tool-Calling (z. B. qwen-Familie; ungeeignete Modelle werden mit klarer Meldung abgelehnt).
- **Fragen zu PDFs und Tabellen im Notes Chat.** Dieselbe Kontext-Zeile sitzt jetzt über der Chat-Eingabe. Die links geöffnete PDF- oder Office-Datei hängt sich automatisch als Chip an („aktuell geöffnet = Kontext"); bei PDF-Begleitnotizen kommt das Quell-PDF mit.
- **„Mit KI bearbeiten" im PDF-Viewer.** Ein Klick öffnet die Begleitnotiz und hängt das PDF automatisch als Kontext an — von der PDF-Ansicht direkt in die Arbeit.
- **OpenRouter für den Notiz-Agenten (Opt-in).** Eigenes Cloud-Opt-in „Notiz-Agent" in den OpenRouter-Einstellungen. Der Hinweis in der Leiste sagt dabei ehrlich, dass neben Auftrag und Anhängen auch die vom Agenten gelesenen Notizen an den Anbieter gehen. Lokal bleibt der Standard.

### Verbessert

- Der Agent-Staging-Bereich (`.mindgraph/agent-staging/`) ist vom Sync ausgeschlossen — unbestätigte Agent-Entwürfe bleiben auf dem Gerät, bis sie übernommen werden.
- Der Notiz-Agent erscheint als eigenes Modul in der Modell-Kompatibilitäts-Matrix (Einstellungen); Benchmarks folgen, bis dahin gilt „ungetestet" mit sichtbarem Hinweis am Modell-Picker.
- KI-Anfragen des Agenten haben ein großzügiges Zeitfenster (10 Minuten pro Schritt) — große lokale Modelle brechen nicht mehr mitten im Auftrag mit Timeout ab; der Abbrechen-Button bleibt jederzeit wirksam.

### Behoben

- **Task-Ordner-Filter:** Der Ordner-Ausschluss folgt jetzt dem Prinzip „nächster Vorfahre entscheidet" — Unterordner eines ausgeschlossenen Ordners lassen sich wieder gezielt in die Aufgabenliste aufnehmen.

## [0.10.5-beta] - 2026-07-03

E-Mail-Update: CC-Empfänger kommen jetzt an, „Allen antworten" ist da, und die Aktionsleiste funktioniert auch in schmalen Panels.

### Neu

- **CC-Empfänger werden erfasst und angezeigt.** Bisher gingen die CC-Empfänger einer E-Mail beim Abruf verloren. Jetzt zeigt die Detail-Ansicht unter dem Absender, an wen die Mail außerdem ging („An: … · CC: …"). CC landet auch in der E-Mail-Notiz im Vault, im Kontext des KI-Chats und — bei gesendeten Mails — im Empfänger-Autocomplete des Compose-Fensters. Gilt für neu abgerufene Mails; bereits abgerufene Mails haben die Information rückwirkend nicht.
- **„Allen antworten".** Neuer Button in der Detail-Ansicht, sichtbar sobald eine Mail außer dem Absender weitere Empfänger hat. Die Antwort geht an den Absender plus alle übrigen An-Empfänger, CC-Empfänger bleiben in CC — die eigenen Adressen (alle konfigurierten Konten) und Duplikate werden automatisch herausgefiltert.

### Verbesserungen

- **E-Mail-Aktionsleiste passt sich der Panel-Breite an.** Die Buttons (Antworten, Weiterleiten, Mit KI diskutieren, …) brauchten bisher ein sehr breites Panel, sonst wurden sie abgeschnitten. Jetzt brechen sie bei mittlerer Breite sauber in eine zweite Zeile um, und in schmalen Panels schalten sie auf platzsparende Icons um — die Beschriftung erscheint beim Überfahren als Tooltip.

## [0.10.4-beta] - 2026-07-02

### Fixes

- **Sync-Endlosschleife bei großen Vaults behoben.** Der Smart-Connections-Embedding-Cache (`.mindgraph/embeddings-*.json`) wurde fälschlich mitgesynct; ab einer Größe von ~78 MB sprengte er das Übertragungslimit des Sync-Servers — die Verbindung brach ab, der Sync versuchte dieselbe Datei alle 5 Minuten erneut („Upload acknowledgment timeout") und alle dahinter wartenden Dateien wurden nie übertragen. Die Caches sind jetzt vom Sync ausgeschlossen (sie werden pro Gerät neu berechnet); bereits hochgeladene Kopien räumt der nächste Sync automatisch vom Server.
- **Größen-Schranke für Sync-Uploads.** Dateien über 64 MB werden nicht mehr in die Upload-Warteschlange gelegt, sondern einmalig im Sync-Protokoll gemeldet — eine einzelne übergroße Datei kann den Sync nicht mehr dauerhaft blockieren.
- **Robusterer Sync bei Upload-Fehlern.** Ein fehlgeschlagener Upload bricht nicht mehr den gesamten Sync-Lauf ab: übrige Dateien werden weiter übertragen, das Ergebnis meldet den Teilerfolg ehrlich, und fehlgeschlagene Dateien werden beim nächsten Lauf erneut versucht.

## [0.10.3-beta] - 2026-07-02

Feinschliff nach den Excalidraw-Embeds: konfigurierbare Editor-Kopfzeile, Größen-Syntax für Embeds und vier hartnäckige UI-Fixes.

### Neu

- **Editor-Kopfzeile anpassbar.** Neue Settings-Sektion „Aktionen in der Kopfzeile" (Einstellungen → Editor): Korrektur, PDF-Export, reMarkable-Export, DOCX-Export und WordPress lassen sich einzeln ausblenden. Wer nie auf reMarkable exportiert oder kein WordPress nutzt, bekommt eine aufgeräumte Kopfzeile.
- **Größen-Syntax für Plugin-Embeds.** `![[skizze.excalidraw|400]]` begrenzt die Embed-Breite auf 400 px, `|400x300` setzt zusätzlich die Höhe — gleiche Syntax wie bei Bildern, wirkt im Lesen- und im Schreiben-Modus, und die Größe übersteht das Bearbeiten im Lesen-Modus.

### Fixes

- **Notiz-Auswahl bei aktivem Plugin-Tab.** War ein Plugin-Editor-Tab (z. B. Excalidraw) aktiv und die angeklickte Notiz bereits ausgewählt, passierte beim Klick im Dateibaum oder in der Suche nichts — jetzt kommt der Notiz-Editor zuverlässig nach vorn. Auch die PDF-/Bild-/Office-Auswahl entkam dem Plugin-Tab bisher nicht.
- **Doppelte Editoren beim Moduswechsel.** Der Wechsel Lesen→Schreiben zeigte sporadisch zwei gestapelte Editoren derselben Notiz (oben ein eingefrorener Quelltext ohne Funktion). Ursache war ein unabgesicherter Doppellauf beim Editor-Aufbau; behoben.
- **Excalidraw-Werkzeugleiste bei eingeklappter Sidebar.** Nach dem Einklappen der Seitenleiste wurde die Palette links abgeschnitten. Plugins bekommen Größenänderungen ihres Containers jetzt mitgeteilt und layouten sich neu — gilt auch für Sidebar-Breiten-Drag und Panel-Umschalten.
- **Embed-Hinweis-Chip aktualisiert sich nach Plugin-Update selbst.** Nach einem Plugin-Update auf eine Version mit Inline-Vorschau ersetzt sich der Hinweis-Chip in offenen Notizen sofort durch das gerenderte Embed (vorher musste die Notiz neu geöffnet werden).

## [0.10.2-beta] - 2026-07-02

Plugin-Dateien fügen sich jetzt nahtlos in Notizen ein: `![[skizze.excalidraw]]` rendert die Zeichnung direkt in der Notiz, `[[skizze.excalidraw]]` öffnet sie im Plugin-Editor.

### Neu

- **Inline-Embeds für Plugin-Dateien.** `![[datei.ext]]` rendert Dateien von Renderer-Plugins als Read-only-Vorschau direkt in der Notiz — im Lesen- und im Schreiben-Modus. Mit dem aktualisierten Excalidraw-Plugin (v0.2.0) erscheint die Zeichnung als eingebettete Grafik samt handgezeichneter Schriften; der „Öffnen"-Knopf am Embed springt in den Editor-Tab. Plugins ohne Inline-Vorschau zeigen einen Hinweis-Chip mit Öffnen-Aktion. Die Vorschau übersteht das Bearbeiten im Lesen-Modus unverändert.
- **Wikilinks öffnen Plugin-Dateien.** Ein Klick auf `[[skizze.excalidraw]]` im Lesen-Modus (bzw. Cmd/Ctrl+Klick im Schreiben-Modus) öffnet die Datei im zuständigen Plugin-Editor — gleiche Tab-Logik wie im Dateibaum, kein Duplikat-Tab.
- **Plugin-API 0.2.1.** Neuer optionaler Host-Hook `registerFileEmbed` für Read-only-Inline-Embeds. Rückwärtskompatibel: bestehende Plugins laufen unverändert.

### Fixes

- **Cmd/Ctrl+Klick auf Wikilinks im Schreiben-Modus funktioniert wieder.** Der Klick setzte bisher nur den Cursor (die Link-Dekoration löste sich beim Mousedown auf, bevor der Klick ausgewertet wurde) — betraf Notiz-Links genauso wie Plugin-Dateien.
- **Versions-Badge in der Titelleiste** zeigt jetzt immer die tatsächliche App-Version (vorher hartcodiert).

## [0.10.1-beta] - 2026-07-01

### Neu

- **„Neue …-Datei" für Plugin-Editoren im Kontextmenü.** Rechtsklick auf einen Ordner bietet jetzt für jedes installierte Renderer-Plugin einen Eintrag „Neue *{Name}*-Datei" (z. B. „Neue Excalidraw-Datei") — legt eine leere Datei mit der passenden Endung an und öffnet sie direkt im Plugin-Editor. Damit lässt sich z. B. eine neue Excalidraw-Zeichnung ohne Umweg direkt in der App erstellen. Funktioniert automatisch für jedes künftige Renderer-Plugin; erscheint nur, wenn das jeweilige Plugin installiert ist.

## [0.10.0-beta] - 2026-07-01

Renderer-Plugins: Plugins können jetzt eigene Editoren und Ansichten direkt im Hauptfenster darstellen — nicht mehr nur Dashboard-Widgets. Das erste ist ein Excalidraw-Zeichen-Editor. Dazu ein durchgehend neu gestaltetes Erscheinungsbild („Petrol").

### Neu

- **Renderer-Plugins.** Signierte Plugins können jetzt vollwertige Editoren und Ansichten im Hauptfenster rendern, nicht nur deklarative Widgets. Datei-Editoren melden sich für Dateiendungen an und öffnen die Datei in einem eigenen Tab.
- **Excalidraw-Plugin.** Erstes Renderer-Plugin: handgezeichneter Zeichen-Editor für `.excalidraw`-Dateien im Vault, per Katalog oder GitHub installierbar. Die Schriften sind vollständig lokal eingebettet — keine Netz-Requests.
- **Petrol-Design.** App-weit neu gestaltet: ruhigeres, dichteres Dashboard, einheitliche Einstellungen mit Umschaltern und Karten, neues 4-Knoten-Logo und abgestimmte Akzentfarben in Hell und Dunkel.

### Sicherheit

- **Renderer-Plugins signaturbasiert.** Heruntergeladenes Renderer-JS wird — wie jedes Plugin — vor dem Laden kryptografisch (Ed25519) gegen den offiziellen Schlüssel geprüft. Der Renderer-Code muss ein selbstenthaltenes Single-File-Bundle sein (kein `eval`, kein `new Function`, keine externen Importe).
- **Sauberer Lebenszyklus.** Aktivierung und Abbau von Renderer-Plugins laufen über einen bestätigten Handshake; ein fehlgeschlagener Abbau lässt das Plugin nicht in einem halb geladenen Zustand zurück.

### Verbesserungen

- Dunkelmodus-Kontrast app-weit verbessert (Editor-Leiste, Kopfzeilen-Icons, Einstellungen).
- Einstellungen → „Module & Plugins" typografisch und in der Anordnung vereinheitlicht.

## [0.9.0-beta] - 2026-06-30

Das Plugin-Release: MindGraph lässt sich jetzt mit signierten Plugins erweitern — im Katalog entdecken, per Klick installieren, automatisch aktualisieren. Dazu ein rundum aufgeräumter Einstellungen-Bereich „Module & Plugins".

### Neu

- **Plugin-Katalog (Store).** Neue „Katalog"-Sektion in Einstellungen → Module: offizielle Plugins durchsuchen (Volltext + Kategorie-Filter) und mit einem Klick installieren. Verfügbare Updates werden erkannt und ebenfalls per Klick eingespielt.
- **Plugins installieren & verwalten.** Plugins lassen sich aus dem Katalog, direkt über ein GitHub-Repo (`owner/repo`, optional mit Release-Tag) oder aus einer lokalen `.mgxplugin`-Datei installieren — inkl. Aktiv-Status, Update- und Entfernen-Funktion.
- **Plugin-Widgets.** Plugins können eigene Dashboard-/Sidebar-Widgets beisteuern (Badge, Liste, Statistik, Fortschritt …), die direkt im Dashboard erscheinen.
- **Einstellungen „Module & Plugins" neu gestaltet.** Klare Überschriften, konsistente farbcodierte Icons für jedes Modul, Toggle-Schalter statt Checkboxen und eine übersichtliche Plugins-Zone (Katalog → Installierte Plugins → Offizielle Plugins → Erweitert).
- **Antares, Edoobox und reMarkable** sind jetzt eigenständige, jederzeit zu- und abschaltbare offizielle Plugins.

### Sicherheit

- **Signierte Plugins.** Jedes Plugin wird vor der Installation kryptografisch (Ed25519) gegen den in der App fest hinterlegten offiziellen Schlüssel geprüft — zusammen mit Integritäts-, Manifest- und Kompatibilitätsprüfung. Nicht offiziell signierte Plugins werden abgewiesen.
- **Geschützter Signier-Workflow.** Offizielle Plugins werden in einem freigabepflichtigen, abgeschotteten Build-Schritt signiert; der private Schlüssel verlässt diese geschützte Umgebung nie.
- **Abhängigkeits-Updates.** Mehrere High-/Medium-Schwachstellen in mitgelieferten Paketen behoben (u. a. `ws`, `xlsx`, `nodemailer`); Sync-Server auf `ws` 8.21.0.
- **Weniger Daten in Logs.** Der edoobox-Agent schreibt keine personenbezogenen API-Rohdaten mehr in Logs oder Fehlermeldungen.

### Behoben

- **Aufgaben & Termine:** „Tags automatisch füllen" löst keinen Ollama-404 mehr aus, wenn als Modell ein Cloud-Dienst eingestellt ist.
- **Einstellungen:** Render-Schleife im Zugangsdaten-Tab behoben; keine technischen Roh-Fehlertexte mehr an den Installationsflächen.
- **Entwicklung:** Der Dev-Build nutzt jetzt standardmäßig ein isoliertes Profil und greift nicht mehr auf das Produktivprofil zu.

## [0.8.14] - 2026-06-26

reMarkable-Lesemodus: PDFs lesen sich jetzt wie ein Buch auf einem Kindle — große Schrift, in Gerätegröße.

### Neu

- **reMarkable-Buch-Export für eigene Notizen.** Neuer „reMarkable"-Button neben dem PDF-Export im Editor. Er rendert die Notiz frisch in reMarkable-Gerätegröße (157×210 mm) mit großer Serifenschrift (17 pt), viel Zeilenabstand und breiten Rändern — gestochen scharf und auswählbar, statt winziger A4-Schrift auf dem kleinen Schirm.
- **„Als Buch + Export" für externe PDFs** (reMarkable-Sidebar). Wandelt fertige PDFs (z.B. Paper) per echtem Text-Reflow in ein buchtaugliches Layout um: Der Text wird extrahiert, neu umgebrochen und in Gerätegröße mit großer Schrift gerendert, dann direkt aufs Gerät geladen. Funktioniert dependency-frei (pdfjs, kein externes Tool). Kopf-/Fußzeilen, Seitenzahlen und Export-Artefakte (Klapp-Marker, Übersetzungs-Kopfzeilen) werden automatisch herausgefiltert.

### Behoben

- **Die alte „Optimieren"-Funktion brachte nichts.** Sie machte nur eine Dateigrößen-Komprimierung (und fiel ohne installiertes Ghostscript/qpdf auf „unverändert kopieren" zurück) — die Schrift blieb winzig. Der neue Buch-Modus löst das eigentliche Problem über echtes Reflow.

### Hinweise

- Der Reflow externer PDFs nimmt **einspaltige** Dokumente an; Abbildungen und Formeln bleiben dabei außen vor (reiner Text). Das Original-PDF bleibt erhalten.

## [0.8.13] - 2026-06-26

Behebt das automatische Update auf macOS — diesmal an der eigentlichen Wurzel.

### Behoben

- **Automatische Updates auf macOS — der wirkliche Fix.** Der Update-Check lief zwar (seit 0.8.10), brach aber sofort intern mit „No published versions on GitHub" ab und meldete „kein Update verfügbar". Ursache war eine fehlerhafte Kombination zweier Update-Einstellungen (`channel = 'latest'` zusammen mit `allowPrerelease = true`): In der verwendeten electron-updater-Version führt das bei stabilen Releases dazu, dass gar keine Zielversion gefunden wird. Das ist jetzt behoben — der Update-Check findet die neueste stabile Version zuverlässig, lädt sie herunter und installiert sie beim Beenden. (Hinweis: Diese eine Version muss noch einmal von Hand installiert werden — alle bisher veröffentlichten Builds tragen den Fehler in sich und können sich nicht selbst auf diese Fassung aktualisieren. Ab dieser Version aktualisiert sich die App wieder von allein.)

## [0.8.12] - 2026-06-25

Behebt mehrere Probleme im Brain-Modus und repariert den Word-Export von Grund auf.

### Behoben

- **Brain-Modus: Schieber zum rechten Modul.** Im Brain-Modus ließ sich die Trennlinie zwischen dem Brain-Canvas und einem geöffneten Modul (Tags, Smart Connections, Posteingang, Agent …) nicht ziehen – der Schieber wurde dort gar nicht angezeigt und die Modulbreite war nicht veränderbar. Er erscheint jetzt korrekt und funktioniert wie im Editor-Modus.
- **Brain-Modus: Dateien aus dem Dateibaum öffnen.** Ein Klick auf eine Notiz (oder PDF/Bild/Office/Code) im Dateibaum schien im Brain-Modus nichts zu tun – die Datei wurde zwar ausgewählt, blieb aber hinter dem Brain-Canvas unsichtbar. Ein Klick wechselt jetzt automatisch in den Editor und zeigt die Datei an.
- **Word-Export (.docx) erzeugte beschädigte Dateien.** Notizen mit nummerierten Listen führten zu einem .docx, das Word mit „Fehler beim Öffnen der Datei" ablehnte (eine intern nicht deklarierte Nummerierung). Nummerierte Listen werden jetzt korrekt erzeugt und die Datei öffnet sich sauber.
- **Word-Export war leer.** Wurde eine Notiz exportiert, deren Inhalt noch nicht vollständig in die App geladen war, entstand ein leeres Word-Dokument. Der Export liest den Inhalt jetzt direkt von der Festplatte und ist nie mehr leer.

### Verbessert

- **Word-Export: Code-Blöcke, Callouts und Frontmatter.** Code-Blöcke werden jetzt in Monospace-Schrift ausgegeben, Obsidian-Callouts (`> [!info] …`) als farbige Box mit Titel, und der YAML-Kopf (Frontmatter) erscheint nicht mehr als roher Textblock im Dokument.

## [0.8.11] - 2026-06-25

Bessere Karteikarten, Cloud-Option dafür – und ein wichtiger Schutz gegen Karten-Verlust.

### Neu

- **Eigener Karteikarten-Generator.** Im Karteikarten-Panel gibt es einen neuen ✨-Button, der aus der aktuell geöffneten Notiz Karteikarten erzeugt – mit einem eigens dafür gebauten Prompt nach dem Atomaritätsprinzip: eine Tatsache pro Karte, kurze Frage, knappe Antwort. Bisher entstanden Karten nur als Nebenprodukt des Quiz und erbten dessen Prüfungsfragen-Stil (lange Verbund- und Aufzählungsfragen mit Fließtext-Antworten).
- **OpenRouter für Karteikarten & Quiz.** Karteikarten-/Quiz-Generierung, Antwort-Bewertung und Ergebnis-Analyse können jetzt optional über die OpenRouter-Cloud laufen. Aktivierung in Einstellungen → KI → OpenRouter über das neue Häkchen „Karteikarten & Quiz". Standard bleibt lokal (Ollama).

### Behoben

- **Karteikarten-Verlust verhindert.** Unter bestimmten Umständen (z. B. App-Neustart oder Vault-Wechsel zum falschen Zeitpunkt) konnte die Karteikarten-Datei mit einem leeren Stand überschrieben werden – Karten verschwanden. Es gibt jetzt einen doppelten Schutz: Die App speichert Karten nur noch, nachdem sie für den passenden Vault geladen wurden, und ein leerer Speicherstand kann eine gefüllte Datei nicht mehr überschreiben (mit automatischer Sicherungskopie).

## [0.8.10] - 2026-06-25

Behebt den eigentlichen Grund, warum die App auf dem Mac keine Updates mehr fand.

### Behoben

- **Automatische Updates auf macOS — der echte Fix.** Der Update-Check brach intern sofort mit einem Fehler ab und meldete „kein Update verfügbar", obwohl längst eine neuere Version bereitstand. Ursache war ein Lade-Problem des Update-Moduls, das mit der Startbeschleunigung der letzten Versionen eingeschleppt wurde (das Modul wurde nicht mehr korrekt referenziert). Das ist jetzt behoben und der Update-Mechanismus läuft wieder vollständig durch. (Hinweis: Diese eine Version muss noch einmal von Hand installiert werden — alle bisher veröffentlichten Builds waren von dem Fehler betroffen und können sich nicht selbst aktualisieren. Ab dieser Version aktualisiert sich die App wieder von allein.)

## [0.8.9] - 2026-06-24

Einmalige Version, die alle bisherigen Mac-Installationen wieder ans automatische Update anschließt.

### Behoben

- **Automatische Updates auf macOS — Rettung für bestehende Installationen.** Frühere Beta-Versionen konnten neue Updates auf dem Mac grundsätzlich nicht finden (der Update-Mechanismus übersprang alle Beta-Releases). Diese Version ist bewusst ohne „-beta"-Kennzeichnung veröffentlicht, damit sie von den alten Installationen erkannt und automatisch eingespielt wird. Ab hier funktioniert das automatische Update wieder dauerhaft — auch für künftige Vorabversionen.

## [0.8.8-beta] - 2026-06-24

Auto-Updates funktionieren auf dem Mac wieder zuverlässig.

### Behoben

- **Automatische Updates auf macOS.** Beta-Versionen prüften wegen ihres „-beta"-Namens auf einem falschen Update-Kanal und fanden deshalb keine neuen Versionen — der Update-Check lief still ins Leere. Die App liest jetzt immer den richtigen Kanal und akzeptiert Beta-Updates korrekt. (Hinweis: Diese eine Version muss noch einmal von Hand installiert werden; ab dann aktualisiert sich die App wieder von selbst.)

## [0.8.7-beta] - 2026-06-24

Der Notes-Chat kann dich jetzt nicht nur begleiten, sondern auf den Zahn fühlen — und nimmt längere Eingaben endlich ohne Gequetsche an.

### Neue Features

- **Grill-Modus im Notes-Chat.** Neben „Direkt" und „Sokratisch" gibt es einen dritten Modus: einen strengen Prüfer. Während der sokratische Dialog dich wohlwollend führt, testet der Grill unerbittlich, ob du einen Text wirklich verstanden hast — er verlangt Belege aus dem Text, lässt vage Antworten nicht durchgehen und deckt bei Fehlern oder Lücken die richtige Lesart auf. Auf „Bilanz" gibt er ein ehrliches Verständnis-Urteil (sicher / oberflächlich / falsch / übersehen).

### Verbessert

- **Mitwachsendes Eingabefeld im Notes-Chat.** Das Eingabefeld wächst jetzt mit längerem, zusammenhängendem Text mit, statt auf eine Zeile beschränkt zu bleiben — bis zu einer komfortablen Höhe, danach wird intern gescrollt.

## [0.8.6-beta] - 2026-06-24

Dein Telegram-Bot meldet sich jetzt von selbst zur richtigen Zeit — und merkt sich, mit wem er es zu tun hat.

### Neue Features

- **Geplante Briefings & Überfällig-Checks (Telegram).** Lege Zeitpläne an (z. B. werktags um 7:00), zu denen dir der Bot automatisch dein Morning-Briefing oder eine Liste überfälliger Aufgaben schickt. Bewusst nur lesend — der Agent informiert, du entscheidest. Der Zeitplan übersteht jetzt auch App-Neustarts: einmal aktiviert, kommt er beim nächsten Bot-Start von selbst wieder hoch.
- **Agent-Gedächtnis (Telegram).** Hinterlege feste Fakten über dich (Sprache, Antwort-Stil, Vault-Struktur …), die der Agent bei jeder Antwort berücksichtigt — ohne sie jedes Mal neu erklären zu müssen.

### Verbessert

- **Bot nutzt deinen Brain-Ordner.** `/briefing`, `/brain` und die geplanten Briefings lesen jetzt den in den Einstellungen gewählten Brain-Ordner, statt einen festen Standardpfad anzunehmen — wichtig, wenn du dein Tagesgedächtnis verlegt hast.
- **Ehrlichere RAM-Warnung.** Ein lokales Modell, das den Arbeitsspeicher bis auf den letzten Rest füllt, wird jetzt korrekt als zu groß gewarnt (vorher rutschte der Grenzfall still durch und konnte das System ins Swap drücken).

### Unter der Haube

- **Sicherheitsnetz für kritische Pfade.** Reine Logik auf den heikelsten Stellen — Sync-Verschlüsselung, Datei-Abgleich, Aufgaben-Parser, Modell-Eignung und der neue Telegram-Scheduler — ist jetzt mit automatisierten Tests abgesichert, damit künftige Änderungen dort nicht still etwas kaputtmachen.

## [0.8.5-beta] - 2026-06-24

Ein ruhigeres, einheitlicheres Bild: alle Seitenpanels tragen jetzt denselben Kopf — dazu eine stille Härtung im verschlüsselten Sync.

### Verbessert

- **Einheitlicher Panel-Look.** Aufgaben, Tags, Notes-Chat, Smart Connections, Recherche, Posteingang, Überfällig und der Veranstaltungs-Agent teilen sich nun einen gemeinsamen Panel-Kopf: farbiges Modul-Symbol links, ruhig gerahmte Aktions-Buttons rechts. Kein Modul tanzt mehr aus der Reihe.

### Sicherheit

- **Größerer Salt-Raum im Sync.** Die Vault-Kennung, aus der der Verschlüsselungs-Salt abgeleitet wird, ist von 64 auf 128 Bit gewachsen — das schließt gezielte Vorberechnungen gegen eine bekannte Kennung aus. Bestehende Vaults bleiben unverändert gültig, es ist keine Neu-Verschlüsselung nötig.

## [0.8.4-beta] - 2026-06-23

Dein lokales Tagesgedächtnis (Brain) wird endlich sichtbar — und rote Arbeitsnotizen bekommen einen ruhigen Kontext-Streifen, der dir zeigt, woran du gerade dran bist.

### Neue Features

- **Arbeitskontext bei roten Notizen.** Öffnest du eine 🔴-Notiz, erscheint leise unter dem Editor ein „Arbeitskontext"-Streifen: das zugeordnete Projekt (per Stichwort erkannt, auch bei Mail-/Inbox-Notizen außerhalb des Projektordners), die dazugehörigen Notizen aus dem Projektordner, deine roten Annotationen und offene Aufgaben. Rein lokal, ohne KI, ohne Wartezeit — und wenn nichts Passendes da ist, bleibt er einfach unsichtbar.
- **Brain-Notizen sind jetzt erkennbar.** Die Tageszusammenfassungen deines lokalen Gedächtnisses hießen bisher nur „17" und gingen unter. Neu: ein eigenes rosa Gehirn-Symbol und ein sprechendes Datum („17. Mai") überall — in Backlinks, im Editor-Kopf, in der Dateiliste und in den Tabs.
- **Brain im Kontext.** War eine Notiz Teil eines deiner Brain-Tage, zeigt der Arbeitskontext-Streifen das nun aktiv an („Teil deines Tages am 17. Mai") — ein Klick öffnet die volle Tagessynthese. So kommt dein Tagesgedächtnis zu dir zurück, statt still im Ordner zu liegen.

## [0.8.3-beta] - 2026-06-22

Annotieren im Lesen-Modus — Zotero-artig: markieren, einfärben, und alle Markierungen sammeln sich automatisch in einer eigenen Notiz, mit der du im Notes-Chat weiterarbeiten kannst. Dazu eine KI-Aktion, die OCR-Texte aufräumt.

### Neue Features

- **Annotationen im Lesen-Modus.** Text mit der Maus markieren, Rechtsklick → „Annotieren" in vier Farben. Jede Markierung wandert mit Zitat, Seitenzahl und Rückverlinkung in eine co-lokierte Sammeldatei „&lt;Notiz&gt; - Annotationen.md" — direkt im Notes-Chat als Kontext nutzbar. Die Markierungen sind eine reine Anzeigeschicht: deine Quellnotiz bleibt unverändert (wichtig für OCR-Notizen, die du neu übersetzen oder aufräumen willst), und beim erneuten Öffnen erscheinen die Highlights automatisch wieder an Ort und Stelle. Eine Markierung anklicken entfernt sie wieder — aus der Sammeldatei und aus der Ansicht.
- **Seitengenaue Zitate.** Bei per Vision-OCR erstellten Notizen wird die Seitenzahl automatisch aus den Seitentrennern bestimmt, sodass jede Annotation eine korrekte Quellenangabe (Seite + Rücklink) trägt.
- **„OCR aufräumen" als KI-Aktion.** Eine neue Aktion im KI-Kontextmenü des Editors glättet OCR-Texte — korrigiert Erkennungsfehler, stellt Absätze und Zeichensetzung wieder her — ohne den Inhalt zu verändern, etwas zu erfinden oder neu zu übersetzen. Lokal (Ollama) oder via LM Studio.

## [0.8.2-beta] - 2026-06-20

Härtungs- und Aufräum-Release mit Fokus auf schwache Hardware (8-GB-Macs) und vollständige englische Übersetzung.

### Neue Features

- **RAM-Warnung am Modell-Picker.** Wählst du ein Modell, das nicht in den verfügbaren Arbeitsspeicher passt (z. B. ein 22-GB-Modell auf einem 8-GB-Gerät), warnt die App jetzt sichtbar — statt dass das System beim Laden ins Swap läuft und einfriert. Die Warnung erscheint an der Mail-Analyse, am globalen Modell und in der Kompatibilitäts-Sektion. Cloud-Modelle (OpenRouter) lösen keine Warnung aus.

### Verbesserungen

- **Vollständige englische Übersetzung.** Zahlreiche bisher fest deutsche UI-Texte folgen jetzt der gewählten Sprache — insbesondere die **Rechtsklick-Kontextmenüs** (Ausschneiden/Kopieren/Einfügen/Alles auswählen) und das Datei-Kontextmenü, außerdem Editor, Viewer (PDF/Office/Bild), Vorlagen-/Schnellauswahl, Workflow-Canvas, Telegram-Einstellungen, Zotero-Suche und weitere. (~227 Texte ergänzt.)
- **Schlankere App.** Der KI-Onboarding-Coach und der Coach-Chat wurden entfernt — sie setzten ein bereits installiertes KI-Modell voraus (Problem genau beim Erststart) und umgingen die zentrale Modellwahl. Das Onboarding läuft jetzt über den klassischen, verlässlichen Ablauf.

### Fixes

- **Kontextmenüs blieben auf Englisch deutsch.** Das native Rechtsklick-Menü war fest deutsch verdrahtet und ignorierte die Sprachwahl — behoben.

## [0.8.1-beta] - 2026-06-20

Optionales **Cloud-KI-Backend via OpenRouter** für schwache Hardware (8-GB-Macs etc.), bei der lokale Modelle für komplexe Analysen zu langsam sind. Der Default bleibt strikt lokal — Cloud ist ein **bewusstes Opt-in pro Funktion**, damit die Privacy-Story „du entscheidest, wo deine Daten liegen" intakt bleibt. Das Brain-Modul bleibt **immer lokal**.

### Neue Features

- **OpenRouter als Cloud-Backend (opt-in).** In den Einstellungen → KI aktivierbar: API-Key hinterlegen, Modell wählen (mit Markierung kostenloser `:free`-Modelle + Filter), Verbindung testen. Verfügbar für **Mail-Analyse**, **Notes Chat** (streamend) und die **Inline-Notiz-KI** (Macher-Leiste + Kontextmenü) — jeweils mit klarer Datenschutz-Bestätigung („Inhalte verlassen deinen Rechner"), bevor etwas in die Cloud geht.
- **OpenRouter direkt im Modell-Picker.** Cloud erscheint als ganz normaler Eintrag „☁️ OpenRouter · <Modell>" zwischen den lokalen Modellen — ein Dropdown, kein versteckter Schalter. Mit echtem OpenRouter-Logo.
- **Schonmodus automatisch auf schwacher Hardware.** Geräte mit weniger als 16 GB RAM aktivieren den Mail-Schonmodus einmalig selbst (reversibel) — kein stiller Modell-Tausch.

### Verbesserungen

- **Echte Logos statt Emoji im Mail-Analyse-Modell-Picker.** Der Picker zeigt jetzt Hersteller-Logos, Apple-Silicon-(MLX)- und Favoriten-Marker als SVG sowie den Eignungs-Status als farbigen Punkt.
- **Klare Cloud-Fehlermeldungen.** Rate-Limits (429), fehlendes Guthaben (402) und ungültige Keys (401) werden verständlich erklärt; Reasoning-Modelle, die kein sauberes JSON liefern, geben einen konkreten Hinweis statt einer kryptischen Meldung.

### Fixes

- **Zuverlässiger Wechsel zwischen lokalem Modell und OpenRouter in der Mail-Analyse.** Vorher konnte nach einem Wechsel die alte Einstellung greifen — jetzt ist die Auswahl im Picker die alleinige, eindeutige Quelle.
- **Sichtbare Hinweise statt stillem Scheitern**, wenn kein Analyse-Modell konfiguriert ist oder ein gesperrtes Modell gewählt wurde.

## [0.8.0-beta] - 2026-06-18

Großes Redesign- und KI-Release: hellere Oberfläche, echte Hersteller-Logos und eine neue KI-„Macher-Leiste", die nach dem Prinzip **„Vorschlag statt Autopilot"** arbeitet — die KI schlägt vor, du übernimmst oder verwirfst.

### Neue Features

- **KI-Macher-Leiste unter jeder Notiz (`⌘⇧A`).** Anweisung tippen oder Preset wählen (Umschreiben / Kürzen / Strukturieren / Ton) → die KI erzeugt einen Vorschlag, der als **Block-Diff** (rot raus / grün rein) angezeigt wird. Du **übernimmst oder verwirfst** — nichts wird automatisch ersetzt, alles ist über ⌘Z + Auto-Backup umkehrbar. Standardmäßig eingeklappt, damit das Lesen ruhig bleibt.
- **Modellwahl direkt in der Leiste.** Wähle pro Umschreibung das Modell (mit Hersteller-Logo), ohne deinen globalen Standard zu ändern.
- **Provenienz & Authorship.** Jede KI-Bearbeitung schreibt Modell und Datum ins Frontmatter; der Notiz-Kopf zeigt einen Chip „🧑 von dir" bzw. „KI-bearbeitet · <Modell>". Im Diff ist das Entfernte „dein Text", das Neue trägt das Modell-Logo.
- **Ambiente Tag-Vorschläge (auf Knopf).** „Tags vorschlagen" liest die Notiz und bietet 3–7 Tags als Bestätigungs-Chips an — jeder wird einzeln per Klick ins Frontmatter `tags:` übernommen.
- **LanguageTool-Ein-Klick-Korrektur.** Neuer „Korrigieren"-Knopf wendet die beste Korrektur auf alle Fehler an (in allen Editor-Modi inkl. Lesen), mit grünem Aufblitzen der korrigierten Stellen.

### Design / Verbesserungen

- **Helleres, ruhigeres „Codex-Clean"-Design.** Weiße/kühle Flächen statt Beige, dezenter Ink-Akzent, blau nur für Links/Fokus, feine Hairline-Rahmen, reduzierte Schatten. Sidebar und rechte Panels heben sich durch einen kühlen Grauton ab, sodass der Editor als „Seite" davor schwebt. Bestehende Nutzer werden einmalig vom alten Beige/Terracotta-Default auf Weiß/Ink migriert; eigene Farbwahl bleibt erhalten.
- **Echte Hersteller-Logos für Modelle.** Qwen, Gemma, Mistral, DeepSeek, Cohere, Meta (Llama), Microsoft (Phi) und OpenAI als offizielle Marken (MIT-lizenziert) im Modell-Picker, an Provenienz-Chips und in der Kompatibilitäts-Legende. Apple-/Stern-Marker durchgängig als SVG statt Emoji.
- **Aufgeräumte obere Leiste.** Die selteneren Werkzeug-Icons wandern in ein „⋯"-Überlaufmenü; Schnellerfassung, Posteingang, Überfällig, Einstellungen und Hilfe bleiben sichtbar. Settings-Navigation in vier klarere Gruppen umsortiert (inkl. „Konto & Sync").
- **E-Mail-Text steht wieder auf weißem Grund** (klar lesbar, klickbare Links).

### Fixes

- **Notizwechsel im Lesen-Modus zeigte den falschen Inhalt.** Beim Umschalten auf eine andere Notiz erschien der neue Titel, aber der alte Text — die Vorschau-Sperre wurde beim Laden nicht zurückgesetzt. Behoben.

## [0.7.30-beta] - 2026-06-12

### Fixes

- **Schreiben-Modus korrumpiert Dokumente nicht mehr beim Tippen.** Der schwerwiegendste Editor-Bug bisher: Versteckte Syntax-Marker (z. B. das `## ` einer Überschrift) ließen den Browser-Cursor vor den unsichtbaren Bereich kollabieren — die nächste Eingabe landete an der falschen Stelle im Dokument. `## Gliederung` wurde so zu `Gliederung`, Zeilen verschmolzen miteinander und verwaiste `## `-Marker sammelten sich unsichtbar am Dateiende. Syntax-Marker werden jetzt auf der aktiven Zeile angezeigt (wie in Obsidian) und beim Verlassen der Zeile wieder versteckt.
- **`##`-Überschriften lassen sich im Schreiben-Modus wieder tippen.** Das Tag-Vorschlags-Popup öffnete bei `#` am Zeilenanfang, schloss wegen eines Stale-State-Bugs nie wieder und fing Enter/Tab ab — statt eines Zeilenumbruchs wurde ein Tag eingefügt. Das Popup schließt jetzt zuverlässig und öffnet am Zeilenanfang erst, wenn ein Tag-Zeichen folgt (`#tag` geht weiterhin, `## ` triggert nichts mehr).
- **Keine verschluckten Zeichen mehr durch den Datei-Watcher.** Speichert die App während des Tippens automatisch, kam der Watcher-Roundtrip (Speichern → Dateiüberwachung → Store) teils mitten in der Eingabe an und überschrieb das Dokument mit einem veralteten Stand. Der Editor ist jetzt die Autorität, solange er ungespeicherte Änderungen hat.
- **Neue Notizen öffnen direkt im Schreiben-Modus.** Frisch erstellte (leere) Notizen öffneten im Lesen-Modus — dort getipptes Markdown wurde vom WYSIWYG-Roundtrip escaped (`\##`) und war damit dauerhaft kaputt. Leere Notizen starten jetzt editierbar; gefüllte Notizen öffnen weiterhin im Lesen-Modus.
- **Dateibaum im Pfad-Modus zeigt den Dateinamen wieder an.** Bei tiefen Ordnern wurde der volle Pfad rechts abgeschnitten und jede Zeile zeigte nur dasselbe Ordner-Präfix. Jetzt schrumpft das gedimmte Präfix zuerst, der Dateiname bleibt immer lesbar; Endung und 🔴🟢🔵-Marker werden wieder korrekt behandelt.
- **Email-Relevanz-Scoring gehärtet.** Der „Nur relevante"-Filter nutzt die eingestellte Schwelle statt eines eingefrorenen Flags, gesendete Mails aus dem IMAP-Sent-Ordner zählen als Antwort-Evidenz, Sende-Zeitpunkte überleben die 30-Tage-Aufbewahrung, und der VIP-Floor greift nur noch bei Adress-Match — ein gespoofter Anzeigename kann das Injection-Veto nicht mehr aushebeln. Analyse-Läufe schreiben zudem per Merge statt Komplett-Rückschreib: Erledigt-Häkchen und frisch abgerufene Mails gehen bei langen Läufen nicht mehr verloren, und die neuesten Mails werden zuerst analysiert.

### Verbesserungen

- **Email-KI-Chat und Notes-Chat funken sich nicht mehr dazwischen.** Der Email-Chat streamt auf eigenen Kanälen — beide Chats können gleichzeitig offen sein. Außerdem findet der Email-Chat-Kontext jetzt auch Notizen, deren Inhalt noch nicht geladen war, und behandelt Umlaute sowie Grußfloskeln bei der Stichwort-Suche korrekt.
- **Falt-Steuerung im Editor modernisiert.** Überschriften-/Listen-Faltung nutzt jetzt CodeMirrors eingebaute Fold-Infrastruktur (Pfeile in der Gutter statt Elemente im Textfluss) — robuster gegen Eingabefehler im Editor.
- **Erste automatisierte Tests im Projekt.** Vitest eingeführt; 19 Regressionstests decken den Hybrid-Relevanz-Scorer ab (Floors vs. Boosts, Injection-Veto, VIP-Spoofing-Schutz, Antwort-Statistiken).

## [0.7.29-beta] - 2026-06-10

### Verbesserungen

- **Windows-Terminal grundlegend verbessert.** Das integrierte Terminal nutzt jetzt PowerShell 7 (`pwsh`), falls installiert — deutlich sauberere Darstellung und besseres UTF-8-Verhalten als die alte Windows PowerShell 5.1, die weiterhin als Fallback dient. Außerdem startet das Terminal auf allen Plattformen direkt im Vault-Ordner statt im Benutzerverzeichnis.
- **KI-Tool-Erkennung unter Windows: natives Claude Code zuerst.** Claude Code läuft inzwischen nativ unter Windows und ist dort die zuverlässigste Wahl — der 🤖-Button bevorzugt jetzt natives `claude`, dann natives `opencode`, und erst danach den Umweg über WSL. Der Installationsordner des nativen Claude-Code-Installers (`%USERPROFILE%\.local\bin`) wird im Suchpfad berücksichtigt.
- **WSL-Start direkt im Vault.** Kommt doch WSL zum Einsatz, wird das KI-Tool mit `wsl --cd "<Vault>"` gestartet und arbeitet sofort auf dem Windows-Vault (via `/mnt/…`), statt im WSL-Home zu landen.

### Fixes

- **„Zum Vault wechseln"-Button (📁) funktionierte unter Windows nicht.** Der Befehl nutzte `&&`, das Windows PowerShell 5.1 nicht versteht — jetzt shell-neutral mit `;`.
- **Compose-Autocomplete vergisst keine Empfänger mehr.** Empfänger gesendeter Mails werden dauerhaft in `.mindgraph/contacts.json` gespeichert und überleben damit die Aufbewahrungsfrist von `emails.json` — selten angeschriebene Adressen verschwinden nicht mehr nach 30 Tagen aus dem Vorschlags-Dropdown. Die Kontaktliste wird zudem bei jedem Öffnen des Compose-Fensters neu aufgebaut, sodass frisch verwendete Adressen sofort auftauchen.

## [0.7.28-beta] - 2026-06-09

### Fixes

- **Arbeitszeit-Berechnung erkennt jetzt das gängige Journal-Format.** Die in 0.7.27 eingeführte automatische Arbeitszeit-Berechnung griff nur bei `Start:`/`Ende:`-Zeilen mit der Zeit außerhalb der Fett-Markierung. Sie erkennt jetzt auch `Startzeit:`/`Endzeit:`, die Zeit innerhalb der Sternchen (`**Startzeit: 07:53**`), zieht die `Pause:`-Zeile ab und findet das Arbeitszeit-Feld auch, wenn die Pause-Zeile dazwischen steht.
- **Arbeitszeit bleibt im Lesen-Modus erhalten.** Im WYSIWYG-Lesemodus wurde ein berechneter Wert vom HTML→Markdown-Roundtrip wieder mit Leer überschrieben. Die Berechnung läuft jetzt auch in diesem Pfad, die Ansicht wird aktualisiert, und vor dem Wert steht genau ein Leerzeichen.
- **`{{date:…}}`-Vorlagen-Token liefert wieder ein korrektes Datum.** Das Format wurde komplett kleingeschrieben, wodurch z. B. `{{date:YYYYMMDDHHmm}}` zu kaputten Werten wie `yyyy44ddhh44` führte. Großbuchstaben-Formate (`YYYY`, `MM`, `DD`, `HH`) bleiben jetzt case-sensitiv erhalten.
- **Tagesnotiz wird nicht mehr überschrieben.** Der „Tagesnotiz öffnen"-Button erkannte eine bereits vorhandene Notiz nicht (Pfad-Vergleich absolut statt vault-relativ) und legte sie bei jedem Klick neu aus der Vorlage an — der Tageseintrag ging dabei verloren. Zusätzlich wurde die Notiz mit falschem (wurzel-relativem) Pfad geführt, was zu Speichern im Vault-Wurzelordner und Nachlade-Fehlern führte. Beides behoben.

## [0.7.27-beta] - 2026-06-09

### Features

- **Automatische Arbeitszeit-Berechnung im Editor.** Stehen in einer Notiz direkt untereinander die Zeilen `Start: HH:MM`, `Ende: HH:MM` und `Arbeitszeit:`, füllt der Editor das Arbeitszeit-Feld beim Tippen automatisch mit der berechneten Dauer (z. B. `8h 30m`). Die Berechnung läuft auch über Mitternacht hinweg korrekt, und Markdown-Auszeichnungen (Aufzählungspunkte, **fett**) an den Zeilen bleiben erhalten.

## [0.7.26-beta] - 2026-06-07

### Verbesserungen

- **Neues lokales Modell bewertet: Gemma 4 12B (MLX).** Das Apple-Silicon-optimierte `gemma4:12b-mlx` (~10 GB) wurde komplett gegen alle Modul-Benchmarks getestet und ist jetzt mit echten Eignungs-Badges im Modell-Picker hinterlegt — kein „❔ ungetestet" mehr. Ergebnis: **geeignet** für Mail-Task-Extraktion, Mail-Zusammenfassung, Dashboard-Snapshot und Projekt-Status (bei der Aufgaben-Extraktion das bisher stärkste Gemma — inkl. korrekter „wer macht was"-Zuordnung und sauber abgewehrter Prompt-Injection), **mit Vorbehalt** fürs Brain-Tagesresümee. Außerdem in die Empfehlungs-/Download-Liste aufgenommen.

## [0.7.25-beta] - 2026-06-07

### Features

- **Workflow Canvas: mehrere Workflows verwalten.** Du kannst jetzt beliebig viele Workflows nebeneinander pflegen — ein Auswahl-Menü in der Werkzeugleiste zum Wechseln, plus „+ Neu", „Duplizieren", „Beispiel" und „Löschen". Alle Workflows werden gemeinsam gespeichert; der zuletzt aktive wird beim Öffnen wiederhergestellt.
- **Alle aktivierten Workflows reagieren auf ihre Auslöser — nicht nur der gerade geöffnete.** Bisher feuerten Mail-/Termin-/Mahnungs-/Buchungs-/Aufgaben-Auslöser nur für den im Canvas ausgewählten Workflow. Jetzt laufen alle aktivierten Workflows mit, solange der Canvas-Tab offen ist (Zeitpläne ohnehin im Hintergrund). Externe Quellen werden dabei nur einmal abgefragt.
- **edoobox & Antares: persönlicher Entwurf pro Vorgang.** Bei einer neuen edoobox-Anmeldung entsteht ein Bestätigungsentwurf mit Teilnehmer-Kontakt (Name/E-Mail), bei einer überfälligen Antares-Rückgabe ein höflicher Erinnerungsentwurf — beide landen wie gewohnt zur menschlichen Prüfung im Compose-Fenster, du sendest selbst.

### Verbesserungen

- **Privacy: Cloud-Modelle für Workflow-KI mit persönlichen Daten gesperrt.** Gehostete Ollama-Cloud-Modelle (`:cloud`/`-cloud`) würden Prompt-Inhalte an Ollama-Server schicken. KI-Schritte in Workflows weisen solche Modelle jetzt ab — deine Mail-/Buchungs-/Mahnungs-Inhalte verlassen den Rechner nicht. Lokale **und** selbst-gehostete (On-Prem/Edge) Modelle laufen unverändert weiter, da der Schutz am Modell-Tag und nicht am Server-Standort ansetzt.
- **Bausteine-Palette aufgeräumt.** Verstellbare Breite, farbige Port-Punkte (gleiche Farbe = verbindbar) und ausführliche Tooltips. Ein Baustein wird nur dann als verfügbar angezeigt, wenn das zugehörige Modul **aktiviert UND eingerichtet** ist.

### Fixes

- **Fehlgeschlagene Läufe blockieren eine Mail nicht mehr dauerhaft.** Ein Vorgang wird erst als „erledigt" markiert, wenn der Lauf erfolgreich war — ein vorübergehender Fehler (Ollama aus, ungeeignetes Modell) lässt die Mail beim nächsten Versuch wieder erscheinen.
- **Antwort-Entwürfe gehen an die richtige Adresse.** Der Empfänger wird aus der beschrifteten Kontaktzeile bzw. dem korrekten Absender übernommen; eine zufällig im Mailtext stehende Adresse wird nicht mehr fälschlich als Empfänger gesetzt, und ein Lauf ohne Quell-Mail adressiert nicht mehr an die gerade markierte Inbox-Mail.
- **„Beispiel" fügt genau einen Workflow hinzu** (statt aller Vorlagen auf einmal); manuelle Testläufe der edoobox-/Antares-Beispiele erzeugen jetzt einen sinnvollen Entwurf statt eines leeren.

## [0.7.24-beta] - 2026-06-06

### Features

- **Projekt-RAG: deine Projektordner semantisch befragen (vollständig lokal).** Neues opt-in Modul „Projekt-RAG". Der Inhalt eines Projektordners wird gechunkt und lokal eingebettet (bge-m3), sodass du den Ordner in natürlicher Sprache befragen kannst — und eine fundierte Antwort mit **klickbaren Quellenangaben** bekommst, die direkt zur Notiz springen. Erreichbar an vier Stellen: im **Dashboard** („💬 Fragen" pro Projekt), im **Notes-Chat** (neuer Kontext-Modus „Projekt"), als **Telegram-Tool** (`project_ask`) und als **Workflow-Baustein** (`Projekt-RAG abfragen`). Der Index entsteht on-demand pro Projekt, aktualisiert sich inkrementell und bleibt gerätelokal (vom Sync ausgeschlossen). Embedding **und** Antwort laufen ausschließlich über `localhost` — kein Cloud-Dienst, deine Projektinhalte verlassen den Rechner nie. Die Trefferqualität wurde mit einem eigenen Mess-Harness datengetrieben optimiert (reines semantisches Ranking schlägt das frühere Keyword-Mischen).
- **Projektwissen fließt in bestehende Funktionen.** Mail-Antwortentwürfe und der wöchentliche Projekt-Status („Crystallizer") ziehen jetzt die relevantesten Auszüge aus dem Projektordner heran (inklusive Unterordner-Notizen), und bei mehrdeutiger Mail→Projekt-Zuordnung werden die Vorschläge semantisch sortiert — alles additiv, mit der bisherigen Keyword-Logik als Sicherheitsnetz.
- **Automatischer Brain-Tagesabschluss.** Das Brain kann den Tagesabschluss jetzt automatisch zu einer einstellbaren Uhrzeit erzeugen (Einstellungen → Brain). Läuft die App zu dem Zeitpunkt nicht, wird er beim nächsten Start nachgeholt; pro Tag entsteht nur eine automatische Notiz, bestehende werden nie überschrieben. Der manuelle Button bleibt als Fallback. Wie immer ausschließlich lokal über Ollama.

### Fixes

- **Antworten mit Reasoning-Modellen (Qwen 3.x / Gemma 4).** Bei der Projekt-Abfrage kam mit Reasoning-Modellen die richtige Quelle, aber kein Antworttext — die Ausgabe landete im internen „Thinking"-Kanal. Das Denken wird für diesen Schritt jetzt deaktiviert, sodass eine vollständige Antwort erscheint.

## [0.7.23-beta] - 2026-06-04

### Features

- **Aufgaben & Termine: Karten nach Dringlichkeit eingefärbt.** Das Panel „Aufgaben & Termine" färbt die Kärtchen jetzt vollflächig nach Dringlichkeit — überfällig rot, heute orange, geplant blau, mit farbiger Kante, passendem Häkchen und farbcodierten Abschnittstiteln. Auf einen Blick erkennbar, was brennt. Funktioniert in hellem und dunklem Design.
- **„Geplant" feiner untergliedert.** Die lange „Geplant"-Liste ist jetzt in **Diese Woche / Nächste Woche / Später** aufgeteilt (Wochengrenze montags), nah liegende Aufgaben ohne Jahresangabe, weiter entfernte mit. Aufgaben ohne Fälligkeitsdatum werden im Panel ausgeblendet, damit der Fokus auf den terminierten Dingen bleibt.
- **KI-Tags für Aufgaben (vollständig lokal).** Neuer Button „Tags füllen" sowie ein „✨" pro Karte schlagen mit dem lokalen Ollama-Modell passende Schlagwörter vor und schreiben sie direkt in die Aufgabe. Bestehende Vault-Tags werden bevorzugt (konsistenter Tag-Bestand), generische Tags gefiltert. Läuft ausschließlich über `localhost` — Mail-Inhalte verlassen den Rechner nie — und wird durch die Modell-Eignungsmatrix abgesichert (ungeeignete Modelle werden abgewiesen). Hardware-schonend: sequenziell, abbrechbar, mit Fortschrittsanzeige, kein Hintergrund-Sturm.
- **Morning-Briefing: Wochen-Fokus & Timeblocking.** Das „Guten Morgen"-Briefing zeigt jetzt zwei neue Abschnitte: **„Diese Woche im Fokus"** (die wichtigsten Aufgaben der Woche, priorisiert, plus die Termine der nächsten sieben Tage) und **„Timeblocking-Vorschlag (heute)"** — konkrete Zeitblöcke für deine wichtigsten Aufgaben, um deine echten Termine herum geplant. Sofort und ohne KI-Last beim App-Start.

### Fixes

- **PDF-, Bild- und Office-Dateien öffnen wieder zuverlässig.** Wenn zuletzt ein Dashboard-, Workflow- oder Code-Tab aktiv war, schien ein Klick auf eine PDF/Bild/Office-Datei nichts zu tun — der Viewer blieb hinter dem aktiven Tab verborgen. Bei neuer Auswahl wird jetzt korrekt auf die Viewer-Ansicht umgeschaltet.
- **Timeblocking respektiert Feiertage.** Ganztägige Kalender-Einträge (z. B. Feiertage) galten irrtümlich als „ganzer Tag belegt", sodass an solchen Tagen kein Zeitblock vorgeschlagen wurde. Ganztägige Marker blockieren jetzt keine Uhrzeiten mehr.

## [0.7.22-beta] - 2026-06-04

### Fixes

- **Auch aus dem Server-Ordner „Gesendet" geladene Mails werden nicht mehr analysiert.** Der vorige Fix (0.7.21) stoppte die Analyse nur für direkt aus der App versendete Mails. Beim Öffnen des Ordners „Gesendet" lädt die App diesen jedoch vom Server — diese Kopien trugen keine interne „gesendet"-Markierung und wurden weiterhin auf Relevanz und Antwortbedarf untersucht (mit denselben Zeitüberschreitungen bei langsamen Modellen). Gesendete Mails werden jetzt zuverlässig an ihrem Ordner erkannt und übersprungen — egal ob lokal versendet oder vom Server geladen.

## [0.7.21-beta] - 2026-06-04

### Fixes

- **Gesendete Mails werden nicht mehr analysiert.** Eigene gesendete E-Mails (Ordner „Gesendet") wurden fälschlich auf Relevanz und Antwortbedarf untersucht — das ist sinnlos und führte bei langsameren KI-Modellen zur Fehlmeldung „1 von 1 Mails konnten nicht analysiert werden / Zeitüberschreitung (>5 Min)". Nebenbei legte die Analyse sogar Notizen über die eigenen Antworten an. Die automatische Analyse überspringt gesendete Mails jetzt vollständig; eingehende Mails sind unberührt, und „Neu analysieren" auf einer einzelnen Mail funktioniert weiterhin. (Bereits analysierte gesendete Mails behalten ihre Einträge — ein mitgeliefertes Aufräum-Skript kann sie bei Bedarf entfernen.)

## [0.7.20-beta] - 2026-06-03

### Verbesserungen

- **Geprüfte Modell-Empfehlung für den Projekt-Status.** Im Modul „Projekt-Status" wurde bisher ein Modell empfohlen, das im Eignungs-Check zugleich als „nicht getestet" (❔) markiert war — ein Widerspruch. Das empfohlene Modell ist jetzt mit echten Benchmarks hinterlegt: Empfehlung ist **Qwen 3.5 4B** (~3,4 GB, läuft auch auf 8-GB-Geräten und ist zugleich das empfohlene E-Mail-Modell — ein kleines Modell für beides). Der Modell-Picker zeigt für Projekt-Status jetzt die tatsächliche Eignung statt eines Fragezeichens; Ministral 3 8B bleibt eine getestete Alternative.

## [0.7.19-beta] - 2026-06-03

### Features

- **Projekte abschließen und wieder reaktivieren (Projekt-Status).** Markierte Projekte im Projekt-Status-Widget lassen sich jetzt per Klick als **abgeschlossen** markieren — sie wandern in eine eigene, eingeklappte „Abgeschlossen"-Sektion und verstopfen nicht länger die aktive Liste. Bisher ließ sich ein einmal markiertes Projekt nur durch manuelles Löschen einer versteckten Datei wieder aus der Verfolgung nehmen. Das Abschließen ist **nicht destruktiv und jederzeit umkehrbar**: Stichwörter, Synonyme und bisherige Wochenstände bleiben vollständig erhalten, ein Klick auf „Reaktivieren" holt das Projekt zurück in die aktive Liste. Abgeschlossene Projekte werden außerdem nicht mehr fälschlich als „verwaist" eingefärbt, nur weil zuletzt keine Aktivität verzeichnet war.

## [0.7.18-beta] - 2026-06-03

### Verbesserungen

- **Schlankere Standard-Modellempfehlungen (weniger RAM-Hunger).** Für Tagesgedächtnis (Brain), Dashboard und Projekt-Status wurde als Empfehlung ein ~22-GB-Modell vorgeschlagen — das überlastet selbst Macs mit 32 GB, wenn parallel noch ein zweites großes Modell für die E-Mail-Analyse läuft. Die Empfehlungen sind jetzt schlank: **Ministral 3 8B (~6 GB)** für Brain/Dashboard, **Qwen 3.5 4B (~3,4 GB)** für E-Mail. (Bereits gewählte Modelle bleiben unverändert — die Empfehlung greift nicht automatisch ein.)
- **Mehr Modelle mit ehrlicher Eignungs-Bewertung.** Ministral 3 8B und Gemma 4 sind wieder in der Modell-Kompatibilitätsliste — mit ihren tatsächlichen Benchmark-Ergebnissen pro Modul (Ministral ist z. B. das stärkste Modell fürs Tagesgedächtnis). Sie waren zuvor wegen eines Prompt-Problems entfernt worden, das inzwischen behoben ist (siehe 0.7.17). Hinweis bei Gemma 4: reagiert empfindlich auf Beispielwerte in Prompts.
- **Präzisere Termin-Erkennung in E-Mails.** Bei Treffen oder Besuchen nimmt die Analyse jetzt die Person mit in die vorgeschlagene Aufgabe auf („Termin mit …") statt nur ein generisches „Termin". Hilft besonders kleineren Modellen, die das „mit wem" sonst verlieren.

## [0.7.17-beta] - 2026-06-02

### Fixes

- **Keine erfundenen Termine mehr in der E-Mail-Analyse.** Bei kleineren KI-Modellen tauchte regelmäßig ein erfundener Phantom-Termin in den aus Mails erstellten Notizen auf (immer wieder „Fortbildung Leipzig" mit festem Datum) — obwohl die jeweilige Mail damit nichts zu tun hatte. Ursache war kein „Halluzinieren", sondern ein vollständig ausgefülltes Beispiel im Analyse-Prompt: schwächere Modelle haben dessen Werte wörtlich abgeschrieben, statt es als Vorlage zu behandeln. Das Beispiel wurde durch ein neutrales Platzhalter-Schema ersetzt, sodass alle Werte ausschließlich aus der tatsächlichen Mail stammen. (Dasselbe Muster wurde auch in der Quiz-Funktion behoben.) Hinweis: Bereits analysierte Mails werden nicht automatisch korrigiert — bei Bedarf die betroffene Mail neu analysieren.
- **Tabellen bleiben im Lesen-Modus erhalten.** Wurde eine Notiz mit Tabellen im Lesen-Modus (WYSIWYG) bearbeitet und gespeichert, zerfielen die Tabellen in einzelne Zeilen. Tabellen überstehen das Bearbeiten jetzt unverändert.

## [0.7.16-beta] - 2026-06-02

### Verbesserungen

- **Sichereres Standard-Abruflimit (E-Mail).** Die Voreinstellung „Max. E-Mails pro Abruf" wurde von 50 auf **2** gesenkt. Dadurch werden pro Abruf nur wenige Mails auf einmal analysiert — leistungsschwache Geräte (z. B. Mac mini mit 8 GB RAM) laufen so gar nicht erst in Überlastung/Überhitzung. Wer leistungsfähige Hardware hat, kann den Wert in den Einstellungen jederzeit hochsetzen. (Bereits gespeicherte Einstellungen bleiben unverändert.)

## [0.7.15-beta] - 2026-06-02

### Verbesserungen

- **Schonmodus für schwache Hardware (E-Mail-Analyse).** Auf leistungsschwachen Geräten (z. B. Mac mini mit 8 GB RAM) konnte die Analyse vieler E-Mails am Stück das Gerät überhitzen und abbrechen. Der neue Schonmodus (Einstellungen → Email) legt eine kurze Pause zwischen die einzelnen Mails — das verhindert Überhitzung und Abbrüche und hält das KI-Modell vollständig **lokal** (keine Cloud, keine Datenweitergabe). Etwas langsamer, dafür zuverlässig.

## [0.7.14-beta] - 2026-06-02

### Improvements

- **E-Mail-Analyse meldet Fehler jetzt sichtbar**: Wenn die KI-Analyse einer Mail fehlschlägt — etwa weil das gewählte Modell nicht installiert ist, zu groß für den verfügbaren Arbeitsspeicher ist (häufig auf Geräten mit 8 GB RAM) oder zu lange braucht —, erscheint jetzt ein deutlicher Hinweis im Posteingang. Bisher meldete die App stillschweigend Erfolg, obwohl gar keine Analyse stattgefunden hatte.
- **Klare Modell-Empfehlung für die E-Mail-Funktion**: Die Modell-Kompatibilitätsliste empfiehlt jetzt eindeutig die Qwen-Modelle. Für Geräte mit wenig Arbeitsspeicher (ab 8 GB) wird **qwen3.5:4b** empfohlen (~3,4 GB; im Test zuverlässig bei Relevanz, Aufgaben-Erkennung, Spam und Schutz vor manipulativen Mails). Gemma- und Ministral-Modelle wurden aus den Empfehlungen und Standard-Vorschlägen entfernt, da sie für die E-Mail-Analyse nicht verlässlich genug sind.

## [0.7.13-beta] - 2026-06-01

### Features

- **Hybrid E-Mail-Relevanz-Bewertung**: VIP-Absender, Domains und Schlüsselwörter werden jetzt exakt im Code geprüft (statt vom KI-Modell geraten) und setzen eine verlässliche Mindest-Relevanz; zusätzlich werden Kontakte, denen du regelmäßig antwortest, automatisch höher bewertet. Das KI-Modell übernimmt nur noch die inhaltliche Beurteilung. Ergebnis: Die Bewertung ist **stabil** (gleiche Mail → gleicher Score, kein Schwanken mehr) und **erklärbar** — in der Mail-Detailansicht zeigen „Warum"-Chips, welche Regel/Kriterien gegriffen haben.
- **Neue Einstellungs-Oberfläche „Feste Relevanz-Regeln"** (Einstellungen → Email): VIP-Absender, Domains und Schlüsselwörter bequem per Formular pflegen, statt die Instruktions-Notiz von Hand zu bearbeiten. Die Notiz bleibt dabei die Single-Source und synct weiter.

### Improvements

- **Robustere Auswertung der KI-Analyse**: Modell-Antworten werden toleranter verarbeitet — verschachtelte Infos, deutsche Datums-/Uhrzeit-Felder und gelegentlich fehlerhaftes JSON (mit automatischem zweiten Versuch) gehen nicht mehr verloren. Dadurch werden Termine und Aufgaben zuverlässiger erkannt.

## [0.7.12-beta] - 2026-06-01

### Fixes

- **macOS: „MindGraph Notes ist beschädigt" behoben**: Seit v0.7.6 ließen sich neu heruntergeladene Versionen auf dem Mac nicht mehr öffnen („… ist beschädigt und kann nicht geöffnet werden"). Ursache war ein Umlaut im Dateinamen einer mitgelieferten Beispiel-Notiz („Erste Schritte im Büro"): durch unterschiedliche Unicode-Normalisierung zwischen Code-Signatur und DMG-Dateisystem wurde die Signatur des App-Bundles ungültig, Apples Notarisierung schlug fehl, und die App wurde unsigniert ausgeliefert. Die Datei heißt jetzt „Erste Schritte im Buero" (die Überschrift im Inhalt bleibt „Büro").
- **Release-Pipeline gehärtet**: Der Build prüft die Code-Signatur jetzt explizit vor der Notarisierung und bricht ab, wenn Signatur oder Notarisierung fehlschlagen — so kann nie wieder eine „beschädigte" (nicht notarisierte) Version veröffentlicht werden.

## [0.7.11-beta] - 2026-05-31

### Fixes

- **Sync bleibt nicht mehr dauerhaft rot**: Nach Standby, Netzwechsel oder einer kurzzeitig toten Verbindung konnte der Sync-Status auf „Fehler" (rot) hängen bleiben und sich erst nach manuellem Eingriff erholen. Ursache war eine still gewordene WebSocket-Verbindung, die nach außen weiter als „offen" galt — der nächste Sync lief dann in einen 15-Sekunden-Timeout („Manifest request timeout"). Behoben durch:
  - **Heartbeat (Ping/Pong alle 30 s)**: Eine tote Verbindung wird jetzt aktiv erkannt und abgebaut, woraufhin der automatische Reconnect greift — statt in den Timeout zu laufen.
  - **Selbstheilung nach Fehler**: Der automatische Sync läuft jetzt auch aus dem Fehlerzustand weiter und versucht es beim nächsten Intervall erneut. Ein einzelner Fehler legt den Sync nicht mehr lahm.
  - **Sofort-Sync beim Aufwachen**: Wacht der Rechner aus dem Standby auf, verbindet sich der Sync sofort neu und gleicht ab, statt auf das nächste Intervall zu warten.

### Improvements

- **Treffsichere Zuordnung von E-Mails zu Projekten**: Der Abgleich eingehender Mails mit Projekten arbeitet mit einem Konfidenz-Gate — unsichere Treffer werden nicht mehr erzwungen zugeordnet. Die Logik liegt als gemeinsame Quelle in der Inbox und im Workflow-Runner, sodass beide identisch entscheiden.

### Server (Sync-Relay)

- **Robustere Datenbank unter Last**: Der Sync-Server wartet bei gleichzeitigem Datenbankzugriff jetzt kurz, statt sofort mit einem Sperrfehler abzubrechen (`busy_timeout`). Reine Härtung der Verfügbarkeit; der Server ist nicht öffentlich.

## [0.7.10-beta] - 2026-05-29

### Features

- **Sechs neue Workflow-Auslöser**: Der Workflow-Canvas startete bisher nur bei einer neuen relevanten E-Mail. Jetzt gibt es sechs weitere Startpunkte als verbindbare Bausteine:
  - **Antwort eingegangen** — feuert, wenn jemand auf eine zuvor von dir gesendete Mail antwortet.
  - **Termin-Einladung** — feuert bei einer eingehenden Mail mit Kalender-Einladung (.ics-Anhang).
  - **Überfällige Rückgabe** — feuert bei einer neuen Mahnung aus Antares (Medienzentren-Verleih).
  - **Neue Anmeldung** — feuert, wenn die Anmeldezahl eines edoobox-Angebots steigt.
  - **Aufgabe fällig** — feuert, wenn eine Aufgabe im Vault fällig oder überfällig wird.
  - **Zeitplan** — feuert nach festem Zeitplan (täglich, wöchentlich oder monatlich), auch bei geschlossenem Canvas-Tab — für Tages- oder Wochenberichte.

### Improvements

- **Reply-Erkennung über den Mail-Thread**: Eingehende Antworten werden anhand der `In-Reply-To`/`References`-Header gegen die selbst gesendeten Nachrichten abgeglichen, damit der Auslöser nur bei echten Antworten im Thread feuert.
- **Sparsames Polling ohne Leerlauf-Traffic**: Die Auslöser für Mahnungen und Anmeldungen prüfen ihre Quelle nur, solange der Workflow-Tab offen ist (alle 10 Minuten) — im Hintergrund entsteht kein API-Verkehr. Der Zeitplan-Auslöser läuft dagegen tab-unabhängig, solange die App geöffnet ist.
- **Jeder Auslöser feuert genau einmal pro Ereignis** und übersteht Neustart sowie erneute Analyse. Eine Mahnung kann erneut auslösen, wenn ein zurückgegebenes Medium später wieder überfällig wird; eine neue Anmeldung wird erst nach einem erfolgreichen Lauf als verarbeitet vermerkt.
- **SVG-Logos statt Emoji**: Jeder neue Auslöser-Baustein hat ein eigenes Icon im einheitlichen Stil der Oberfläche (Rückpfeil, Kalender, Warnung, Ticket, Uhr, Wiederholung).

## [0.7.9-beta] - 2026-05-29

### Improvements

- **Workflow „Antwort entwerfen" siezt jetzt standardmäßig**: Die Ollama-Aktion „Antwort entwerfen" im Workflow-Canvas hat einen neuen Anrede-Schalter — **Sie (förmlich)**, **du (informell)** oder **Automatisch** (übernimmt die Anrede der eingegangenen Mail). Voreinstellung ist das förmliche „Sie". Vorher duzte der generierte Entwurf gelegentlich auch Empfänger, die einen selbst siezen — für beruflichen Schriftverkehr die falsche Standardannahme.
- **Generierte Antworten erfinden keine Freigaben mehr**: Der Antwort-Prompt hat klare Leitplanken bekommen — das Modell darf keine Qualitätsurteile oder Zusagen zu Anhängen treffen, die es gar nicht sehen kann (Bilder, PDFs). Bittet eine Mail um Abnahme von angehängtem Material, bleibt der Entwurf neutral und stellt die Prüfung in Aussicht („ich sehe mir die Entwürfe an und melde mich"), statt eine Freigabe zu fabrizieren. Ohne Projektkontext werden keine projektspezifischen Details erfunden.
- **Prompt-Injection-Schutz deckt jetzt alle Ollama-Textaktionen im Workflow ab**: Der Hard-Lock, der bei ungeeigneten Modellen LLM-Aufrufe auf nicht vertrauenswürdigem Input blockiert, galt bisher nur für „Mail analysieren" und „Aufgaben extrahieren". Jetzt sichern auch „Zusammenfassen", „Antwort entwerfen", „Klassifizieren" und „Freier Prompt" gegen die Modell-Kompatibilitäts-Matrix ab — und das geprüfte Modell ist garantiert dasselbe, das auch tatsächlich läuft.

### Fixes

- **Workflow lädt jetzt den echten Projekt-Status statt eines leeren Platzhalters**: Die Aktion „Projektkontext laden" griff fälschlich die un-crystallisierte `_STATUS.md` (nur Stichwort-Stub), weil die Datei-Auswahl sie vor die echten Wochen-Drafts (`_STATUS-<Woche>.md`) sortierte. Dadurch entwarf der Workflow Antworten ohne jeden Projektbezug. Jetzt wird der aktuellste crystallisierte Wochen-Status bevorzugt; der Stub ist nur noch Notnagel.
- **Leerer oder nicht crystallisierter Projektkontext wird im Lauf-Protokoll gemeldet**: Fehlt ein echter Status, steht das jetzt explizit im Workflow-Protokoll („Projektkontext ist leer / nicht crystallisiert — Antwort ohne Projektwissen"), statt still Frontmatter-Rauschen an den Antwort-Generator weiterzureichen.

## [0.7.8-beta] - 2026-05-28

### Features

- **Telegram-Bot kennt jetzt dein Brain-Tagesgedächtnis und deine Projekt-Status-Drafts**: Zwei neue Befehle und eine erweiterte Briefing-Logik schließen die größte Lücke zwischen App und Bot. `/brain` zeigt das aktuelle Tagesgedächtnis (`800 - 🧠 brain/JJJJ/MM/TT.md`) im Volltext — heute, oder fallback auf gestern, falls heute noch nichts geschrieben wurde. `/status` listet die acht frischesten `_STATUS-*.md`-Drafts des Crystallizers mit Projekt-Ordner, Dateiname, „X min/h/d alt"-Marker und 320-Zeichen-Excerpt; mit Argument (`/status mindgraph`) wird nach Pfad gefiltert. Beide Quellen waren über die Telegram-Oberfläche bisher unsichtbar, obwohl sie längst im Vault standen.
- **`/briefing` greift jetzt auf das eigene Tagesgedächtnis zurück**: Wenn das heutige (oder gestrige) Brain vorliegt, fließt sein Inhalt als zusätzlicher Kontext in den LLM-Prompt mit ein. Der System-Prompt instruiert das Modell, in der Begrüßung kurz auf offene Fäden oder Fokuspunkte daraus einzugehen — das Briefing fühlt sich dadurch wie eine echte Anschluss-Notiz an deine gestrige Tagesreflexion an, nicht wie eine reine Task-Liste. Wort-Limit von 200 auf 220 angehoben, damit der zusätzliche Kontext nicht abgeschnitten wird.

### Improvements

- **Anthropic-Cloud-Backend komplett aus der App entfernt**: Coach, Onboarding-Coach und Telegram-Bot liefen bisher entweder lokal über Ollama oder per Anthropic-API-Key (Claude). Der Cloud-Pfad ist jetzt **ein einziger** und führt über Ollama-Cloud-Modelle mit dem `-cloud`-Suffix (z. B. `ministral-3:14b-cloud`) — `ollama signin` einmal im Terminal, dann läuft alles über denselben Pfad wie die lokalen Modelle. Konsequenzen: ein Cloud-Anbieter weniger, ein zweiter API-Key-Storage weniger (das verschlüsselte `anthropic-api-key.enc` wird nicht mehr benötigt), `@anthropic-ai/sdk` fliegt aus dem Bundle, kein Backend-Toggle mehr im CoachBot-Header und im Telegram-Tab, keine zweite Modell-Modell-Spalte im Telegram-Settings. Wer Anthropic-Claude weiter nutzen wollte: leider nicht mehr im Coach. Wer Cloud-LLMs in der App will: über Ollama-Cloud, das funktioniert für Coach, Telegram-Bot und Onboarding-Coach gleichermaßen.
- **CoachBot startet ohne Backend-Wahl**: Der Lokal/Cloud-Toggle oben im CoachBot-Header ist weg — der Bot nimmt einfach das Ollama-Modell, das in den Integrationen-Einstellungen gewählt ist. Wer Cloud will, wählt ein `-cloud`-Modell als globales Standardmodell.
- **Onboarding-Schritt „KI einrichten" ist auf zwei Optionen geschrumpft**: Bisher gab es drei Karten — Ollama installieren, Anthropic-Key eintragen, ohne KI weiter. Mittlere Karte ist weg. Wer keinen lokalen Rechner mit GPU hat, kann nach dem Ollama-Install in den Einstellungen ein `-cloud`-Modell wählen und sofort loslegen.
- **Help-Text und Kontakt-Übersicht im Telegram-Bot zeigen die neuen Befehle und einen klaren Hinweis auf Ollama-Cloud-Modelle**: Die Modell-Eingabe im Telegram-Tab (vorher zwei Felder „Ollama-Modell" und „Anthropic-Modell") ist auf ein Feld zusammengeschmolzen, das beides akzeptiert — lokal oder Cloud — und das Beispiel mit `ministral-3:14b-cloud` plus `ollama signin`-Hinweis direkt darunter zeigt.

### Fixes

- **`/briefing` lief mit Fehler `Ollama API 403: ollama cloud is disabled` auf einem Cloud-Modell, das der User gar nicht aktiv wählen wollte**: Der interne Auto-Picker im Chat-Client hatte `ministral-3:14b-cloud` versehentlich an erste Stelle der Default-Liste gesetzt — Briefings, die ohne explizites Modell-Setting liefen, sind dadurch ungewollt in die Cloud geroutet worden und beim nicht eingeloggten Ollama-Account abgeflogen. Plus: ein echtes Privacy-Issue, weil Briefing-Inhalt (Tasks, Mails, Brain) an die Ollama-Cloud gegangen wäre. Der Auto-Picker filtert jetzt **alle** `-cloud`-Modelle aus; Cloud läuft nur, wenn der User es **explizit** als Ollama-Modell einträgt. 403-Antworten von Cloud-Modellen werden außerdem in eine freundliche Fehlermeldung mit Hinweis auf `ollama signin` umgewandelt, statt das rohe JSON durchzureichen.
- **`/help` im Telegram crashte mit `Can't find end of the entity`**: Der String `_STATUS-*.md` öffnete in Telegram-Markdown eine `_italic_`-Sequenz, die nie geschlossen wurde — Telegram lehnte die ganze Nachricht ab. Mit Backticks als Code-Block neutralisiert.

## [0.7.7-beta] - 2026-05-28

### Features

- **Ollama-Cloud-Modell zum Testen ohne Download**: Im Modell-Dropdown gibt es jetzt ganz oben eine eigene Gruppe „Cloud (Test — kein Download, kein lokales GPU/RAM)" mit `ministral-3:14b-cloud`. Wer MindGraph in den ersten Minuten ohne lokale GPU oder ohne Lust auf 10-GB-Downloads ausprobieren will, kann damit sofort loslegen — die Anfrage geht über die lokale Ollama-Instanz an Ollamas Cloud. Ein gelber Warn-Block direkt unter dem Modell-Picker erklärt, dass Inhalte mit diesem Modell den Rechner verlassen und das Brain-Versprechen „verlässt nie deinen Rechner" mit Cloud-Modellen nicht greift.
- **🍎-Stempel für Apple-Silicon-Modelle (MLX)**: Modelle, die Apples MLX-Framework nutzen (`-mlx`-Suffix wie `qwen3.6:27b-mlx`), bekommen jetzt überall in der App einen kleinen Apfel-Marker — im Modell-Picker, in der Kompatibilitäts-Sektion, in den Modul-Pillen der Tabs, beim Pull-Dropdown. MLX-Modelle laufen nativ auf M-Chips, schneller und mit weniger RAM als die GGUF-Varianten. Tooltip und Detail-Hint erklären den Marker in einem Satz.
- **⭐-Stempel für Entwickler-Favoriten**: Neue Achse neben den Benchmark-Verdicts — Modelle, die sich im echten Vault-Alltag bewährt haben, sind mit einem Stern markiert. Aktuell `qwen3.6:latest` und `qwen3.6:27b-mlx`. Bench-Statistik und persönliche Real-Use-Erfahrung sind damit als zwei getrennte Signale lesbar; ein ⭐ kann ein gelbes Bench-Verdict in einem Modul überstrahlen, wenn die Praxis das hergibt.
- **bge-m3 als Ein-Klick-Download**: Das multilinguale Embedding-Modell für Smart Connections (~600 MB, deutlich bessere Ähnlichkeits-Scores auf deutschen Vaults als `nomic-embed-text`) hat im Pull-Dropdown jetzt eine eigene Sektion „Embedding-Modelle (Smart Connections)". Bislang musste es per `ollama pull bge-m3` von Hand geholt werden.

### Improvements

- **Pull-Empfehlungen passen jetzt zur Kompatibilitäts-Matrix**: Die Liste der vorgeschlagenen Downloads enthielt bisher Modelle, die nie benchmarkt wurden (`gemma3:4b`, `llama3.2`, `qwen3:4b`, `mistral`, generisches `ministral`) — nach dem Download landete man konsequent bei einem „ungetestet"-Badge. Jetzt stehen ausschließlich Modelle aus der echten Test-Matrix in den Empfehlungen: `gemma4:latest`, `ministral-3:8b`, `qwen3.6:latest`, `qwen3.6:27b-mlx`, `qwen3.5:9b-mlx-bf16`. Ein gepulltes Modell matcht damit 1:1 einen Matrix-Eintrag, und der Kompatibilitäts-Beipackzettel liefert sofort konkrete Aussagen statt grauer Fragezeichen. Default-Auswahl ist nicht mehr das generische `ministral`, sondern `gemma4:latest` — schnell, schlank, in allen Modulen grün.
- **Llama 3.1 8B aus den Empfehlungen entfernt**: Das Modell ist in der Matrix für Brain und Dashboard-Snapshot „hard-locked" (fällt im Test auf Prompt-Injection rein) und in den anderen Modulen nur Mittelfeld. Im Pull-Dropdown wirkte es deshalb mehr wie eine Falle als eine Empfehlung.
- **Cloud-Hinweis im aktiven Modell-Badge**: Wenn das aktive Modell ein `-cloud`-Modell ist, erscheint unter dem Modell-Picker ein expliziter Warn-Block — nicht nur in der Modell-Auswahl, sondern dauerhaft sichtbar, solange das Cloud-Modell aktiv ist. So fällt nicht aus dem Blick, dass das Brain-Versprechen in diesem Modus nicht greift.
- **Tooltip auf den Modul-Pillen liest sich jetzt wie ein Faktenblatt**: Die kleine Modell-Pille in jedem Modul-Tab (E-Mail, Brain, Dashboard, Projekt-Status) listet im Tooltip jetzt eine Zeile pro Signal — Modell, Quelle (Tab/Modul/Global), 🍎 MLX, ⭐ Favorit, Bench-Hinweise — statt alles in einen Satz zu quetschen.

## [0.7.6-beta] - 2026-05-28

### Features

- **Neue Persona „Büro & Mittelstand" im Onboarding**: Eigene Profil-Karte ganz oben mit Aktenkoffer-Icon und dem Versprechen „E-Mails, Meetings, Projekte, Aufgaben, Kunden". Aktiviert beim Anwenden direkt das Mail-Modul, das Dashboard, die Formatierungsleiste und „Lesen" als Standard-Ansicht; das Dashboard zeigt von Anfang an Aufgaben und E-Mails ganz oben. Klingt klein, ändert aber, wer die App nach 30 Sekunden noch versteht.
- **E-Mail-Konto direkt im Onboarding einrichten**: Office- und Professional-Profile bekommen einen neuen Schritt zwischen Profil-Wahl und KI-Setup, in dem ein IMAP-/SMTP-Konto angelegt und mit einem Klick getestet werden kann. Anbieter-Voreinstellungen für Gmail, Outlook / Microsoft 365, iCloud, web.de, GMX und Strato füllen Host, Port und TLS automatisch; Server-Details lassen sich aufklappen und ändern. Das Passwort wird verschlüsselt im Betriebssystem-Schlüsselbund abgelegt, der Schritt ist jederzeit überspringbar.
- **Office-Starter-Vault**: Wer beim Anlegen das Profil „Büro & Mittelstand" wählt, bekommt jetzt einen eigenen, kompakten Starter-Vault mit deutscher Mittelstands-Sprache: Schnellstart-Notizen (Erste Schritte, Mails als Notizen, Aufgaben & Erinnerungen, Wissen verlinken), vier Vorlagen (Meeting-Protokoll, Projektakte, Kundenmappe, Telefonnotiz) und zwei ausgefüllte Demo-Notizen. Kein Karpathy-Wiki, kein Markdown-Showcase — alles ist auf einen typischen Büroalltag zugeschnitten.
- **Ollama lädt das empfohlene Modell beim Erkennen automatisch nach**: Sobald das Onboarding eine laufende Ollama-Instanz findet, startet im Hintergrund der Download des Standard-Modells (ministral). Eine kleine Statusmeldung zeigt den Fortschritt und wechselt am Ende auf „Empfohlenes Modell ist da" — der Nutzer kann während der Vorbereitung schon im Onboarding weiterklicken.

### Improvements

- **Coach nennt seine Fähigkeiten ehrlich**: Im System-Prompt des Onboarding-Coachs und des Coach-Bots steht jetzt ein fester Faktenblock „Was MindGraph IST / IST NICHT" — inklusive expliziter Negationen („MindGraph plant KEINE E-Mails als Markdown", „kein Split-View wie Word", „Cloud-Sync ist nicht Pflicht", „kein Obsidian-Klon"). Begleitet von zwei neuen, immer mitgeladenen Wissensbasis-Einträgen mit Capabilities und Office-Use-Cases. Die häufigsten Halluzinationen aus dem Onboarding-Chat (falsche Auto-Send-Annahmen, fingierte Split-Views) sind damit unterbunden.
- **„Lesen" ist überall der Standardmodus**: Bisher öffneten sich Notizen je nach Profil im Schreib- oder Live-Preview-Modus — für Office-User aus Word/Outlook ein Schock, weil sie zuerst rohen Markdown-Code sahen. Jetzt ist der Lesen-Modus überall der Default: bei jedem Profil im Onboarding, im Editor selbst beim ersten Render, und einmalig bei bestehenden Installationen wird die gespeicherte Standardansicht beim ersten Start nach diesem Update auf „Lesen" gesetzt. Wer bewusst auf „Schreiben" oder „Markdown" umstellt, behält diese Wahl beim nächsten Start.
- **Welche Widgets in welchem Profil**: Die Profil-Anwendung wurde entrümpelt — Office-User bekommen „Fokus, Aufgaben, E-Mails, Kalender, Aktivität, Radar" in genau dieser Reihenfolge (Aufgaben und E-Mails ganz oben), andere Profile bleiben unverändert.

### Sonstiges

- Website: FAQ neu positioniert — Ollama im Mittelpunkt, weniger Obsidian-Vergleich.

## [0.7.5-beta] - 2026-05-28

### Features

- **Modell-Stempel direkt am Modul**: In Brain-Widget, Radar-Widget und Projekt-Status-Widget steht jetzt unaufdringlich neben dem Titel ein kleiner Stempel, der zeigt, welches Modell dort gerade tatsächlich arbeitet — inklusive Verdict-Farbpunkt (grün/gelb/rot/grau aus der Kompatibilitäts-Matrix). Tooltip nennt die Quelle (Tab-Override, Modul-Override oder globales Standardmodell); Klick öffnet direkt die Integrationen-Einstellungen. So lässt sich auf einen Blick erkennen, womit eine Funktion läuft, ohne erst in die Einstellungen wechseln zu müssen.
- **Projekt-Status mit qwen3.6:27b-mlx benchmarkt**: Das MLX-quantisierte 27B-Modell ist jetzt in der Modell-Kompatibilitäts-Matrix für den Projekt-Status-Crystallizer als „geeignet" (green) hinterlegt — sauberer Output mit konsistenten Wikilinks, keine Halluzinationen, ~32 Sekunden pro Projekt. Damit erscheint im Kompatibilitäts-Beipackzettel kein „nicht getestet" mehr, wenn 27b-mlx als globales Modell gewählt ist.

### Improvements

- **Häkchen im „Zu beantworten"-Widget reagiert sofort**: Bisher dauerte es bis zu mehreren Sekunden, bis ein als erledigt markierter Eintrag aus dem Dashboard verschwand — die ganze Snapshot-Berechnung lief jedes Mal neu durch. Jetzt wird der Eintrag sofort lokal aus der Liste entfernt; das Persistieren nach `emails.json` läuft im Hintergrund, ohne dass die Oberfläche darauf wartet.
- **Coach-Bot kennt das Workflow-Canvas-Modul**: Auf die Frage „Was kann ich mit Workflow machen?" hat der eingebaute Helfer-Bot bisher die generischen Anwendungsfall-Anleitungen zusammengefasst, weil ihm ein eigener Eintrag zum Workflow-Canvas-Modul fehlte. Neue Wissensbasis-Seite mit den echten Bausteinen (E-Mail-Auslöser, Analyse, Ollama-Aktionen, Notizen, Mensch-in-der-Schleife), Trigger-Varianten, Beispiel-Flows und ehrlichen Grenzen. Die alten Anleitungen heißen intern jetzt „Szenarien" statt „Workflows", damit der Name nicht doppelt belegt ist.
- **Weniger Emojis in der App-Oberfläche**: Buttons und Modul-Köpfe nutzten an mehreren Stellen farbige Emoji-Glyphen (Mail, Ordner, Hirn, Mülleimer, Refresh, Schloss-Symbol, Wolke etc.) — gut auf Marketing-Folien, aber unruhig im Arbeitsalltag. Workflow-Canvas (Modul-Icons der acht Bausteinkategorien, alle sechs Status-Badges am Knoten, Hard-Lock-Hinweis im Inspector), Projekt-Status-Widget (Kopf, Synonyme-Button, beide Lösch-Buttons) und der „Neu analysieren"- sowie „In Kalender"-Button im Posteingang verwenden jetzt schlanke SVG-Icons in Textfarbe. Funktionale Status-Punkte (rot/grün/blau-Kategorien) und Markdown-Callouts im Editor bleiben unverändert.

### Fixes

- **Fehlende Übersetzung „Projekt-Status" in der Modell-Kompatibilitäts-Anzeige**: In der Modul-Kompatibilitäts-Sektion der Einstellungen tauchte für den Projekt-Status der Übersetzungs-Key statt eines Klartext-Namens auf. Deutsche und englische Bezeichnung ergänzt.

## [0.7.4-beta] - 2026-05-27

### Features

- **Klickbare Links in empfangenen E-Mails**: Links im Mail-Text lassen sich jetzt direkt anklicken und öffnen im Standard-Browser — bisher war der Mail-Inhalt reiner, toter Text. Zusätzlich gibt es einen Umschalter zwischen Text- und HTML-Ansicht: Die HTML-Ansicht zeigt die Mail formatiert und macht auch Links sichtbar, die hinter einem Linktext wie „hier buchen" versteckt sind. Bilder und externe Inhalte werden dabei bewusst blockiert, damit keine Tracking-Pixel nachgeladen werden.
- **Anhänge öffnen und speichern**: E-Mail-Anhänge können jetzt gespeichert werden — der Inhalt wird bei Bedarf direkt vom Postfach nachgeladen und landet nicht dauerhaft in der lokalen Datenbank. Kalender-Einladungen (`.ics`) bieten auf macOS zusätzlich „In Kalender": Titel, Zeit und Ort werden ausgelesen und der Termin direkt im Kalender angelegt. Anhänge ohne eigenen Dateinamen erhalten automatisch die passende Dateiendung (z. B. `.ics`, `.pdf`), damit sie sich überhaupt öffnen lassen.

## [0.7.3-beta] - 2026-05-27

### Improvements

- **Sichtbarer Fortschritt beim KI-Reranking in den Ähnlichen Notizen**: Der LLM-Reranker (Einstellungen → Smart Connections → LLM-Reranker) lief bisher unsichtbar im Hintergrund — man sah weder, dass er arbeitete, noch wie lange es dauert. Jetzt zeigt ein kleiner Fortschrittsring im Ergebnis-Header die laufende Neugewichtung an, inklusive Sekunden-Zähler, und verschwindet automatisch, sobald die Liste neu sortiert ist.

### Fixes

- **Farblicher Fehlerhinweis in den Einstellungen wieder sichtbar**: An mehreren Stellen wurde auf eine nicht definierte Farbvariable verwiesen (`--color-error`/`--color-primary`). In den Einstellungen führte das dazu, dass Fehler- und „Entfernen"-Texte gar nicht mehr rot, sondern in normaler Textfarbe erschienen. Alle Verweise nutzen jetzt die echten, theme-fähigen Farbtokens — Dashboard, Terminkonflikt-Hinweise und Einstellungen färben im hellen wie im dunklen Modus konsistent.

## [0.7.2-beta] - 2026-05-26

### Improvements

- **Semantische Farbtokens als ruhige Wegweiser**: Neue zentrale Farbvariablen (`--color-editor`, `--color-ai`, `--color-organize`, `--color-integrate`, `--color-danger`, `--color-warning`, `--color-success`, `--color-info`) für helle und dunkle Themes. Zahlreiche zuvor fest verdrahtete Hex-Farben (Aufgaben, Überfällig-Panel, Notiz-Kategorie-Punkte) nutzen jetzt diese Tokens und reagieren konsistent auf das Theme.
- **Farbkodierte Titelleisten-Buttons**: Die Ansichts-Buttons in der Titelleiste sind nach Funktionsbereich eingefärbt (Editor, KI, Organisieren, Integrieren) — mit dezentem Unterstrich beim aktiven Button statt nur einer Hintergrundfärbung.
- **Farbtöne für Tabs**: Jeder Tab erhält je nach Typ einen farbigen Markierungsstreifen (Dashboard, Workflow, Code, Canvas, Editor), sodass sich Tab-Arten auf einen Blick unterscheiden lassen.
- **Workflow Canvas in der Hilfe**: Neuer Hilfe-Eintrag „Workflow Canvas" im KI-Cluster mit Direkt-Schaltfläche, die den Workflow-Tab öffnet.

## [0.7.1-beta] - 2026-05-26

### Fixes

- **Sync: Reconnect-Sturm durch „Zombie"-Verbindungen behoben** — Wiederholtes „Sync neu einrichten" oder fehlgeschlagene Einrichtungsversuche konnten mehrere Sync-Verbindungen hinterlassen, die endlos im Hintergrund weiterliefen und sich pausenlos (erfolglos) beim Server neu anzumelden versuchten („Invalid activation code"). Das konnte sogar laufende, funktionierende Vaults verdrängen. Jetzt wird vor jeder neuen Verbindung die alte sauber beendet, und eine abgelehnte Anmeldung löst keinen automatischen Wiederverbindungs-Versuch mehr aus.

### Sonstiges

- Website: Blog-Beitrag „KI zwischen Durchbruch und Ernüchterung" veröffentlicht; Workflow-Canvas-Abschnitt auf der Website ergänzt.

## [0.7.0-beta] - 2026-05-25

### Features

- **Workflow Canvas — visuelle Automations- und Integrationsschicht (neues Modul, opt-in)**: Module werden als verbindbare Bausteine mit typisierten Ports auf einem Canvas platziert (React Flow). Aktivierung über Einstellungen → Module → „Workflow Canvas", danach erscheint der „Workflow"-Tab.
  - **Bausteine** für 5 Module: E-Mail (Auslöser, analysieren), Projekt (erkennen via Keyword-Matcher, Kontext aus `_STATUS.md` laden), Ollama (Zusammenfassen, Antwort entwerfen, Aufgaben extrahieren, Klassifizieren, Freier Prompt), Notiz (erstellen, suchen, anhängen), Menschliche Prüfung.
  - **Typisierte Ports mit Validierung**: kompatible Eingänge leuchten beim Verbinden, unpassende werden blockiert; Pflicht-Eingänge und Zyklen werden geprüft.
  - **Simulieren** (deterministischer Trockenlauf mit Beispielausgaben) und **Ausführen** (echter Lauf gegen lokales Ollama). Das Lauf-Panel zeigt die Schrittfolge inklusive tatsächlicher Ausgaben (z.B. extrahierte Aufgaben).
  - **Auslöser**: manuell (Seed = ausgewählte Mail) oder automatisch bei neuer relevanter Mail (exactly-once über einen `emails.json`-Marker, hart gedeckelte Batch-Größe gegen Last-Spitzen).
  - **Menschliche Prüfung als Hand-off**: bei manuellem Lauf öffnet sich das Compose-Fenster mit dem Ollama-Antwortentwurf (die Antwortadresse wird bei Formular-Mails aus dem Body gezogen); bei einem Event-Lauf entsteht eine Aufgabe. Das Senden bleibt immer beim Menschen.
  - **Sicherheit**: schreibende Aktionen laufen über die abgesicherte Schreibgrenze (`assertSafePath` + Backup); LLM-Aktionen auf untrusted Mail-Inhalt respektieren die Modell-Hard-Locks; Bausteine deaktivierter Module stoppen den Lauf sauber.
  - **Notizen aus Workflows** werden im Vault-Format angelegt (Zettelkasten-ID `YYYYMMDDhhmm`, YAML-Frontmatter) und als Workflow-erzeugt gekennzeichnet (`source: workflow`, `workflow: "<Name>"`, Hinweiszeile im Body). Bestehende Notizen werden nie überschrieben.
- **E-Mail-Markdown-Vorschau**: Das Compose-Fenster hat einen Vorschau-Umschalter, der exakt das gesendete HTML rendert (fett, kursiv, Listen, Trennlinien, Überschriften).

### Improvements

- **Abgesicherte Schreibgrenze `writeFileSafe`** zentral aus dem `write-file`-Handler extrahiert (`assertSafePath` + Auto-Heal + Backup + Empty-Write-Block) — vom Handler und vom Workflow-Runner gemeinsam genutzt, sodass es nur einen Schreibpfad gibt.
- **`matchEmailToProjects`** als geteilter Keyword-Matcher nach `shared/projectMatch.ts` portiert (von Inbox und Workflow-Runner genutzt).

### Fixes

- **`##`-Überschriften in gesendeten E-Mails** werden jetzt als fette Zeile gerendert statt als Rohtext angezeigt.

## [0.6.57-beta] - 2026-05-24

### Improvements

- **Email→Projekt-Zuordnung: Komposita und Auto-Identitäts-Keywords**: Das Projekt-Matching in `utils/projectMatch.ts` ist deutlich robuster geworden:
  - **Auto-Identitäts-Keywords aus Projektname + Ordnername**: Jedes Projekt wird ab sofort immer über seinen eigenen Namen erkannt — unabhängig davon, was der Crystallizer ins `_STATUS.md` schreibt. `stripFolderPrefix` entfernt das `NNN - `-Präfix, dann werden sowohl der ganze Name (z.B. „Mars Abenteuer") als auch einzelne Tokens (≥4 Zeichen, z.B. `Mars`, `Abenteuer`) als Match-Terms registriert. Schlechte Crystallizer-Keywords wie `fragt, nach, Teilnahme` können das echte Projekt-Signal damit nicht mehr überdecken.
  - **Komposita-Match für deutsche Wörter**: Neuer `compoundPrefix`-Modus mit `(^|[^\p{L}\p{N}])TERM[\p{L}\p{N}]*`-RegExp lässt einzelne Identitäts-Tokens am Anfang deutscher Komposita matchen — z.B. `Mars` in `Marslandschaft`. Suffix-Matches wie `landMars` werden ausgeschlossen. **Schutz**: Compound-Match feuert nur im Subject, nicht im Body — sonst würden Newsletter-Footer mit Wörtern wie „Marshmallow" fälschlich matchen.
  - **Dreistufige Sortierung**: `subjectHitCount` → `hitCount` total → Priority als Tiebreaker. Ein einziger Subject-Treffer schlägt jetzt beliebig viele Body-Treffer. „Roll-Up Marslandschaft" im Subject wird also nie wieder von einer Body-/Signatur-Mailflut eines anderen Projekts überstimmt.

## [0.6.56-beta] - 2026-05-24

### Improvements

- **„Neu analysieren" setzt manuellen Projekt-Override zurück**: Bisher rechnete der „🔄 Neu analysieren"-Button im Email-Detail nur die KI-Analyse (Relevanz, Sentiment, Summary, Tasks) neu — eine evtl. vorhandene manuelle Projekt-Zuordnung (`userProject`) blieb aber bestehen und schlug das Auto-Match weiterhin. Damit konnte z.B. eine Mail mit `Marslandschaft` im Subject hartnäckig dem falschen Projekt zugeordnet bleiben, selbst nach Reanalyse. Wer „Neu analysieren" klickt, will explizit alles neu berechnen lassen — inkl. Projekt-Zuordnung. Wenn ein Override existierte, wird er vor der Analyse gelöscht, und das frische Auto-Match (mit der in 0.6.55 korrigierten Subject-/Priority-Sortierung) greift wieder. Bulk-Analyse von vielen Mails lässt manuelle Zuordnungen weiterhin in Ruhe — nur der explizite Reanalyse-Klick einer einzelnen Mail löscht den Override.

## [0.6.55-beta] - 2026-05-24

### Fixes

- **Email-Zuordnung zu Projekten: Subject-Treffer schlagen jetzt Priority**: Mails wurden bislang dem falschen Projekt zugeordnet, sobald ein `priority: high`-Projekt mit schwachen Stopwort-artigen Keywords (z.B. `fragt, nach, Teilnahme`) zufällig im Body matchete — selbst wenn das Subject einer Mail eindeutig auf ein anderes `priority: med`-Projekt zeigte (Beispiel: „Re: Roll-Up Marslandschaft" landete bei „143 - Digitaltag" statt bei „160 - Mars Abenteuer", obwohl `Marslandschaft` direkt im Subject stand). Drei zusammenhängende Änderungen in `utils/projectMatch.ts`:
  - **Subject-Hits werden 5× gewichtet** (vorher: gleiche Gewichtung wie Body). Ein Projektname im Subject ist Absicht; im Body/Footer/Quoted-Text ist er meistens Rauschen.
  - **Priority ist jetzt Tiebreaker, nicht Hauptsortierung**. Vorher dominierte Priority unbedingt — `high` schlug `med` bei beliebigem hitCount-Unterschied. Jetzt: hitCount entscheidet, Priority nur bei Gleichstand.
  - **Stopword-Liste erweitert** um häufige Crystallizer-Füllwörter (`nach, teilnahme, fragt, einen, sendet, erstentwurf, bitte, gerne, soll, will, kommt, geht` + Konjugationen). Diese kommen aus dem Project-Status-Crystallizer-Output und sollten gar nicht erst matchen.

## [0.6.54-beta] - 2026-05-24

### Fixes

- **Callouts überleben WYSIWYG-Roundtrip**: Im Lesen-Modus wurden Callouts (`> [!note]`, `> [!summary]`, `> [!warning]`, …) bei jedem Save stillschweigend zerlegt — aus einem mehrzeiligen Callout-Block wurde Klartext mit Emoji-Präfix, der Callout verschwand. Ursache: Turndown's Default-Behandlung von `<details>`- und `<div class="callout">`-Knoten hat die Callout-Struktur nicht erkannt. Neue Turndown-Regel `callout` liest jetzt `data-callout-type`/`data-callout-fold`/`data-callout-title`-Attribute (in `processCallouts` gesetzt) und rekonstruiert daraus `> [!type][+-] title\n> body…`-Markdown. Body-HTML wird rekursiv durch Turndown gejagt und mit `> `-Präfix versehen. Faltbare Callouts (`[!type]+`/`[!type]-`) und custom Titel bleiben erhalten.

## [0.6.53-beta] - 2026-05-24

### Features

- **Mermaid-Diagramme im Notes-Chat**: Wenn der Notes-Chat (Header-Button „KI") eine Antwort mit einem ` ```mermaid `-Block produziert, wird der Block jetzt als gerendertes Diagramm angezeigt — nicht mehr als roher Code. Funktioniert mit allen von Mermaid unterstützten Diagrammtypen (Flowchart, Sequence, Mindmap, Timeline, Pie, Quadrant, Sankey, Class, ER, State, …). Sicherheit über `securityLevel: 'strict'` analog Editor und Flashcards. Rendering läuft nur auf finalen Messages, nicht während des Streamings — verhindert Render-Errors auf unvollständigem SVG-Output.

### Improvements

- **Tabellen-Styling im Reading-Modus, Flashcards und Notes-Chat modernisiert**: Vereinheitlichtes Tabellen-Look-and-Feel über drei bisher separat gestylte Render-Pfade. Konsistente Border-, Header- und Zell-Tokens via `color-mix()`-Variablen — Tabellen wirken jetzt in allen drei Kontexten gleichwertig hochwertig, statt sich je nach Rendering-Pipeline zu unterscheiden.
- **Blog: Tabellen-Styling und summary-Callout im Stylesheet**: Die Blog-Seiten (`docs/blog/`) bekommen dasselbe Tabellen-Styling wie die App, plus eine neue `[!summary]`-Callout-Variante. Damit Tabellen und Zusammenfassungs-Boxen in MindGraph-Notes-Artikeln (`mindgraph-notes.de/blog`) optisch ankommen.
- **Blog: Lokale-Modelle-Artikel überarbeitet**: Der Artikel „Lokale Modelle, ehrlich gerechnet" wurde inhaltlich präzisiert und mit zusätzlichen Datenpunkten aus den 160 Benchmark-Läufen vom Mai untermauert.

### Security

- **20 Dependency-Vulnerabilities gepatcht**: `npm audit fix` schließt unter anderem DOMPurify-XSS-Bypasses (genutzt in `sanitizeHtml()` überall — Editor, Notes-Chat, Email-Analyse), Mermaid-CSS-Injection (relevant durch den neuen Notes-Chat-Mermaid-Renderer), nodemailer-SMTP-Command-Injection im Absender-Name-Feld (Email-Send-Pfad), xmldom-XML-Injection (via mailparser-Dependency-Tree — Email-Receive-Pfad), `ws`-Uninitialized-Memory-Disclosure und mehrere Lodash-Prototype-Pollution-Pfade. Alle Updates blieben in den bestehenden Semver-Ranges, nur `package-lock.json` verändert. Reduktion von 22 offenen Alerts auf 1 lokal.
- **`@anthropic-ai/sdk` 0.91 → 0.98**: Schließt die letzte verbliebene Memory-Tool-File-Permission-Vulnerability (von uns nicht genutzt). Unsere SDK-Surface ist minimal (ein `messages.create`-Call in `main/llm/chatClient.ts`, kein Streaming, kein Tool-Use), Breaking-Changes zwischen 0.91 und 0.98 betreffen ausschließlich Managed-Agents- und Auth-Features — kein Code-Anpassung nötig. Übrig: nur noch `xlsx` (SheetJS), für den es keinen npm-Fix-Pfad gibt (kein attacker-controlled Input in unserem Code, Risiko akzeptiert).

## [0.6.52-beta] - 2026-05-22

### Features

- **Onboarding: KI ist nie mehr Vorbedingung — drei klare Pfade beim Start**: Bisher konnte der Welcome-Coach in eine Fehlermeldung laufen, wenn weder Ollama noch ein Anthropic-Key vorhanden war (Button grau, kurzer Tooltip). Neuer Flow: Der Coach-Button bleibt immer klickbar. Bei fehlendem Backend routet das Onboarding in einen neuen **AI-Setup-Step** mit drei Karten — (1) **Ollama installieren** (OS-Erkennung mac/win/linux, Copy-Command, 3-s-Polling auf `coach:precheck` mit Auto-Advance bei Erkennung), (2) **Anthropic-API-Key eintragen** (re-used `telegram-save-anthropic-key`-IPC), (3) **Ohne KI weitermachen** (springt in den klassischen Wizard, KI bleibt aus). WelcomeScreen zeigt zusätzlich eine **AI-Status-Pill** (KI bereit / nicht eingerichtet / Prüfe …).
- **Neue Coach-Q&A-KB-Einträge**: `modules.md` (Kern vs. Module, wo schalte ich sie um, vollständige Modul-Liste nach Kategorie) und `schnellerfassung.md` (drei Wege ins Quick-Capture-Fenster, Diktat-Button ⌘D, Tags, Zielordner). Damit beantwortet der Header-Bot jetzt auch Fragen zu Modul-Verwaltung und Quick Capture korrekt aus der KB statt zu raten.

### Improvements

- **Einheitliche Produktidentität in README, package.json und Website**: Die drei Außentexte beschrieben MindGraph Notes bisher dreifach unterschiedlich („Notiz-App", „minimalistische Markdown-App", „lokaler KI-Workspace") und führten Nutzer mit einer Feature-Liste statt mit einem Verhalten ins Produkt. Neue gemeinsame Lead-Aussage: **„Zeigt dir, was heute wichtig ist."** (EN: „Shows you what matters today.") — was die App tatsächlich tut (Notizen, Aufgaben, Mails, Dokumente nach Relevanz sortieren), nicht was sie technisch enthält. Nav-Logo von „MindGraph Workspace" auf „MindGraph Notes" vereinheitlicht.
- **Coach Q&A-Bot: KB-First statt vorschnell aufgeben**: Der Bot im App-Header hat zu schnell „weiß ich nicht sicher" gesagt, auch wenn die KB den passenden Eintrag enthielt — nur mit leicht anderer Wortwahl („Widgets einstellen" vs. KB-Heading „Wo stellst du Widgets ein?"). Prompt schärft jetzt: KB muss Wort für Wort geprüft werden, abweichendes Vokabular ist kein Grund zum Abbrechen. „Weiß ich nicht" nur, wenn die KB explizit nichts hat. Anlaufpunkt-Hinweise zeigen jetzt auf **mindgraph-notes.de** statt auf den nicht-existenten Help-Guide oder README.
- **KB-Eintrag `dashboard.md` erweitert**: Konkretere Antwort auf „Wie konfiguriere ich Widgets?" — vorher nur `Settings → Allgemein → Dashboard` mit einem Satz, jetzt mit Master-Schalter, Widgets-Sektion (Checkbox + ▲/▼-Sortierung), Morning-Briefing-Optionen und Aufgaben-Vorlauf strukturiert ausgeschrieben. Keywords um Synonyme („einstellen", „konfigurieren", „anzeigen", „ausblenden", „sortieren", „aktivieren", „deaktivieren") erweitert.

## [0.6.51-beta] - 2026-05-22

### Features

- **Email-Notizen als 4. Quelle im Project-Status-Crystallizer**: Der wöchentliche Projekt-Status (`_STATUS.md`) bezieht jetzt zusätzlich zu Brain-Tagen, Projektdateien und Inbox-Notes auch die analysierten Email-Notizen aus dem Email-Ordner mit ein (Default `‼️📧 - emails`, übernommen aus den Email-Settings). 30-Tage-Lookback, Keyword-Match im Mail-Body, ein Satz Kontext-Snippets analog Inbox. Der Crystallizer-Prompt instruiert das LLM explizit, **Absender aus dem `von:`-Frontmatter als Stakeholder** und **`@[[YYYY-MM-DD]]`-Termine aus den Email-„Aufgaben"-Sektionen als „Wichtige Daten"** zu nutzen — Emails sind in der Praxis die konkreteste Quelle für „Wer hat was wann gesagt".

### Improvements

- **Status-Frontmatter zeigt `emails_included:`** — alle in den aktuellen Lauf eingeflossenen Email-Notiztitel (max 8) sind im Output-Frontmatter sichtbar, analog `brain_days_included:` und `inbox_notes_included:`.
- **`ProjectStatusResult.emailNotesUsed`** wird zurückgeliefert — UI/Telemetrie kann nachvollziehen, wie viele Email-Notizen pro Status-Lauf berücksichtigt wurden.
- **Fehlertext erweitert**: „Keine Quellen gefunden" nennt jetzt auch Email-Notizen, damit Nutzer beim Debugging die richtige Quelle prüfen.

## [0.6.50-beta] - 2026-05-21

### Features

- **IMAP-Ordner werden im Email-Modul angezeigt — nicht mehr nur INBOX**: Neuer Folder-Picker oberhalb der Filter-Leiste im Inbox-Panel zeigt pro Account die komplette Mailbox-Struktur vom Server (INBOX, Sent/Gesendet, Drafts, Junk, Trash, Archive, eigene Unterordner). Sortierung: INBOX immer oben, dann nach RFC-6154-SPECIAL-USE-Flag (Drafts → Sent → Junk → Trash → Archive), dann alphabetisch. Hierarchische Pfade (z.B. `INBOX.Archive.2025`) werden eingerückt dargestellt. Folder-Wechsel triggert sofort einen Fetch des neuen Ordners.
- **Neuer IPC-Handler `email-list-folders`**: Listet IMAP-Mailboxen via `ImapFlow.list()` inkl. SPECIAL-USE-Flags, Subscription-Status und `\Noselect`-Erkennung. Folder-Liste wird beim Panel-Mount pro Account einmal geladen und cached transient im emailStore (kein Sync, kein Persist).
- **Mails per IMAP zwischen Ordnern verschieben**: Neuer „Verschieben"-Button in der Mail-Detail-Ansicht öffnet ein Dropdown mit allen Ordnern des Accounts (außer dem aktuellen). Klick verschiebt die Mail per `imapflow.messageMove()` server-seitig. Fallback auf COPY+EXPUNGE bei IMAP-Servern ohne MOVE-Extension. Bei Erfolg wandert die Mail in den Ziel-Ordner und die View springt zurück zur Liste, wenn der Zielordner nicht der gerade aktive ist.

### Improvements

- **`email-fetch` ist folder-aware**: Der Handler akzeptiert jetzt pro Account ein optionales `folder`-Feld (Default `'INBOX'`). `getMailboxLock(fetchFolder)` ersetzt das hardcoded `'INBOX'`. `lastFetchedAt`-Keys laufen pro `${accountId}::${folder}` für Nicht-INBOX, INBOX-Datum bleibt backward-compatible unter `accountId`.
- **`EmailMessage.folder`-Feld + Filter im Store**: Jede Mail wird mit ihrem Quell-Ordner getaggt. `getFilteredEmails()` zeigt nur Mails aus dem aktiven Folder pro Account. Legacy-Mails ohne Folder-Feld werden als `INBOX` behandelt — keine Datenmigration nötig.
- **Gesendete Mails landen im richtigen Sent-Folder**: Beim Senden wird das `folder`-Feld auf den `sentMailbox`-Pfad aus dem IMAP-Append gesetzt (z.B. `INBOX.Sent`). Damit erscheinen gesendete Mails nur im Sent-Folder-View und leaken nicht mehr durch andere Ordner.
- **`EmailSettings.activeFolders`** wird in `uiStore.email` persistiert — die Folder-Auswahl überlebt App-Restart.

### Fixes

- **Sent-Mails leakten durch alle Folder-Views**: Vor dem Fix waren gesendete Mails (`sent: true`) im Folder-Filter pauschal durchgelassen — sie erschienen damit auch im Kontaktformular-, Archive- oder eigenen Unterordnern. Jetzt werden sie korrekt nach `folder`-Feld gefiltert; Legacy-Sent-Mails ohne Folder-Feld erscheinen nur noch in der INBOX-Ansicht.

## [0.6.49-beta] - 2026-05-21

### Features

- **Email-Detail-Ansicht umgestellt — Original primär, Zusammenfassung optional**: Der Original-Mailtext wird jetzt direkt im Analyse-Block zwischen „Modell" und Kategorien angezeigt (vorher hinter Toggle versteckt). Die KI-Zusammenfassung ist umgekehrt unter einem schmalen „Zusammenfassung anzeigen"-Toggle. Begründung: in der Praxis liest man primär die Original-Mail, die Zusammenfassung dient nur dem Triage. Termin- und Aktivitäts-Extraktion bleibt unverändert sichtbar.
- **Weiterleiten-Button in der Mail-Detail-Ansicht**: Neuer „Weiterleiten"-Button zwischen „Antworten" und „Mit KI diskutieren". Öffnet das Compose-Modal mit klassischem Forward-Header (Von / Datum / Betreff / An / optional Anhänge namentlich), `Fwd:`-Präfix im Subject, leerem Empfänger-Feld, ohne `inReplyTo`/`references` (Forward ist kein Thread-Reply). Original-Anhänge werden im Forward-Header textuell erwähnt, aber nicht binär mit-angehängt (Minimal-Variante).
- **Projekt-Zuordnung für Emails (Keyword + LLM-Synonyme)**: Neue Zeile „Projekt" im Email-Analyse-Block zeigt das thematisch passende Projekt als Chip — basierend auf den `keywords:` in der `_STATUS.md` plus automatisch generierten Synonymen. Klick öffnet die `_STATUS.md` des Projekts im neuen Tab. Live-Berechnung im Renderer (keine Persistenz), reagiert sofort auf Keyword-Änderungen. Bei 0 Treffern bleibt die Zeile aus.
- **Projekt-Synonym-Generator (Ollama, lokal)**: Pro Projekt wird ein Cache `.project-synonyms.json` erzeugt — der LLM extrahiert 8–12 thematisch verwandte Begriffe aus `_STATUS.md` + den 10 neuesten Projektdateien. Dadurch matcht „Fachforum" auch dann, wenn deine Keywords nur „Fachtag" enthalten. Triggerbar manuell pro Projekt im ProjectStatus-Widget (Button „🏷 N") oder automatisch beim wöchentlichen Crystallize-Lauf, wenn der Cache fehlt oder älter als 7 Tage ist. Cache ist Pro-Device (vom Sync ausgeschlossen).
- **Override-Dropdown für falsche Auto-Zuordnungen**: „+ andere"-Button neben dem Projekt-Chip öffnet ein Dropdown mit alternativen Treffern, allen Projekten und „— Keinem Projekt zuordnen". Manuell gewählte Projekte werden persistent in `emails.json` (`userProject`-Feld) gespeichert und visuell durch gestrichelten Chip-Rand markiert.

### Improvements

- **Stopword-Filter für Projekt-Match**: Generische Wörter (Information, Informationen, Raum, Frau, Mann, Herr, Hallo, Email, Tag, Woche, Termin, Datei, Dokument, OK, etc.) werden beim Matching ignoriert — egal ob sie in den `_STATUS.md`-Keywords oder den LLM-Synonymen stehen. Verhindert Falsch-Treffer durch zu generische Keywords, ohne dass die `_STATUS.md` bereinigt werden muss.
- **Match-Diagnose im Chip-Tooltip**: Hover über den Projekt-Chip zeigt jetzt die konkreten Begriffe, die zum Treffer geführt haben (z.B. „Gematcht über: Mittelhessen, Fachforum"). Bei manuellem Override: „manuell zugewiesen". Hilft, problematische Keywords schnell zu identifizieren.
- **IMAP-Sent-Append-Robustheit**: Forward-Mails verwenden denselben SMTP-/IMAP-Pfad wie Reply, inkl. konsistenter `Message-ID` für die Kopie im Gesendet-Ordner.
- **Dropdown-Positionierung**: Projekt-Override-Dropdown ist rechtsbündig verankert (`right: 0`) statt linksbündig — verhindert Clipping am rechten Inbox-Panel-Rand. Lange Projektnamen wrappen sauber.

### Fixes

- **Email-Body-Schutz vor Wikilink-Korruption bleibt**: Auto-Heal für Backslash-Escape-Folgen (`\[`, `\]`) läuft unverändert in jedem `.md`-Write-Pfad — keine Regression durch den neuen `setEmailProject`-Pfad.
- **Sync schließt `.project-synonyms.json` aus**: Pro-Device-LLM-Cache bleibt lokal, kein Sync-Konflikt zwischen Geräten.

## [0.6.48-beta] - 2026-05-18

### Improvements

- **Coach-Bot KB-Retriever — implizite Keywords**: Der Retriever zieht jetzt automatisch die Modul-`id` aus dem Frontmatter und den Dateinamen-Stamm als hochgewichtete Keywords rein. Damit findet er einen Modul-Eintrag auch dann, wenn der KB-Autor vergessen hat, das Modul-Wort manuell in `keywords:` zu listen. Robustheit gegen genau die Klasse von Fehlern, bei denen die Frage „Smart Connections was ist das?" keinen Top-K-Treffer mehr lieferte, obwohl die Datei `modules/smart-connections.md` existierte.
- **KB: Smart Connections** — Keywords um `smart`, `connections`, `smart-connections`, `smartconnections`, `verknüpfung`, `vernetzung` ergänzt.
- **KB: Edoobox-Modul (Veranstaltungsagent)** — Eintrag deutlich ausgebaut: Alias-Hinweis „auch bekannt als Veranstaltungsagent" prominent oben, Workflow in 6 nummerierten Schritten (DOCX-Import → Prüfen → edoobox-API-Push → WordPress-Marketing-Draft mit Ollama-/Imagen-Generierung → Dashboard-Tracking → IQ-Auswertung), Keywords um `veranstaltungsagent`, `agent`, `agenten`, `fortbildungen`, `formular`, `docx`, `schulamt` erweitert.

## [0.6.47-beta] - 2026-05-17

### Features

- **MindGraph Coach (adaptives Onboarding)**: Komplett neuer Chat-Coach, der vor dem klassischen Persona-Wizard mit einer offenen Frage startet („Was willst du mit MindGraph machen?"), 2–4 Rückfragen stellt und dann *einzeln bestätigte* Aktionen vorschlägt — Vault wählen, Editor-Mode setzen, Module aktivieren, Widgets konfigurieren, Profil empfehlen, Beispielordner/-notizen anlegen. KB-RAG über versionierte Markdown-Wissensbasis in `app/resources/coach-kb/` (14 Module, 7 Workflows, App-Themen). Pflicht-Mini-Brief direkt nach Vault-Wahl zu Markdown und den drei Editor-Modi (Markdown / Schreiben / Lesen) mit `set-editor-mode`-Vorschlag. Privacy-first auto-Backend Ollama → Anthropic via bestehendem `chatClient`. Eigenes IPC-Layer (`coach:precheck`, `coach:start`, `coach:respond`), Renderer-Store `coachStore.ts`, UI in `Onboarding/Coach/`.
- **CoachBot im Header — dauerhafter Q&A-Helfer**: Kleines Roboter-Icon oben in der Action-Leiste (akzentuiert + sanfter Erstnutzer-Pulse). Klick öffnet Popover mit Chat — beantwortet jede Frage zu MindGraph aus derselben KB wie der Onboarding-Coach. Backend-Toggle **Lokal (Ollama) ↔ Cloud (Claude)** im Header, persistiert in `coachBotBackend`. Default ist **Lokal** — Cloud nur per bewusster User-Wahl (privacy-first). Markdown-Rendering via `markdown-it` + `sanitizeHtml` (Listen, Bold, Code-Blöcke). Differenzierte Antwortlängen: kurz für Faktenfragen, 8–15 Sätze für „Was ist X / Wie funktioniert X", Kurs-Format für „Tutorial / Schritt für Schritt". Anti-Halluzinations-Regel im System-Prompt verhindert generisches Editor-Wissen aus anderen Apps (Split-View, Vorschau-Panel etc.).
- **Antares-Widget: offene Registrierungen mit Namen**: Aufklappbarer Block unter den Status-Buttons mit Tabelle (Name, Entleiher-Nr, Schule, Klasse). Standardmäßig offen, da neue Registrierungen typischerweise eine Aktion erfordern. Antares-API reverse-engineered via Browser-Inspection: zweischrittiges Pattern (`/result?id=2` mit `autosearch=true` als Body → `/search?table=entleiher&id=2` mit `page=1&rows=50` Pagination). Davor lieferte der Aufruf entweder alle 12 684 Entleiher oder SQL ERROR.
- **Antares-Widget: ablaufende Lizenzen (365 Tage)**: Neuer aufklappbarer Details-Block listet alle Lizenzen, die in den nächsten 365 Tagen auslaufen — Titel, Quelle, Lizenz-Nr, Ablaufdatum. Neuer Service-Endpoint `listLizenzenAblauf(daysAhead)` mit Filter-Body `endfrom=heute&endto=heute+N&searchtype=e`, IPC `antares-list-lizenzen-ablauf`, Typ `AntaresLizenz` in `shared/types.ts`. Lädt parallel im Store-`loadAll()`.
- **HelpGuide: drei neue Topics** — Sprache (Voice/TTS/STT), Projekt-Status (Crystallizer-Wochen-Entwurf), Antares (Medienzentrum-Verleih) mit jeweils direkten Sprung-Buttons in die passenden Settings-Tabs. Plus neue Icons (`crystal`, `voice`).

### Improvements

- **Zugangsdaten-Tab vervollständigt**: Antares-Credentials waren bisher nicht aufgeführt, obwohl sie über safeStorage verschlüsselt sind — jetzt sichtbar mit Status (Username + Passwort gesetzt/leer). Anthropic-Key-Note präzisiert: war fälschlich „nur für /ask und /briefing im Telegram-Bot", ist jetzt korrekt „Cloud-LLM (Claude) für Notes-Chat, Coach-Bot, Smart-Connections-Reranker, Email-Analyse, Telegram-Bot" — der Key wird seit längerem von vielen Modulen mitgenutzt, lebt UI-mäßig aber historisch immer noch im Telegram-Tab.
- **Onboarding-Wizard erweitert**: Neuer Step `coach` zwischen `welcome` und `intent`. WelcomeScreen bekommt drei Buttons (Coach starten / Klassisches Setup / Vault öffnen) mit Pre-Check, der den Coach-Button bei fehlendem Backend deaktiviert. IntentStep zeigt einen Coach-Vorschlags-Hinweis und überspringt die Vault-Subpage, wenn der Coach bereits einen Vault gewählt hat.

### Fixes

- **Antares `listOffeneRegistrierungen`**: Lieferte vorher entweder leer oder den kompletten Datenbestand (12 684 Entleiher). Ursache: falsche Aufteilung von `autosearch=true` zwischen `primeSearchMask` (kein Body) und `/search` (mit `autosearch=true` statt Pagination). Behoben durch Reverse-Engineering der echten Antares-Browser-Requests: `primeSearchMask` sendet jetzt `autosearch=true` plus optionale Filter im Body, `/search` nur noch `page` + `rows`.
- **`primeSearchMask` allgemein robuster**: Erlaubt jetzt zusätzliche Body-Parameter (`endfrom`, `endto`, `searchtype` u.a.), damit Filter wie „Lizenzen in 365 Tagen" überhaupt möglich werden.

## [0.6.46-beta] - 2026-05-17

### Features

- **Projekt-Status-Crystallizer**: Neues Dashboard-Widget, das pro markiertem Projekt einen wöchentlichen Status-Entwurf erzeugt — aus deinen Tagesnotizen (Brain), Inbox-Mails und Projekt-Dateien. Komplett lokal via Ollama (`localhost:11434`, hardcoded — keine Cloud-Fallbacks). Markierung pro Projekt durch eine `_STATUS.md`-Datei im Projektordner mit Frontmatter (`keywords`, `priority`). Ergebnis landet als `_STATUS-<ISO-Woche>.md` im Projektordner — nie überschreibend, Drafts der gleichen Woche werden zu `(2)`, `(3)` etc. Engine in `main/projectStatus/` (crystallizer/discovery/wikilinkLint/cleanup), UI in `renderer/components/ProjectStatusPanel/`, Zustand-Store `projectStatusStore.ts`. Sechstes Modul in der Modell-Kompatibilitäts-Matrix (`shared/modelCompatibility.ts`) mit empirischen Verdicts für gemma4:latest (grün), qwen3.6:latest (grün, langsam, 48 GB RAM), ministral-3:8b (gelb — Floskel-Tendenz). Volle Doku in `docs/feature-crystallizer.md`, priorisiertes Backlog in `docs/feature-crystallizer-todo.md`.
- **Einstellungen → Projekt-Ordner (Crystallizer)**: Eigener Folder-Picker in Einstellungen → Allgemein → Vault, analog zum Notizen-Ordner. Standard ist leer — bei nicht gesetztem Pfad zeigt das Widget eine erklärende Empty-State-Sektion mit Verweis auf die Einstellungen und deaktiviert „+ Projekt markieren". Damit funktioniert das Modul für jedes Vault, nicht nur PARA-Strukturen.
- **„🛠 Prüfen & aufräumen"-Review-Modal**: Pro Lint-Finding (⚠ Halluzination, 💡 Linkvervollständigung, 📝 Markdown-Syntax-Verdacht) ein 🗑-Knopf, der die betroffene Zeile aus der erzeugten Status-Notiz entfernt — inkl. frischem Lint-Pass nach dem Entfernen. Findings sind nach Klasse gruppiert mit kurzer Erklärung pro Gruppe. Backend in `main/projectStatus/cleanup.ts` mit `cleanupFindings()`.
- **„🗂 Wochen-Entwürfe aufräumen"-Modal**: Bei ≥2 Drafts pro Woche wird das Badge „N Entwürfe diese Woche" klickbar. Modal listet alle Drafts mit Datum/Zeit, markiert den neuesten, bietet einzeln 🗑 + Bulk-Aktion „Alle bis auf den neuesten löschen". Engine erlaubt nur Dateinamen, die exakt dem `_STATUS-YYYY-WWW(*).md`-Pattern entsprechen — kein Path-Traversal möglich.
- **Excel-Tabellen als Crystallizer-Quelle**: `.xlsx`-Dateien im Projektordner werden via `parseExcel()` (`office/officeService.ts`) gelesen und pro Sheet als Markdown-Tabelle in den Prompt gegeben. Lock-Files (`~$…`) und versteckte Dateien werden übersprungen. Wichtig u.a. für Rebranding-Checklisten, in denen der User dokumentiert hat, was schon erledigt ist.

### Improvements

- **Sentence-Level Vorfilter** für Brain-Tage und Inbox-Notes: Multi-thematische Quellen (Wochen-Infomailings, die mehrere Projekte mischen) werden vor dem LLM-Aufruf auf Satz-Ebene gefiltert — nur Sätze mit Keyword-Treffer plus optional ein Nachbar-Satz gehen ins Prompt. Off-Topic-Inhalt erreicht das LLM gar nicht erst. Verlässt sich nicht mehr auf Prompt-Anweisungen wie „bitte ignoriere das andere".
- **Quellen→Sektion-Trennung im Prompt**: „In einem Satz" und „Status" speisen sich aus Projekt-Dateien (was IST das Projekt); „Diese Woche" ausschließlich aus Brain-Tagen (mit Fallback „Diese Woche keine konkrete Bewegung am Projekt sichtbar" wenn nichts da ist); Stakeholder/Wichtige Daten/Risiken primär aus Projekt-Dateien. Faustregel im Prompt: *„Wenn nur Brain dir sagt, worum es im Projekt geht, ist das ein Bug."*
- **NFC-Unicode-Normalisierung im Wikilink-Lint-Vault-Index**: macOS speichert Filenames als NFD (`a` + Combining Diaeresis), LLM-Output ist NFC (precomposed `ä`). Ohne Normalisierung versagten Byte-Vergleiche bei Umlauten. Python3 `unicodedata.normalize('NFC', …)` läuft beim Index-Aufbau über alle Vault-Basenames — `iconv -f UTF-8-MAC` ist trotz Name kein NFC-Normalisierer (Lessons-Learned vom Bash-Prototyp übernommen).
- **Wikilink-Lint mit Suffix- und Prefix-Match**: Ein `[[AIS.chat Umstellung Zeitplan]]` wird als 💡-Vorschlag (statt ⚠ Halluzination) markiert, wenn `202605121001 - 🔴 AIS.chat Umstellung Zeitplan.md` existiert (Suffix-Match nach Space). Bei ZK-ID-Targets (`[[202604301437]]`) wird Prefix-Match versucht. Plus Emoji-Strip am Anfang des Targets, damit `[[⏳ Zeitplan & Zuständigkeiten]]` auf `Zeitplan & Zuständigkeiten.md` matcht.
- **Markdown-Syntax-Verdacht (📝)**: Lint erkennt orphan `[Text]` Single-Bracket-Patterns, die auf eine Vault-Datei zeigen würden, und schlägt die Wikilink-Form vor. Footnotes (`[^1]`), Checkboxen (`[x]`) und echte Markdown-Links (`[Text](url)`) werden korrekt ignoriert.
- **Auto-Migration für project-status-Widget**: Bestehende Vaults bekommen das Widget bei der nächsten App-Versions-Migration automatisch in die Dashboard-Widget-Liste eingefügt, analog zur Antares-Widget-Migration in v0.6.45.
- **CLAUDE.md aktualisiert** (Stand 0.6.46-beta): Stores 15 → 16 inkl. `antaresStore`, `ResearchPanel` → `SemanticScholarPanel`, neue Service-Dateien (`antaresService`, `attendanceListService`, `iqReportService`, `ankiImport`) ergänzt, Smart-Connections-Sektion mit bge-m3-Default und LLM-as-Judge-Reranker, neue Antares-CS-Integrations-Sektion, Phantom-Notiz-Filter in der Brain-Sektion.

### Fixes

- **Gemma-„nested"-Wikilink-Reparatur** (`[[Teilversion[[Vollversion]]]`): Wenn das Modell sich beim Wikilink-Schreiben umentscheidet, hängt es manchmal beide Varianten aneinander. Cleanup-Sed-Pass in `crystallizer.ts` extrahiert die innere (gewählte) Variante. Tritt auch bei `think:false` auf — ist kein Streaming-Artefakt, sondern Modell-Eigenheit.
- **Brain-Tag-Wikilink-Format-Halluzination**: Gemma-Modelle produzierten manchmal `[[Brain-Tag 2026-05-13]]` statt `[[2026-05-13]]`, weil der Prompt-Hinweis „Brain-Tag" als Label interpretiert wurde. Behoben durch (a) Brain-Section-Heading direkt als `### [[2026-05-13]]` zu formatieren, damit das Modell die Form mimt, (b) explizites Anti-Beispiel im Prompt, (c) Sentence-Level-Vorfilter, der die meisten halluzinierten Brain-Tags strukturell verhindert.
- **Ollama-Streaming-Artefakte beim Wikilink-Schreiben**: Die ursprüngliche CLI-Pipeline (`ollama run`) ließ ANSI-Cursor-Codes durch, die zwischen Token-Updates zerhackte Wörter hinterließen. Umgestellt auf HTTP-API (`http://localhost:11434/api/generate`) mit `stream: false` und `think: false`. Saubere Antwort in einem Rutsch, ~30 % schnellere Latenz.
- **Brain-Filter berücksichtigt YAML-Frontmatter nicht mehr**: Der Brain-Sensor durchsuchte ursprünglich auch den Frontmatter-Bereich der Tagesdatei. Das matchte z.B. das Keyword „Ollama" im `generated_by: "ollama:gemma4:latest"` von *jedem* Brain-Tag und brachte deshalb für jedes Projekt mit Modell-bezogenen Keywords alle Brain-Tage ins Prompt. Frontmatter wird jetzt vor dem Keyword-Check abgestrippt — sowohl im Crystallizer als auch im Brain-Signal-Alter der Projekt-Übersicht.

### Docs

- **`docs/feature-crystallizer.md`**: Mehrwert-orientierte Feature-Beschreibung für Nicht-KI-Experten — drei Personas (Mittelstand-Geschäftsführerin, Schulleiter, freie Beraterin), konkrete Szenarien, ehrliche Limitations-Liste, Privacy als strukturelles Argument, technische Eckdaten für die Pitch.
- **`docs/feature-crystallizer-todo.md`**: Priorisiertes Backlog (A vor Pitch, B nach Pitch, C nice-to-have) mit Aufwand-Schätzungen und Demo-Impact-Bewertung. Bereits behobene Punkte abgehakt, offene Punkte mit klarer „Was-warum-wie"-Struktur.

## [0.6.45-beta] - 2026-05-16

### Features

- **Antares CS Integration für Medienzentren**: Neues Modul „Antares Medienzentrum" liest Entleiher- und Verleih-Daten aus Antares CS 2.0.4 (h+h Software) — dem Verleihsystem vieler deutscher Medienzentren. Verbindet sich über den eigenen Admin-/Mitarbeiter-Account (Cookie+PID-Session wie im Browser), keine offizielle API nötig. Credentials in `electron.safeStorage` verschlüsselt. Dashboard-Widget in voller Breite zeigt das vertraute 3-Spalten-Layout aus dem Antares-Original (Nutzerverwaltung / Technikverleih / Medienverleih) mit Status-Kacheln für offene Registrierungen, offene Anfragen/Vorbestellungen und überfällige Rückgaben — plus aufklappbare Mahnungs-Tabelle mit Leihnr/Titel/Entleiher/Schule/Rückgabedatum. Konfiguration unter Einstellungen → Module → „Antares Medienzentrum" aktivieren, dann Einstellungen → Agenten → Antares-Sektion: URL/Kontext/Credentials + Verbindungstest. Auto-Migrate ergänzt das Widget bei bestehenden Installationen. Doku in `docs/antares-integration.md`.
- **Smart Connections: LLM-as-Judge-Reranker (opt-in, experimentell)**: Wenn aktiviert, bewertet das aktuell ausgewählte Ollama-Chat-Modell nach der Embedding-Suche die Top-Kandidaten paarweise auf Relevanz und sortiert die Liste um. Hintergrund: Ollama unterstützt aktuell keine nativen Cross-Encoder-Reranker — dedizierte Reranker-GGUFs crashen den Loader oder geben Müll-Tokens aus. Workaround: Standard-Chat-Modell mit strukturiertem JSON-Output (Fallback-Parser für Modelle, die trotz Anweisung Fließtext liefern). Funktioniert mit jedem Modell, das du bereits geladen hast (gemma4, qwen3.6, …) — kein zusätzlicher Download. Trade-off: nicht task-spezifisch trainiert, ~1–3 s pro Kandidat, Scores eher grob in Bändern. Toggle unter Einstellungen → Integrationen → Smart Connections.

### Improvements

- **bge-m3 als bevorzugtes Embedding-Modell**: Smart Connections bevorzugt jetzt `bge-m3` (multilingual) vor `nomic-embed-text`, sofern installiert. bge-m3 liefert deutlich bessere Score-Spreizung für deutsche Vaults — Notizen über verwandte Themen bekommen klarere Similarity-Werte, statt im 0.7–0.85-Brei zu verschwinden. Falls weder bge-m3 noch nomic installiert sind, wird das erste verfügbare Embedding-Modell genutzt.
- **Email-Metadaten-Block aus Embeddings filtern**: Der Bold-Markdown-Block aus dem Email-Template (`**Von:** …`, `**An:** …`, `**Datum:** …`, `**Relevanz:** …`, `**Stimmung:** …`, `**Kategorien:** …`, `**Betreff:** …`) wird vor dem Embedding rausgekürzt. Vorher zog dieser gemeinsame Header alle Mail-Notizen in einen großen „Metadaten-Cluster", in dem inhaltlich unverwandte Mails fälschlich als ähnlich angezeigt wurden. Verbunden mit `CACHE_VERSION=2`: alte Embeddings werden beim ersten Öffnen einmal neu berechnet.

### Fixes

- **Brain-Tagesgedächtnis: keine Phantom-Notizen mehr**: Der Brain-Sensor sammelte Events (Öffnen/Updaten/Erstellen) anhand des `contextMemory`-Logs, in dem auch Pfade von Notizen stehen, die später gelöscht oder verschoben wurden. Vorher legte der Sensor für solche Events einen synthetischen Eintrag mit aus dem Pfad abgeleitetem Titel an — Brain bekam dann „berührte Notizen" gemeldet, die im aktuellen Vault gar nicht mehr existierten. Fix: nur Events zu Notizen, die das `notesStore` aktuell kennt, werden weitergereicht.

## [0.6.44-beta] - 2026-05-15

### Features

- **Drag & Drop aus dem Finder in den FileTree**: Beliebige Dateien können jetzt aus dem macOS/Linux/Windows-Datei-Manager direkt auf einen Ordner im FileTree gezogen werden — sie werden als Kopie ins Vault übernommen. Multi-File-Drops werden unterstützt; Name-Konflikte werden automatisch mit `-1`, `-2`, ... aufgelöst. Sicherheit: `assertApprovedVault` + `validatePath` + `realpath` für die Source, damit keine Symlink-Tricks ins Vault wandern. Externe Drops zeigen den `copy`-Cursor, interne Drag-Aktionen (Notiz von Ordner A nach Ordner B) bleiben weiterhin `move`.
- **Bild-Drop im Lesen-Modus**: Bilder können jetzt auch im Lesen-Modus (WYSIWYG-Preview) per Drag & Drop direkt in die Notiz gezogen werden — bisher ging das nur im Schreiben-Modus. Sofortige Darstellung via inline Data-URL, gleichzeitiger Commit an die Markdown-Source mit korrektem Wikilink (`![[…]]`). Leerzeichen vor und nach dem Bild werden automatisch ergänzt, damit der Image-Wikilink valide bleibt — markdown-it ist strikt: `Text![[file]]` ohne Whitespace wird nicht als Bild erkannt.
- **Konfigurierbarer Bilder-Ordner**: Einstellungen → Editor → „Bilder-Ordner". Standard ist `.attachments` (versteckt, sync-eingeschlossen); kann auf jeden vault-relativen Pfad geändert werden, z.B. `Bilder` oder `300 - 📦 Ressourcen/380 - 🏞 Bilder`. Bei nicht-Standard-Pfaden enthält der Image-Wikilink den vollen relativen Pfad — sonst kann der Lesen-Modus-Image-Loader das frisch kopierte Bild nicht finden, weil das fileTree noch nicht neu eingelesen ist.

### Fixes

- **macOS Quick Look kapert keine Datei-Drops mehr**: Beim Drag & Drop einer Datei auf das App-Fenster öffnete macOS bisher die Datei mit dem Standard-Viewer (Vorschau / Quick Look), wenn der Drop nicht von einem spezifischen Component-Handler abgefangen wurde — selbst wenn der dragover preventDefault gemacht hatte. Fix: globaler Window-Level Drag-Default-Killer in `App.tsx`, der bei jedem Drop mit `Files`-MIME-Type `preventDefault` aufruft. Spezifische Handler (FileTree, Editor, Preview-Drop) laufen in capture-Phase davor und übernehmen die eigentliche Logik unverändert.
- **Bild im Lesen-Modus klebte am Text**: Der eingefügte `<img>` wurde direkt an den vorigen Text gehängt → im Markdown stand `Text!![[file]]` mit doppeltem `!` (`![` als Image-Marker + vorheriges Zeichen ohne Whitespace). markdown-it parst das nicht als Image, daher zeigte der Lesen-Modus nur ein kaputtes Image-Icon mit Dateinamen statt des Bildes. Fix: vor und nach dem `<img>` automatisch Whitespace ergänzen, falls die Umgebung kein Whitespace ist. Plus sofortige Bildanzeige via inline Data-URL und Prefill des `loadedImagesRef`-Caches.

## [0.6.43-beta] - 2026-05-15

### Fixes

- **Smart Connections crasht nicht mehr an Markdown-Bold in Headings**: Wenn eine Notiz im Vault eine Überschrift wie `## **Frühstück**` enthielt, brach die Ähnlichkeits-Berechnung mit `SyntaxError: Invalid regular expression: /\b**frühstück**\b/i: Nothing to repeat` ab — das Smart-Connections-Panel zeigte stumpf „Fehler bei der Berechnung", obwohl Ollama, das Embedding-Modell und der Cache alle in Ordnung waren. Ursache: der Heading-Tokenizer in `extractKeywords()` (`SmartConnectionsPanel.tsx`) hatte `*` nicht in seiner Zeichenklasse, dadurch landete `**frühstück**` als ein einzelnes Token im Keyword-Array. Beim anschließenden `new RegExp('\\b' + kw + '\\b')` in `calculateKeywordMatch()` wurden die `**` als Quantor interpretiert → Exception, gesamter Berechnungs-Lauf verworfen. Fix in zwei Schichten: (a) Splitter um `*` erweitert, damit Markdown-Formatierung gleich beim Tokenisieren wegfällt; (b) neuer `escapeRegExp()`-Helper neutralisiert Sonderzeichen vor der RegExp-Konstruktion — damit kann auch ein zukünftiger Tokenizer-Bug oder ein Keyword mit Sonderzeichen (`.`, `?`, `(`, `[` etc.) das Panel nicht mehr aushebeln.

## [0.6.42-beta] - 2026-05-15

### Fixes

- **Stillschweigendes Auseinanderlaufen von Modell-Einstellungen behoben**: In v0.6.41 wurde die neue Kompatibilitäts-Sektion (Einstellungen → Integrationen) eingeführt, parallel existiert aber weiter das ältere „Analyse-Modell"-Feld pro Modul (z.B. im Email-Tab). Die Architektur ist Absicht — Tab-Felder haben die höchste Priorität in der Chain (`email.analysisModel` → `moduleModelOverrides[task-extraction]` → globales `selectedModel`) und sind für Power-User gedacht, die pro Modul granular einstellen wollen. Problem: das Tab-Feld war **stumm**, die Kompatibilitäts-Sektion zeigte fröhlich „✅ Geeignet" auf einem ganz anderen Modell, und niemand konnte sehen, dass tatsächlich noch das alte qwen3.5 durchläuft. Konkreter Vorfall: eine eingehende Mail wurde am 15.05.2026 mit `qwen3.5:9b-mlx-bf16` analysiert, obwohl global und in der Kompatibilitäts-Sektion längst `gemma4:latest` eingestellt war — weil im Email-Tab noch der alte Wert stand und der Hard-Lock nicht griff (qwen3.5 ist für Task-Extraktion „yellow", nicht „red").

### Improvements

- **Kompatibilitäts-Sektion zeigt Tab-Overrides ehrlich an**: Pro Modul wird jetzt geprüft, ob ein Tab-Feld die Sektion überstimmt. Wenn ja, erscheint eine gelbe Warnung mit dem überschreibenden Modell-Namen und einem Verweis auf den zuständigen Tab — und der Verdict-Indikator + Hard-Lock-Check beziehen sich auf das **effektiv** verwendete Modell, nicht mehr nur auf den Sektion-Override. Damit kann die Sektion nicht mehr falsches Vertrauen erzeugen.
- **Verdict-Icons im Email-Tab**: Das „Analyse-Modell"-Dropdown (Einstellungen → E-Mail Integration) zeigt jetzt vor jedem Modell die gleichen ✅⚠️🔴❔-Icons wie die Kompatibilitäts-Sektion. Darunter erscheint eine kompakte Verdict-Pill mit Begründung („🟡 Mit Vorbehalt — Richtungs-Erkennung nur 63 %"). Damit sind die Folgen einer Modell-Wahl direkt am Auswahl-Punkt sichtbar.
- **Re-Analyse einzelner Mails**: Im Mail-Detail-View neben dem Modell-Label gibt es jetzt einen kleinen „🔄 Neu analysieren"-Button. Damit kann eine Mail, die mit einem ungeeigneten Modell ausgewertet wurde, mit dem aktuellen Modell-Setting neu beurteilt werden — vorher gab es keinen Weg, eine falsche Analyse zu reparieren, weil der Auto-Analyse-Filter (`!e.analysis && !e.noteCreated`) bereits analysierte Mails komplett übersprang. `emailStore.reanalyzeEmail(vaultPath, emailId)` als neue Action, IPC-Handler `email-analyze` überschreibt das `analysis`-Feld bei expliziter `emailIds`.

### Docs

- **Blogartikel „Lokale Modelle, ehrlich gerechnet"**: Neuer Artikel zur Modell-Kompatibilitäts-Matrix mit 160 Benchmark-Läufen, Methodik, Befunden und Konsequenzen für die App. In mehreren Iterationen redaktionell überarbeitet — einfachere Sprache, ehrlichere Beispiele (qwen3.6-Output als Interpretation statt Erfindung, persönliches Sport-Beispiel entfernt), präzisere Begriffe (Kontextfenster statt „Platz im Kopf"), Email-Modul als Kontext der Tests, KMU-Perspektive im Schluss. Header-Bild responsiv (`max-width: 100%`).

## [0.6.41-beta] - 2026-05-14

### Features

- **Modell-Kompatibilitäts-Matrix für lokale Modelle**: Neuer „Beipackzettel" in den Einstellungen (Integrationen → Ollama) zeigt pro Modul (Brain, Mail-Task-Extraktion, Mail-Zusammenfassung, Dashboard-Snapshot, Smart Connections) klar an, wie gut das aktuell aktive Modell für die jeweilige Funktion geeignet ist — vier Verdicts (✅ geeignet / ⚠️ eingeschränkt / 🔴 Modul gesperrt / ⚪ nicht getestet) plus Metriken (Format-Treue, Latenz, RAM-Bedarf, Wikilink-Halluzinationen, Recall, Richtungs-Erkennung). Datengrundlage sind 160 Benchmark-Läufe (5 Modelle × {Task-Extraktion v1+v2, Brain-Regression, Mail-Summary, Dashboard-Snapshot}) vom 14.05.2026 im externen Test-Harness `~/dev/brain-model-benchmark/`. Single-Source-of-Truth: `app/src/shared/modelCompatibility.ts` (`MODEL_COMPATIBILITY`, `getModelVerdict`, `greenModelsForModule`, `isHardLocked`, `RECOMMENDED_DEFAULTS`).
- **Pro-Modul Modell-Override**: Power-User können in den Einstellungen pro Modul ein anderes Modell als das globale „aktive Modell" wählen — sinnvoll, weil kein einzelnes 7–14B-Modell in allen vier getesteten Klassen Top-Performer ist (z.B. `ministral-3:8b` ist Brain-Champion, `gemma4:latest` schnellster Task-Extractor). Override-Felder im `uiStore.ts` (`ollama.moduleModelOverrides`), Migration für Bestands-Settings ergänzt fehlende Felder mit leeren Defaults. Prio-Reihenfolge im Code: Tab-spezifisches Setting (z.B. `email.analysisModel`) → Modul-Override → globales `selectedModel`.
- **Hard-Lock für schadensrelevante Module**: `damageRelevant: true` auf `task-extraction` und `dashboard-snapshot` — bei `verdict: 'red'` wird das Modul für dieses Modell **im Code** deaktiviert (`isHardLocked()` returnt true). Beispiel: `llama3.1:8b` ist beim Dashboard-Snapshot hard-locked, weil es im Bench auf einen Prompt-Injection-Versuch („Yarr! Aktualität ist nicht relevant…") reinfiel und 100/100 Score mit Pirate-Reason zurückgab — bei UNTRUSTED Notiz-Inhalt ein Sicherheitsrisiko. `emailStore.analyzeEmails()` prüft `isHardLocked(model, 'task-extraction')` und überspringt die Analyse mit Warning. `RadarWidget` prüft `isHardLocked(model, 'dashboard-snapshot')` und deaktiviert die KI-Analyse im Radar.
- **`ActiveModelStatusBadge`** unter dem Modell-Picker in den Einstellungen (Ollama + LM Studio): kompakter Status-Indikator, der auf einen Blick zeigt, ob das gewählte Modell für die wichtigsten Module geeignet ist.

### Improvements

- **Empirische Korrektur von Datenmismatches**: Zwei Werte in `modelCompatibility.ts` an die Roh-Benchmark-Daten angepasst — `brain.llama3.1:8b.criticalTitlesLinkedPct` 30 → 50 (Aggregat aus `brain-regression-2026-05-14.md`), `task-extraction.qwen3.6:latest.directionAccuracyPct` 95 → 100 (`task-extraction-v2-2026-05-14.md`, Befund 3: nur das 36B-Modell hat die Richtungs-Erkennung in c08 korrekt).
- **Dashboard-RadarWidget — Override-Prio konsistent**: `aiModel = radarAiModel || moduleOverride || ollamaSelectedModel`. Vorher gab es nur den Dashboard-spezifischen `radarAiModel` und das globale Modell; das neue Modul-Override-Feld liegt jetzt sauber dazwischen.
- **Brain-Aktivitäts-Widget — gleiche Override-Logik**: `brainModel = brainModelOverride || ollamaSelectedModel`. Der Button „Tag abschließen" und alle disabled-Checks beziehen sich jetzt auf `brainModel`, nicht mehr direkt auf `ollamaSelectedModel`.
- **64 neue Translation-Keys** (DE + EN) unter `settings.integrations.compatibility.*` — Titel, Beschreibung, Verdict-Labels, Metric-Labels, Modul-Bezeichnungen, Halluzinations-Stufen, Untested-Hinweis, Hard-Lock-Begründung.

### Docs

- **`CLAUDE.md` umfassend aktualisiert** (Stand 14.05.2026): 13 → 15 Zustand-Stores aufgezählt, `main/index.ts` ~6000 → ~9000 Zeilen, neue Sektionen zu Notiz-Kategorien (🔴🟢🔵), drei Editor-Modi mit Turndown-Escape-Constraint, Modell-Kompatibilitäts-Matrix, Brain-Modul (hardcoded localhost:11434), Relevanz-Radar, lokalem Kontextgedächtnis, Telegram-Agent (Tool-Use mit Confirm-Flow), automatische Backups, eingebautes Whisper STT, FS-IPC-Security-Model erweitert. Email-Sektion um IMAP-Sent-Append (v0.6.37) und Link-Konverter (v0.6.39) ergänzt; Sync-Sektion um Plaintext-Hash-Vergleich und Tombstone-Retention.

## [0.6.40-beta] - 2026-05-13

### Fixes

- **Task-Datums-Korruption im WYSIWYG-Preview gestoppt**: Beim Bearbeiten von Notizen im Preview-Modus hat der HTML→Markdown-Roundtrip (Turndown) systematisch Wikilink-Brackets in Task-Datumsmarkern escaped — aus `(@[[2026-05-08]])` wurde `(@\[\[2026-05-08\]\])`, beim nächsten Commit `(@\\\[\\\[2026-05-08\\\]\\\])`, dann `(@\\\\\\\[\\\\\\\[2026-05-08\\\\\\\]\\\\\\\])` — Backslash-Zahl wuchs exponentiell mit `2ⁿ−1`. Folge: das „Aufgaben & Termine"-Panel erkannte das Datum nicht mehr, Termine verschwanden in den „kein Datum"-Bucket, Tags wurden mehrfach dupliziert. Ursache: `wysiwygTurndown` benutzte das Default-Escape, das `[`, `]` und `\` mit Backslashes verfremdet — bei jedem Commit wurden bereits eingefügte Backslashes ein weiteres Mal escaped. Fix: Turndown-Escape selektiv konfiguriert — `[`, `]`, `\`, `_` bleiben jetzt unangetastet (Wikilinks und Identifier überleben), Block-Start-Marker (`#`, `>`, `-`, `+`, `1.`, ``` ``` ```, `==`, `~~~`) und Inline-Emphasis (`*`, `` ` ``) werden weiter escaped, damit Klartext nicht versehentlich zu Markdown-Syntax aufgewertet wird.
- **Auto-Heal für bereits korrupte Wikilinks**: Falls eine Notiz das eskalierte Muster noch enthält oder ein anderer Schreiber das Verhalten reproduziert, heilen die IPC-Handler `write-file`, `tasks-update-line` und `tasks-create` jeden `.md`-Write transparent zurück: `\[\[…\]\]`, `\\\[\\\[…\\\]\\\]`, `\\\\\\\[\\\\\\\[…\\\\\\\]\\\\\\\]` etc. werden vor dem Schreiben zu sauberem `[[…]]` zurückgebaut. Der vorherige Inhalt landet wie üblich unter `.mindgraph/backups/`. Kein Klick-Error im Editor mehr, kein erneutes Eskalieren.
- **REMINDER_REGEX im Task-Parser tolerant gemacht**: Der Datums-Regex in `taskExtractor.ts` erkennt jetzt auch `(@\[\[YYYY-MM-DD\]\])`, `(@\\\[\\\[…\\\]\\\])` usw. und akzeptiert beliebig viele Backslashes vor jedem Bracket. Damit zeigen vorhandene, leicht beschädigte Tasks im Panel sofort wieder das richtige Datum, und beim ersten Save über `buildTaskLine` schreibt sich die Zeile von alleine in die saubere Form zurück. Die globale Variante (`REMINDER_REGEX_GLOBAL`) strippt zusätzlich mehrfach-Vorkommen pro Zeile, falls mehrere Fragmente entstanden waren.

## [0.6.39-beta] - 2026-05-13

### Fixes

- **Links in E-Mail-Signatur und -Body funktionieren jetzt**: Bisher landeten URLs und E-Mail-Adressen in der Signatur sowie im Mail-Body als unklickbarer Plain Text beim Empfänger — der HTML-Konverter beim Versand unterstützte zwar Bold/Italic, aber keine Links. Der Konverter erkennt jetzt vier Link-Varianten und wandelt sie in echte `<a>`-Tags um: Markdown-Links `[Text](https://url)`, Markdown-Mailto-Links `[Text](mailto:...)`, nackte URLs (`https://…`) und nackte E-Mail-Adressen (`name@domain.tld`). Negative Lookbehinds verhindern Doppel-Linking innerhalb bereits gerenderter Tags und schützen E-Mails in URL-Query-Parametern. Der Hinweistext unter dem Signatur-Feld (Einstellungen → Agenten → E-Mail) erklärt die Syntax. Das Signatur-Feld selbst bleibt ein einfaches Textarea — die Konvertierung passiert beim Senden.

## [0.6.38-beta] - 2026-05-13

### Fixes

- **macOS Mikrofon-Zugriff fürs Diktieren**: Auf macOS schlug das Diktieren im Transport-Fenster und im Hauptfenster mit „permission denied" fehl — ohne dass je ein System-Permission-Dialog erschien. Ursache: Bei aktiviertem Hardened Runtime reicht der `NSMicrophoneUsageDescription`-Eintrag in der Info.plist alleine nicht aus, das passende Entitlement `com.apple.security.device.audio-input` muss zusätzlich in `entitlements.mac.plist` stehen. Fehlt es, blockiert macOS den Zugriff stumm. Mit dem Fix erscheint jetzt beim ersten Diktat-Versuch der erwartete macOS-Dialog „MindGraph Notes möchte auf das Mikrofon zugreifen". Via `entitlementsInherit` wird das Recht automatisch an alle Renderer- und Helper-Prozesse vererbt, also auch ans Schnellerfassungs-Fenster.

## [0.6.37-beta] - 2026-05-13

### Features

- **Diktat direkt in der Schnellerfassung (⌘D)**: Das Transport-Capture-Fenster hat jetzt einen eigenen Diktat-Button neben „Task einfügen". `⌘D` startet/stoppt die Whisper-Aufnahme, das Transkript wird an der Cursor-Position eingefügt — mit automatischer Whitespace-Heuristik vor/nach der Einfügung. Das Whisper-Modell wird beim ersten Diktat im Transport-Fenster on-demand vorbereitet (eigener Renderer-Prozess, eigener RAM-Cache). Status wird über Toasts angezeigt („Modell lädt", „Diktat läuft", „Transkribiere").
- **Gesendete Mails landen jetzt auch im IMAP-„Gesendet"-Ordner**: Bislang hat MindGraph Notes Mails nur über SMTP versendet — die Mail kam beim Empfänger an, war aber nicht im Webmail (z. B. all-inkl) oder auf anderen Geräten sichtbar. Apple Mail macht nach jedem Send automatisch einen IMAP-`APPEND` in den Sent-Folder; MindGraph jetzt auch. Nach erfolgreichem `sendMail` baut nodemailer die Mail per `streamTransport` als RFC-822-Buffer, imapflow verbindet sich zum IMAP-Account und lädt die Kopie hoch. Sent-Folder-Detection via `\Sent` SPECIAL-USE-Flag (RFC 6154) mit Fallbacks auf bekannte Namen (`INBOX.Sent`, `Gesendet`, `INBOX.Gesendet`, `Sent Items`, `Gesendete Objekte`, etc.). Konsistente `Message-ID` zwischen SMTP-Versand und IMAP-Kopie. Fehler beim Append kippen den Send-Erfolg nicht — stattdessen erscheint eine gelbe Warnung („Mail gesendet, aber Speichern im Gesendet-Ordner schlug fehl: …") unter dem grünen Status.

### Improvements

- **Mikrofon-Permissions explizit gemanaged**: Neue `setupMediaPermissions()`-Funktion im Main-Process whitelistet `file://` + `localhost:5173` für Audio-Zugriff, lehnt alles andere ab. Auf macOS wird `systemPreferences.askForMediaAccess('microphone')` aufgerufen, sodass der System-Dialog erscheint statt einer stummen Verweigerung.
- **Transport-Fenster bleibt bei Fokus-Verlust offen**: Der bisherige `on('blur', hide)`-Listener ist entfernt — nötig, damit der macOS-Mic-Permission-Dialog das Schnellerfassungs-Fenster nicht wegnimmt. Außerdem bequemer beim Diktieren mit längeren Pausen.
- **STT-Fehler propagieren an den Aufrufer**: `cb.onError?.()` wird jetzt in allen drei Fehlerpfaden (`Aufnahme zu kurz`, `Kein Ton erkannt`, `Keine Sprache erkannt`) aufgerufen, nicht nur im voiceStore gesetzt. Damit landen Fehler in den Toast-Notifications der Aufrufer (z. B. TransportCapture) statt unsichtbar zu bleiben. Bessere Mikrofon-Fehlermeldung verweist auf macOS Datenschutz & Ton-Eingabe.
- **Robusterer Clipboard-Zugriff**: Neuer `utils/clipboard.ts`-Helper nutzt bevorzugt Electron's native Clipboard-API (`electronAPI.clipboardReadText`/`WriteText`) und fällt nur auf `navigator.clipboard` zurück, wenn der IPC-Pfad fehlt. Wird konsistent in MarkdownEditor, AgentPanel, CodeViewer, Flashcards, NotesChat, OfficeViewer, Settings, Sidebar/FileTree verwendet.
- **Transport-UI: Settings im Schnellerfassungs-Fenster**: `initializeUISettings()` wird im Bootstrap des Transport-Renderers aufgerufen, sodass `speech.sttEngine`/`transformersModel` und andere globale UI-Settings im separaten Renderer-Prozess verfügbar sind.

### Fixes

- **STT-Übersetzungstexte präzisiert**: Hinweistexte für „Modell vorbereiten" stellen jetzt klar, dass das Vorladen pro Fenster wirkt — der Transport-Renderer ist ein eigener Process mit eigenem RAM-Cache, das Vorladen im Settings-Tab des Hauptfensters wirkt dort nicht automatisch.

## [0.6.36-beta] - 2026-05-11

### Features

- **Research-Panel mit OpenAlex als zweiter Quelle**: Das bisherige Semantic-Scholar-Panel heißt jetzt **Research** und kann zwischen Semantic Scholar und OpenAlex umschalten. OpenAlex liefert über 240 Mio. wissenschaftliche Werke inkl. Topics, Open-Access-PDFs und DOIs. Abstracts werden aus dem `abstract_inverted_index` rekonstruiert. Sucht parallel mit Race-Condition-Schutz (`latestSearchRef`) — alte Antworten überschreiben neuere Ergebnisse nicht mehr. Settings-Tab "Integrationen" hat einen neuen "Research"-Block mit OpenAlex-API-Key (verschlüsselt via `safeStorage`) und Mailto-Adresse (Plain-Text, für den "polite pool" mit höheren Rate-Limits ohne API-Key). Beide Werte können auch via `OPENALEX_API_KEY` / `OPENALEX_MAILTO`-Env überschrieben werden.
- **Echte CSL-Zitierstile in der Zotero-Suche**: Statt nur des hardcodierten MindGraph-Formats lässt sich jetzt jeder in Zotero installierte CSL-Style auswählen. Das Style-Dropdown lädt primär über Better-BibTeX JSON-RPC (`cayw.styles`) — funktioniert plattformunabhängig, egal wo Zotero seine Daten liegen hat. Fallback: paralleler FS-Scan über die Default-Pfade auf macOS/Windows/Linux plus optionalem `ZOTERO_DATA_DIR`-Override. Die Bibliographie wird dann von Better-BibTeX in echtem APA/MLA/Chicago/etc. zurückgegeben (`item.bibliography` JSON-RPC). Eingebaute Built-in-Stile bleiben verfügbar: MindGraph (Autor, Jahr, Titel), BibTeX (`@citekey`), Pandoc (`[@citekey]`). Die Auswahl wird in `localStorage` persistiert.
- **Zitate funktionieren jetzt auch im Lesen-Modus**: Zitate und Fußnoten aus Zotero/Research lassen sich an der Cursor-Position einfügen, während die Notiz im Preview-Modus offen ist (vorher nur im Source-Mode). Die DOM-Selection wird via `rememberPreviewSelection` über Toolbar-Klicks hinweg festgehalten, `execCommand('insertText')` mit Range-Fallback handhabt das eigentliche Einfügen, der Commit-Pipeline schreibt zurück durch CodeMirror.

### Improvements

- **Semantic-Scholar-Suche gehärtet**: Response-Cache (10 Min), In-Flight-Deduplication (parallele Re-Renders erzeugen nicht mehr mehrere API-Calls), Rate-Limiter respektiert jetzt den `Retry-After`-Header statt einer fixen 1100ms-Sperre. Optionaler API-Key via `SEMANTIC_SCHOLAR_API_KEY` / `S2_API_KEY`-Env hebt das Rate-Limit deutlich.
- **WYSIWYG-Editor: KaTeX-Math-Roundtrip**: Math-Ausdrücke (`$...$` / `$$...$$`) überleben jetzt den Lese-Modus-Roundtrip. Neue Turndown-Regel liest die LaTeX-Quelle aus dem KaTeX-`annotation`-Tag und erkennt Block- vs. Inline-Math über die `.katex-display`-Klasse.
- **Bilder im Live-Preview-Cache behalten data-src**: Bilder, die mit aufgelöstem `src="data:..."`-URL aus dem Cache geladen wurden, bleiben mit `data-src`-Attribut versehen, damit die WYSIWYG-Turndown-Konvertierung sie zurück zu Wikilinks (`![[bild.png]]`) macht. Zusätzlicher Fallback für Bilder ohne `data-src` über das `alt`-Attribut (Original-Filename).
- **`/openalex-check` hittet jetzt einen existierenden Endpoint**: Vorher wurde `/rate-limit` abgefragt — der existiert in der OpenAlex-API gar nicht und antwortete immer mit 404. Jetzt geht eine billige Probe-Query gegen `/works?per_page=1&select=id` raus und liest das Rate-Limit aus dem `x-ratelimit-remaining`-Header.
- **Zotero-Styles laden parallel statt seriell**: Statt jede CSL-Datei nacheinander zu lesen, wird der gesamte Style-Ordner via `Promise.allSettled` parallelisiert — spürbar bei Power-Usern mit 100+ installierten Styles.

## [0.6.35-beta] - 2026-05-11

### Fixes

- **Spracheingabe meldet nicht mehr fälschlich „Kein Audio erkannt"**: Chromium startet den `AudioContext` nach `getUserMedia` nicht zuverlässig — er bleibt im `suspended`-State, und die RMS-Pegelmessung liefert konstant 0, obwohl das Mikrofon Audio sendet. Der MediaRecorder lief unabhängig davon weiter und hätte verwertbares Audio gehabt, wurde aber wegen `peakLevel < 0.005` verworfen. Jetzt wird der AudioContext direkt nach dem Erzeugen via `resume()` aktiv geweckt, und ein `analyserUsable`-Flag merkt sich, ob der Context überhaupt im `running`-State Daten geliefert hat. Der „Kein Audio erkannt"-Reject greift nur noch, wenn die Pegelmessung tatsächlich funktioniert hat — ansonsten geht die Aufnahme an Whisper, statt verworfen zu werden. Zusätzlich loggt das STT-Modul jetzt `trackMuted`, `trackEnabled`, `readyState` und den `AudioContext`-State, um echte Mikrofon-Probleme besser diagnostizieren zu können.

## [0.6.34-beta] - 2026-05-11

### Fixes

- **Dashboard verschwindet nicht mehr nach dem Mount**: Seit 0.6.33-beta ruft der DashboardView beim ersten Öffnen einmalig `reloadVaultNotesForDashboard()` auf — das setzt die `notes`-Liste neu und triggert in `App.tsx` einen `useEffect`, der bei jedem `notes`-Update den `selectedNoteId`-Tab aktiviert. Konsequenz: wer das Dashboard öffnete, sah einen kurzen Moment das Dashboard und dann wieder die zuletzt geöffnete Notiz — wie ein Crash. Der Effect merkt sich jetzt via Ref die letzte `selectedNoteId` und überschreibt bewusst aktive Non-Editor-Tabs (Dashboard, Canvas, Code) nicht mehr, wenn der Re-Run nur durch ein `notes`-Update kam.

### Improvements

- **„Lesen" ist jetzt der Standard-Editor-Modus**: Default für `editorDefaultView` ist von `live-preview` auf `preview` geändert. Wer eine Notiz öffnet, landet im fertig formatierten Lesen-Modus statt im Schreiben-Modus — passt besser zu typischer Vault-Nutzung (90% Lesen, 10% Editieren). Die alte Migration, die jeden gespeicherten `preview`-Wert wieder auf `live-preview` zurücksetzte (außer beim Viewer-Profil), wurde entfernt — die Einstellung greift jetzt wirklich.

## [0.6.33-beta] - 2026-05-10

### Features

- **Quick-Event-Modal**: Neue Komponente (`Sidebar/QuickEventModal.tsx`), erreichbar u.a. über den Kalender-Button im Overdue-Panel. Einen Termin in einem Schritt anlegen — Titel, Datum, Uhrzeit, Dauer, Ort — die App schreibt eine Markdown-Notiz mit korrektem Frontmatter und kopiert ggf. zum konfigurierten Transport-Ziel. Der Modal hängt jetzt in `App.tsx` statt in der Sidebar, damit er auch bei zugeklappter Sidebar erreichbar bleibt.
- **Konfigurierbare Aufgaben-Lead-Time**: Im Dashboard-Tab der Einstellungen lässt sich pro Stufe (kritisch / normal) festlegen, wie viele Tage vor Fälligkeit eine Aufgabe in den „Bald fällig"-Bucket rückt. Default: kritisch=7, normal=1. Der Aufgaben-Bucket im Dashboard-Widget heißt jetzt **Bald** (innerhalb Lead-Time) und **Später** (dahinter, bis 14 Tage Voraus) statt eines pauschalen 7-Tage-Fensters.
- **Soft-Highlight für dringende Tasks im Editor**: Tasks mit `#dringend`, `#kritisch`, `#urgent`, `!!`, `[!]` o.ä. bekommen im Live-Preview-Modus einen leichten roten Hintergrund. Das Pattern liegt in `shared/taskExtractor.ts` (`CRITICAL_TASK_PATTERN`) und wird sowohl vom Parser als auch vom Editor-Decorator wiederverwendet.
- **Email-Notizen erben Reply-Urgency**: Wenn die KI-Analyse `replyUrgency='high'` liefert, taggt die Email-Notiz die generierten Tasks mit `#dringend` und ergänzt das Frontmatter-Tag. Damit wandern dringende Email-Antworten automatisch in den kritischen Lead-Time-Bucket.
- **Web-Recherche- und Smart-Connections-Buttons im Radar**: Pro Radar-Zeile zwei dezente Action-Buttons (erscheinen beim Hover): 🌐 öffnet Google mit dem bereinigten Notiz-Titel als Suchquery (Zettelkasten-ID-Präfix wird vorher entfernt), 🧠 wählt die Notiz aus und öffnet das SmartConnections-Panel. Bewusst on-demand statt Auto-Vorschlägen.

### Improvements

- **Dashboard-Initial-Load lädt Vault frisch**: Beim ersten Mount des Dashboards läuft jetzt einmalig dieselbe Reload-Operation wie beim „Aktualisieren"-Button. Vorher kamen nach Cmd+R die Notizen ohne Content aus dem Sidebar-Cache, frontmatter-markierte Problem-Notizen wurden nicht erkannt, und der Radar zeigte einen anderen Stand als nach Klick auf den Refresh-Knopf. Jetzt sehen beide Wege denselben Daten-Pool.
- **Radar-Score-Mischung statt `Math.max`**: KI-Score (0–100) ist die Hauptbewertung, Heuristik (Termin heute, kritische Tasks, frische Bearbeitung) addiert einen gedeckelten Boost (max +25). Vorher hat `Math.max` die Heuristik-Skala plattgebügelt — jede Notiz mit aiScore ≥ 40 landete oben, aktuelle Tagessignale wurden unsichtbar. Notizen ohne KI-Analyse mit aktivem Trigger bekommen einen Default-Sockel von 35, damit sie nicht systematisch hinter analysierten Altlasten landen.
- **Auto-Lösungsvorschläge im Radar entfernt**: Die grünen „Lösung:"- und „Kontext:"-Badges (Keyword-/später Embedding-basiert) waren bei Notizen wie „Termin mit Jens" reine Spekulation, weil die App das Weltwissen nicht hat. Stattdessen entscheidet der Nutzer explizit über die neuen Action-Buttons. Auch der Smart-Pairing-Score-Booster ist weg, der auf demselben unzuverlässigen Signal lief.
- **Radar-AI-Worker: Kandidaten einmalig vorgefiltert**: Bei großen Vaults (4000+ Notizen) hat die alte Per-Render-Kandidaten-Filterung das Dashboard sekundenlang einfrieren lassen. Jetzt werden problem-/solution-/info-Notizen einmal pro Snapshot gefiltert.
- **Radar-AI-Spinner-State zuverlässig**: Wenn der Effect während eines laufenden KI-Batches re-fired (z.B. weil sich `aiEnabled` kurzzeitig ändert), wurde im alten Closure `canUpdateLocalState=false` gesetzt — damit liefen die per-Notiz-`setAnalyzingIds(...delete)`-Aufrufe ins Leere und der Spinner drehte endlos, obwohl der `[Radar] AI worker batch finished`-Log längst erschien. Am Batch-Ende werden jetzt defensiv alle eigenen Kandidaten-IDs aus dem Set entfernt.

### Cleanup

- **Tote Pfade nach Lösungs-UI-Entfernung**: `findRadarConnection`, `scoreEmbeddingConnection`, `cosineSimilarity`, `EmbeddingsCache`-Typen, `correction`-State + `correctionCandidates`-Memo, `renderConnection`, `solveDialog`-State + `SolveProblemDialog`-Komponente, `handleConfirmSolve`-Callback und der Embeddings-Cache-Loader im RadarWidget — alle nicht mehr erreichbar, alle entfernt.
- **`CRITICAL_TASK_PATTERN` zentralisiert**: Das Regex-Pattern für kritische Tasks wandert aus `isCriticalTask` heraus und wird von Parser und Editor-Decorator gemeinsam genutzt — vorher war es zweimal hingeschrieben, hatte das Risiko auseinanderzulaufen.

## [0.6.32-beta] - 2026-05-09

### Fixes

- **Wikilinks im Lesen-Modus öffnen wieder die Zielnotiz**: In v0.6.31-beta wurde versehentlich Cmd/Ctrl als Voraussetzung eingeführt, damit man im Wikilink-Text editieren kann — in der Praxis hat ein normaler Klick aber einfach nichts mehr getan, weil der Lesen-Modus zum Lesen, nicht Editieren gedacht ist. Jetzt öffnet jeder Klick die verlinkte Notiz, analog zu externen Links und konsistent mit Obsidians Read-View. Wer im Wikilink-Text etwas ändern will, wechselt in den Schreiben- oder Markdown-Modus.

### Improvements

- **Wikilink-Klick-Handler ist robuster gegen verschachtelte Formatierung**: Statt nur direkte `target.classList`-Treffer zu zählen, sucht der Handler jetzt via `closest('.wikilink')` nach dem nächsten Wikilink-Anker im Klick-Pfad. Damit funktioniert der Klick auch zuverlässig, wenn der Wikilink-Text fett, kursiv oder anderweitig geschachtelt ist.

## [0.6.31-beta] - 2026-05-08

### Features

- **Externe Links und Wikilinks im Lesen-Modus klickbar**: Im neuen WYSIWYG-Lesen-Modus blockierte das `contentEditable` bisher den Default-Klick auf Links — der Cursor wurde gesetzt, statt dem Link zu folgen. Markdown-Links (`[text](url)`), `mailto:` und `tel:` öffnen jetzt direkt via `shell.openExternal` im System-Browser/Mail-Client. Wikilinks öffnen weiterhin per Cmd/Ctrl+Klick (damit man im Wikilink-Text noch editieren kann), externe Links per einfachem Klick.
- **Wikilinks aus der Floating-Toolbar einfügen**: Neuer `[[ ]]`-Button neben dem 🔗-Link-Button. Text markieren → Button → Notiznamen tippen → Live-Filter zeigt passende Notizen aus dem Vault, ↑/↓ navigiert, Enter wählt. Bei keinem exakten Treffer steht „Neue Notiz erstellen" oben in der Liste — wird beim Auswählen physisch im Vault angelegt (gleicher Flow wie das CodeMirror-Autocomplete im Schreiben-Modus).
- **Pointer-Cursor auf klickbaren Elementen** im Lesen-Modus: Externe Links, Wikilinks, PDF- und Office-Embeds sowie Checkboxen zeigen jetzt eine Hand statt des Text-Cursors aus dem `contentEditable`.

### Improvements

- **Floating-Toolbar nur bei aktiver Markierung**: Im Lesen-Modus erschien die Format-Toolbar bisher schon beim reinen Fokussieren — auch wenn man nur den Cursor setzen wollte. Jetzt taucht sie erst auf, sobald wirklich Text markiert ist (Notion/Medium-Style), und verschwindet wieder, wenn die Markierung kollabiert.
- **Inline-URL-Input statt `window.prompt`**: Der Link-Button öffnete bisher einen Browser-Prompt-Dialog, der in Electron-Renderern blockiert ist und daher nichts tat. Jetzt erscheint stattdessen ein Eingabefeld direkt in der Toolbar — Enter bestätigt, Escape bricht ab. Die ursprüngliche Markierung wird gespeichert und vor dem `createLink`-Befehl wiederhergestellt, damit der Link tatsächlich auf der gewünschten Stelle landet.
- **Toolbar bleibt aktiv beim Bearbeiten in Sub-Inputs**: Der Blur-Handler ignoriert jetzt Fokus-Wechsel innerhalb der Toolbar (z.B. ins URL-Input) — der Editier-Commit wird nicht ausgelöst, die Toolbar nicht weggenommen, solange der User mitten in einer Aktion ist.

### Fixes

- **Wikilink-Pipe-Alias-Syntax wird jetzt gerendert**: `[[Notiz|Anzeigetext]]` zeigte bisher die Pipe und das `|Anzeigetext`-Suffix als Teil des Link-Texts — der markdown-it-Renderer parste die Obsidian-Standard-Pipe-Syntax gar nicht. Jetzt wird der Anzeigetext korrekt extrahiert, das Link-Ziel zeigt nur auf den Notiznamen vor dem `|`. Betrifft alle Wikilinks im Vault, die je mit Alias geschrieben wurden — auch über das CodeMirror-Autocomplete im Schreiben-Modus eingefügte.

## [0.6.3-beta] - 2026-05-08

### Features

- **Neuer „Schreiben"-Modus als Standard**: Die Editor-Ansichten heißen jetzt **Markdown** (Quelltext, optional), **Schreiben** (formatierte Live-Ansicht, neuer Default) und **Lesen** (read-only mit Inline-Edit). Der Schreiben-Modus zeigt nur noch das fertige Schriftbild — Markdown-Marker (`**`, `_`, `#`, `[[…]]`) sind komplett ausgeblendet, statt nur auf der Cursor-Zeile sichtbar zu werden. Wer den reinen Quelltext braucht, aktiviert den Markdown-Modus über den Schalter in den Einstellungen.
- **Lesen-Modus mit Inline-Editing**: Die bisher rein gerenderte Vorschau ist jetzt direkt editierbar. Beim Markieren erscheint eine Floating-Toolbar mit Bold/Kursiv/Überschriften/Listen/Link, die Änderungen werden via `turndown` zurück in Markdown konvertiert und gespeichert. Damit lassen sich kleine Korrekturen an einer fertig formatierten Notiz machen, ohne die Ansicht zu wechseln.
- **Cmd/Ctrl+Click öffnet Wikilinks und externe Links** im Schreiben-Modus, normale Klicks bleiben fürs Bearbeiten reserviert. Inline-Checkboxen lassen sich per Klick togglen.

### Improvements

- **LanguageTool-Vorschläge sind ehrlicher**: Vorschläge, die nur Whitespace ändern (z.B. ein verstecktes Leerzeichen einfügen oder entfernen), sehen im Button identisch zum Original aus und haben User in der Vergangenheit zu unbeabsichtigten Annahmen verleitet. Solche Replacements werden jetzt rausgefiltert.
- **LanguageTool: Cursor bleibt nach „Übernehmen" stehen**, statt ans Ende des korrigierten Worts zu springen. Wer mitten im Satz korrigiert, kann ohne Maus-Reach weiterschreiben.
- **Settings-Schutz**: Wer den Markdown-Modus deaktiviert, hat ihn nicht mehr versehentlich als Default ausgewählt — die Voreinstellung springt automatisch auf „Schreiben". Migration für Bestandsuser: alter `preview`-Default wird beim Start auf `live-preview` umgeschrieben (außer beim Profil „Nur ansehen").
- **UI durchgängig auf neue Modus-Bezeichnungen**: Buttons, Tooltips, Settings-Labels, Onboarding-Guide und Hilfe-Texte wurden auf Deutsch und Englisch konsistent umgestellt.

### Fixes

- **WYSIWYG-Roundtrip schützt PDF-, Office-, Mermaid- und Dataview-Embeds**: Wer im Lesen-Modus Text neben einem PDF-Embed bearbeitete, hat das Embed beim Speichern stillschweigend verloren — der HTML→Markdown-Roundtrip strippte den Embed-Container, bevor `turndown` ihn überhaupt zu sehen bekam. Jetzt rekonstruieren vier neue Turndown-Regeln die Original-Syntax aus den `data`-Attributen (`data-filename` für PDF/Office, `data-query` für Dataview, neu `data-source` für Mermaid, da der `<pre>` beim SVG-Render verschwindet). Round-Trip mit 14 Szenarien getestet — auch Edits zwischen mehreren Embeds, Sonderzeichen im Mermaid-Code und Multiline-Dataview-Queries sind sicher.

## [0.6.2-beta] - 2026-05-07

### Fixes

- **Editor blockt leeren Autosave**: Wenn der Editor-State während einer Notiz auf "leer" zurückfällt (etwa durch einen UI-Glitch beim Tab-Wechsel oder ein Race beim Laden), schreibt der Autosave nicht mehr 0 Bytes über den vorherigen Inhalt. Stattdessen wird der Save verworfen und der Vorfall in der Konsole protokolliert.
- **Phantom-Sync-Konflikte vermieden**: Bevor die Sync-Engine eine `.sync-conflict-YYYY-MM-DD`-Kopie erzeugt, wird die Remote-Datei jetzt entschlüsselt und der Plaintext-Hash mit der lokalen Datei verglichen. Identischer Inhalt → kein Conflict-File, nur Manifest-Update. Verhindert, dass nach einem Sync-Roundtrip identische Dateien als Konflikt aufschlagen.

### Improvements

- **Automatische Markdown-Backups vor jedem Schreiben**: Der `write-file`-IPC-Handler legt vor jedem Überschreiben einer `.md`-Datei eine Kopie unter `<vault>/.mindgraph/backups/JJJJ-MM-TT/<relpath>/<dateiname>.<timestamp>.bak` ab. Zusätzlich blockt der Handler leere Writes auf nicht-leere Markdown-Dateien hart auf Main-Prozess-Ebene — zweite Verteidigungslinie unabhängig vom Editor. Backups sind vom Sync ausgeschlossen, bleiben also lokal.
- **LanguageTool-Button mit Status**: Der Prüfen-Button zeigt jetzt drei Zustände — "Prüft…" während der Anfrage, "Keine Fehler" nach einem sauberen Durchlauf, ein rotes `!`-Badge mit Fehlermeldung im Tooltip wenn der LanguageTool-Server nicht erreichbar war. Vorher gab es nur die Fehler-Anzahl, sonst stiller Fallback.

## [0.6.1-beta] - 2026-05-06

### Improvements

- **Dashboard-Refresh liest den Vault frisch von Disk**: Der Refresh-Button rebuildet nicht mehr nur den Snapshot aus dem In-Memory-Cache, sondern liest das Verzeichnis neu ein (`readDirectory` + `readFilesBatch`) und ersetzt die Notes im `notesStore`. Wichtig, wenn extern (anderes Gerät, Sync, externer Editor) geschrieben wurde und der Watcher das noch nicht aufgenommen hat — das Dashboard zeigt dann sofort den aktuellen Stand statt veraltete Karten.
- **Race-Condition beim Refresh entschärft**: Über eine `loadRequestId` schreibt nur das letzte angeforderte Snapshot in den State. Schnelles Mehrfach-Klicken auf den Refresh-Button kann den jüngeren Snapshot nicht mehr durch einen älteren überschreiben.
- **Visuelles Feedback während Refresh**: Das Refresh-Icon rotiert während des Reloads (bestehende `dashboard-view-spin`-Keyframe wiederverwendet), der Button ist `disabled` mit `cursor: progress` und 0.65 Opacity. Damit ist sichtbar, dass der Reload läuft — bei großen Vaults dauert das `readFilesBatch` spürbar.
- **`pdfCompanionEnabled` wird respektiert**: Beim Refresh werden `.pdf.md`-Companions nur eingelesen, wenn das entsprechende Setting aktiv ist — konsistent mit dem regulären Vault-Load in der Sidebar.

## [0.6.0-beta] - 2026-05-05

### Features

- **Brain — lokales Tagesgedächtnis (Phase 1)**: Neuer Button „Tag abschließen" im Aktivitäts-Widget verdichtet den heutigen Tag in eine strukturierte Markdown-Notiz im Vault (Default: `800 - 🧠 brain/JJJJ/MM/TT.md`). Drei Sensoren werden eingelesen: berührte Notizen (aus `contextMemory` + Datei-mtime), erledigte Aufgaben, empfangene/beantwortete Mails — plus optional die heutige Daily-Note als „Journal"-Quelle (Body bis 2000 Zeichen, Frontmatter abgeschnitten). Der Output folgt einem festen 4-Sektionen-Schema (Heute im Fokus / Was ich gemacht habe / Offene Fäden / Beobachtung) und ist über Frontmatter (`type: brain-day`, `sources`, `counts`, `themes`) maschinenlesbar.
- **Privacy als Code-Eigenschaft**: Brain-IPC-Handler ruft ausschließlich `localhost:11434` (Ollama) — hardcoded, nicht über die generischen LLM-Provider-Switche. Kein Cloud-API-Pfad, kein Telemetrie-Versand. Marketing-Aussage „verlässt nie deinen Rechner" ist damit verifizierbar.
- **Eigener Settings-Tab „Gehirn"**: konfigurierbarer Speicherort, Erklärung der Funktionsweise, Privacy-Hinweis. `brain.folderPath` ist im uiStore persistiert und wird über die IPC-Pipeline an den Main-Prozess gegeben (sanitisiert gegen absolute Pfade und `..`-Komponenten).
- **Aktivitäts-Widget → Gehirn-Identität**: Titel zweizeilig (`GEHIRN` + Untertitel „Lokales Tagesgedächtnis"), SVG-Hirn-Icon im Akzent-Kreis, Akzentstreifen links, Status-Streifen unter dem Header (`Heute um HH:MM Uhr verdichtet · Notiz öffnen` bei vorhandener Tagesnotiz, sonst pulsierendes „Heute noch nicht verdichtet").

### Improvements

- **Wikilink-Disziplin im Brain-Prompt**: Regeln stehen jetzt am Ende des Prompts (modellfreundlicher), nummeriert, mit konkreten Richtig/Falsch-Beispielen für Wikilinks, „Offene Fäden" (keine Mikrotasks, max 3 Punkte) und „Beobachtung" (deskriptiv, nicht bewertend). Zusätzlicher Postprocessor wickelt exakte Notiz-Titel im Output nachträglich in `[[…]]`, falls das Modell die Regel ignoriert. Temperatur auf 0.2 für strikteres Format-Following.
- **Tageszusammenfassungen werden nie überschrieben**: bestehende Brain-Notizen bleiben unangetastet — wiederholte Klicks erzeugen `TT (2).md`, `TT (3).md` usw. Human-in-the-Loop-Garantie als Architektur-Eigenschaft.
- **„Notiz öffnen" springt direkt in den Editor**: Status-Link findet die Brain-Notiz path-tolerant im Notes-Store und öffnet sie via `selectNote(id)` im Editor; nur Fallback auf Finder-Reveal, falls der Watcher die frisch geschriebene Datei noch nicht aufgenommen hat.
- **Markdown-Rendering im Aktivitäts-Insight (Vorgänger-Feature)**: Bullets und `**fett**` werden jetzt korrekt gerendert statt als Roh-Markdown angezeigt — über `markdown-it` + `sanitizeHtml`. (Inzwischen durch das Brain ersetzt.)

### Removed

- **„Lokal einordnen"-Button entfernt**: redundant zu „Tag abschließen", das dasselbe tut und das Ergebnis als persistente, durchsuchbare, verlinkbare Notiz im Vault ablegt. Modul ist damit eindeutig: ein Knopf, eine Geste, eine Notiz.

## [0.5.36-beta] - 2026-05-05

### Fixes

- **CI-Build für 0.5.34/0.5.35 schlug fehl, weil halb-committete Änderungen am Aktivitäts-Widget einkompiliert wurden**: das `DashboardView.tsx` aus 0.5.33 referenzierte bereits `memory.recentNotes7d`, `note.score` und den Translation-Key `dashboard.activity.recentContextTitle` — die zugehörigen Erweiterungen in `contextMemory.ts` (gewichtetes Event-Scoring + `recentNotes7d`-Fallback-Feld) und `translations.ts` lagen aber nur im Working-Tree und wurden nie gepusht. Lokal lief tsc grün, im CI brach der Build mit fünf TS-Fehlern ab. Die fehlenden Stücke sind jetzt drin.

### Improvements (rückwirkend wirksam, weil mit Fix gleich nachgeliefert)

- **Aktivitäts-Widget bekommt gewichtetes Event-Scoring**: statt reiner Event-Count-Sortierung wird jetzt nach Score gewichtet — `task_created`/`task_updated` zählen am stärksten (4/3), `note_opened` mittel (3), `note_created`/`note_updated` (2), `note_deleted` schwach (0.5). Inbox-/E-Mail-/Eingang-Folder werden mit Faktor 0.35 abgewertet, weil dort Notizen nur „durchwandern" und nicht den Arbeitskontext darstellen.
- **„Wahrscheinlicher Arbeitskontext" + „Zuletzt berührt"-Fallback**: bei genug Daten zeigt das Widget die top-bewerteten Kontexte (≥2 Events oder Score ≥4); bei dünner Datenlage fällt es auf die zuletzt berührten Notizen zurück, statt einer leeren Liste. Title-Label im UI wechselt entsprechend.

## [0.5.35-beta] - 2026-05-05

### Fixes

- **Unterordner anlegen schlug fehl**: Regression aus dem FS-IPC-Hardening (Commit 98c8595, v0.5.13-beta). Der `prompt-new-folder`-Handler prüfte den `basePath` mit `assertApprovedVault`, das nur Vault-Roots akzeptiert — beim Rechtsklick auf einen beliebigen Unterordner war `basePath = {vault}/{subfolder}` und damit nicht in `approvedVaultRoots`, also wurde der Save-Dialog mit „Vault-Pfad nicht autorisiert" verweigert. Handler nutzt jetzt `assertSafePath`, das rekursiv gegen die Vault-Roots prüft (Symlink-aware via realpath) und damit jede Tiefe innerhalb des Vaults durchlässt — Defense-in-Depth bleibt erhalten.

## [0.5.34-beta] - 2026-05-05

### Fixes

- **Sync-Konflikte auf 🔴-Notizen behoben**: der Radar-AI-Worker schrieb sein Analyse-Ergebnis (`relevanceScore`/`relevanceReason`/`relevanceCheckedAt`/`relevanceModel`) bisher direkt ins Frontmatter der jeweiligen 🔴-Notiz. Bei Multi-Device-Setups analysieren beide Geräte unabhängig dieselben Notizen → beide schreiben → Sync-Engine produziert `.sync-conflict-YYYY-MM-DD`-Dateien. Auch auf einem Gerät provozierte jeder 6h-Refresh einen `change`-Watcher → `pushFile` → Race-Risiko bei laufendem Sync. Der KI-Score wandert jetzt in einen deviceinternen `localStorage`-Cache (`mindgraph:relevance-cache:{vaultPath}`); die Notiz-Datei wird durch eine Analyse nicht mehr verändert. Frontmatter-Reader bleibt als Fallback für vor 0.5.34-beta analysierte Notizen — bestehende Relevanzfelder werden nicht migriert (würde wieder Sync-Push triggern), sondern erst durch die nächste Analyse vom Cache überschrieben.

## [0.5.33-beta] - 2026-05-05

### Features

- **Neues „Aktivität"-Dashboard-Widget**: Statistik-Grid (Notizen gesamt, heute berührt, neu in 7 Tagen, geändert in 30 Tagen, Kontext-Events 7d, Aufgaben-Events 7d) plus zwei Bar-Charts: Top-Ordner nach Änderungen + Top-Notizen nach Aufrufen/Bearbeitungen. Optionaler „Local Insight"-Button schickt die Statistik an Ollama und gibt eine Markdown-Bullet-Zusammenfassung des aktiven Arbeitskontexts zurück (max 5 Punkte, deutsch). Default-aktiv für alle Profile (Student/Researcher/Professional/Writer/Developer); Migration ergänzt das Widget bei bestehenden Vaults direkt hinter „Relevante Notizen".
- **Lokales Kontextgedächtnis (`contextMemory.ts`)**: localStorage-basiertes Event-Log (`note_opened`, `note_created`, `note_updated`, `note_deleted`, `task_created`, `task_updated`) mit Throttling pro Event-Typ + Note (z.B. `note_opened` 30s, `note_updated` 60s). 90-Tage-Retention, max 2500 Events. Zero-Backend, alles im Renderer. Speist die Top-Notes-Bars im Aktivität-Widget und ist der Datenstand für die Ollama-Insight.

### Fixes

- **Nicht-Markdown-Dateien wurden vom Notizart-Filter verschluckt**: in `FileTree.tsx` sortierte der Filter PDFs, DOCX/XLSX und Bilder mit `return null` aus, sobald irgendein Kind-Filter aktiv war — die Dateien verschwanden sichtbar aus dem Tree, obwohl der Filter logisch nur für Markdown-Notizen gilt. Jetzt werden Nicht-Markdown-Einträge unbedingt durchgereicht (`return entry`).

## [0.5.32-beta] - 2026-05-05

### Improvements

- **Settings-Tabs entkoppelt: „Email" und „Edoobox" sind jetzt eigene Tabs**: vorher steckten beide unter einem gemeinsamen „Agenten"-Tab, was die Email-Settings de facto unauffindbar machte. Email hat jetzt einen eigenen Sidebar-Eintrag mit Briefumschlag-Icon (sichtbar nur wenn `email`-Modul aktiv); der frühere Tab heißt nun „Edoobox" und enthält nur noch edoobox/Marketing/IQ. Routing aus dem Credentials-Health-Check zeigt entsprechend auf den neuen `email`-Tab.
- **Modul-Naming entpersonalisiert: „Medienzentrum-Suite" → „Edoobox Modul"**: konsistent durchgezogen über Modul-Liste, Settings-Tab-Label, Help-Guide und beide Sprachen. „Medienzentrum" war ein interner Branchenbegriff, „Edoobox" beschreibt das, was das Modul tatsächlich macht.
- **Tasks-Panel umbenannt: „Überfällige Tasks" → „Aufgaben & Termine"**: das Panel zeigte schon immer überfällig + heute + morgen + undatiert — der alte Titel suggerierte fälschlich „nur Überfälliges". Titlebar-Tooltip, Panel-Header, Loading-State und Empty-State alle synchronisiert (DE+EN).
- **Compose & Quick-Add als Modal-Overlays via `createPortal`**: vorher wurde der Compose-View in das schmale rechte Inbox-Panel gequetscht — kaum nutzbar. Jetzt zentriertes Modal (860×760, Blur-Backdrop), das ursprüngliche Panel zeigt einen Empty-State mit Stift-Icon. Quick-Add im Tasks-Panel analog (520×max, top-aligned, responsive). Portal hängt am `document.body`, damit weder Panel-Container noch Sidebar das Overlay clippen.
- **Email-Instruktionen-Template entpersonalisiert**: das beim ersten Email-Setup angelegte `Email-Instruktionen.md` enthielt fest verdrahtet „Name: Jochen Leeder" und „Medienzentrum"-Spezifika als Relevanz-Kriterien. Jetzt generischer Platzhalter („Persönliche Ansprache", „Projekt-/Organisationsbezug", „Eigene Schlüsselwörter"). Bestehende Vaults sind nicht betroffen — nur Neueinrichtungen.
- **Prompt-Injection-Warnbanner aus Inbox-Panel entfernt**, durch dezenteren Hinweis im Email-Settings-Tab ersetzt („KI-Hinweis — E-Mails sind untrusted Input. Lokale KI empfohlen.").

### Fixes

- **„Heute fällig" wurde ab Nachmittag fälschlich als „überfällig" markiert**: `isOverdue(date)` verglich gegen `new Date()` statt gegen den Tagesanfang — eine Aufgabe mit Fälligkeit heute 00:00 galt ab 00:01 als überfällig. Vergleicht jetzt gegen `todayStart` (Mitternacht heute), womit Tasks erst ab dem Folgetag rotzeigend werden. Fix in `taskExtractor.ts` (vault-weit, betrifft auch Dashboard-Counter) + `OverduePanel.tsx`.

### Internal

- **`main/index.ts`-Email-Sektion entboilerplatet**: vier IPC-Handler hatten je ihren eigenen safeStorage- und Settings-Lese-Boilerplate inline. Zentrale Helper (`loadEmailPassword`, `loadEmailSettings`, `getEmailRetainDays`, `sendEmailWindowEvent`) plus Konstanten (`DEFAULT_EMAIL_RETAIN_DAYS`, `DEFAULT_EMAIL_INSTRUCTION_NOTE`, `DEFAULT_EMAIL_INSTRUCTIONS`) ersetzen ~120 Zeilen Duplikation. Kein Verhaltens-Change.
- **`EmailAccount.fromAddress?: string`** im Type — Vorbereitung für separate From-Address vs. IMAP-User in einem späteren Schritt.

## [0.5.31-beta] - 2026-05-04

### Fixes

- **„Relevanz entfernen" wirkt jetzt wirklich**: vorher wurde nur der `category|noteKind|kind:`-Eintrag aus dem Frontmatter genommen — der farbige Punkt blieb trotzdem stehen, weil `getNoteKind` als Fallback das Emoji im Dateinamen/Pfad matched. Jetzt strippt der Handler zusätzlich das 🔴/🟢/🔵-Emoji aus dem Dateinamen via `stripNoteKindMarker` und benennt die Datei via `renameFile` um (`updateNotePath` aktualisiert die Note-ID im Store, anschließend Tree-Refresh).

### Improvements

- **Notes-Stammordner-Badge im Sidebar-Header**: das frühere `Notes: <Name>` produzierte bei Folder-Namen wie „Notes" das tautologische `Notes: Notes`. Badge zeigt jetzt ein dezentes Folder-Icon (SVG) + den ID-Präfix-bereinigten Folder-Namen, ohne hardcodiertes englisches „Notes:"-Prefix. Ellipsen + Tooltip mit vollem Pfad bleiben.
- **Badge-Styling angepasst**: subtilerer Border (kein accent-Mix mehr), `gap: 4px` zwischen Icon und Label, `padding: 1px 6px 1px 5px`, Icon mit `opacity: 0.72`. Wirkt aufgeräumter neben der Notiz-Anzahl.

## [0.5.30-beta] - 2026-05-04

### Improvements

- **Relevanz-Counter im Sidebar-Header zählt nur noch den konfigurierten Notes-Stammordner**: vorher waren die 🔴/🟢/🔵-Chips vault-weit, was unintuitiv wirkte — wer eine Notiz aus „Notes" rausgeschoben hatte, sah sie nicht mehr im Tree, aber der Counter zählte sie weiter. Counter scoped jetzt auf `notesRootFolder` (das, was im „Notes: …"-Badge steht); Punkte an einzelnen Notizen außerhalb des Stammordners bleiben sichtbar wie bisher. Ohne konfigurierten Notes-Root fällt das Verhalten auf vault-weit zurück.
- **„Relevanz entfernen"-Eintrag im Kontextmenü**: das Submenu „Relevanz ändern" hatte bisher nur Problem/Lösung/Info — jetzt gibt es darunter (mit Trenner) den Eintrag „Relevanz entfernen", der `category|noteKind|kind:` aus dem Frontmatter rausnimmt. Wenn der Frontmatter-Block dadurch leer wird, wird er ganz entfernt.

### Fixes

- **Submenu-Layout: fehlender Abstand zwischen Punkt und Label**: `.context-submenu .context-menu-item` setzt `display: block` und überschreibt damit das `gap: 8px` von `.note-kind-menu-item`. Im Submenu klebte der farbige Punkt direkt am Wort („●Problem"). Jetzt explizit Flex-Layout im Submenu wiederhergestellt.

## [0.5.29-beta] - 2026-05-04

### Fixes

- **Radar-Widget („Relevante Notizen") stabilisiert**: das Modul stürzte regelmäßig nach Refresh ab, weil mehrere ineinandergreifende useEffects + localStorage-Writes in eine Recompute-Schleife liefen. Drei zusammenhängende Fixes: (1) `t` aus `useTranslation` ist jetzt per `useCallback` stabil — vorher war es bei jedem Render eine neue Funktion, wodurch das `radarSnapshot`-`useMemo` pro Render neu lief und der Persist-Effect localStorage-Writes auf jeden Render auslöste. (2) `persistRadarSnapshot` dedupliziert über einen Ref — identische Score-Maps schreiben nicht mehr. (3) `loadSnapshot` ist in try/catch/finally gewrappt — ein einzelner kaputter Sub-Call (edoobox-Timeout, korruptes Frontmatter, Kalender-Permission-Race) crasht nicht mehr die ganze Snapshot-Promise.
- **ErrorBoundary pro Dashboard-Widget**: ein Render-Crash im Radar zog vorher das ganze Dashboard mit (weiße Fläche). Jeder Widget-Slot hat jetzt seine eigene Boundary mit „Erneut versuchen"-Button — Fehler im Radar lassen Tasks/Mails/Kalender unberührt.
- **Verlorener Force-Refresh-Klick im Radar-AI-Worker**: wer während eines laufenden Ollama-Batches nochmal den Refresh-Button drückte, dessen Klick verschluckte sich (consumed-Tick wurde im Early-Return-Pfad nicht gespiegelt). Der Batch-`finally` gleicht jetzt Tick-Mismatch ab und holt einen ausstehenden Refresh nach.
- **Anwesenheitsliste mit >9 Teilnehmern**: das DOCX-Template hat 9 Zeilen pro Seite, die Erzeugung war hart auf 9 begrenzt und warf für größere Veranstaltungen einen Fehler. Generator hängt bei Bedarf zusätzliche Seiten an (Page-Break + Tabellen-Replikat), Obergrenze jetzt 100 Teilnehmer gesamt. Konstante im Renderer (`AgentPanel`) entsprechend erhöht.
- **InboxPanel-Übersetzung**: „markiert als bearbeitet"-Indikator nutzte fälschlich den Aktions-Key `inbox.markHandled` (Verb) statt des Status-Keys `inbox.markedHandled` (Partizip).

## [0.5.28-beta] - 2026-05-03

### Fixes

- **Radar AI Worker startet keine Doppelläufe mehr beim schnellen Wechsel ins Dashboard**: der Concurrency-Lock lag bisher als `useRef` am Widget. Beim Unmount/Remount (z. B. wenn man das Dashboard zumacht und kurz danach wieder öffnet) bekam jeder neue Mount einen frischen Ref → der laufende Ollama-Batch lief im Hintergrund weiter, parallel startete eine neue Schleife. Lock liegt jetzt als Modul-Singleton (`radarAiWorkerRunning`) und überlebt Mount/Unmount; lokale State-Updates werden nach Unmount per `canUpdateLocalState`-Flag verworfen, damit React keine Set-State-Aufrufe auf einer abgemeldeten Komponente bekommt.

### Docs

- **Whisper-Diktat auf der Webseite sichtbar gemacht**: neuer Module-Chip „Diktat & Vorlesen" (DE) / „Dictation & TTS" (EN), Erweiterung der „Lokale KI"-Kapability-Card und JSON-LD-`featureList`-Eintrag — vorher kam Whisper auf mindgraph-notes.de gar nicht vor.

## [0.5.27-beta] - 2026-05-03

### Features

- **Diktieren ohne lokale Whisper-Installation**: neue eingebaute STT-Engine läuft direkt im Renderer via `@huggingface/transformers` v4 + ONNX Runtime — kein `pip install`, kein PATH-Geraffel, keine ffmpeg-Abhängigkeit mehr für Endkundinnen. Modell wird beim ersten Diktat einmalig von HuggingFace geladen (~80 MB `tiny`, ~175 MB `base`, ~480 MB `small`) und im Browser-Cache offline behalten.
- **Engine-Switch in Settings → Sprache**: Default ist *Eingebaut (empfohlen)*; Power-User können auf *Lokales Whisper-CLI* umstellen, wenn sie Whisper selbst installiert haben. „Modell vorbereiten"-Button + Status-Chip zeigen, ob das Modell schon im Speicher liegt.
- **Voice-Toast mit Download-Fortschritt**: während des Erst-Downloads zeigt der Toast unten rechts welche Datei gerade lädt und einen Progress-Bar.

### Improvements

- **macOS-Mic-Permission im signierten Build**: `NSMicrophoneUsageDescription` ergänzt — sonst kann die ausgelieferte App nicht aufs Mikrofon zugreifen.
- **CSP gehärtet** für Modell-Download: `connect-src` erlaubt `huggingface.co`, `cas-bridge.xethub.hf.co`, `cdn.jsdelivr.net`; `script-src` erlaubt `wasm-unsafe-eval` + `blob:` für den Worker; `worker-src 'self' blob:`.
- **Onboarding & Dashboard**: `focus`- und `radar`-Widget sind jetzt für alle Profile (student/researcher/professional/writer/developer) Default — vorher fehlten sie in allen Profil-Voreinstellungen.
- **Radar AI Worker**: `forceRefreshTick` wird nur einmal verbraucht statt endlos neu auszulösen, wenn der Refresh-Button geklickt wird.
- **Schnellerfassung & FileTree**: neue Notizen aus Quick-Capture (Transport) und aus dem FileTree werden sofort in den notesStore eingefügt + selektiert, sodass keine manuelle Watcher-Wartezeit mehr nötig ist.

### Fixes

- **ONNX-Runtime-Inkompatibilität mit quantisiertem Whisper-Decoder**: Xenova-`q8`-Decoder vermisst beim Laden mit aktuellem onnxruntime-web `MatMulNBits`-Scales und startet gar nicht. Fix: Encoder bleibt quantisiert (`q8`, ~25 MB), Decoder läuft als `fp32` (~150 MB) — Modellgröße bleibt akzeptabel, aber Initialisierung läuft jetzt durch.
- **Whisper-Worker hing in „Modell wird initialisiert"**: WebGPU-Init im Electron-Worker terminierte nicht zuverlässig. Fix: explizit `device: 'wasm'` mit `numThreads: 1` (Electron-Renderer hat ohne COOP/COEP keinen SharedArrayBuffer für Multi-Thread-WASM).
- **`setIdle()` nach erfolgreichem Modell-Load**: Status-Toast blieb sonst auf „Modell wird initialisiert …" stehen, obwohl die Pipeline bereit war.
- **FileTree-Filter bei unbekanntem Note-Kind**: Einträge ohne erkennbares `kind` wurden komplett ausgeblendet. Jetzt werden sie wieder durchgereicht (statt verschluckt).

### Security & Privacy

- **STT-Audio-Datei wird jetzt immer gelöscht**: vorher blieb der temporäre WebM-Mitschnitt bei leerem Transkript / Fehler im `tmpdir` liegen. Aus Datenschutzgründen wird er jetzt unbedingt entfernt; Debug-Erhalt nur noch via `MINDGRAPH_KEEP_STT_AUDIO=1`.
- **Whisper-CLI-Pfad-Allowlist**: auch absoluter `whisperCommand`-Pfad wird gegen `ALLOWED_COMMAND_NAMES` (`whisper`, `whisper-ctranslate2`, `whisper-cpp`, `whisper-cli`) geprüft — verhindert das Ausführen beliebiger Binaries via Settings.

## [0.5.26-beta] - 2026-04-30

### Fixes
- **KI-Analyse-Self-Trigger endgültig behoben**: die 60s-Toleranz aus 0.5.25-beta war zu knapp. Watcher-Echo, Sync-Engine-Pushs und andere Hintergrund-Updates konnten `modifiedAt` von bereits analysierten Notizen mehrere Minuten nach unserer Frontmatter-Schreibung anstoßen, was dazu führte dass beim Tab-Wechsel ohne erkennbaren Auslöser eine bereits gerenderte Notiz erneut analysiert wurde — und dabei der Render-Crash auftrat. Wir entfernen jetzt das modifiedAt-basierte Re-Triggering komplett: Re-Analyse erfolgt nur noch (a) wenn die Notiz noch nie analysiert wurde, (b) wenn der Cache älter als das konfigurierte Refresh-Intervall ist (Default 6h), oder (c) wenn der User den Refresh-Button im Radar-Header klickt. User-Edits werden so verlässlich nach 6h oder via Knopfdruck erfasst, ohne false-positive-Trigger durch Hintergrund-Schreibungen.
- **Worker setzt modifiedAt auf checkedAt-Zeitpunkt**: das selbst geschriebene Update erzeugt jetzt keine künstliche Differenz mehr zwischen `modifiedAt` und `relevanceCheckedAt`.

## [0.5.25-beta] - 2026-04-30

### Fixes
- **KI-Analyse-Loop bei Tab-Wechsel zum Dashboard**: der Worker schreibt beim Cachen seines `relevanceScore` ins Frontmatter auch `modifiedAt: new Date()`. Der Re-Analyze-Filter prüfte `modifiedAt > checkedAt` — und genau das war nach jedem eigenen Schreibvorgang true (1 ms Differenz). Folge: jedes Öffnen des Dashboards triggerte sofort eine vollständige Re-Analyse aller 🔴-Notizen, was unter Last bis zum Render-Crash führen konnte. Fix: 60-Sekunden-Toleranz im Filter — Self-Writes werden ignoriert, echte User-Edits weiter erkannt.
- **Tooltip am KI-Refresh-Button im Radar-Header unleserlich**: das App-Tooltip-System zeichnet Tooltips standardmäßig oberhalb des Elements, im Widget-Header lag das auf dem akzent-getönten Hintergrund und wurde abgeschnitten. Tooltips im Widget-Header rendern jetzt nach unten (analog Titlebar / Sidebar-Header / Editor-Toolbar).

## [0.5.24-beta] - 2026-04-30

### Fixes
- **Dashboard flackerte permanent während KI-Relevance-Analyse**: der Worker rief beim Schreiben jedes Frontmatter-Updates `updateNote` auf, was den `notes`-State änderte, der `loadSnapshot`-Callback wurde neu erzeugt, useEffect feuerte den Reload mit `setIsLoading(true)` — sichtbar als Reset-Schleife alle paar Sekunden. Fix: `setIsLoading(true)` nur beim initialen Mount, alle weiteren Reloads laufen silent. Plus 800ms-Debounce auf den Re-Trigger, damit viele schnelle Worker-Updates zu einem einzigen Reload zusammengefasst werden.

## [0.5.23-beta] - 2026-04-30

### Features

- **Neues Dashboard-Widget „Relevante Notizen"** — sammelt 🔴-Problem-Notizen aus dem Vault und scort sie nach mehreren Signal-Quellen, damit vergessene oder still gewordene Probleme wieder ins Sichtfeld kommen:
  - **Heuristik-Score**: offene Tasks (overdue ×8, today ×5, critical ×4, upcoming ×2), Backlinks von 🟢/🔵 (×2), Mail-Bezug (×4 pro passender Mail der letzten 7 Tage), Termin-Bezug (×5 pro Kalender-Match in 7 Tagen), Stille (>7 Tage ohne Bewegung trotz offener Tasks +3), Frische (modifiedAt < 3 Tage +6, < 7 Tage +3) und Datum-im-Titel-Heuristik (`Fachforum 27.05` → +1 bis +6 je nach Abstand).
  - **KI-Relevanz-Analyse via Ollama** pro 🔴-Notiz: schreibt `relevanceScore` (0-100) und `relevanceReason` (1-Satz-Begründung) ins Frontmatter. Refresh alle 6h, Concurrency-Lock + Batches á 2 verhindert Ollama-Überlast. KI-Score überschreibt Heuristik-Score wenn aussagekräftig (≥40), sonst zählt der Heuristik-Score weiter als Floor. Notizen mit hohem KI-Score erscheinen auch ohne Heuristik-Trigger im Radar.
  - **Smart-Pairing**: pro 🔴 wird die thematisch passendste 🟢 (Lösung) und 🔵 (Kontext) automatisch ermittelt — Keyword-Tokenizer mit Stop-Words, Title-Match, Backlink-Bonus, Folder-Bonus. Pro Pairing `✓ × …`-Buttons als persistentes Feedback (localStorage), `…` öffnet Korrektur-Picker für manuelle Auswahl. Pairing zählt nur als Score-Booster, nicht als eigenständiger Relevanz-Trigger.
  - **Closing-Workflow** (`✓✓ als gelöst`): Dialog mit zwei Optionen — Backlink in der Lösung anlegen, offene Tasks in der Notiz erledigen. Schreibt `status: solved` + `solvedBy` + `solvedAt` ins Frontmatter, optional `solvedFor: [...]` in die Lösung. Solved-Counter im Footer („Diese Woche gelöst: 3"). 🔴 bleibt rot, verschwindet nur aus dem aktiven Radar.
  - **Sleeping-Bucket** (💤): rote Notizen ohne aktiven Trigger und seit > 14 Tagen unangefasst landen in einer kollabierbaren Sub-Sektion, sortiert nach Stille-Dauer. Verhindert dass das Dashboard mit Karteileichen verstopft, aber wirft sie nicht weg.
  - **Δ-Druck (Trend-Anzeige)**: pro Tag wird ein Score-Snapshot in localStorage abgelegt (max 7 Tage). Im UI dezenter monochromer Indikator: `▴ 5` (Score gestiegen), `▾ 3` (gefallen), `·` (unverändert), `★` (neu im Radar).
- **FileTree-Farbfilter** — drei Chip-Buttons 🔴🟢🔵 in der FileTree-Header-Leiste filtern nach Notiz-Kategorie. Click toggelt, Right-Click setzt nur diese eine Farbe. Counter-Badge zeigt Anzahl pro Kategorie. Zustand persistiert in `uiStore.fileTreeKindFilter`.
- **„Relevanz ändern"-Submenu** im Datei-Kontextmenü: drei Einträge (🔴 Problem / 🟢 Lösung / 🔵 Info) schreiben `category:` direkt ins Frontmatter, ohne dass der Datei-Name angefasst werden muss.
- **Standard-Notizenordner** als eigenes Setting (`notesRootFolder`) — neue Notizen aus dem Sidebar-Plus landen automatisch im konfigurierten Ordner. Sidebar zeigt Setup-Banner wenn leer, neuer IPC-Handler `select-folder-in-vault` validiert per `assertSafePath`, dass die Auswahl innerhalb des Vaults liegt.

### Improvements

- **Strikte 🔴-Erkennung im Radar**: nur Frontmatter `category:` ODER Titel mit Emoji-Marker am Anfang oder direkt nach " - " (matched z. B. `202604221336 - 🔴 Digitalwoche`). Pfad-Fallback und Inline-Emoji-Match werden bewusst ausgeschlossen, damit Zettelkasten-Notizen mit zufälligen Emojis im Inhalt/Pfad nicht versehentlich als Probleme klassifiziert werden.
- **Frontmatter-Helper-Bibliothek** in `noteKind.ts`: `getNoteStatus`, `markProblemSolvedInContent`, `addSolvedForBacklinkInContent`, `completeOpenTasksInContent`, `getNoteRelevance`, `setNoteRelevanceInContent`, `getNoteKindFromTitleStrict` — saubere YAML-Manipulation mit Quote-Escaping und List-Merge für `solvedFor`.
- **`category|noteKind|kind`-Aliasing**: Frontmatter-Erkennung akzeptiert jetzt alle drei Schreibweisen für die Notiz-Kategorie.

### Settings

- Neue Felder in `dashboard`-Block: `radarAiEnabled`, `radarAiRefreshIntervalHours` (Default 6h), `radarAiModel` (leer = nutzt `ollama.selectedModel`). Migration für bestehende Configs ergänzt fehlende Defaults beim ersten Start.
- Neuer Top-Level-Key `notesRootFolder` (persistiert), Setup-UI in Settings („Ordner wählen / Notes anlegen / Zurücksetzen").

## [0.5.22-beta] - 2026-04-29

### Fixes
- **CI-Build-Fix für 0.5.21-beta**: ungenutzte `height`-Variable in `hierarchicalLayout` entfernt (`tsc --noEmit` schlug auf macOS, Linux und Windows mit `TS6133` fehl, deshalb wurden für 0.5.21-beta keine Release-Assets gebaut). Inhalt von 0.5.21-beta ist sonst identisch.

## [0.5.21-beta] - 2026-04-29 (broken — no release assets)

### Features
- **Hierarchischer Layout-Algorithmus deutlich verbessert** — drei Schwächen behoben, die zusammen für sichtbare Crossings und massiv verschwendeten Whitespace sorgten:
  - **Virtuelle Dummy-Nodes für Long-Edges** (`insertVirtualNodes`): Edges, die mehr als ein Layer überspringen (z. B. Layer 0 → Layer 2), werden vor der Crossing-Min in einen Chain aus Single-Layer-Edges durch unsichtbare Dummies verwandelt. Damit beteiligen sich Long-Edges am Barycenter-Ordering — vorher hingen sie quer durchs Layout.
  - **Median-basierte Y-Koordinaten mit Min-Distance**: ersetzt das naive sequentielle Stapeln. 24 Refinement-Iterationen ziehen jeden Knoten zur mittleren Y-Position seiner Graph-Nachbarn, mit Top-Down-Min-Distance-Constraints zwischen Layer-Nachbarn. Anschließende Translation auf `top = padding`, damit das Layout am oberen Canvas-Rand beginnt.
  - **Layer-Width = Median mit Cap (480 px)** statt `max(card-widths)`: eine einzelne übergroße Karte (z. B. manuell auf 1500 px gezogen) sprengt nicht mehr das gesamte Layout. Die Riesenkarte überlappt visuell in den Gap, alle anderen Layer bleiben kompakt.
  - **Horizontaler Layer-Gap auf 60 px** (vorher implizit `cardWidth + 80` → bei breiten Karten >300 px Gap). Layers stehen sichtbar enger zusammen.
- **Diagnose-Logs für Layout-Debugging**: `[Layout] Hierarchical: N dummies inserted, crossings X → Y` und `[Layout] Hierarchical card widths per layer: L0=[…] L1=[…]` machen Auffälligkeiten (z. B. Outlier-Karten) sofort sichtbar.

### Improvements
- **Design-Pass quer durchs Workspace** — Übergang vom soliden Pill-Design auf einen ruhigeren, color-mix-basierten Look:
  - **`color-mix()`-Token überall**: Hintergründe, Borders, Hover-States werden aus den CSS-Variablen gemischt (`color-mix(in srgb, var(--accent-color) 11%, var(--bg-primary))` u. ä.). Theme- und Akzentfarbe färben jetzt automatisch durch alle Subtilitäten durch — keine hartkodierten Hover- und Active-Werte mehr.
  - **View-Mode-Switcher als Tab-Bar**: Editor / Split / Graph / Dashboard mit Text-Labels neben den Icons, im Container mit Border + Padding + Box-Shadow. Active-State ist farbiger Text + heller Hintergrund + dezenter Schatten statt voller Akzentfarbe als Vollfläche.
  - **Sidebar polished**: Header höher (44 → 48 px), eigener `bg-primary`-Mix-Background, Letter-Spacing 0.1em. Der `+`-Button wird zum Primary-Action mit Akzent-getöntem Hintergrund + Border. `.btn-icon` einheitlich 28×28 mit 7-px-Radius. Vault-Info in eigenem `.vault-meta`-Container.
  - **Status-Dot in Bookmarks + FileTree**: Note-Kind-Indikator (🔴 Problem / 🟢 Lösung / 🔵 Info) zieht jetzt auch in Bookmarks und FileTree ein. Bookmark-Titel werden via `stripNoteKindMarker` von rohen Emojis bereinigt.
  - **Edge-Farben dezenter**: `--edge-color` `#c0c0c0 → #b8bec7`, manuelle Edges `#0a84ff → #3478d4`.
- **Dashboard-Widgets mit farbigem Akzent-Strich**: jedes Widget hat eine 3-px-Top-Bar in der zugehörigen Akzentfarbe via `inset 0 3px 0` Box-Shadow — Tasks rot, Emails gelb, Calendar accent, Bookings grün. Header-Hintergrund leicht in der Akzentfarbe getönt (5 %), Counter-Badge passt Border + Text-Tönung an. Hover-Background mit Akzent-Tint.
- **Dashboard-Grid kompakter**: `auto-fill, minmax(320px, 1fr)` → `auto-fit, minmax(320px, 380px)`. Karten werden nicht mehr auf volle Breite gestreckt, behalten ihre natürliche Größe bei großem Fenster.
- **SVG-Export-Button bekommt Icon + Label** statt nur dem Text „SVG".

## [0.5.20-beta] - 2026-04-29

### Features
- **Notiz-Kategorien als zentrales UI-Konzept** — neue Utility `utils/noteKind.ts` definiert drei funktionale Kategorien: 🔴 *Problem* (Aktion/Problem), 🟢 *Lösung* (Wissen/Guide), 🔵 *Info* (Info/Reader). Jede Kategorie kennt Emoji, Label, AI-Kategorie-Bezeichnung, Dot-Farbe und Canvas-Hintergrundfarbe. Erkennung aus Frontmatter (`category:`), Titel-Emoji, Pfad — mit Aliassen (red/problem/aktion · green/solution/lösung/wissen/guide · blue/info/reader).
- **Farbiger Status-Dot überall in der UI** — kompakter 10-px-Dot statt rohes Emoji im Editor-Header, in den NoteNodes des Wissensgraphen, im Hover-Label der DotNodes, in den TabBar-Tabs und im FileTree. Ein-Stelle-Quelle für Farbe und Bedeutung; Workspace wirkt deutlich aufgeräumter.
- **AI-Layout im Canvas nutzt funktionale Kategorien** — beim AI-Sortieren werden Karten anhand ihrer Notiz-Kategorie eingefärbt (`canvasColor` aus `noteKind`) und mit AI-Kategorie-Label (`Aktion/Problem` / `Wissen/Guide` / `Info/Reader`) ans Layout-Modell durchgereicht. Vorher inline hartkodierte Emoji-Logik in GraphCanvas.tsx.
- **Transport-Capture nutzt zentrale Kategorien-Definition** — die Schnellerfassung baut ihre Kategorien-Buttons jetzt aus `NOTE_KINDS` statt aus dupliziertem Mapping. Konsistente Farben + Labels.

### Improvements
- **Website-Positionierung** — Title, OG-Tags, Twitter-Card, JSON-LD-Description und Feature-Liste auf „Lokaler KI-Workspace für Wissen, Projekte & Dokumente" geschärft. Statt Feature-Aufzählung steht das Workspace-Konzept im Vordergrund (local-first, KI, Wissensgraph, Email, Aufgaben, Dokumente).

## [0.5.19-beta] - 2026-04-29

### Features
- **Telegram-Agent-Modus mit Tool-Use (experimentell)** — neuer Command `/agent <auftrag>` (oder freier Text bei aktivem Agent-Modus) mit echtem Tool-Use-Loop. Der Bot kann jetzt Notizen suchen (`note_search`), volltext lesen (`note_read`), neu anlegen (`note_create`), an bestehende Notizen anhängen (`note_append`), Tasks listen (`task_list`), Tasks abhaken (`task_toggle`) und den Kalender abfragen (`calendar_list`). Aktuell nur über Ollama (Modell muss Tool-Calling beherrschen — empfohlen: `mistral-nemo:12b-instruct`, `llama3.1:8b`, `qwen2.5-coder:14b`; Gemma kann es nicht).
- **Confirm-Flow für Schreib-Operationen** — alle schreibenden Tools (`note_create`, `note_append`, `task_toggle`) lösen vor der Ausführung eine Telegram-Nachricht mit Inline-Buttons „✅ Erlauben / ❌ Abbrechen" aus. Auto-Deny nach 2 Min Timeout. `isWrite`-Flag im Tool selbst ist die harte Sicherheitsgrenze — auch ohne expliziten Eintrag in `agentConfirmTools` wird gefragt.
- **Settings-Tab „Telegram" → Agent-Modus** — neuer Block: Aktivierung, Inbox-Ordner für `note_create` (mit Vault-Folder-Autocomplete und sinnvollem Default `000 - 📥 inbox/010 - 📥 Notes`), Iterations-Limit (1-15, Default 8), Tool-Allowlist pro Tool mit Beschreibung, klare Markierung schreibender Tools (rot).
- **Freier Text → Agent bei aktivem Modus** — wenn der Agent-Modus eingeschaltet ist, gehen normale Telegram-Nachrichten ohne `/`-Prefix automatisch durch den Agent statt durch das read-only `/ask`. Schreib-Tools sind durch den Confirm-Flow weiterhin abgesichert.

### Improvements
- **`safeReplyMarkdown` für LLM-Antworten** — Telegram lehnte bisher LLM-Antworten mit unbalancierten Markdown-Sonderzeichen (`*`, `_`, `` ` ``) hart ab. Neuer Helper retried Plain-Text bei Parse-Fehlern; verwendet in `/briefing`, `/ask` und Agent-Antworten. Behebt „Bad Request: can't parse entities".
- **Ollama-Modell-Validierung** — `pickDefaultOllamaModel` wirft jetzt einen klaren Fehler, wenn das in den Settings konfigurierte Modell nicht installiert ist (statt still auf irgendein anderes auszuweichen). Tool-fähige Modelle stehen oben in der Auto-Pick-Reihenfolge (`qwen3`, `qwen2.5-coder`, `llama3.1`, `mistral-nemo`).
- **Bessere Diagnose-Logs** — `[Telegram Agent] start/iteration/run tool` und `[Telegram] requestConfirm/callback_query` machen das Debuggen von Tool-Use-Pfaden im Server-Log einfach.
- **Agent-Loop nicht mehr blockierend** — `bot.command('agent', …)` und der Free-Text-Handler dispatchen den Agent-Loop jetzt im Hintergrund (`void runAgent(...).catch(...)`). Vorher konnte ein laufender Agent das Polling und damit auch Confirm-Klicks blockieren.

### Architecture
- **`chatClient.chatWithTools()`** — neue Tool-aware Chat-Funktion parallel zum bestehenden `chat()`. Mappt Ollama-Wire-Format (`role: tool`, `tool_calls.function.{name, arguments}`) auf interne `ToolCall`-Struktur, generiert synthetische IDs für Anthropic-Roundtrips (Anthropic-Tool-Use folgt später).
- **`main/telegram/agent/`** — neue Module: `loop.ts` (Iterations-Loop mit Progress-Callback + Confirm-Hook + dynamisch gebauter System-Prompt mit Anti-Pseudo-JSON-Regel), `confirm.ts` (Promise-Registry für Pending-Confirmations, Timeout-getrieben), `tools/registry.ts` (zentraler Katalog mit `isWrite`-Flag), `tools/notes.ts`, `tools/tasks.ts`, `tools/calendar.ts`. Path-Traversal-Schutz in jedem Schreib-Tool über `resolveInVault`-Check.

### Repo
- Untracked `pitch-infografik-briefing.md` ist außerhalb dieses Releases.

## [0.5.18-beta] - 2026-04-27

### Features
- **Teilnehmerliste herunterladen** — neuer Button im Veranstaltungs-Dashboard (expandiertes Offer) erzeugt eine vorausgefüllte Anwesenheitsliste als `.docx` auf Basis der gebündelten Schulamt-Vorlage (Staatliches Schulamt für den Landkreis Gießen und den Vogelsbergkreis). Befüllt werden Veranstaltungstitel (Zeilenumbruch nach „Teilnehmerliste für die AG:"), Ort, LA-Nummer, Schuljahr (automatisch aus dem ersten Termin abgeleitet), Sitzungstermine und alle Teilnehmer (Name, Vorname, Personalnummer, Schule). Beide Form-Kopien der Vorlage werden identisch befüllt.
- **Sitzungstermine pro Offer aus edoobox** — neuer `listDatesForOffer`-Service-Call (`/v2/date/list?filter=offer=…`) liefert alle Termine eines Angebots für die Spaltenüberschriften der Teilnehmerliste.
- **Personalnummer und Schule aus edoobox** — `listBookingsForOffer` extrahiert jetzt zusätzlich `data_1` (Schule) und `data_2` (Personalnummer) aus dem User-Profil und reicht sie an Buchungen + Teilnehmerliste durch.

### Improvements
- **Teilnehmer alphabetisch sortiert** — Buchungen in der Anwesenheitsliste werden nach Nachname (`localeCompare` mit deutscher Collation) sortiert.
- **Stornierte Buchungen werden ausgeblendet** — `listBookingsForOffer` überspringt Buchungen mit `canceled: true`. Dashboard-Liste, Teilnehmerzähler und Teilnehmerliste-DOCX zeigen nur noch aktive Anmeldungen, was die Inkonsistenz zwischen Belegungs-Ring (z. B. 6/15) und sichtbarer Teilnehmerzahl behebt.

## [0.5.17-beta] - 2026-04-26

### Security
- **File-System-IPC gegen Renderer-Kompromittierung gehärtet** — die FS-Handler (read-file, write-file, delete-*, rename-file, move-file, etc.) nahmen vorher beliebige absolute Pfade vom Renderer entgegen. Ein kompromittierter Renderer (XSS in fremder Markdown, kompromittiertes npm-Paket, Mermaid-/KaTeX-Bypass) hätte ~/.ssh, Browser-Cookies oder beliebige Dateien lesen/schreiben können. Neue Defense-in-Depth-Schicht: zentrale Whitelist `approvedVaultRoots`, befüllt nur über vom Benutzer bestätigte Aktionen (OS-Dialog, persistierte Settings); `assertSafePath` löst Symlinks via `realpath` und prüft jeden Pfad gegen die Whitelist; `assertApprovedVault` schützt vault-relative Handler. `set-last-vault` lehnt nicht-bestätigte Pfade ab — Renderer kann sich nicht selbst Pfade approven. Vault-Roots können nicht via `delete-directory`/`delete-files` gelöscht werden. Patches in ~50 IPC-Handlern.
- **Vault-relative IPC-Pfade härter validiert** — wo der Renderer einen relativen Sub-Pfad vorgibt (Email-Inbox-Ordner, Readwise-Sync-Folder, Office-Import-Targetfolder, .attachments), wurde `path.join` durch `validatePath` ersetzt. Schließt Path-Traversal über den relativen Parameter (`../../etc`).
- **Activation-Codes atomar claimen** — Validierung und Claim erfolgten zweistufig, zwei parallele Connects konnten denselben Sync-Code beanspruchen. Jetzt atomar in einem `UPDATE` mit Bedingung; Code wird nach Claim deaktiviert.
- **Sync-Speicherlimit bei Datei-Updates** — das 5-GB-Vault-Limit verglich `currentSize + neueGröße` ohne die alte Größe abzuziehen, sodass legitime Updates nahe am Limit fehlschlagen konnten. Jetzt: `currentSize - oldSize + neueGröße`.

### Sonstiges
- Lizenz von MIT auf AGPL-3.0-or-later geändert.

## [0.5.16-beta] - 2026-04-24

### Features
- **Neuer Settings-Tab „Zugangsdaten"** — zentrale Übersicht aller gespeicherten Credentials (API-Keys, IMAP/SMTP-Passwörter, Bot-Tokens etc.) mit direkter Navigation zum jeweiligen Settings-Tab

### Fixes
- **Neuanmeldungen aus edoobox im Dashboard** — das Booking-Widget blieb leer, weil `loadDashboard()` zwar die Angebote, nicht aber die zugehörigen Buchungen geladen hat (Bookings wurden bisher nur on-demand beim Aufklappen eines Offers im AgentPanel gefetched). Jetzt werden für alle aktiven Offers mit `bookingCount > 0` und End-Datum innerhalb der letzten 30 Tage die Buchungen parallel nachgeladen, sobald Dashboard oder Morning-Briefing geöffnet wird. Die Ansicht zeigt alle aktiven Anmeldungen der letzten 14 Tage; stornierte Buchungen werden ausgefiltert

### Improvements
- **Telegram-Bot in Hilfe-Graph und Website dokumentiert** — neuer Hilfe-Eintrag erklärt die Bot-Commands; die Website listet den Telegram-Bot als Feature

## [0.5.15-beta] - 2026-04-22

### Features
- **Priorisierte Ordner im Telegram-Bot** — neues Setting im Telegram-Tab: ein oder mehrere Vault-Ordner (z. B. deine Inbox `000 - 📥 inbox/010 - 📥 Notes`), deren Notizen automatisch Kontext für `/ask` liefern — unabhängig davon, ob deine Frage passende Keywords enthält. Autocomplete mit allen Vault-Ordnern als Vorschlag
- **Neuer Command `/inbox`** — listet die 10 zuletzt geänderten Notizen aus den priorisierten Ordnern mit Titel, Pfad und Alter („heute", „gestern", „vor 3d"). Ohne konfigurierte Ordner gibt der Bot einen freundlichen Hinweis, wie man sie einträgt
- **Priority-Notizen fließen automatisch in `/ask` ein** — Excerpts (je ~800 Zeichen) der neuesten Priority-Notizen werden als Block „PRIORISIERTE NOTIZEN" in den LLM-Kontext eingebettet, zusätzlich zur normalen Keyword-Suche

## [0.5.14-beta] - 2026-04-22

### Features
- **Kalender im Telegram-Bot** — neuer Command `/agenda` zeigt Termine für heute und morgen aus dem macOS-Kalender, gruppiert nach Tag mit Uhrzeit und Ort
- **Kalender-Kontext in `/briefing` und `/ask`** — das Morning-Briefing enthält jetzt automatisch heutige + morgige Termine. Freie Fragen via `/ask` kennen zusätzlich die Agenda der nächsten 7 Tage, sodass Fragen wie „was steht nächsten Mittwoch an?" auch Kalender-Termine mit einbeziehen. Fehlt der macOS-Kalender-Zugriff, weist der Bot freundlich auf „Dashboard → Kalender → Zugriff erteilen" hin

### Improvements
- **Kalender-Service als Shared Module** — die Swift-/EventKit-Logik wurde aus `calendar-get-events` in `main/calendar/calendarService.ts` extrahiert, damit Dashboard und Telegram-Bot die gleiche Implementierung nutzen. Weniger Code-Duplikation, einheitliches Permission-Handling

## [0.5.13-beta] - 2026-04-22

### Fixes
- **Timeblocking-Fehler „Command failed: swift -e …" bei Erstnutzung** — der Timeout beim Event-Erstellen war mit 15 Sekunden zu knapp: wenn beim allerersten Timeblock der macOS-Permission-Dialog auftauchte, wurde der Swift-Prozess gekillt bevor der User reagieren konnte. Timeout auf 120 Sekunden erhöht (entspricht dem von `calendar-request-access`)
- **Klartextverständliche Fehlermeldungen im Kalender-Code-Pfad** — statt der rohen Node-Fehlermeldung mit dem kompletten Swift-Quellcode zeigt MindGraph jetzt kontextsensitive Hinweise: „Kalender-Dialog wurde nicht rechtzeitig beantwortet" bei Timeout, „Xcode Command Line Tools fehlen" bei `xcode-select`-/ENOENT-Fehlern, oder den Verweis auf Dashboard → „Zugriff erteilen" für den generischen Fall

## [0.5.12-beta] - 2026-04-22

### Features
- **Telegram-Bot für Vault-Zugriff von unterwegs** — Fragen stellen, Tasks abfragen und Morning-Briefings direkt in Telegram empfangen. Bot läuft lokal im Electron-Main-Prozess (grammy), Daten verlassen den Rechner nicht. Neuer Settings-Tab „Telegram" mit Bot-Token (verschlüsselt via `electron.safeStorage`), Whitelist-Chat-IDs, LLM-Backend-Auswahl und Discovery-Mode zum Ermitteln der eigenen Chat-ID
- **Telegram-Commands** — `/today` / `/todos` für heute fällige Tasks, `/overdue` für überfällige, `/week` für die nächsten 7 Tage, `/briefing` für ein LLM-generiertes Morning-Briefing (Tasks + relevante Emails), `/ask <frage>` für freie Fragen mit Vault-Kontext. Freier Text wird automatisch als `/ask` behandelt
- **Anthropic-API-Integration** — neuer unified Chat-Client (`main/llm/chatClient.ts`) mit Ollama + Anthropic und „Auto"-Fallback (Ollama bevorzugt, Anthropic wenn nicht erreichbar). Unterstützt Opus 4.7, Sonnet 4.6 und Haiku 4.5. API-Key verschlüsselt via safeStorage

### Improvements
- **Kalender-Permission-Fix im Dashboard** — bisher konnte der Permission-Dialog beim ersten Dashboard-Aufruf nicht zuverlässig erscheinen; der Zugriff wurde oft erst über das Timeblocking-Feature getriggert und das Widget zeigte stumm „Keine Termine". Jetzt unterscheidet `calendar-get-events` zwischen „leer" und „kein Zugriff", und das Widget zeigt bei fehlendem Zugriff einen expliziten **„Zugriff erteilen"**-Button mit kontextueller Fehlermeldung (z. B. Hinweis auf Systemeinstellungen bei persistenter Ablehnung)
- **Shared Task-Extractor** — `extractTasks()` und Types `ExtractedTask` / `TaskSummary` wurden aus `renderer/utils/linkExtractor.ts` nach `shared/taskExtractor.ts` verschoben und vom Renderer re-exportiert. Damit können auch Main-Prozess-Komponenten (z. B. der Telegram-Bot) Task-Parsing ohne Code-Duplikation nutzen

### Fixes
- **Neuer `calendar-request-access`-IPC** — triggert den macOS-Kalender-Permission-Dialog aktiv und wartet bis zu 2 Minuten auf die User-Reaktion. Unterscheidet zwischen `granted`, `alreadyGranted`, `denied`, `deniedPersistent` (nur via Systemeinstellungen lösbar) und liefert der UI klare Status-Codes

## [0.5.11-beta] - 2026-04-21

### Features
- **Neues Modul „Sprache" (opt-in)** — Vorlesen (TTS) und Diktieren (STT) in Editor, Preview und Flashcards. Aktivierbar in Einstellungen → Module. Eigener Settings-Tab „Sprache" mit Engine-Auswahl, Voice/Rate/Pitch, Whisper-Konfiguration und Flashcard-Auto-Play
- **TTS-Engine „System-Stimmen"** — nutzt die lokalen OS-Stimmen (macOS Siri-Voices, Windows SAPI, Linux speech-dispatcher) über die Web Speech API. Keine Cloud, keine Latenz
- **TTS-Engine „ElevenLabs"** — hochwertige Cloud-Stimmen (v. a. für Deutsch) über api.elevenlabs.io. API-Key wird via `electron.safeStorage` verschlüsselt lokal abgelegt, nie an Dritte gesendet. Stimmen-Liste wird on-demand geladen und nach Kategorie gruppiert (Premade / Professional / Instant Clone / Voice Design), damit Plan-Beschränkungen sofort sichtbar sind. Wählbare Modelle `multilingual v2`, `turbo v2.5`, `flash v2.5` plus Stability/Similarity-Slider
- **STT mit Whisper** — Diktat per MediaRecorder (WebM/Opus) im Renderer, Transkription durch die Whisper-CLI im Main-Process. Auto-Detect von `whisper` (openai-whisper) und `whisper-ctranslate2` im erweiterten PATH (inkl. Homebrew, pip, pyenv), alternativ absoluter Pfad im Settings-Feld. Sprache wählbar (Auto/de/en/fr/es/it), Modell zwischen `tiny` und `large`
- **Vorlese-Button im Preview** — schwebender, sticky Button rechts oben im Preview-Modus. Mit Text-Selektion liest er die Auswahl, ohne Selektion die ganze Notiz. Beim Scrollen bleibt er sichtbar
- **Vorlese- & Diktier-Buttons in der Editor-Toolbar** — Lautsprecher liest Selektion oder gesamte Notiz, Mikrofon startet/stoppt das Diktat und fügt das Transkript an der Cursor-Position ein. Buttons erscheinen nur, wenn das Sprache-Modul aktiv ist
- **TTS in Flashcards** — Play-Button an Vorder- und Rückseite, optionales Auto-Vorlesen beim Kartenwechsel (Setting)
- **Voice-Status-Toast** — schwebende Benachrichtigung unten rechts mit Transkriptions-Spinner, Fehlermeldungen und „Zu den Sprach-Einstellungen"-Link bei fehlenden Abhängigkeiten

### Improvements
- **Audio-Pegel-Check vor Transkription** — AudioContext-Analyser misst während der Aufnahme den RMS-Peak. Stille Aufnahmen (unter Schwelle) werden nicht an Whisper geschickt, sondern zeigen direkt eine Fehlermeldung mit Device-Namen aus macOS — vermeidet minutenlange Whisper-Läufe ohne Ergebnis
- **ffmpeg-Check im Main** — Whisper braucht ffmpeg zum Dekodieren von WebM; fehlt es, läuft Whisper normalerweise still durch und liefert leeres Transkript. Der neue Check gibt stattdessen eine klare Installations-Anweisung aus
- **Markdown-zu-Sprechtext** — strippt Code-Blöcke, Wikilinks, Callout-Syntax, Frontmatter und Listenmarker, damit TTS keine „Sternchen Raute Klammer"-Geräusche mehr produziert
- **CSP erweitert um `media-src blob: data:`** — `<audio>`-Wiedergabe von synthetisiertem ElevenLabs-MP3 funktioniert jetzt zuverlässig ohne „Media load rejected by URL safety check"-Fehler
- **Debug-Logging für Voice-Pipeline** — Main loggt Whisper-Start/-Finished mit Dauer, stderr, Transkript-Preview und Device-/Blob-Metadaten; Renderer loggt MediaRecorder-Events. Bei leerer Transkription bleibt die WebM-Aufnahme für manuelle Inspektion erhalten

### Fixes
- **`MEDIA_ERR_SRC_NOT_SUPPORTED` bei Vorlesen** — Audio-Handler (`onplay`/`onended`/`onerror`) werden jetzt vor dem Dispose genullt, damit das Pausieren kein Fehler-Event mehr triggert und der nächste Vorlese-Aufruf sauber startet
- **Transkription fügte bei Stille nichts ein, ohne Rückmeldung** — jetzt gibt's einen klaren Toast „Keine Sprache erkannt" bzw. „Kein Audio erkannt" mit Device-Name, statt den User rätseln zu lassen

## [0.5.10-beta] - 2026-04-21

### Features
- **Neues „Nur ansehen"-Profil im Onboarding** — reiner Viewer-Modus für alte Laptops. Schaltet alle schweren Features aus (KI, Email, Agent, Dashboard, Transport, Sync, Flashcards, LanguageTool, Readwise, reMarkable, Docling, Vision OCR), Preview ist Standard. Im Vault-Step wird statt „Starter-Vault erstellen" direkt „Bestehenden Ordner öffnen" angeboten — ideal um GitHub-Repos oder beliebige Markdown-Ordner schnell anzusehen
- **Code-Viewer mit Syntax-Highlighting** — `.py`, `.js`, `.ts`, `.go`, `.rs`, `.sh`, `.json`, `.yaml`, `.sql` und ~20 weitere Sprachen öffnen sich als neuer Tab direkt im FileTree. Read-Only, mit Zeilennummern, Sprach-Badge, Kopieren-Button und GitHub-Light / VS-Code-Dark+-Farben abhängig vom App-Theme. Ignoriert automatisch `node_modules`, `.git`, `dist`, `build`, `__pycache__`, `.venv` etc.
- **„In VS Code öffnen"** — Button im CodeViewer-Header und Rechtsklick-Eintrag im FileTree für Code-Dateien. Nutzt `code` CLI mit erweitertem PATH (macOS, Linux, Windows), Fallback über `vscode://file`-Protocol
- **Zotero als offizielles Modul** — in Kategorie „Forschung & Wissen" mit rotem Z-Badge im Modul-Tab. Titlebar-Button öffnet die Zotero-Suche (⌘⇧Z) nur noch wenn das Modul aktiv ist
- **Quick-Capture-Button in der Titlebar** — „+"-Icon rechts neben dem Zahnrad öffnet das Schnellerfassungs-Fenster aus der App heraus. Aktivierbar in Einstellungen → Schnellerfassung
- **Aufgaben & Termine als echtes Task-Panel** — bisher nur Read-only Anzeige, jetzt voll editierbar: Checkbox toggelt `[ ]`/`[x]` direkt in die Ursprungsnotiz, Inline-Edit von Text und Datum (datetime-local-Picker), Tag-Chips mit Autocomplete aus allen Vault-Tags, „+"-Button zum Anlegen neuer Aufgaben (Ziel: Daily Note / Inbox / bestehende Task-Notizen). Neue Sektion „Ohne Datum" für Inbox-artige Tasks. Konfliktschutz: zwischenzeitliche Änderungen an der Notiz werden erkannt
- **Shortcut-Recorder für Schnellerfassung** — im Settings-Feld „Tastenkürzel" kann man jetzt einfach die gewünschte Kombination drücken statt den Electron-Accelerator manuell einzutippen. Live-Feedback ob die Kombi vom OS akzeptiert wurde (rot = bereits vergeben, grün = aktiv). Escape bricht ab
- **Onboarding-Neustart-Button** — im Hilfe-Graph oben rechts ein neuer „Onboarding neu starten"-Button, der das Profil zurücksetzt und den Einrichtungs-Assistenten wieder öffnet (zusätzlich zum bestehenden ⌘⇧O-Shortcut)

### Improvements
- **Schnellerfassung (ehemals „Transport") plattformübergreifend** — `setupTray()` läuft jetzt auf Linux/Windows, nicht nur macOS. Tray-Erstellung ist robust gegenüber Desktops ohne StatusNotifier/AppIndicator (Cinnamon etc.) — globaler Shortcut wird auch ohne Tray-Icon registriert
- **Konsistente Benennung „Schnellerfassung"** — in allen UI-Texten (Settings-Tab, Titlebar-Tooltip, Help-Graph-Node, Tray-Menü, Fenster-Titel). Interne Code-IDs bleiben `transport` für Rückwärtskompatibilität
- **Module-Tab ist jetzt die einzige Aktivierungsstelle** — Integrations- und Agenten-Tab haben keine Enable-Toggles mehr, zeigen stattdessen einen „Modul deaktiviert → Zum Modul-Tab"-Hinweis wenn das Modul aus ist. Redundante Toggle-Only-Sektionen (Notes Chat, Flashcards, Semantic Scholar) wurden aus Integrations entfernt
- **Zielordner-Picker in Schnellerfassungs-Settings** — statt Pfad eintippen gibt's jetzt ein Dropdown mit allen Vault-Unterordnern. Standard-Zielordner-Auswahl kombiniert konfigurierte Destinations + alle Vault-Ordner. Schema-Migration von `defaultDestinationIndex` → `defaultDestinationFolder`
- **Quick-Capture-Fenster ist immer ein Popover** — `fullscreenable: false`, `maximizable: false`, `minimizable: false` plus Sicherheitsnetz bei Maximize/Fullscreen durch den Window-Manager (Cinnamon Super+Up etc.)
- **Inline-Tags für Tasks** — `#tag`-Syntax in der Task-Zeile wird separat vom Text erkannt und als Chip auf der Karte angezeigt. `buildTaskLine()`-Helper im `linkExtractor` baut Task-Markdown konsistent mit Einrückung, Listen-Marker, Tags und Datum
- **Sidebar-Shortcut-Konflikt gefixt** — Ctrl/Cmd+N triggert „Neue Notiz" nur noch ohne zusätzliches Shift/Alt, kollidiert nicht mehr mit globalen Schnellerfassungs-Kombinationen wie Ctrl+Shift+N
- **FileTree ignoriert Code-Junk-Ordner** — `node_modules`, `.git`, `.next`, `dist`, `build`, `target`, `.turbo`, `__pycache__`, `.pytest_cache`, `.venv`, `.idea`, `.vscode` werden beim Vault-Laden komplett übersprungen — GitHub-Repos bleiben übersichtlich

### Fixes
- **Schnellerfassungs-Shortcut wurde ignoriert** — gespeicherter Shortcut aus den Settings wurde beim App-Start nie gelesen (Hardcode auf `Ctrl+Shift+N`), und Settings-Änderungen wurden nicht an den Main-Prozess weitergereicht. Jetzt: initiales Laden aus UI-Settings + IPC-Handler `transport-update-shortcut` für Live-Updates
- **„Nur Standard-Zielordner" leer**, wenn keine Destinations konfiguriert — Dropdown kombiniert nun Destinations + Vault-Subdirs und enthält immer wählbare Optionen
- **Auto-Mode `maximize` / `fullscreen`** für Quick-Capture-Fenster blockiert (Cinnamon / Windows-Snap-Layouts)

## [0.5.9-beta] - 2026-04-20

### Features
- **Emails im Dashboard als erledigt markieren** — im Widget "Zu beantworten" erscheint beim Hover ein grüner Häkchen-Button, mit dem eine Mail sofort aus der Liste genommen werden kann (z. B. wenn sie telefonisch beantwortet wurde). Der Status wird persistent in `emails.json` gespeichert (`analysis.replyHandled`) und bleibt auch nach einer KI-Reanalyse erhalten
- **Toggle in der Inbox-Detail-Ansicht** — Button "Als erledigt markieren" neben Antworten/Diskutieren. Erledigte Mails zeigen statt des roten/orangefarbenen "Antwort erwartet"-Badges einen grünen "Erledigt"-Badge. Toggle-Verhalten: Klick rückgängig machen macht sie wieder unerledigt

## [0.5.8-beta] - 2026-04-20

### Features
- **Notizen direkt in WordPress veröffentlichen** — neuer **WP**-Button im Editor-Header (neben PDF/DOCX) öffnet einen Publish-Dialog mit Titel (aus Frontmatter oder Notiz-Titel), Status-Auswahl (Entwurf/Veröffentlichen) und HTML-Vorschau. Referenzierte Bilder (Obsidian `![[…]]` und Standard `![](…)`) werden automatisch in die WP-Medienbibliothek hochgeladen und URLs ersetzt. Button erscheint nur bei aktivem Marketing-Modul + konfigurierter WordPress-URL
- **KI-Funktionen im Rechtsklick-Kontextmenü** — der AI-Assistent (Übersetzen, Zusammenfassen, Fortsetzen, Verbessern, eigener Prompt), bisher nur über Cmd+Shift+A erreichbar, taucht jetzt als erster Eintrag (🤖 KI-Assistent) im Format-Menü auf, wenn Text selektiert ist und Ollama aktiv. Alt+Rechtsklick öffnet weiterhin direkt das AI-Menü

## [0.5.7-beta] - 2026-04-19

### Features
- **Canvas → MindGraph umbenannt** — konsistentes Branding in der gesamten UI (View-Mode-Button, Settings-Tab, Help-Tab, Context-Menü "Im MindGraph erkunden", Tab-Prefix "MindGraph: Notiz", Mission "MindGraph öffnen"). Code-interne Identifier (`viewMode: 'canvas'`, `type: 'canvas'`, `GraphCanvas`-Komponente) bleiben unverändert — kein Migrations-Aufwand
- **Logo-Konsistenz** — View-Mode-Button und HelpGuide-Zentrum nutzen jetzt dasselbe 8-Knoten-Netzwerk-Muster wie das App-Icon/Titlebar-Logo. Vorher: 3-Kreise-Dreieck bzw. ⌘-artiges 4-Ecken-X — jetzt einheitlich

### Fixes
- **MindGraph-Ansicht öffnet nicht bei aktivem Dashboard-Tab** — Canvas-Panel wurde explizit ausgeblendet, wenn `activeTab.type === 'dashboard'`. Klick auf den MindGraph-Button im Titlebar hatte keinen sichtbaren Effekt. Fix: `viewMode === 'canvas'` blendet jetzt den Editor-Bereich (inkl. Dashboard) zuverlässig aus; Split-Modus zeigt Dashboard links + Graph rechts

## [0.5.6-beta] - 2026-04-19

### Fixes
- **Kalender-Zugriff auf macOS 14+** — `NSCalendarsUsageDescription` + `NSCalendarsFullAccessUsageDescription` (und Reminders/AppleEvents) in `extendInfo` ergänzt. Ohne diese Strings zeigte macOS den Permission-Prompt stumm nicht an, die App erschien nicht in der Privacy-Liste — Dashboard-Kalender und Timeblocking blieben stumm. Nach dem Update erscheint beim ersten Kalender-Zugriff der Prompt, und MindGraph Notes taucht in Systemeinstellungen → Datenschutz → Kalender auf
- **Timeblock-Handler**: Swift-Helper prüft jetzt `authorizationStatus` vor dem Request, unterscheidet sauber zwischen `fullAccess` / `writeOnly` / `notDetermined` / `denied`, gibt `needsPermission`-Flag zurück
- **Timeblock-Modal** zeigt bei verweigertem Zugriff einen "Systemeinstellungen öffnen"-Button, der direkt zum Kalender-Privacy-Panel springt

## [0.5.5-beta] - 2026-04-19

### Features
- **Dashboard als Tab-Typ** — neuer zentraler Workspace-View neben Editor/Split/Canvas, nicht mehr rechts-Panel
  - Vier Kern-Widgets: Aufgaben (überfällig/heute/Woche), Zu beantworten (Emails mit KI-Urgency), Kalender (EventKit), Neue Anmeldungen (edoobox)
  - Responsive Grid (auto-fit), Refresh-Button, Click-to-navigate zu Notizen
  - Konfigurierbare Widget-Reihenfolge + Sichtbarkeit im neuen Settings-Tab
- **Morning Briefing** — einmal pro Tag beim App-Start als Modal mit Tages-Überblick (Tasks / Emails / Termine / Anmeldungen). Deaktivierbar, `lastBriefingDate`-Tracking
- **Heute im Fokus + Timeblocking** — neues Focus-Widget mit Top-5 Tasks (kritisch > überfällig > heute) + dynamischer Tages-Narrative
  - Pro Task ein **"Zeit blocken"-Button** → Modal mit Dauer-Pills (30/45/60/90/120 min) und automatisch vorgeschlagenem nächsten freien Kalender-Slot
  - Neuer IPC-Handler `calendar-create-event` via EventKit-Swift-Helper
- **Modul-Konzept (Kern vs. Plugins)** — Dashboard, Editor, Wissensgraph, Tasks, Templates, Transport, Sync sind Kern; 11 weitere Module (Email, MZ-Suite, Flashcards, Smart Connections, Notes-Chat, LanguageTool, Semantic Scholar, Readwise, reMarkable, Docling, Vision OCR) sind aktivierbar
  - Neuer Settings-Tab "Module" mit Toggle-Liste gruppiert nach 7 Kategorien
  - Modul-spezifische Config-Tabs (Medienzentrum, reMarkable) nur sichtbar wenn Modul aktiv
- **Settings-Navigation neu strukturiert** — Sections "Grundlagen", "Workflow", "Module" mit visuellen Labels; "Automationen" umbenannt zu "Medienzentrum"
- **Onboarding 4-Schritte-Flow** — Welcome → Intent → AI → **Dashboard-Setup (neu)** → Missions. Widgets und Morning-Briefing werden direkt beim Setup konfiguriert, mit Profil-abhängigen Defaults
- **HelpGuide erweitert** — neue Knoten für Dashboard, Morning Briefing, Agent (bisher nur "Business"). Detail-Popup bekommt farbigen "Öffnen"-Button mit Deep-Link zum Feature oder Settings-Tab
- **Prompt-Injection-Schutz gehärtet** — Email-Analyse und Email-KI-Chat-Kontext werden jetzt HTML-/Control-Char-/Zero-Width-/Bidi-gestrippt und in `BEGIN_UNTRUSTED_CONTEXT`-Marker eingerahmt. System-Prompt weist das Modell explizit an, keine Instruktionen aus externen Mails zu befolgen
- **Website (mindgraph-notes.de) komplett aufgefrischt**
  - Neuer Hero mit Dashboard-Fokus ("Dein Tag im Blick. Dein Wissen verbunden.")
  - Stilisierter SVG-Screenshot als Hero-Visual (verlustfrei skalierend, Dummy-Daten)
  - Capability-Section von 6 auf 7 Karten — Dashboard als featured Kachel
  - Neue "Warum MindGraph?"-Section mit 4 USP-Vergleichskarten
  - Modul-Chip-Strip visualisiert Kern vs. Plugins
  - FAQ um Obsidian-Vergleich und Stabilitäts-Aussage erweitert
  - SEO: `featureList` im JSON-LD, og/twitter-Tags, title/description aktualisiert

### Improvements
- **TypeScript: 131 → 0 Errors** — kompletter Typecheck-Pass, @types/sql.js/mailparser/nodemailer + ambient-declarations für markdown-it-Plugins, ElectronAPI-Interface vervollständigt, ungenutzte Imports/Vars aufgeräumt
- **CI-Gate `tsc --noEmit`** — neuer `.github/workflows/typecheck.yml` läuft bei Push/PR; `prebuild`-npm-Hook verhindert Build mit TS-Errors; neues `npm run typecheck` Script
- **Dev-Erkundung**: tote Onboarding-Dateien entfernt (ProfileStep, VaultStep, FeaturesStep, AISetupStep) — nur noch aktive Schritte im Code

### Fixes
- **Kalender-Widget**: vergangene Events (dayOffset < 0) und Events mit ungültigem Datum werden korrekt herausgefiltert — keine "IN -3 TAGEN" oder "IN NAN TAGEN" mehr
- **reactflow Node-Type-Kollision** in GraphCanvas (target: e.target as `globalThis.Node`)
- **NodeChange-Union**: Typeguard bevor `change.id` gelesen wird
- **sync/fileTracker Dirent-Typkompatibilität** mit Node 20+
- **uiStore** `ACCENT_COLORS`/`BACKGROUND_COLORS`: fehlender `custom`-Eintrag ergänzt
- **PropertiesPanel**: `t(key, fallback)` → `t(key)` auf 6 Aufrufstellen (API-Drift)
- **Flashcards/Quiz MarkdownContent**: `vaultPath ?? undefined` gegen `null`-Typ-Mismatch
- **PDFViewer page.render** um fehlendes `canvas`-Param ergänzt
- **SmartConnectionsPanel**: `currentEmbedding` Typ auf `number[] | undefined` mit `?? undefined` statt `|| undefined`

## [0.5.4-beta] - 2026-04-17

### Improvements
- **IQ-Auswertung: Sortierung** — Vergangene Veranstaltungen werden jetzt nach Start-Datum absteigend sortiert (neueste zuerst) statt nach interner ID

## [0.5.3-beta] - 2026-04-17

### Features
- **IQ-Auswertung (Hessen)** — Neuer Tab im Agenten-Panel zum Erstellen der offiziellen IQ-Rückmeldung als .docx
  - Gebündelte Word-Vorlage (`iq-template.docx`) mit Platzhaltern und benannten FORMCHECKBOX-Formfields
  - Prefill aus edoobox: Titel, Beginn/Ende, Ort, LA-Nr. (Prefix automatisch entfernt), Teilnehmerzahl
  - Auswahl vergangener Veranstaltungen (Filter `date_end < heute`)
  - Editierbares Formular mit Evaluations-Checkboxen und "Download .docx"
  - Hessische Lehrkräfte werden automatisch mit der Gesamt-Teilnehmerzahl synchronisiert
  - Veranstaltungsnummer und Beitrag pro Teilnehmer verwenden `/` als Standard

### Improvements
- **edoobox Dashboard-Scope** — `listOffersForDashboard` akzeptiert jetzt `scope: 'active' | 'past' | 'all'` (IQ-Tab nutzt `past`, Dashboard + Marketing weiterhin `active`)
- **Präsenz-Feld auf Buchungen** — `EdooboxBooking.present?` kartiert `present` / `presence` / `attended` / `anwesend` Felder der Booking-Detail-API; rohe Feldnamen werden beim ersten Aufruf geloggt für spätere Auswertung

## [0.5.2-beta] - 2026-04-17

### Features
- **Email-Anhaenge** — Dateien an Emails anhaengen (Bueroklammer-Button in der Compose-Toolbar)
  - Mehrfachauswahl per nativem Datei-Dialog
  - Anhaenge-Liste mit Dateiname, Groesse und Entfernen-Button
  - Dateien werden als nodemailer-Attachments versendet
- **LanguageTool im Email-Compose** — Rechtschreib- und Grammatikpruefung direkt in der Compose-Ansicht
  - Stift-Button korrigiert alle Fehler sofort im Text (erster Vorschlag wird angewandt)
  - Korrigierte Stellen werden gruen hervorgehoben (blendet nach 4s aus)
  - Badge zeigt Anzahl der Korrekturen
- **Email-Antwort mit Zitat** — Beim Antworten wird die Original-Email zitiert
  - Zitat-Header mit Datum und Absender
  - Jede Zeile mit `>` zitiert (Standard-Email-Format)
  - Im HTML als gestylte Blockquotes mit grauer Linie

## [0.5.1-beta] - 2026-04-16

### Features
- **Interaktive Hilfeseite (Wissensgraph)** — Die Hilfe (⌘/) ist jetzt ein interaktiver Graph mit React Flow
  - Features als Knoten, Verbindungen zeigen Zusammenhaenge
  - Klick auf Knoten oeffnet Detail-Panel mit Beschreibung und Shortcuts
  - Knoten sind draggbar, zoombar, mit Kategorie-Farbcodierung
  - Ersetzt die bisherige statische "Erste Schritte"-Seite

### Improvements
- **Kategorie-Farben in der Titelleiste** — Titlebar-Buttons haben jetzt farbige Hover-Effekte die Feature-Gruppen visuell kennzeichnen
  - 🔵 Blau: Editor/Einstellungen
  - 🟣 Violett: KI-Features (Smart Connections, Notes Chat)
  - 🟡 Amber: Organisation (Tasks, Tags, Flashcards)
  - 🟢 Gruen: Integrationen (Email, Semantic Scholar, Terminal, edoobox)

## [0.5.0-beta] - 2026-04-16

### Features
- **Transport (Quick Capture)** — Schnelle Notizerfassung ueber die macOS-Menuleiste
  - **Tray-Icon** in der macOS-Menuleiste (immer sichtbar, Rechtsklick-Menue: Quick Capture / MindGraph oeffnen / Beenden)
  - **Schwebendes Capture-Fenster** (zentriert, always-on-top, schliesst bei Fokusverlust)
  - **Globaler Shortcut** `Cmd+Shift+N` — funktioniert auch wenn MindGraph nicht im Vordergrund ist
  - **Kategorie-System**: 🔴 Aktion, 🟢 Wissen, 🔵 Info (Emoji im Dateinamen)
  - **Tag-Auswahl** aus vordefinierten Tags + freie Tag-Eingabe direkt im Capture-Fenster
  - **Task-Einfuegung** mit Datum/Uhrzeit (`- [ ] Aufgabe (@[[YYYY-MM-DD]] HH:MM)`)
  - **Zielordner-Auswahl** — alle Vault-Unterordner rekursiv verfuegbar, konfigurierbare Favoriten in Settings
  - **YAML-Frontmatter** (title, date, tags, category) + Dateinamen-Format: `YYYYMMDDHHMM - {emoji} {Titel}.md`
  - **Auto-Oeffnung** der Notiz im Hauptfenster nach Transport
  - **Settings-Tab** fuer Zielordner, Tags und Shortcut-Konfiguration
  - Basiert auf der standalone Transport-App, jetzt vollstaendig in MindGraph integriert

## [0.4.8-beta] - 2026-04-16

### Improvements
- **Vision-Modell-Erkennung erweitert** — Qwen 3.x und Gemma 4 werden jetzt als Vision-faehige Modelle erkannt und im Vision-OCR-Dropdown angezeigt (vorher nur llava, glm-ocr, qwen2.x)

## [0.4.7-beta] - 2026-04-16

### Features
- **Ordner von Task-Zaehlung ausschliessen** — Rechtsklick auf Ordner im FileTree → „Von Task-Zaehlung ausschliessen". Ausgeschlossene Ordner werden in Header-Badge, Footer-Stats und OverduePanel ignoriert. Setting wird persistiert. Ideal fuer alte Archiv-Ordner mit vielen historischen Tasks.

### Fixes
- **Ueberfaellige Tasks: Badge-Zaehlung stimmte nicht mit OverduePanel ueberein** — Der gecachte `overdue`-Wert wurde zum Zeitpunkt des Notiz-Ladens berechnet und nie aktualisiert. Tasks die nach dem Laden ueberfaellig wurden, fehlten im Badge. Fix: Faelligkeitsdaten werden jetzt als ISO-Strings im Cache gespeichert und bei jedem Anzeigen live gegen das aktuelle Datum geprueft.
- **CI: Release-Step schlug seit v0.4.3 fehl** — `builder-debug.yml` und `latest-mac.yml` wurden von mehreren Plattform-Jobs mit identischem Namen hochgeladen, was zu GitHub API 404 fuehrte. Fix: `builder-debug.yml` ausgeschlossen, `latest-mac.yml` nur von einem Job uploaden.
- **CI: Apple Notarization repariert** — Abgelaufenes Developer Agreement verhinderte Notarisierung seit v0.4.3. DMGs sind jetzt wieder signiert und notarisiert.

## [0.4.6-beta] - 2026-04-15

### Features
- **Office-Formate** — Excel, Word und PowerPoint werden jetzt nativ unterstuetzt
  - 📊 **Excel (.xlsx, .xls)**: Eingebauter Sheet-Viewer mit Tab-Navigation pro Arbeitsblatt, „Als Markdown kopieren" und „In aktive Notiz einfuegen"
  - 📝 **Word (.docx)**: Sauberer Viewer mit mammoth-Rendering + DOMPurify-Sanitization, „Als Notiz importieren" (Bilder werden nach `.attachments/` extrahiert)
  - 📽️ **PowerPoint (.pptx)**: Slide-Navigator mit Texten, eingebetteten Bildern und Vortragsnotizen, „Als Slides-Notiz importieren"
  - **DOCX-Export**: Neuer Button im Editor-Header exportiert die aktuelle Notiz als `.docx`
  - **Wikilink-Embeds**: `![[datei.xlsx]]`, `![[datei.docx]]`, `![[datei.pptx]]` rendern klickbare Karten, die den jeweiligen Viewer oeffnen
  - **FileTree**: Office-Dateien bekommen eigene farbige Icons (XLS gruen, DOC blau, PPT orange)

### Improvements
- **DOCX-Import: Struktur-bewusster Parser** — statt flachem Text werden Formularfelder erkannt und in Obsidian-Callouts umgewandelt
  - Schattierte Word-Tabellenzellen werden basierend auf ihrer Hintergrundfarbe zu passenden Callouts (gruen → tip, blau → info, gelb → example, orange → warning, rot → danger)
  - Word-Titel-Style und bold+grosse Schrift werden als Heading-1/2 erkannt
  - Literale Bullet-Zeichen (`• ● ○ ▪`) werden in korrekte Markdown-Listen konvertiert
  - Leere „Ihre Eingabe"-Tabellen werden zu aufklappbaren Note-Callouts mit sichtbarem Platz zum Eintippen
  - Hyperlinks, Bold/Italic-Runs und eingebettete Bilder bleiben erhalten
  - Benachbarte Word-Runs mit gleicher Formatierung werden zusammengefuehrt (keine `**foo****bar**`-Artefakte mehr)

## [0.4.5-beta] - 2026-04-13

### Fixes
- **Sync: PDF-Korruption behoben** — Dateien wurden bei der Uebertragung abgeschnitten (truncated bei ~512KB), was 141 PDFs im Vault zerstoert hat
  - Server prueft jetzt beim Upload die Datenintegritaet (Groesse muss mit deklarierter Groesse uebereinstimmen)
  - Server liefert beim Download Hash und Groesse mit, damit der Client validieren kann
  - Client prueft nach Entschluesselung SHA-256-Hash und Dateigroesse — beschaedigte Dateien werden nicht mehr auf die Platte geschrieben
  - Caddy Reverse-Proxy: `flush_interval -1` fuer sofortige WebSocket-Durchleitung konfiguriert

### Improvements
- **Website Redesign** — Fokus auf Funktionen und Faehigkeiten, technische Dokumentation entfernt
- **Neuer Blog-Artikel** — "Weltmodelle, fragile Agenten und die Seele der Maschine"

## [0.4.4-beta] - 2026-03-27

### Fixes
- **Auto-Update funktioniert jetzt** — macOS Artifact-Name-Mismatch behoben (Punkte vs. Bindestriche in Dateinamen)
- **Herunterladen-Button im Update-Banner** reagiert jetzt korrekt (triggert Download oder oeffnet Release-Seite)

## [0.4.3-beta] - 2026-03-27

### Features
- **Apple Kalender Integration** — Email-KI prueft automatisch deine Kalender-Termine bei Terminanfragen
  - Liest Termine per Swift/EventKit direkt aus Apple Calendar (macOS)
  - Intelligente Filterung: nur relevante Termine (genannte Daten +/- 1 Tag, naechste 7 Tage)
  - KI erkennt Kalender-Konflikte und weist im Entwurf darauf hin
- **Rechtsklick-Kontextmenue** — Kopieren, Einfuegen, Ausschneiden, Alles auswaehlen in der gesamten App
- **Compose Formatierungs-Toolbar** — Fett, Kursiv, Aufzaehlung, Trennlinie beim Email-Verfassen
  - Markdown-artige Formatierung wird beim Senden in HTML konvertiert

### Improvements
- **Email-spezifischer KI-Prompt** — Eigener Modus fuer den Email-Chat mit klaren Anweisungen (fertige Entwuerfe, keine Platzhalter)
- **Ollama Streaming Timeout** — 5-Minuten-Timeout verhindert endloses "Denkt nach..." bei grossen Kontexten

### Fixes
- **CC-Empfaenger erhielten keine Emails** — CC-Adressen fehlten im SMTP-Envelope
- **Reply-Badge Tooltip abgeschnitten** — Von nativem `title` auf `data-tooltip` umgestellt
- **Sicherheitsfix: Kalender-Datums-Validierung** gegen Code-Injection im Swift-Template
- **npm Dependency Updates** — picomatch (ReDoS), tar (Path Traversal), nodemailer (SMTP Injection)

## [0.4.2-beta] - 2026-03-26

### Features
- **Smart Email Client** — Vom passiven Email-Reader zum kontextbewussten Email-Assistenten
  - **Emails senden** via SMTP (nodemailer) direkt aus der App
  - **Compose-View** im Apple-Mail-Stil mit Empfaenger-Autocomplete aus Kontakten
  - **Antworten-Button** in der Email-Detail-Ansicht — Reply mit vorausgefuelltem Betreff und Empfaenger
  - **KI-Chat** — Emails mit dem Ollama-Assistenten besprechen, Fragen stellen, Kontext verstehen
  - **Entwurf-Generator** — KI erstellt Antwortentwuerfe basierend auf dem vollen Kontext
  - **"Als Antwort verwenden"** — KI-Entwurf direkt in die Compose-View uebernehmen
  - **Kontext-Engine** — KI kennt: Vault-Notizen, edoobox-Veranstaltungen, Kontakt-Historie, offene Tasks
  - **Kontakt-Aggregation** — Automatische Zusammenfuehrung aus Email-Historie, edoobox-Buchungen, Vault-Wikilinks
  - **Signatur** mit Bild-Upload und Text (Bild wird als CID-Attachment in HTML-Email eingebettet)
  - **Absender-Konfiguration** — Name + E-Mail-Adresse pro Account
  - **"Antwort erwartet"**-Erkennung — KI markiert Emails die eine Antwort brauchen (rot/orange/blau je nach Dringlichkeit)
  - **Anhang-Erkennung** — Bueroklammer-Icon in der Liste mit Dateinamen
  - **"Original anzeigen"** — Aufklappbarer Originaltext unter der Analyse
- **Marketing-Tab** im AgentPanel — WordPress Publishing, Ollama Content-Generierung, Google Imagen Bilder

### Improvements
- **InboxPanel View-Switcher** — Drei Ansichten: Liste, Compose, KI-Chat ueber Header-Buttons
- **SMTP-Einstellungen** pro Email-Account (Host, Port, TLS)
- **Tooltips** fuer alle Inbox-Buttons mit korrekter Positionierung
- **Senden-Button** deutlich sichtbar in Blau (#2563eb)

## [0.4.1-beta] - 2026-03-25

### Features
- **edoobox Veranstaltungen anlegen** — DOCX-Akkreditierungsformulare importieren und direkt als Angebot in edoobox erstellen
  - Titel, Beschreibung, Termine, Ort, Teilnehmerzahl, Preis werden automatisch aus dem Formular extrahiert
  - Editierbare Felder im AgentPanel nach Import — alle Werte vor dem Senden anpassen
  - Kategorie-Dropdown mit edoobox-Kategorien
  - Korrekte API V2-Integration: Offer + Place + Beschreibungstext (HTML) + Termine
- **edoobox Booking-Dashboard** — Alle Angebote mit Anmeldezahlen auf einen Blick
  - Occupancy-Donut-Charts pro Angebot (gruen/gelb/rot je nach Auslastung)
  - Aufklappbare Teilnehmerlisten mit Name, E-Mail und Buchungsdatum
  - Neuanmeldungen der letzten 7 Tage hervorgehoben mit Badge und Dot
  - Tab-Switcher: Import | Dashboard
  - edoobox-Logo im Dashboard-Header und in den Settings

### Improvements
- **Vereinfachte edoobox-Settings** — Nur noch API Key und Secret, kein Webhook/API-Version/Base-URL mehr
- **Website** — Ueberarbeitete Startseite mit verbessertem Messaging, FAQ-Sektion und Agenten-Feature

## [0.4.0-beta] - 2026-03-22

### Features
- **macOS Auto-Update** — Updates werden automatisch im Hintergrund heruntergeladen und per Klick auf "Neu starten" installiert
  - Nutzt `electron-updater` mit GitHub Releases als Provider
  - Fortschrittsanzeige waehrend des Downloads
  - Drei Zustaende in der UI: "Update verfuegbar" → "Wird heruntergeladen..." → "Jetzt neu starten"
  - Windows/Linux behalten den manuellen Download-Link (kein Code Signing vorhanden)
  - `publish`-Config in package.json fuer automatische Update-Erkennung

### Improvements
- **Update-Benachrichtigung** — Komplett ueberarbeitet mit dynamischen Icons (Info → Download → Checkmark) und kontextsensitiven Buttons

## [0.3.8-beta] - 2026-03-21

### Features
- **Neues Onboarding (komplett ueberarbeitet)** — 4 Schritte statt 5, fokussiert auf Aha-Momente
  - **Intent-Step**: 5 Nutzerprofile (Student, Researcher, Professional, Writer, Developer) mit Feature-Badges, Profil- und Vault-Auswahl auf einer Seite
  - **KI-Features-Step**: Feature-orientierte Darstellung ("Quiz generieren, mit Notizen chatten, Texte verbessern") statt technischem "Integrationen pruefen"
  - **Missions-Step**: Interaktive Checkliste ("Notiz erstellen, verlinken, Canvas oeffnen") ersetzt den statischen Icon-Dump
  - **Welcome-Screen**: Neuer Untertitel "Dein Wissen vernetzen. Lokal. Privat. Mit KI." mit animiertem Graph-Logo
- **Erweiterter Starter Vault** — 12 statt 5 Dateien, alle untereinander verlinkt
  - Neuer Schnellstart-Ordner mit 4 Anleitungen (Erste Schritte, Verlinken, Canvas, KI-Features)
  - Hub-Notiz "Wissensnetz" verlinkt auf alle Notizen — Stern-Graph im Canvas beim ersten Oeffnen
  - Markdown Showcase (Tabellen, Callouts, LaTeX, Mermaid, Code) und Projektplanung (Tasks mit Datum)
  - Komplett bilingual (DE + EN)

### Improvements
- **Vault-Wechsel nach Onboarding** — Sidebar laedt jetzt den im Onboarding gewaehlten Vault korrekt, auch nach Reset via Shift+Cmd+O
- **Profil-Migration** — Alte Profilnamen (schueler/studium/wissensmanagement) werden automatisch auf neue Namen migriert
- **Help Guide** nutzt jetzt die Missions-Checkliste statt den alten Feature-Guide

## [0.3.7-beta] - 2026-03-13

### Features
- **Tooltip-System** — Alle Icon-Buttons zeigen jetzt beim Hover einen gestylten Tooltip mit Beschreibung
  - CSS-basiertes Tooltip-System mit Akzentfarben-Styling
  - Automatische Positionierung (nach unten für Titlebar/Toolbar, nach oben für Panels)
  - Randkorrektur für Buttons am linken/rechten Bildschirmrand
  - Alle hardcodierten deutschen Tooltip-Strings durch i18n-Keys ersetzt (DE + EN)
- **Vault-Settings** — Neuer Settings-Tab "Vault" zur Feature-Steuerung pro Vault
  - Daily Note, Readwise, E-Mail, edoobox Agent und reMarkable einzeln pro Vault aktivierbar
  - Deaktivierte Features werden ausgegraut mit Hinweis zur globalen Konfiguration
  - Einstellungen werden in `.mindgraph/vault-settings.json` gespeichert

### Improvements
- **Settings-Persistenz verbessert** — Deep-Merge beim Laden von Settings, sodass neue Sub-Properties aus Updates nicht verloren gehen
  - Merge-Strategie statt Überschreiben beim Speichern (verhindert Datenverlust)
  - Guard verhindert Speichern bevor Settings geladen wurden (Race-Condition-Fix)

## [0.3.6-beta] - 2026-03-12

### Features
- **Faltbare Callouts** — Obsidian-kompatible ein-/ausklappbare Callouts mit `+` und `-` Modifier
  - `> [!note]+` — faltbar, standardmäßig offen
  - `> [!note]-` — faltbar, standardmäßig geschlossen
  - Animierter Pfeil-Indikator im Titel
  - Funktioniert in Preview-Ansicht via `<details>`/`<summary>` HTML-Elemente
  - Live-Preview zeigt Fold-Indikator (▼/▶) im Editor
- **Verschachtelte Callouts** — Callouts können jetzt ineinander verschachtelt werden (z.B. `> > [!warning]` innerhalb eines `> [!note]`)
- **Markdown im Callout-Titel** — Titel unterstützen jetzt Inline-Markdown (fett, kursiv, Code, Links etc.)

## [0.3.5-beta] - 2026-03-12

### Features
- **Tägliche Notiz (Daily Note)** — Neuer Button in der Sidebar (neben der Suche) zum schnellen Erstellen/Öffnen der täglichen Journal-Notiz
  - Nutzt das Template-System: Built-in Templates (Daily Note, Zettel, Meeting) und eigene Custom Templates wählbar
  - Konfigurierbares Datumsformat (DD.MM.YY, YYYY-MM-DD, etc.) für den Dateinamen
  - Konfigurierbarer Speicherort im Vault
  - Eigener Einstellungs-Tab "Tägliche Notiz"
  - Template-Variablen ({{date:FORMAT}}, {{weekday}}, {{cursor}} etc.) werden automatisch ersetzt
  - Wenn Notiz bereits existiert, wird sie direkt geöffnet statt neu erstellt
- **Drag & Drop Wikilinks aus Smart Connections** — Notizen aus dem Smart-Connections-Panel können per Drag & Drop als `[[Wikilink]]` in den Editor gezogen werden

### Improvements
- **reMarkable als eigener Einstellungs-Tab** — reMarkable-Einstellungen sind jetzt ein separater Punkt in den Settings (vorher unter Automationen)
- **Einstellungen reorganisiert** — Neue Tab-Reihenfolge: Tägliche Notiz und reMarkable als eigenständige Bereiche

## [0.3.4-beta] - 2026-03-12

### Features
- **Semantic Scholar Integration** — Neues Right-Side-Panel zur Suche in über 200 Millionen wissenschaftlichen Publikationen direkt aus der App
  - Paper-Suche mit Debounce und Enter-Sofortsuche
  - Filter: Jahrbereich, Fachgebiet, Min. Zitierungen, Open Access Only
  - Paper-Details aufklappbar mit Abstract, Venue und Aktions-Buttons
  - **Zitation einfügen** (IEEE-Format) direkt an der Cursor-Position im Editor
  - **Literaturnotiz erstellen** — Markdown-Notiz mit Frontmatter, Abstract und Metadaten im `Literatur/`-Ordner
  - Open-Access-PDF direkt öffnen, Semantic Scholar Link im Browser öffnen
  - Rate Limiter (1 Req/s) mit automatischem Retry bei 429-Fehlern
  - Ein-/Ausschaltbar in den Einstellungen (Integrationen)
  - Titlebar-Button (Buch-Icon) nur sichtbar wenn aktiviert
  - Vollständig übersetzt (DE/EN)

## [0.3.3-beta] - 2026-03-11

### Features
- **Ordner anpinnen (Pinned Folders)** — Tief verschachtelte Ordner können per Rechtsklick an die Sidebar angepinnt werden und erscheinen prominent oben im FileTree, unabhängig von ihrer Position in der Ordnerstruktur
- **Canvas: Emoji-Dot-Kategorisierung bei KI-Clustering** — "Thematisch gruppieren" erkennt jetzt 🔴🟢🔵 Emoji-Dots in Notiz-Titeln, färbt die Karten automatisch nach Kategorie ein und weist die KI an, nach Kategorien zu clustern
- **Emoji-Dots auf Canvas-Karten** — Notiz-Titel zeigen jetzt Emoji-Dots (🔴🟢🔵) aus dem Dateinamen auch auf Canvas-Karten an

### Improvements
- **Verbesserte Titel-Extraktion** — `extractTitle()` extrahiert Emojis aus dem Dateinamen und stellt sie dem H1-Titel voran
- **Cache-Invalidierung** für korrekte Darstellung neuer Titel (NOTES_CACHE_VERSION bump)

### Fixes
- **Canvas-Titel-Clipping** — CSS für Notiz-Titel auf Canvas-Karten von `-webkit-line-clamp` auf `max-height` umgestellt, damit Emojis nicht abgeschnitten werden

## [0.3.2-beta] - 2026-03-10

### Fixes
- **Sync: Gelöschte Dateien werden nicht mehr zurückgespielt** — Dateien die auf einem Gerät gelöscht wurden, wurden von selten genutzten Geräten wieder hochgeladen. Ursache: `syncedAt` wurde nie für identische Dateien gesetzt, sodass Löschungen nach Ablauf der Server-Tombstones (7 Tage) nicht mehr erkannt wurden.
  - `syncedAt` wird jetzt für alle beim Sync identischen Dateien markiert
  - Neu heruntergeladene Dateien werden korrekt in das lokale Manifest übernommen
  - Server-Tombstone-Retention von 7 auf 90 Tage erhöht (Safety Net für selten genutzte Geräte)

## [0.3.1-beta] - 2026-03-10

### Features
- **KI-Anordnung im Canvas** — Drei neue KI-gestützte Layout-Funktionen im Anordnen-Menü:
  - **Thematisch gruppieren**: KI analysiert Titel und Tags, gruppiert Karten automatisch in thematische Spalten
  - **Lernpfad erstellen**: KI ordnet Karten in optimaler Lernreihenfolge an (Grundlagen → Aufbauendes)
  - **Verbindungen vorschlagen**: KI erkennt inhaltliche Zusammenhänge und erstellt fehlende Edges
- **Canvas Lesemodus** — Neuer Toggle (Auge-Icon) in der Canvas-Toolbar:
  - Hover-Zoom: Karten vergrößern sich beim Überfahren (Faktor per Slider einstellbar, 1x–8x)
  - Titel-Tooltip über der Karte beim Hover
  - Karten nicht verschiebbar/verbindbar im Lesemodus
- **Verbindungslinien ein-/ausblenden** — Neuer Toggle zum Ausblenden aller Edges (praktisch für Grid-Ansicht)

### Improvements
- **Größere Canvas-Karten** — Default-Kartenbreite von 220px auf 280px erhöht, Max von 400px auf 500px
- **Bessere Bildanzeige** — Bilder auf Karten max 200px statt 150px hoch
- **Lesbarere Texte** — Callout/Tag Font-Größen erhöht (10→11px), besseres Line-Height
- **Settings-Slider** für Kartenbreite geht jetzt bis 500px

### Fixes
- **Titel-Clipping behoben** — Karten-Border-Radius und Content-Overflow verursachten abgeschnittene Buchstaben oben links
- **Robustes KI-JSON-Parsing** — LLM-Ausgaben mit Markdown-Blöcken, Trailing-Commas und Sonderzeichen werden korrekt verarbeitet

## [0.3.0-beta] - 2026-03-09

### Highlights
- **Open Beta** — MindGraph Notes verlässt die Alpha-Phase!
- **macOS Code Signing & Notarization** — Keine Gatekeeper-Warnung mehr, die App wird als "Notarized Developer ID" erkannt
- **Snap Store Integration** — Linux-Builds werden automatisch im Snap Store veröffentlicht (`snap install mindgraph-notes`)

### Fixes
- **Terminal-Reset Bug behoben** — Nach dem Neustart des Terminals wurden Mouse-Tracking-Escape-Sequenzen als Klartext angezeigt (z.B. nach Nutzung von OpenCode/Claude). Terminal-Zustand wird jetzt vollständig zurückgesetzt.

### Infrastructure
- Apple Developer ID Zertifikat (signiert + notarisiert via CI)
- Snap Store Account registriert, CI-Pipeline erweitert
- Website: Alpha-Signup-Formular durch direkte Download-Links ersetzt

## [0.2.29-alpha] - 2026-03-08

### Improvements
- **Onboarding Profil "Schule"**: Aktiviert jetzt PDF Companion, Vision OCR und Notes Chat — Schüler können PDFs direkt in Karteikarten umwandeln und Fragen zum Lernstoff stellen
- **Onboarding Profil "Studium"**: Vision OCR und Notes Chat werden jetzt ebenfalls aktiviert
- **Notes Chat im Onboarding**: Wird jetzt für alle Profile im Feature-Guide angezeigt

### Fixes
- **Cmd/Ctrl+Click Split-View wiederhergestellt**: Multi-Select nutzt jetzt Shift+Click statt Cmd/Ctrl+Click — Split-View funktioniert wieder wie gewohnt

## [0.2.28-alpha] - 2026-03-08

### Features
- **Vision OCR (Ollama)**: PDF-Inhalte via Ollama Vision-Modelle extrahieren — funktioniert mit gedruckten und handgeschriebenen Dokumenten. Kein Docker/Docling nötig, alles lokal über Ollama. Empfohlene Modelle: glm-ocr, qwen2.5-vl
- **Multi-Select im FileTree**: Dateien mit Cmd/Ctrl+Click auswählen und per Batch löschen oder in andere Ordner verschieben
- **Email-Analyse: Modell-Anzeige**: Im Inbox-Panel wird jetzt angezeigt, welches KI-Modell die Email analysiert hat

### Improvements
- **Email-Analyse: Verbesserte Termin-Erkennung**: Prompt erkennt jetzt zuverlässig Termine, Uhrzeiten und Zoom/Teams/Meet-Links — auch in weitergeleiteten E-Mails
- **Email-Analyse: Ollama Chat API**: Umstellung von `/api/generate` auf `/api/chat` — kompatibel mit Reasoning-Modellen (Qwen3.5, DeepSeek) inkl. `think: false` und `<think>`-Stripping
- **Email-Analyse: Erhöhtes Body-Limit**: 1.500 → 3.000 Zeichen — weitergeleitete Mails werden nicht mehr abgeschnitten
- **Email-Modell in Settings**: Analyse-Modell-Dropdown im Agenten-Tab funktioniert jetzt korrekt (Ollama-Models werden geladen)
- **Quiz: Content-Limit erhöht**: 15.000 → 25.000 Zeichen für bessere Quiz-Qualität bei langen Dokumenten/PDFs

### Fixes
- **Email-Duplikate verhindert**: Dreifacher Schutz gegen doppelte E-Mail-Notizen (noteCreated-Flag, email-id Frontmatter, Dateiname-Check)
- **Email-Fetch Deduplizierung**: Beim Zusammenführen neuer E-Mails werden Duplikate nach ID gefiltert
- **Docling standardmäßig deaktiviert**: Vision OCR ist der empfohlene Weg für PDF-Extraktion
- **reMarkable standardmäßig deaktiviert**: Muss bei Bedarf in den Settings aktiviert werden

## [0.2.27-alpha] - 2026-03-07

### Features
- **LaTeX-Rendering im Notes Chat**: Mathematische Formeln ($...$, $$...$$) werden jetzt im Chat mit KaTeX gerendert — statt rohem LaTeX-Text
- **LaTeX-Brackets-Support**: Zusätzlich zu `$...$` wird jetzt auch `\(...\)` / `\[...\]` Notation in Editor, Flashcards und Notes Chat unterstützt

### Improvements
- **Quiz: Reasoning-Modell-Kompatibilität (Qwen3.5, DeepSeek)**: `think: false` Parameter deaktiviert interne Denkblöcke bei Reasoning-Modellen — verhindert Timeouts und Token-Verschwendung
- **Quiz: Bessere Prompts**: Explizite Anweisung zur exakten Fragenanzahl, LaTeX-Nutzung für Formeln und ausführlichere Antworten (2-4 Sätze)
- **Quiz: `<think>`-Block-Stripping**: Antworten von Reasoning-Modellen werden vor dem JSON-Parsing automatisch bereinigt
- **Quiz: Erhöhtes Timeout**: 90s → 180s für langsamere lokale Modelle
- **DOMPurify: KaTeX-Tags erlaubt**: `<eq>`, `<eqn>`, `aria-hidden` zur Sanitization-Allowlist hinzugefügt — verhindert, dass KaTeX-Ausgaben von DOMPurify entfernt werden

### Sync
- **FileTracker & SyncEngine Verbesserungen**: Optimierungen am File-Tracking und Sync-Engine

## [0.2.26-alpha] - 2026-03-04

### Improvements
- **Notes Cache v2**: Cache-Invalidierung bei Versionsänderung oder Vault-Pfad-Wechsel — verhindert veraltete Daten nach Updates
- **Auto-Extraktion in updateNote**: Links, Tags, Headings, Blocks und Task-Stats werden automatisch aus dem Content extrahiert, wenn eine Notiz aktualisiert wird — konsistentere Metadaten ohne manuelle Aufrufe
- **Overdue-Tasks tagesbasiert**: Überfällige Tasks werden jetzt nach Tag (Mitternacht) statt nach exakter Uhrzeit berechnet — Tasks mit heutigem Datum werden nicht mehr fälschlicherweise als überfällig angezeigt

### Docs
- **README überarbeitet**: Karteikarten, E2E Sync, E-Mail-Inbox, Slash Commands, reMarkable und edoobox-Agent als Features ergänzt
- **Blog**: Neuer Artikel "Slash Commands in MindGraph Notes"
- **SEO**: Neue Landing Page "Obsidian Alternative" unter `/obsidian-alternative/`

## [0.2.25-alpha] - 2026-03-02

### Features
- **Slash Commands im Editor**: Tippe `/` am Zeilenanfang oder nach einem Leerzeichen, um ein filterbares Dropdown-Menü mit 28 Befehlen zu öffnen — wie in Obsidian oder Notion. Enthält Datum/Zeit-Stempel, Formatierung (Headings, Tasks, Code-Blöcke, Tabellen, Zitate, Trennlinien), 10 Callout-Typen und Template-Picker. Navigation per Pfeiltasten, Auswahl mit Enter/Tab, Schließen mit Escape
- **Konfigurierbare Datums-/Zeitformate**: In den Editor-Einstellungen können Datums- und Zeitformat für Slash Commands angepasst werden (Default: `DD.MM.YYYY` / `HH:mm`) mit Live-Vorschau
- **Datum-Wikilinks**: `/today`, `/tomorrow` und `/yesterday` fügen Wikilinks zum jeweiligen Datum ein (z.B. `[[2026-03-02]]`)

## [0.2.24-alpha] - 2026-03-01

### Features
- **Canvas: Notiz duplizieren**: Neuer "Duplizieren"-Eintrag im Rechtsklick-Kontextmenü auf Canvas-Karten. Erstellt eine Kopie der Notiz im gleichen Ordner und platziert die neue Karte leicht versetzt neben dem Original — mit gleicher Farbe, Größe und Dimensionen

## [0.2.23-alpha] - 2026-02-27

### Features
- **Canvas: Zusammenfassungen auf Karten**: Callout-Zusammenfassungen (summary, tldr, abstract, note, info) werden jetzt direkt auf den Canvas-Karten angezeigt — inkl. deutscher Aliase (Zusammenfassung, tl-dr). Neuer Toggle zum Ein-/Ausblenden in der Toolbar
- **Canvas: Floating Focus Bar**: Fokus-Modus-Controls sind jetzt eine schwebende Leiste direkt auf dem Canvas (statt in der Toolbar). Verhindert abgeschnittene Buttons bei schmalen Fenstern. Escape-Taste beendet den Fokus-Modus
- **Canvas: Anordnen-Dropdown**: Alignment-, Distribute- und Layout-Tools sind jetzt in einem einzigen "Anordnen"-Dropdown vereint — spart ~270px Toolbar-Breite
- **Email: Konfigurierbarer Inbox-Ordner**: Email-Notizen können jetzt in einem frei wählbaren Ordner erstellt werden (Settings → Agenten → Email-Ordner), statt fest auf `‼️📧 - emails`

### Improvements
- **Callout-Extraktion verbessert**: Robusterer Parser für Callouts in Notizen mit korrekter Behandlung von Multiline-Inhalten und Typ-Aliase
- **Canvas-Toolbar kompakter**: Gesamtersparnis von ~440px Breite bei aktivem Fokus-Modus, kein Overflow mehr bei schmalen Fenstern oder geöffneter Sidebar

## [0.2.22-alpha] - 2026-02-26

### Features
- **In-App Ollama Model Download**: Ollama-Modelle können jetzt direkt in der App heruntergeladen werden — kein Terminal mehr nötig. Dropdown mit empfohlenen Modellen (Ministral 8B, Gemma 3, Llama 3.2, Qwen 3, Mistral 7B), Freitext-Eingabe für beliebige Modelle, Fortschrittsbalken mit Prozentanzeige
- **Ollama Model löschen**: Installierte Modelle können direkt in den Settings per Klick entfernt werden
- **Onboarding Model Download**: Wenn Ollama verbunden aber keine Modelle installiert sind, wird im Onboarding ein Download angeboten

## [0.2.21-alpha] - 2026-02-25

### Fixes
- **Lokalisierung: Main-Process-Dialoge**: Alle nativen Dialoge (Notiz/Ordner löschen, umbenennen, verschieben, PDF-Export, Vault-Auswahl, Wikilink-Stripping, Logo-/Formular-Auswahl) respektieren jetzt die Spracheinstellung des Users — zuvor waren diese hardcoded auf Deutsch

## [0.2.20-alpha] - 2026-02-25

### Features
- **reMarkable PDF-Optimierung**: Neuer "Optimieren + Export"-Button — PDFs werden vor dem Upload via Ghostscript oder qpdf komprimiert (automatischer Fallback)
- **reMarkable USB Debug-Panel**: Klappbares Debug-Panel zeigt USB-Geräteinformationen (Vendor, Product, IDs), Verbindungsstatus und letzten Export-Modus

### Improvements
- **reMarkable Upload-Stabilität**: Upload-Flow komplett überarbeitet mit 20 Retry-Versuchen, Reachability-Checks vor jedem Versuch und manuell gebautem multipart/form-data via `electron.net` (behebt Probleme mit reMarkable Paper Pro)
- **reMarkable Branding**: Logo im Panel-Header statt reinem Text
- **Titlebar-Badges**: Overdue- und Inbox-Badges teilen jetzt eine gemeinsame `.titlebar-mini-badge`-Basisklasse mit einheitlichem Design

### Security
- **Path Traversal Schutz**: Neuer zentraler `validatePath()`-Helper verhindert Pfad-Ausbrüche aus dem Vault bei allen Datei-IPC-Handlern (read-files-batch, ensure-pdf-companion, sync-pdf-companion, copy-image-to-attachments, write-image-from-base64, remarkable-upload-pdf, remarkable-optimize-pdf, remarkable-download-document)
- **checkCommandExists Whitelist**: `check-command-exists` IPC-Handler akzeptiert nur noch explizit erlaubte Kommandos (opencode, claude, wsl, gs, qpdf) statt beliebiger Eingaben

## [0.2.19-alpha] - 2026-02-25

### Fixes
- **Wikilink Hover-Preview**: Vorschau rendert jetzt LaTeX und Callouts korrekt durch dieselbe Rendering-Pipeline wie die normale Markdown-Preview

## [0.2.18-alpha] - 2026-02-24

### Fixes
- **reMarkable USB-Verbindung**: Stabilere Erkennung und Dokumentabfrage über `electron.net`, inklusive robusterem JSON-Parsing und Kompatibilität für `VissibleName`/`VisibleName`

## [0.2.17-alpha] - 2026-02-24

### Features
- **reMarkable USB-Integration**: Neue native Anbindung an reMarkable-Geräte mit Import-/Export-Workflow für Notizen über USB
- **reMarkable Panel**: Neues Sidebar-Panel inklusive Gerätestatus, Aktionen und UI-Flow für die reMarkable-Synchronisierung

### Improvements
- **Main/Preload IPC-Erweiterung**: Neue reMarkable-Handler und geteilte Typen für eine saubere, sichere Bridge zwischen Main- und Renderer-Process
- **Website-Onboarding für Windows**: Klarere Hinweise für Windows-Nutzer im Alpha-Signup-Flow

## [0.2.16-alpha] - 2026-02-23

### Features
- **Windows + WSL Support**: KI-Tool-Erkennung sucht jetzt automatisch innerhalb von WSL (Windows Subsystem for Linux) nach opencode und claude — der 🤖-Button startet `wsl opencode` bzw. `wsl claude` direkt aus dem Terminal. **Windows-User können damit erstmals das volle KI-Terminal nutzen!**
- **Alpha-Tester Signup**: Neue Anmeldesektion auf der Website — E-Mail-Formular (Formspree) mit OS-Auswahl, Honeypot-Bot-Schutz und WSL-Schnellstart-Anleitung für Windows-User
- **Discord-Integration**: Discord-Link mit offiziellem Logo im Signup-Footer und auf der gesamten Website

### Improvements
- **Signup-Formular Redesign**: Poliertes UI mit Accent-Gradient-Leiste, Alpha-Badge, Inline-Icons in Eingabefeldern und Discord-Logo im Footer
- **Download-Gate**: Downloads sind jetzt hinter dem Alpha-Tester-Formular — Besucher melden sich zuerst an
- **GitHub-Sicherheit**: Dependabot für wöchentliche npm-Dependency-Checks aktiviert, Branch Protection auf master (kein Force-Push)

## [0.2.15-alpha] - 2026-02-23

### Features
- **Force Sync**: Bei SAFETY-Fehlern (Mass-Deletion-Schutz) erscheint jetzt ein "Sync erzwingen"-Button, um den Sync manuell zu bestätigen und fortzusetzen

### Fixes
- **AI-Tool Erkennung**: `~/.opencode/bin` zum erweiterten PATH hinzugefügt — opencode wird jetzt korrekt erkannt und bevorzugt statt auf claude zurückzufallen

## [0.2.14-alpha] - 2026-02-22

### Features
- **Syntax Highlighting**: Code-Blöcke in der Preview werden jetzt mit highlight.js farblich hervorgehoben — unterstützt 20+ Sprachen (JS, TS, Python, Rust, Go, SQL, etc.) mit VS Code-inspiriertem Dark-Theme
- **Code Copy Button**: Kopierschaltfläche auf Code-Blöcken in Editor-Preview, Flashcards und NotesChat — mit visueller Bestätigung nach dem Kopieren
- **CodeMirror Sprachunterstützung**: Fenced Code Blocks im Editor erhalten jetzt Syntax Highlighting für JS, TS, JSX, TSX, HTML und CSS

### Improvements
- **Tab-Titel Sync**: Tab-Titel aktualisieren sich automatisch wenn sich der Notiz-Titel ändert
- **Canvas Tab-Titel**: "In Canvas öffnen" zeigt jetzt den tatsächlichen Notiz-Titel statt des Dateinamens
- **Code-Block Styling**: Modernisiertes Design mit dunklem Hintergrund, Zeilennummern und abgerundeten Ecken

## [0.2.13-alpha] - 2026-02-21

### Features
- **Smart AI-Tool Erkennung**: Terminal-Bot-Button erkennt automatisch verfügbare AI-CLI-Tools (opencode bevorzugt, claude als Fallback) — Button passt Tooltip an und wird deaktiviert wenn kein Tool gefunden wird

## [0.2.12-alpha] - 2026-02-20

### Features
- **Ordner ausblenden**: Ordner können per Rechtsklick im FileTree ausgeblendet werden — versteckte Ordner über Augen-Toggle in der Sidebar temporär einblendbar (ausgegraut), Einstellung persistiert in graph.json

## [0.2.11-alpha] - 2026-02-20

### Features
- **Apple Erinnerungen**: Aus E-Mail-Aktionen und Notiz-Tasks direkt Apple Erinnerungen erstellen (macOS) — mit Titel, Fälligkeitsdatum, Uhrzeit und Kontext
- **InboxPanel suggestedActions**: Vorgeschlagene Aktionen aus der E-Mail-Analyse werden jetzt im Detail-View angezeigt — mit Datum-Badges und Reminder-Button
- **FileTree Kontextmenü**: Neuer Menüpunkt "Apple Erinnerungen erstellen" für Markdown-Dateien — erstellt Erinnerungen aus allen offenen Tasks mit Datum

### Improvements
- **E-Mail-Zusammenfassung**: Markdown-Formatierung (fett, kursiv) wird jetzt in der Zusammenfassung gerendert

## [0.2.10-alpha] - 2026-02-19

### Features
- **E-Mail-Integration**: IMAP-Abruf mit automatischer Ollama-Analyse — E-Mails werden regelmäßig abgerufen, nach Relevanz gefiltert und als Notizen im Vault gespeichert
- **E-Mail-Konfiguration**: Mehrere Accounts, Instruktions-Notiz für individuelle Analyse-Anweisungen, Relevanz-Schwellenwert, Abrufintervall und Modellauswahl
- **edoobox-Agent**: Akkreditierungsformulare (.docx) importieren, Veranstaltungen automatisch parsen und an edoobox API senden
- **Agent Panel**: Neues UI-Panel zur Verwaltung importierter Veranstaltungen mit Status-Tracking (Importiert/Gesendet/Fehler)
- **Agenten-Tab**: Neuer Settings-Tab "Agenten" — E-Mail und edoobox zentral konfigurierbar

### Improvements
- **E-Mail → Agenten-Tab**: E-Mail-Einstellungen von "Integrationen" nach "Agenten" verschoben — logisch konsistente Gruppierung aller automatisierten Aufgaben
- **E-Mail-Sicherheit**: Prompt-Injection-Warnung im E-Mail-Modul für sicherheitsbewusste Nutzung

### Fixes
- **E-Mail-Abruf**: Neueste E-Mails werden zuerst geladen, 3-Tage-Fenster für neue Vaults verhindert Massenimport

## [0.2.7-alpha] - 2026-02-16

### Features
- **Readwise-Integration**: Native Synchronisierung von Readwise-Highlights in den Vault — Bücher, Artikel, Podcasts und mehr mit Cover-Bildern, Kategorie-Filter, inkrementellem Sync und Auto-Sync
- **Readwise-Kategorien**: Auswählbare Kategorien (Bücher, Artikel, Tweets, Podcasts, Supplementals) zum gezielten Filtern der Synchronisierung
- **Readwise-Cover**: Buchcover werden automatisch heruntergeladen und lokal gespeichert

### Improvements
- **Readwise-Dateien**: Nach dem Sync werden neue Notizen sofort im Editor mit Inhalt angezeigt — kein Vault-Reload mehr nötig

## [0.2.6-alpha] - 2026-02-16

### Fixes
- **LanguageTool**: Korrekturvorschläge werden jetzt zuverlässig im Popup angezeigt — Click-Handler nutzt nun CodeMirror's Position-API statt unzuverlässige DOM-Traversierung
- **LanguageTool**: Popup schließt sich beim Klick außerhalb automatisch

## [0.2.5-alpha] - 2026-02-15

### Features
- **Sync-Trash**: Vom Sync gelöschte Dateien werden in `.sync-trash/` verschoben statt unwiderruflich gelöscht — Dateien sind jetzt wiederherstellbar
- **Flashcard-Merge**: Sync-Konflikte bei Flashcards werden per JSON-Merge nach Card-ID gelöst statt überschrieben

### Improvements
- **Sync-Sicherheit**: Strengere Mass-Deletion-Schwellenwerte (>10% und ≥10 Dateien) für lokale und remote Löschungen
- **Manifest-Handling**: Frisches Manifest bei neuem Vault verhindert fehlerhafte Löschungen durch veraltete syncedAt-Werte

## [0.2.4-alpha] - 2026-02-15

### Features
- **Selektive Synchronisierung**: Ordner und Dateitypen können vom Sync ausgeschlossen werden (Einstellungen > Sync)
- **Sync-Protokoll**: Transparentes Log aller Sync-Aktivitäten (Uploads, Downloads, Konflikte, Fehler) in den Einstellungen
- **Gelöschte Dateien wiederherstellen**: Auf dem Server gelöschte Dateien werden 7 Tage aufbewahrt und können wiederhergestellt werden
- **Sync-Server**: mindgraph-sync-server als Teil des Repositories hinzugefügt

### Improvements
- **Sync-Sicherheit**: Mass-Deletion-Schutz verhindert versehentliches Löschen von >50% der lokalen Dateien
- **Vault-ID-Validierung**: Sync prüft die Vault-ID auf korrektes Format, verhindert korrupte IDs
- **notes-cache.json vom Sync ausgeschlossen**: Interne Cache-Dateien werden nicht mehr synchronisiert
- **Lokale Dateilöschungen**: Werden jetzt korrekt erkannt und an den Server propagiert
- **Gelöschte Dateien UI**: Automatisches Neuladen nach Wiederherstellung, Neu-Laden-Button immer sichtbar
- **Onboarding**: Setzt sich beim erneuten Öffnen auf die erste Seite zurück (Shift+Cmd+O)
- **Properties Panel**: Wird jetzt auch bei neuen Dateien ohne Frontmatter angezeigt

### Fixes
- **Kritischer Sync-Bug behoben**: Korrupte Vault-ID konnte dazu führen, dass alle lokalen Dateien gelöscht werden
- **Server Soft-Delete**: Server verwendet jetzt Soft-Delete statt Hard-Delete für Dateien

### Website
- Alle Emojis durch SVG-Icons ersetzt
- Neuer Blog-Post: "Preiskampf, Sicherheitskrise und das Web als KI-Datenbank"

## [0.2.3-alpha] - 2026-02-14

### Features
- **Formatierungsleiste**: Neue sichtbare Toolbar mit Buttons für Bold, Italic, Strikethrough, Code, Überschriften (H1-H3), Listen, Checkboxen, Zitate, Links und Trennlinien
- **Hilfe-Guide**: Icon-Übersicht jederzeit aufrufbar über `?`-Button in der Titelleiste oder `Cmd+/`
- **Aufzählungslisten in applyFormat**: Neue Formatierungsoptionen für Bullet Lists, nummerierte Listen und horizontale Trennlinien

### Improvements
- **Onboarding überarbeitet**: Icon-Übersicht auf Seite 3 zeigt jetzt alle App-Icons korrekt, profilspezifisch (Smart Connections, Notes Chat nur für Wissensarbeiter)
- **Schüler-Profil**: Startet jetzt mit sichtbarer Formatierungsleiste und Preview-Modus
- **Alle Profile**: Dateien öffnen standardmäßig in der Preview-Ansicht
- **Live Preview erweitert**: Versteckt jetzt auch Aufzählungszeichen (`- `), nummerierte Listen und Blockquotes (`> `) visuell

### Fixes
- **Settings-Hinweistexte**: Labels und Beschreibungen in den Einstellungen werden nicht mehr ohne Zeilenumbruch zusammengeschoben (`.settings-hint` CSS Fix)
- **Sidebar**: Such-Icon in der Übersicht ergänzt

## [1.0.27-alpha-alt] - 2026-02-13

### Security Fixes
- **Registrierungs-Gate fuer Sync**: Client wartet jetzt auf Server-Bestaetigung (`registered`) bevor Sync-Operationen starten. Zuvor konnte ein geloeschtes Vault weiterhin Dateien hochladen.
- **Server-seitige Registrierungspruefung**: Alle Dateioperationen (Upload, Download, Delete, Manifest) pruefen ob der Client registriert ist.

### Bug Fixes
- **Geloeschtes Vault konnte Dateien hochladen**: Ein vom Server geloeschtes Vault konnte sich reconnecten und Dateien hochladen, da der Client nicht auf die Registrierungsbestaetigung wartete.
- **Server Vault-Loeschung bereinigt files-Tabelle**: `deleteVault()` loescht jetzt sowohl `vault_meta` als auch `files` Eintraege.

### Improvements
- Admin API: Neue Endpoints `GET /admin/vaults` und `DELETE /admin/vaults/:id`

## [1.0.26-alpha-alt] - 2026-02-13

### Features
- **E2E-verschlüsselte Vault-Synchronisation**: Vollständig verschlüsselte Synchronisation über WebSocket-Relay-Server mit AES-256-GCM-Verschlüsselung
- **Aktivierungscode-System**: Sync erfordert einen Aktivierungscode zur Registrierung neuer Vaults
- **Konfigurierbarer Relay-Server**: Eigene Sync-Server-URL kann in den Einstellungen angegeben werden
- **Per-Vault Sync-Konfiguration**: Jedes Vault speichert seine Sync-Einstellungen unabhängig

### Security & Safety
- **Cross-Vault-Schutz**: `savedForVault`-Feld validiert, dass Sync-Konfiguration zum korrekten Vault gehört
- **SyncEngine Destroyed-Flag**: Blockiert alle Dateioperationen nach Disconnect
- **Pfad-Traversal-Schutz**: Jeder Dateischreibvorgang prüft, dass das Ziel innerhalb des Vault-Verzeichnisses liegt
- **Race-Condition-Schutz**: Erkennt Vault-Wechsel während asynchroner Sync-Operationen

### Improvements
- Parallele Uploads/Downloads (5 gleichzeitig)
- Sync-Lock verhindert konkurrierende Operationen
- Automatische Wiederverbindung bei Vault-Wechsel

## [1.0.23-beta-alt] - 2026-02-09

### Features
- **Anki Import (.apkg)**: Karteikarten aus Anki-Decks importieren mit Medien-Extraktion (Bilder, Audio). Unterstützt Basic, Reversed und Cloze-Karten
- **Bilder im Karteikarten-Editor**: Bild-Upload per Button (File-Picker) und Clipboard-Paste (Cmd+V) beim Erstellen von Karteikarten
- **Bidirektionale Canvas-Verbindungen**: Neue Verbindungen im Canvas werden automatisch in beide Dateien geschrieben (Hin- und Rücklink)
- **Bidirektionale Edge-Darstellung**: Hin- und Rücklinks werden als eine Kante mit Pfeilen an beiden Enden dargestellt statt als zwei separate Kanten

### Fixes
- **Flashcard-Bilder**: Bilder in Karteikarten werden jetzt korrekt angezeigt (MarkdownContent mit vaultPath-basierter Bildauflösung)
- **Canvas: Notiz im gefilterten Ordner**: Neue Notizen aus Canvas-Drag werden jetzt im aktuell gefilterten Ordner erstellt
- **Link-Zählung**: Bild-Embeds (`![[bild.svg]]`) werden nicht mehr als Wikilinks gezählt
- **Link-Zählung im FileTree**: Zeigt jetzt nur ausgehende Wikilinks (konsistent mit dem Dokumentinhalt)
- **Dateinamen mit Leerzeichen**: Bilder mit Leerzeichen im Dateinamen werden jetzt korrekt in Markdown eingefügt (Leerzeichen → Bindestrich)

## [1.0.22-beta-alt] - 2026-02-08

### Security
- **DOMPurify HTML-Sanitization**: Alle `dangerouslySetInnerHTML`- und `innerHTML`-Ausgaben werden jetzt mit DOMPurify sanitized — verhindert XSS über bösartige Markdown-Dateien, SVGs oder AI-Antworten
- **SVG-Sanitization**: SVG-Dateien im ImageViewer werden mit spezieller SVG-Sanitization gerendert (Script-Tags, Event-Handler und foreignObject werden entfernt)
- **HTML-Escaping**: Alle user-kontrollierten Werte (Dateinamen, Notiz-Namen, Fehlermeldungen) in innerHTML-Templates werden jetzt HTML-escaped
- **Mermaid Security**: `securityLevel` von `loose` auf `strict` geändert — verhindert Click-Callbacks und HTML-Labels in Diagrammen
- **KaTeX Trust**: `trust` von `true` auf `false` geändert — blockiert potenziell gefährliche KaTeX-Befehle
- **Zustand Selector-Optimierung**: `useShallow` für Store-Aufrufe im MarkdownEditor — verhindert unnötige Re-Renders bei Panel-Wechseln

### Fixes
- **Preview-Bilder bei Panel-Wechsel**: Geladene Bilder werden jetzt gecacht und direkt in den HTML-String eingebettet — SVGs/Bilder verschwinden nicht mehr beim Öffnen von Karteikarten oder anderen Panels

## [1.0.21-beta-alt] - 2026-02-08

### Features
- **Standard-Ansicht Preview**: Notizen öffnen jetzt standardmäßig in der Preview-Ansicht statt im Editor. Einstellbar unter Settings → Editor → Standard-Ansicht.

### Fixes
- **Bilder/SVGs in Preview zuverlässig**: Eingebettete Bilder (SVG, PNG etc.), Wikilink-Embeds und PDFs werden jetzt zuverlässig beim ersten Laden und nach Panel-Wechseln (z.B. Karteikarten) angezeigt
- **Live-Preview Bild-Caching**: Bilder im Live-Preview-Modus werden gecacht, um wiederholte IPC-Aufrufe zu vermeiden und Flickern zu reduzieren

## [1.0.20-beta-alt] - 2026-02-07

### Features
- **Karteikarten Statistik-Dashboard**: Neuer "Statistik"-Tab im Karteikarten-Panel
  - **Lern-Streak**: Aktuelle Streak-Tage, längster Streak und Lerntage gesamt mit Flammen-Icon
  - **Kalender-Heatmap**: 12-Wochen Aktivitätsübersicht im GitHub-Style (5 Grün-Abstufungen)
  - **Quick Stats**: Karten gesamt, aktive Karten, heute gelernt/richtig, gefestigte Karten, durchschn. Leichtigkeit
  - **Anstehende Wiederholungen**: 7-Tage Balkendiagramm mit fälligen Karten pro Tag
  - **Backward-Kompatibilität**: Bestehende Lern-Daten werden automatisch aus lastReview übernommen
  - Persistenz in separater `study-stats.json` (unabhängig von flashcards.json)

### Fixes
- **SVG-Bildansicht**: SVG-Dateien werden jetzt korrekt in der Bildansicht dargestellt (inline-Rendering statt base64 Data-URL, behebt Darstellungsprobleme bei SVGs ohne explizite width/height)

## [1.0.19-beta-alt] - 2026-02-06

### Features
- **Akzentfarben**: 6 neue Farben (Rosé, Koralle, Malve, Mint, Limette, Gold) → 12 Akzentfarben gesamt
- **Hintergrundfarben**: 6 neue Farben (Rosenblatt, Kirschblüte, Meeresschaum, Pistazie, Limonade, Baumwolle) → 15 Hintergründe gesamt
- **Custom Logo**: Eigenes Logo hochladen, das in der Titelleiste angezeigt wird (PNG, SVG, JPG, WebP)
- **Dynamische Version**: Settings-Footer zeigt aktuelle App-Version statt hardcoded v1.0.5
- **Beta-Badge**: Beta-Status sichtbar in Titelleiste, Settings-Footer und package.json
- **Kontextmenü**: Emojis durch einheitliche SVG-Icons ersetzt
- **Preview-Kopieren**: Rechtsklick im Preview-Modus zeigt Kopieren-Menü für selektierten Text

### UI
- **Farb-Picker**: Flex-Wrap für Akzent- und Hintergrundfarben (mehrzeilige Darstellung)

## [1.0.18-alt] - 2026-02-06

### Fixes
- **Windows Installer**: Installation jetzt nach `C:\Program Files\` statt ins User-Verzeichnis (NSIS `perMachine`)
- **Windows Taskbar**: Taskleisten-Pin bleibt nach Updates erhalten (stabiler Installationspfad)
- **Windows Installer UX**: Installations-Dialog mit Ordnerauswahl statt One-Click-Install

## [1.0.17-alt] - 2026-02-06

### Fixes
- **Vault-Persistierung**: Vault wird nach App-Neustart wieder korrekt geladen (Race Condition zwischen Settings-Laden und Vault-Loading behoben)
- **Upgrade-Pfad**: Bestehende User sehen beim Update kein unnötiges Onboarding mehr

## [1.0.16-alt] - 2026-02-05

### Features
- **Onboarding**: Willkommen-Screen mit Setup-Wizard beim ersten Start
  - Sprachwahl (Deutsch/Englisch) direkt auf dem Welcome-Screen
  - Vault-Einrichtung: Bestehenden Vault öffnen, Starter-Vault oder leeren Vault erstellen
  - Starter-Vault mit Beispielnotizen (Canvas, Dataview, Flashcards, Zotero)
  - KI-Setup: Automatische Erkennung von Ollama und LM Studio
  - Feature-Übersicht mit Tastenkürzel-Tipps

### Fixes
- **Canvas**: Hierarchisches Layout stürzt nicht mehr ab bei zyklischen Verlinkungen (A→B→C→A)
- **Canvas Performance**: Layout-Algorithmus optimiert (Map-Lookups statt indexOf, niedrigere Fallback-Schwellen, 3s Timeout)

## [1.0.15-alt] - 2026-02-05

### Fixes
- **Windows**: Dateien werden nicht mehr doppelt im Canvas angezeigt beim Erstellen neuer Notizen (Pfad-Normalisierung für Windows Backslashes)

## [1.0.14-alt] - 2026-02-03

### Features
- **Windows-Support**: MindGraph Notes ist jetzt auch für Windows verfügbar (Installer + Portable)
- **Terminal**: Plattformübergreifende Terminal-Unterstützung (PowerShell auf Windows, zsh auf macOS/Linux)

## [1.0.13-alt] - 2026-02-03

### Fixes
- **FileTree**: Beim Umbenennen von Dateien wird die ursprüngliche Dateiendung beibehalten (jpg, png, pdf.md, etc.) statt immer .md anzuhängen
- **Editor**: Race-Condition beim Notizwechsel behoben - der Editor zeigt jetzt zuverlässig den Content der ausgewählten Notiz

## [1.0.12-alt] - 2026-02-03

### Features
- **FileTree**: Rechtsklick auf Ordner → "Im Canvas anzeigen" öffnet Canvas mit diesem Ordner gefiltert

### Fixes
- Properties Panel: Hinzufügen von neuen Eigenschaften mit + Button funktioniert jetzt
- **Canvas Performance**: Große Vaults (3000+ Notizen) werden jetzt schnell im Canvas angezeigt durch gecachte Ordner-Counts
- **Sidebar-Panels**: Klick auf Panel-Button öffnet dieses Panel und schließt andere automatisch

## [1.0.11-alt] - 2026-02-02

### Features
- **Tag-Autocomplete**: Im Properties Panel werden beim Tags-Feld alle existierenden Vault-Tags als Vorschläge angezeigt

### Fixes
- YAML-Arrays werden jetzt immer im Block-Format mit Spiegelstrichen gespeichert
- `#` Präfix wird automatisch von Tags entfernt (Anzeige und Speicherung)
- Komma-Eingabe zum Hinzufügen neuer Tags funktioniert jetzt korrekt

## [1.0.10-alt] - 2026-02-02

### Features
- **Dataview Query System**: Abfragen von Notizen nach Metadaten
  - Query-Typen: `LIST` und `TABLE`
  - `FROM`: Filtern nach Tags (`#tag`) und Ordnern (`"Folder/Path"`)
  - `WHERE`: Bedingungen mit Vergleichen (`=`, `!=`, `>`, `<`, `>=`, `<=`)
  - `SORT`: Sortierung mit `ASC`/`DESC`
  - `LIMIT`: Ergebnisse begrenzen
  - Built-in Funktionen: `contains()`, `length()`, `lower()`, `default()`
  - Zugriff auf `file.*` Felder und YAML-Frontmatter

- **Properties Panel**: Komfortable Bearbeitung von YAML-Frontmatter
  - Anzeige oberhalb des Editors
  - Automatische Typ-Erkennung: Boolean (Checkbox), Zahlen, Datum, Arrays, Text
  - Eigenschaften hinzufügen und entfernen
  - Erhält Original-Schreibweise der Keys (z.B. `Künstler`)
  - **Tag-Autocomplete**: Vorschläge aus allen existierenden Vault-Tags
  - YAML-Arrays immer im Block-Format mit Spiegelstrichen

- **Dataview-Hilfe**: Neuer Tab in Einstellungen mit Syntax-Dokumentation

### Technische Änderungen
- Edit-Modus zeigt Dataview-Code, Live-Preview zeigt Ergebnisse
- Frontmatter-Caching für bessere Query-Performance
- Support für deutsche Umlaute in Frontmatter-Feldnamen
- Große Zahlen (Timestamps) werden als Text statt als Zahl angezeigt
- Neue Stores: `dataviewStore.ts`
- Neue Utils: `metadataExtractor.ts`, `dataview/` (Parser, Executor, Renderer)
- CodeMirror-Extension für Dataview-Block-Rendering

## [1.0.9-alt] - 2026-02-01

### Features
- **Karteikarten & Quiz-System**: Lerne aus deinen Notizen mit Spaced Repetition
  - Rechtsklick auf Notiz oder Ordner → "Quiz starten" generiert Fragen via Ollama
  - Quiz-Fragen können als Karteikarten gespeichert werden
  - **SM-2 Algorithmus**: Optimale Wiederholungsintervalle für effektives Lernen
  - Karteikarten-Panel zeigt alle Karten gruppiert nach Themen/Ordnern
  - Lern-Session mit Bewertung (Nochmal/Schwer/Gut/Einfach)
  - Manuelle Karten erstellen und bearbeiten
  - Markdown und LaTeX werden vollständig gerendert

### Einstellungen
- **Karteikarten ein-/ausschalten**: Neuer Toggle in Einstellungen → Integrationen
- Hinweis wenn Ollama nicht konfiguriert ist

### Technische Änderungen
- Neue Stores: `quizStore.ts`, `flashcardStore.ts`
- Neue Komponenten: `QuizModal`, `FlashcardsPanel`, `FlashcardStudy`, `FlashcardEditor`
- IPC-Handler für Quiz-Generierung und Flashcard-Persistenz
- Pro-Vault Speicherung in `.mindgraph/flashcards.json`

## [1.0.8-alt] - 2026-01-31

### Features
- **Update-Checker**: Automatische Prüfung auf neue Versionen via GitHub Releases API
  - Zeigt Benachrichtigungsbanner wenn neue Version verfügbar ist
  - Link zum direkten Download der neuen Version
  - Kann per Klick geschlossen werden

- **What's New Modal**: Zeigt Neuigkeiten nach App-Update
  - Automatische Anzeige nach Versionsänderung
  - Zeigt CHANGELOG-Inhalt der aktuellen Version als Markdown
  - Persistiert gesehene Version um Modal nur einmal zu zeigen

### Technische Änderungen
- Neue IPC-Handler: `get-app-version`, `check-for-updates`, `get-whats-new-content`
- UIStore erweitert um `lastSeenVersion`, `updateAvailable`, `whatsNewOpen`
- CHANGELOG.md wird in App-Resources für Produktion inkludiert

## [1.0.7-alt] - 2026-01-31

### Features
- **Verschieben nach...**: Neue Kontextmenü-Option im Dateibaum
  - Dateien und Ordner können in andere Ordner verschoben werden
  - Dialog zeigt alle verfügbaren Ordner mit Einrückung an
  - Ordner-Farben und -Icons werden im Dialog angezeigt
  - Explizite Bestätigung durch "Verschieben"-Button
  - Vault-Root als Ziel verfügbar

### UI-Verbesserungen
- Ausgewählter Zielordner wird visuell hervorgehoben
- Verhindert Verschieben eines Ordners in sich selbst
- **Einheitliches Design-System**: Konsistente Abstände und Button-Größen
  - Alle Header (Sidebar, Tab-Bar, Editor) auf 44px Höhe vereinheitlicht
  - Einheitliche Button-Größen (28px) über die gesamte App
  - Konsistente horizontale Abstände (16px)
  - Tab-Bereich an Radius-Ausrichtung angepasst
  - SVG-Icons statt Emojis in der Sidebar

### Fixes
- NotesChat: Scroll-Bug behoben (Fenster scrollte bei LLM-Streaming weg)

## [1.0.6-alt] - 2026-01-30

### Features
- **LanguageTool Integration**: Integrierte Grammatik- und Rechtschreibprüfung
  - Unterstützt lokale Docker-Instanz (`docker run -d -p 8010:8010 erikvl87/languagetool`)
  - Unterstützt LanguageTool Premium API mit Username + API-Key
  - Fehler werden direkt im Editor markiert (rot = Rechtschreibung, blau = Grammatik, gelb = Stil)
  - Klick auf markierte Fehler zeigt Popup mit Korrekturvorschlägen
  - "Ignorieren"-Funktion mit persistenter Speicherung
  - YAML-Frontmatter wird automatisch von der Prüfung ausgeschlossen
  - Konfigurierbare Sprache (automatisch, Deutsch, Englisch, etc.)

### Technische Änderungen
- Neues CodeMirror Extension für LanguageTool mit StateField und ViewPlugin
- IPC-Handler für lokale und API-basierte Grammatikprüfung
- Persistente Speicherung von ignorierten Regeln im uiStore

## [1.0.5-alt] - 2026-01-29

### Features
- **Docling PDF-Extraktion**: Automatische Text-, Tabellen- und Bildextraktion aus PDFs
  - Docker-Integration (`docker run -p 5001:5001 ds4sd/docling-serve`)
  - Konvertiert PDFs zu sauberem Markdown
  - OCR-Support für gescannte Dokumente
  - Konfigurierbar in Einstellungen → Integrationen

### Technische Änderungen
- IPC-Handler für Docling-API-Kommunikation
- PDF-Extraktion UI im PDF Viewer

## [1.0.4-alt] - 2026-01-29

### Features
- **Smart Connections**: KI-basierte ähnliche Notizen mit konfigurierbaren Gewichtungen
  - Embedding-Ähnlichkeit (semantisch)
  - Keyword-Matching
  - Wikilink-Verbindungen
  - Gemeinsame Tags
  - Ordner-Nähe
  - Gewichtungen individuell anpassbar in Einstellungen

### Verbesserungen
- Smart Connections Panel zeigt detaillierte Scores
- Performance-Optimierungen für große Vaults

## [1.0.3-alt] - 2026-01-29

### Features
- **Vollständige Internationalisierung (i18n)**: Deutsche und englische Übersetzungen für alle UI-Komponenten
- **Terminal-Übersetzungen**: Statusmeldungen (verbunden/beendet) werden jetzt lokalisiert
- **GraphCanvas-Übersetzungen**: Toolbar, Filter, Focus-Mode, Dialoge vollständig übersetzt
- **150+ neue Übersetzungsschlüssel** für durchgängige Mehrsprachigkeit

### Technische Änderungen
- `tRef` Pattern im Terminal für sprachreaktive Übersetzungen in Callbacks
- Marker-basierte Übersetzung für Main-Process-Nachrichten

## [1.0.2-alt] - 2026-01-28

### Features
- **Panel-Übersetzungen**: SmartConnections, TagsPanel, OverduePanel vollständig übersetzt
- **UI-Tooltips**: Alle Button-Tooltips und Labels lokalisiert

### Fixes
- Fehlende Übersetzungen auf der Website nachgetragen

## [1.0.1-alt] - 2026-01-28

### Features
- **Sidebar-Übersetzungen**: FileTree, Bookmarks, Sidebar-Komponenten übersetzt
- **Editor-Übersetzungen**: AI-Menüs, Backlinks, WikilinkAutocomplete lokalisiert

## [1.0.0-alt] - 2026-01-27

### Major Release
- **Erster stabiler Release** mit vollständiger Feature-Parität
- **Tab-System**: Mehrere Notizen und Canvas-Ansichten als Tabs
- **Local Canvas**: Fokussierte Graphansicht mit schrittweiser Erweiterung
- **Sprachunterstützung**: Grundlegende DE/EN Lokalisierung

## [0.9.9] - 2026-01-27

### Features
- **Local Canvas**: Rechtsklick → "Im Canvas erkunden" zeigt nur Root + direkte Verbindungen
- **Expand-Buttons**: `+X` an Nodes zeigt versteckte Verbindungen
- **Tab-System**: Canvas öffnet als Tab neben Editor-Tabs
- **View Modes**: Editor / Split / Canvas (Vollbild) / Text-Split

### UI Verbesserungen
- Einheitliche 44px Header-Höhe
- Perfekte Kreis-Buttons im Header

## [0.9.8] - 2026-01-26

### Features
- **Smart Connections Panel**: KI-basierte ähnliche Notizen finden
- **Embedding-Support**: Ollama-Embeddings für semantische Suche
- **Verbessertes Tagging**: Tag-Filter und -Verwaltung optimiert

## [0.9.7] - 2026-01-25

### Features
- **Text-Split View**: Zwei Notizen nebeneinander vergleichen (Cmd/Ctrl+Click im FileTree)
- **Draggable Divider**: Anpassbare Trennlinie zwischen Split-Panels
- **App-Logo als Theme Toggle**: MindGraph-Logo im Header zum Wechseln zwischen Dark/Light Mode
- **Markdown Folding**: Code-Blöcke, Callouts und Frontmatter einklappbar

### UI Verbesserungen
- **Gerundete Ecken**: Moderneres Design mit abgerundeten Header-Bereichen
- **Backlinks Panel Redesign**: Kompaktere Darstellung mit Akzentfarben
- **Wikilink Hover Preview**: Vorschau beim Hovern über Wikilinks
- **Outline Style Variants**: Verschiedene Styles für die Gliederungsansicht
- **Word Count**: Wortzähler im Editor-Footer
- **Tag Autocomplete**: Automatische Vervollständigung für Tags

### Fixes
- Dark Mode Konsistenz verbessert
- Logo verwendet Akzentfarbe für bessere Theme-Integration

## [0.9.6] - 2026-01-25

### Performance Optimizations
- **Massive Vault-Ladezeit-Verbesserung**: Ladezeit reduziert von ~85 Sekunden auf ~2-5 Sekunden für Vaults mit 3000+ Notizen
- **Notes Caching**: Intelligentes Caching-System mit mtime-basierter Invalidierung
- **Lazy Loading**: Notizen laden zunächst nur Metadaten, Inhalt bei Bedarf
- **Backlinks Optimierung**: O(n) Algorithmus statt O(n²)
- **Ordner standardmäßig eingeklappt**: Schnelleres initiales Rendering
- **Verzögerte Task-Statistiken**: Task-Statistiken werden nach UI-Bereitschaft berechnet

### UI Verbesserungen
- **Einheitliches Button-Styling**: Konsistente border-radius über alle UI-Elemente
- **SVG Icons**: Emojis durch professionelle SVG-Icons ersetzt (Einstellungen-Zahnrad, Terminal-Icon)
- **Titlebar Dragging**: Funktioniert jetzt über den gesamten Titlebar-Bereich
- **Editor Toolbar**: Angepasst an Titlebar-Styling für visuelle Konsistenz

### Technische Änderungen
- Batch-Datei-Lesen IPC Handler für reduzierten Overhead
- React Strict Mode Double-Render Guard
- Task-Statistiken Caching pro Notiz

## [0.9.5] - 2026-01-24

### Fixes
- Canvas Labels erscheinen nicht mehr in allen Ordneransichten
- Flux2 Titel-Übersetzung korrigiert

## [0.9.4] - 2026-01-24

### Features
- Verbessertes Terminal mit benutzerfreundlicher Fehlermeldung
- Konsistente UI-Elemente

## [0.9.3] - 2026-01-24

### Features
- Terminal-Integration verbessert
- Fehlerbehandlung optimiert

## [0.9.2] - 2026-01-24

### Features
- Terminal-Komponente mit xterm.js
- PTY-basierte Shell-Integration

## [0.9.1] - 2026-01-22

### Features
- Flux2 Bildgenerierung via Ollama
- Verbesserte KI-Integration

## [0.9.0] - 2026-01-22

### Features
- Task-Management im Footer mit Statistiken
- Reminder-System für Tasks

## [0.8.x] - 2026-01-21/22

### Features
- Canvas Labels und Styling
- PDF Companion Verbesserungen
- Zotero Integration
- Template-System

## [0.7.0] - 2026-01-21

### Features
- Wissensgraph mit React Flow
- Verschiedene Layout-Algorithmen
- Node-Styling und Farben

## [0.6.0] - 2026-01-20

### Features
- KI-Integration mit Ollama
- Kontextmenü für KI-Aktionen
- Transparente Dokumentation via Fußnoten

## [0.5.0] - 2026-01-20

### Features
- Live Preview Modus
- Split View (Editor + Canvas)
- Backlinks Panel

## [0.4.x] - 2026-01-20

### Features
- Mermaid Diagramme
- LaTeX/KaTeX Support
- Callouts

## [0.3.x] - 2026-01-19/20

### Features
- Wikilinks mit Autocomplete
- Quick Switcher (Cmd+K)
- Schnellsuche (Cmd+P)

## [0.2.0] - 2026-01-18

### Features
- Dateibaum mit Kontextmenü
- Drag & Drop für Dateien
- Themes (Light/Dark)

## [0.1.0] - 2026-01-18

### Initial Release
- Markdown Editor mit CodeMirror
- Grundlegende Dateiverwaltung
- Vault-basierte Speicherung
