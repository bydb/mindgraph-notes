# Petrol-Chat fragt die eigenen Notizen (F05.1) — Plan, Entwurf 3

> Folgt aus `petrol-agent-bewertung-2026-11.md`, F05 Teil 1. Der Nutzer hat am 22.11.2026 die Richtung entschieden: Petrol-Chat und Vault-Wissen sollen zusammenkommen. Dieses Dokument ist der ausstehende Plan. Kein Bauauftrag, kein Code geändert.

## Aufgabe

Im Petrol-Chat (Agent-Tab, Chat-Modus) soll man eine Frage an die eigenen Notizen stellen können und eine Antwort mit Quellen bekommen, ohne in den Notiz-Chat oder in einen Auftrag zu wechseln.

Maßstab bleibt der Zweck des Chats: schnell fragen, gute Antwort. Der Notizzugriff darf den normalen Chat nicht langsamer oder umständlicher machen.

Prüfbitte an Codex/Antigravity steht unten unter „Fragen an die Prüfung“.

## Ausgangslage (am Code gelesen, 04.12.2026)

- **Den Vault-Chat gibt es schon, aber an anderer Stelle.** `vault-rag-answer` (`app/src/main/index.ts:7947-8108`) sucht im Vault-Index, baut den Quellen-Prompt (`main/rag/vaultPrompt.ts`), lässt ein Modell antworten und prüft jeden Satz gegen die Auszüge (`analyzeCitations`). Erreichbar nur im Notiz-Chat, Modus „Vault“.
- **Dieser Weg ist fest lokal.** Der Handler ruft `resolveLocalModel` zweimal (vor der Suche und unmittelbar vor dem Senden) und spricht Ollama direkt an. Kein Verlauf, kein `num_ctx`, eine Frage = eine Antwort.
- **Der Petrol-Chat verwirft Notizkontext im Main.** Das Gespräch führt `main/petrolChats/conversation.ts`; der Renderer schickt nur `petrol-conv-send(vault, id, { Frage, Weg, Bilder })`. Die Fußzeile sagt „Liest keine Notizen von selbst“ (`PetrolChat.tsx:1209`, `petrolChat.noNotes`).
- **Der Chat kennt schon eine zweite Wechselart mit eingefrorenen Auszügen:** die Websuche (`kind: 'web'`, `origin: 'web'`). Webwechsel gehen nie in den Modellverlauf (`conversation.ts:443`), Auszüge werden nicht gespeichert (`shared/petrolChatStored.ts:13-15`), Quellen und Satzprüfung haben eine fertige Anzeige.
- **Das Gespräch ist im Main an einen Vault gebunden** (Vault per `realpath` je Gespräch). Eine Vault-Abfrage kann also den Vault des Gesprächs nehmen und braucht keinen Pfad vom Renderer.
- **Der Agent darf den Index bereits mit Cloud-Modell nutzen** (`vault_search`, Nutzerentscheidung 24.09.2026: Hinweis statt Sperre, die Karte nennt Suchauszüge als Datenweg).
- **Voraussetzung für jede Abfrage:** `VaultRagManager.isQueryable` (`main/rag/vaultRagManager.ts:658`) — Modul an, Vault-Index für diesen Vault eingeschaltet, Indexdatei vorhanden, Embedding-Modell nachweislich lokal.

## Grundgedanke

Eine dritte Wechselart `vault` neben `chat` und `web`, gebaut wie der Webwechsel:

1. Die App sucht im Index (unverändert `VaultRagManager.query`, Schwelle 0,50, höchstens 8 Treffer).
2. Die Treffer werden für diesen Wechsel eingefroren.
3. Das Modell antwortet nur aus diesen Auszügen, ohne Werkzeuge.
4. Die App prüft jeden Satz gegen den Auszug und zeigt Quellen.

Das ist derselbe Ablauf wie im Notiz-Chat, Modus „Vault“. Suche, Prompt und Prüfung werden nicht neu erfunden, sondern aus dem Handler herausgelöst und von beiden Stellen genutzt. Damit gilt die vorhandene Messung der Suchqualität weiter.

Kein Werkzeug `vault_search` im Chat, keine Schleife in den ersten Stufen. Grund: Die feste Abfolge ist gemessen, eine Schleife wäre es nicht, und ohne Werkzeuge kann ein präparierter Notizinhalt (Mail eines Dritten) nichts auslösen außer einer schlechten Antwort.

## Die vier offenen Einzelheiten — Empfehlung

### 1. Schalter je Nachricht oder je Gespräch

**Empfehlung: je Gespräch, Standard aus, sichtbar an der Eingabe.**

- Ein Knopf „Notizen“ in der Werkzeugzeile neben dem Globus. Er bleibt nach dem Senden an, wie der Globus.
- Neue Gespräche beginnen mit „aus“. Der Schalter wird in Stufe 1 nicht über Gespräche hinweg gemerkt. So bleibt die alte Zusage der Normalfall, und niemand schickt versehentlich Notizinhalt an ein Modell.
- Die Fußzeile wechselt mit: aus → „Liest keine Notizen von selbst“; an → „Sucht in Ihren Notizen · Auszüge gehen an <Modell und Weg>“.
- Fehlt der Index, ist der Knopf nicht versteckt, sondern zeigt beim Klick den einen fehlenden Schritt mit Begründung und Sprung nach Einstellungen → KI → Vault-Index.
- Der Main merkt sich den Schalterstand nicht blind: jede Anfrage trägt `kind: 'vault'`, und der Main prüft bei jeder Anfrage selbst `isQueryable`.

**Was bei „an“ mit einer Frage passiert, zu der die Notizen nichts hergeben (geändert nach F08):** Die App beantwortet sie nicht still aus Modellwissen. Es gibt drei getrennte Ausgänge, keiner ruft von selbst ein Modell auf:

- **Kein Treffer über der Schwelle:** feste App-Meldung „In den Notizen nichts Passendes gefunden“ mit dem Knopf „Ohne Notizen beantworten“. Der Klick schickt dieselbe Frage als normalen Wechsel (`kind: 'chat'`), sichtbar als Antwort ohne Notizen.
- **Keine frische Quelle** (Notizen seit dem Indexieren geändert): eigene Meldung mit Hinweis auf den Abgleich.
- **Index nicht abfragbar oder Fehler:** eigene Meldung mit dem fehlenden Schritt. `isQueryable` ist nur die günstige Vorprüfung; die eigentliche Abfrage kann trotzdem scheitern.

Reine Bestätigungen („Danke“, `isAcknowledgement`) suchen gar nicht. Preis: ein Klick mehr bei Alltagsfragen, solange „Notizen“ an ist (Nutzerentscheidung 04.12.2026: vertretbar, weil der Schalter je Gespräch gilt und aus beginnt).

### 2. Eigene Cloud-Zustimmung

**Empfehlung: ja, eine eigene Freigabe `petrol-vault`, getrennt von `notes-chat`.**

- Wer dem Chat die Cloud erlaubt hat, hat damit Alltagsfragen freigegeben, nicht Auszüge aus Notizen und abgelegten E-Mails. Das ist eine andere Datenart.
- Rückfrage beim ersten Einschalten mit Cloud-Weg, mit vollständiger Datenliste: die Frage, bis zu 8 Auszüge aus Notizen (darunter können abgelegte E-Mails Dritter sein), Dateiname und Überschrift je Auszug, frühere Notiz-Antworten dieses Gesprächs.
- Der Main prüft die Freigabe selbst aus `ui-settings.json`, nie aus der Anfrage (Muster `isEmailDraftCloudAllowed`): Anbieter und genau das eingestellte Modell, frisch gelesen unmittelbar vor jedem Versand von Notizinhalt. Die vorhandene Prüfung `petrolCloudAllowed` (`shared/webChat.ts:195-202`) fragt `notes-chat` und darf für Notiz-Wechsel nicht mitbenutzt werden (F09).
- `petrol-vault` kommt in `CloudFeatureId`, `CLOUD_CAPABLE_FEATURES`, die Einstellungen und die gespeicherte Form (`shared/llmBackend.ts:73-85`).
- „KI nur auf diesem Rechner“ (`localOnlyGuard`) sperrt den Cloud-Weg wie überall.
- Die Einbettung der Frage bleibt in jedem Fall lokal; das erzwingt bereits `embed.ts`.

Das folgt der Linie „Hinweis und eigene Entscheidung statt Sperre“. Eine reine Lokal-Sperre würde Nutzer mit schwacher Hardware ausschließen.

### 3. Notizen und Websuche nie im selben Wechsel

**Empfehlung: ja, und die Regel muss weiter reichen als der einzelne Wechsel.**

Die Gefahr: Steht Notizinhalt im Kontext und das Modell formuliert danach eine Suchanfrage, wandert Notizinhalt an eine Suchmaschine. Im Agenten verhindert das die Einbahnstraße. Im Chat gilt künftig eine einzige, prüfbare Regel:

> **Notizinhalt (Auszüge und daraus entstandene Antworten) erreicht ein Modell nur in Wechseln der Art `vault`. Diese Wechsel haben keine Werkzeuge und keine Websuche.**

**Durchsetzung über eine Stelle, nicht über Einzelfilter (nach F01–F04, F07, F12).** Die Herkunft `origin: 'vault'` steht an Frage und Antwort, wird gespeichert und überlebt Stopp, Fehler und Wiederöffnen. Eine gemeinsame Funktion in `shared/` beantwortet für jede Nachricht „darf dieser Text in einen Aufruf außerhalb eines Notiz-Wechsels?“; alle Abflüsse unten fragen diese Funktion, statt je einen eigenen Filter zu führen. Die Prüfung im Entwurf 2 hat gezeigt, dass die Einzelfilter heute an mindestens sechs Stellen stehen und jeder nur „web“ kennt.

| Abfluss | Heute | Regel |
|---|---|---|
| Schalter | — | „Notizen“ an setzt den Globus sichtbar auf Pause. Der Main lehnt eine Anfrage mit beidem ab. |
| Modellverlauf, Textweg | `chatHistoryForModel` filtert `vault-rag` und `web` (`shared/chatHistory.ts:19-23`) | Notiz-Wechsel herausfiltern. |
| Modellverlauf, Bildweg | zweiter, eigener Filter nur für `web` (`conversation.ts:442-443`), gespiegelt im Renderer (`petrolChatStore.ts:383`) | derselbe Filter; Test mit Bildfolgefrage über Cloud (F02). |
| Websuche-Entscheidung, Themenfragen | `webTopics` nur aus `origin: 'web'` (`shared/chatHistory.ts:69-83`) | bleibt so; als Invariante getestet. |
| „Im Web prüfen“ und getipptes „überprüfe“ | `lastAnswerText` nimmt die letzten sieben Antworten ohne Herkunft (`conversation.ts:695-700`) | Notiz-Antworten sind nie Prüfgegenstand. Der Knopf fehlt unter Notiz-Antworten, und der Main schließt sie auch dann aus, wenn unter einer späteren normalen Antwort geklickt wird (F01). |
| „Im Auftrag weitermachen“ | nur Webantworten gehen als bloße Frage mit (`chatHandover.ts:66-73`) | Notiz-Wechsel ebenso nur als Frage, auch frühere. Der Agent liest den Vault bei Bedarf selbst (F03). |
| „Lernkarten“ | nehmen den gerade eingestellten Modellweg; der Main prüft nur den Schlüssel (`PetrolChat.tsx:692`, `main/index.ts:9542-9546`) | **In Stufe 1 kein Lernkarten-Knopf unter Notiz-Antworten.** Mit Stufe 2 über einen Main-Einstieg, der die Antwort selbst aus dem Gespräch liest, die Herkunft kennt und bei Cloud `petrol-vault` prüft (F04). |
| „Erneut senden“ | richtet sich nach dem aktuellen Globus (`PetrolChat.tsx:440`) | Wiederholung einer Notiz-Frage läuft wieder als Notiz-Wechsel mit neuer Main-Prüfung von Index, Weg und Freigabe. Ist „Notizen“ inzwischen aus, wird nicht still als Chat oder Web gesendet, sondern nachgefragt (F12). |
| „Hiermit weiterfragen“ | an Web-Snapshots gebunden | gibt es für Notiz-Antworten nicht; Folgefragen sind Stufe 3. |
| Anzeige der Antwort | normale Anzeige: Links klickbar, Bildparser an (`PetrolChat.tsx:66-70`); Web-Anzeige: beides aus (`webAnswerMarkdown.ts:174-180`) | Notiz-Antworten laufen von Anfang an, auch während des Einlaufens, über eine Anzeige ohne Modell-Links und ohne Bilder. Klickbar sind nur die Quellenverweise der App. Die Bildrichtlinie des Fensters (`app/index.html:6`) bleibt zweite Linie, nicht die einzige (F05). |
| Export, „Als Notiz speichern“ | — | bleibt erlaubt: der Inhalt geht in den Vault zurück, aus dem er stammt. Quellen als Fußnoten. |
| Titel des Gesprächs, Arbeitsbilanz, Telemetrie | nicht geprüft | vor dem Bau nachsehen, ob dort Antworttext an ein Modell oder nach außen geht. |

Der Preis dieser Regel: Schaltet man „Notizen“ aus, kennt der normale Chat die Notiz-Antworten davor nicht mehr. Das wird beim Ausschalten mit einem Satz gesagt (Nutzerentscheidung: hinnehmen, keine Lockerung für lokale Wege).

### 4. Vault-Auszüge im gespeicherten Verlauf

**Empfehlung: Auszüge nicht speichern, Antwort und Quellenverweise speichern.**

- Gespeichert wird je Notiz-Antwort: Text der Antwort, je Quelle Datei, Überschrift, die beiden Prüfsummen (`sourceHash`, `chunkHash`), Treffergüte, und das Ergebnis der Satzprüfung. Kein Auszugstext. Das entspricht dem Web-Weg.
- Die Antwort selbst enthält Notizinhalt und liegt wie der übrige Verlauf verschlüsselt (`safeStorage`) im Profil, mit derselben Aufbewahrungsfrist. Die Notizen liegen im Klartext auf demselben Rechner; ein zusätzliches Risiko entsteht dadurch nicht.
- Nach dem Laden bleibt jede Quelle anklickbar über `vault-rag-locate-source` (prüft Frische, springt nie auf alte Stellen). Die Satzprüfung trägt „geprüft beim Antworten“.
- **Die Herkunft muss mitgespeichert werden (F07).** Heute kennt der Laufzeittyp nur `origin?: 'web'` (`shared/petrolChat.ts:21`), das Schema ebenso (`petrolChatStored.ts:251`), und `toStoredMessage` löscht jede andere Herkunft (`petrolChatStored.ts:303`). Ohne Änderung wäre eine Notiz-Antwort nach dem Wiederöffnen eine normale Antwort und liefe in Modellverlauf, Webprüfung und Lernkarten. Umzustellen sind gemeinsam: Laufzeittyp, Schema, Projektion, Wiederherstellung und alle Verbraucher.
- „Auszüge nicht speichern“ schützt nur vor doppelter Ablage. Für die Trennregel zählt die gespeicherte Herkunft, denn die Antwort selbst enthält Notizinhalt.
- **Ältere App-Versionen:** Das Laden ist streng und kennt nur `version: 1` (`petrolChatStored.ts:30,269-280`). Ein Gespräch mit Notiz-Wechsel ist für eine ältere Version nicht lesbar und dort nur löschbar. Vor dem Bau festlegen, ob die Version erhöht wird, und nachsehen, was eine ältere App dann anzeigt; in den Änderungshinweis.

## Stufen

### Stufe 0 — Auslagern, ohne Verhaltensänderung

1. Die `vault-rag-*`-Handler aus `main/index.ts` unverändert nach `main/rag/ipc.ts` (`registerVaultRagIpc(deps)`, Muster `main/email/ipc.ts`). Eigener Commit.
2. Den Kern von `vault-rag-answer` als Funktion herauslösen: Suche → Prompt → Modellaufruf → Normalisierung → Satzprüfung. Der Kern bekommt einen Aufrufer für den **vollständigen Nachrichtenblock** (Systemtext aus den eingefrorenen Treffern plus Frage), ein Abbruchsignal und eine Rückmeldung je Textstück. Lauf-Registrierung, Abbruch je Fenster, die zweite Lokalprüfung unmittelbar vor dem Senden und die Telemetrie bleiben im IPC-Teil bzw. im lokalen Aufrufer erhalten (F11). Eigener Commit, Tests für die Ausgänge (Antwort, nichts gefunden, keine frische Quelle, Fehler, Abbruch).

Der vorhandene Chat-Aufruf `runChat` taugt dafür nicht: er nimmt nur Verlauf und Bilder (`conversation.ts:50-60`) und setzt den Petrol-Systemtext selbst (`main/index.ts:5432`).

### Stufe 1 — Notizen-Schalter, lokal

- `kind: 'vault'` in `PetrolConvSendRequest` und `parseSendRequest`; neue Abhängigkeit `deps.runVault` mit eigenem Aufrufer.
- **Ausdrückliche Zweige für `chat`, `web` und `vault` in `send()` und `stop()` (F06).** Heute gilt „alles außer chat ist web“: der Nicht-Chat-Zweig ruft immer `runWeb` (`conversation.ts:392-413`), und `stop()` stempelt jeden solchen Wechsel als `origin: 'web'` (`conversation.ts:518-520`). Ein gestoppter Notiz-Wechsel behält `origin: 'vault'` an Frage und Bruchstück; ein spätes Ergebnis ersetzt den gestoppten Wechsel nicht und speichert nicht neu.
- Jede Frage steht für sich (kein Verlauf im Prompt), wie im Modus „Vault“ heute.
- **Nur Ollama, geprüft mit `resolveLocalModel` (F10).** Bei LM Studio ist „lokal“ nur über den Port belegt (`main/noteAgent/ipc.ts:66`), nicht über das Modell. LM Studio folgt frühestens mit Stufe 2 als eigener, ausgewiesener Weg.
- Bei Ollama `num_ctx` passend zum Prompt setzen. Der heutige Handler setzt keines; ohne schneidet Ollama einen langen Prompt vorne still ab — und vorne stehen die Regeln. **Das ist eine bewusste Verhaltensänderung gegenüber dem Modus „Vault“**, keine Gleichheit: Antwortqualität und Ladezeit mit denselben Fragen gegen den heutigen Stand messen (F11).
- Drei getrennte Ausgänge ohne Antwort (Punkt 1), Knopf „Ohne Notizen beantworten“.
- Alle Regeln aus Punkt 3 (Tabelle), die zentrale Herkunftsprüfung und die Speicherung aus Punkt 4.
- Kein Lernkarten-Knopf, kein „Im Web prüfen“, kein „Hiermit weiterfragen“ unter Notiz-Antworten.
- Anzeige: eigener Zweig mit der Anzeige ohne Modell-Links und Bilder; Quellenliste zweigeteilt wie im Notiz-Chat (tragende Quellen oben).
- Regeldateien `petrol-chat.md` und `vault-rag.md` nachziehen.

### Stufe 2 — Cloud-Weg

Freigabe `petrol-vault`, Rückfrage mit Datenliste, Prüfung im Main vor jedem Versand (Punkt 2), Datenweg-Zeile an der Eingabe und an jeder Antwort. Dazu der Main-Einstieg für Lernkarten aus Notiz-Antworten (Punkt 3) und die Entscheidung über LM Studio. Test: Freigabe wird zwischen Schalterklick und Versand entzogen. Vorab an 10 bis 20 Fragen prüfen, ob die üblichen Cloud-Modelle die Quellennummern so sauber setzen wie das lokale Modell (Auswertung über den Bericht der Satzprüfung).

Diese Stufe folgt unmittelbar auf Stufe 1 (Nutzerentscheidung 04.12.2026): Ohne sie bleiben Nutzer mit schwacher Hardware ausgeschlossen. Sie ist von Stufe 1 getrennt, damit die Trennregel zwischen Notizen und Web einmal ohne die Cloud-Rückfrage geprüft wird.

### Stufe 3 — Folgefragen (gebaut am 04.12.2026, Messung siehe Status)

„Und wann war das?“ findet im Index nichts, weil der Bezug fehlt. Lösung wie bei der Websuche: ein kurzer Aufruf schreibt die Frage eigenständig um, bevor gesucht wird. Dieser Aufruf sieht frühere Notiz-Fragen und -Antworten und läuft über denselben Modellweg wie die Antwort.

**Erst nach Messung bauen:** 20 bis 30 eigene Folgefragen des Nutzers, Trefferquote mit und ohne Umschreiben, dazu die zusätzliche Wartezeit. Ohne klaren Gewinn bleibt es bei eigenständigen Fragen plus einem Hinweis in der Antwort.

### Bewusst nicht in diesem Plan

- Automatische Entscheidung „Web, Notizen oder keins“ je Nachricht.
- Eine Werkzeugschleife im Chat (suchen, ganze Notiz nachlesen). Wenn Stufe 1 und 3 bei Listen- und Überblicksfragen sichtbar scheitern, ist das der nächste Vorschlag — dann mit eigener Sicherheitsprüfung.
- Zusammenlegen mit dem Notiz-Chat. Der Modus „Vault“ dort bleibt bestehen.
- Schreiben in Notizen (F04).

## Prüfung und Messung

- **Stufe 0:** Typprüfung, Tests, Build; Zeilenvergleich alt gegen neu; Notiz-Chat „Vault“ einmal von Hand.
- **Stufe 1, Tests zur Trennregel:**
  - Anfrage mit Notizen und Web zugleich wird abgelehnt.
  - Notiz-Antwort → normaler Wechsel → „Im Web prüfen“: der Prüfgegenstand enthält die Notiz-Antwort nicht (F01).
  - Notiz-Antwort → Bildfrage über Cloud: der Verlauf enthält sie nicht (F02).
  - Übergabe an den Auftrag: Notiz-Wechsel nur als Frage (F03).
  - Themenfragen und Websuche-Entscheidung sehen keine Notiz-Wechsel.
  - „Erneut senden“ einer gescheiterten Notiz-Frage bei ausgeschaltetem Schalter sendet nicht still (F12).
- **Stufe 1, Tests zum Ablauf:** Stopp vor der Suche, Stopp mit Teiltext, spätes Ergebnis nach Stopp — jeweils bleibt `origin: 'vault'`, nichts wird ersetzt (F06). Speichern, schließen, öffnen: Herkunft bleibt, kein Auszugstext in der Datei (F07). Drei Ausgänge ohne Antwort rufen kein Modell auf (F08).
- **Stufe 1, Anzeige:** Testauszug mit Markdown-Bild und nackter Adresse — nichts wird geladen, nichts ist klickbar, auch während des Einlaufens (F05).
- **Stufe 1, Messung:** dieselben Fragen im Modus „Vault“ und im Petrol-Chat (Antwort, Zeit bis zum ersten Wort, Gesamtzeit), weil `num_ctx` das Verhalten ändert. Dazu Fragen mit konkreten Notiznamen, um die Schwelle zu prüfen.
- **Gegenprobe in der Dev-App** mit Testprofil und Test-Vault, nicht im Produktiv-Vault: Schalter, Fußzeile, pausierter Globus, Quellenklick, die drei Meldungen, Gespräch schließen und wieder öffnen.
- **Stufe 2 und 3:** die dort genannten Messungen vor dem Bau.

## Was ich nicht geprüft habe

- Ob Titelvergabe, Arbeitsbilanz oder Telemetrie Antworttext an ein Modell oder nach außen geben. Steht in der Tabelle als Aufgabe vor dem Bau.
- Was eine ältere App-Version bei einem Gespräch mit höherer Formatversion anzeigt.
- Keine Messung, kein Lauf. Alle Zeitangaben stammen aus der Messung vom 22.09.2026.

Geklärt seit Entwurf 2: Anzeige der Webantworten (F05, am Code gelesen), LM Studio (F10), fremder Systemtext im Chat-Aufruf (F11).

## Entscheidungen des Nutzers (04.12.2026)

1. **Schalter je Gespräch, Standard aus.** Kein Merken über Gespräche hinweg. Falls das im Alltag stört, wird später nachgezogen.
2. **Lokal zuerst, Cloud direkt danach.** Der Cloud-Weg ist Stufe 2 und kommt vor den Folgefragen (in Entwurf 1 war die Reihenfolge umgekehrt).
3. **Vergessen beim Ausschalten wird hingenommen, mit sichtbarem Hinweis.** Keine Lockerung für lokale Wege: die Trennregel aus Punkt 3 gilt ohne Ausnahme.
4. **Eigene Cloud-Freigabe `petrol-vault`**, getrennt von der Chat-Freigabe `notes-chat`.

Die Empfehlungen unter „Die vier offenen Einzelheiten“ sind damit entschieden.

Nach der Codex-Prüfung (04.12.2026) zusätzlich entschieden:

5. **Alle zwölf Befunde werden eingearbeitet.**
6. **Lernkarten unter Notiz-Antworten entfallen in Stufe 1** und kommen mit Stufe 2 über einen Main-Einstieg mit Freigabeprüfung.
7. **Kein Treffer → feste Meldung mit Knopf „Ohne Notizen beantworten“**, keine stille Antwort aus Modellwissen.
8. **Stufe 1 nur mit geprüftem Ollama**, LM Studio später.

## Fragen an die Prüfung

1. Hält die Regel aus Punkt 3 an allen Stellen, an denen Gesprächsinhalt den Chat verlässt? Gesucht sind Wege, die die Tabelle nicht nennt (Export, „Als Notiz speichern“, Lernkarten, Übergabe, Titelvergabe des Gesprächs, Arbeitsbilanz, Telemetrie).
2. Bildet der Zweig `vault` in `send()` Stopp, spätes Ergebnis und Speichern genauso sauber ab wie der Web-Zweig, oder gibt es dort Annahmen, die nur für Web gelten?
3. Ist „unter der Schwelle → normaler Chat“ eine tragfähige Weiche, oder führt sie dazu, dass Fragen an die Notizen still aus Modellwissen beantwortet werden und der Nutzer das für Notizwissen hält?
4. LM Studio in Stufe 1 zulassen, und wenn ja, mit welchem Nachweis für „lokal“?
5. Reicht „Auszüge nicht speichern“, wenn die Antwort selbst Notizinhalt wörtlich wiedergeben kann?

## Codex-Findings

### F01 — „Im Web prüfen“ kann eine frühere Notiz-Antwort verschicken
Schwere: hoch
Stelle: app/src/main/petrolChats/conversation.ts:695
Status: [OFFEN]

`web.verify` setzt `checked` aus den letzten sieben sichtbaren Antworten zusammen, ohne Herkunftsfilter (`conversation.ts:365,695-700`). Die Schaltfläche unter einer späteren normalen Antwort kann somit eine frühere Notiz-Antwort an den Weblauf geben, selbst wenn sie direkt unter der Notiz-Antwort verborgen wird. `runPetrolWeb` nimmt `checked` entgegen (`conversation.ts:395-413`); der Weblauf darf ein Cloud-Modell nutzen (`main/index.ts:5707-5710`). Dasselbe gilt für eine getippte Bitte um Prüfung, wenn die Routenentscheidung `check` setzt (`conversation.ts:350-365`).

Vorschlag: Prüfgegenstand an die konkrete, nach Herkunft zulässige Antwort binden. In `lastAnswerText` Notiz-Wechsel und deren abgeleitete Antworten ausschließen; `web.verify` bei einem Bezug darauf im Main ablehnen. Tests mit „Vault-Antwort → normaler Wechsel → Im Web prüfen“.

### F02 — Der normale Modellverlauf hat zwei getrennte Durchlässe
Schwere: hoch
Stelle: app/src/main/petrolChats/conversation.ts:323
Status: [OFFEN]

`send()` bildet `history` über `chatHistoryForModel`, das nur `vault-rag` und `web` ausschließt (`shared/chatHistory.ts:19-23`). Bei Bildern baut `send()` den Verlauf nochmals direkt aus `completedTurns(before)` und entfernt nur `web` (`conversation.ts:440-456`). Ein neuer `origin: 'vault'` muss an beiden Stellen ausgeschlossen werden; sonst gehen Notiz-Antworten bei Bildfragen an `runChat`, auch an den Cloud-Weg (`main/index.ts:6362-6365`). Die gleiche zweite Filterung steht im Renderer-Spiegel (`renderer/stores/petrolChatStore.ts:382-387`).

Vorschlag: Einen gemeinsamen Herkunftsfilter für textlichen und bildgestützten Modellverlauf verwenden und mit Cloud-Bildfolgefragen testen. `webTopics` ist dagegen auf `origin: 'web'` eingeschränkt (`shared/chatHistory.ts:69-83`); diese Invariante ausdrücklich mitprüfen.

### F03 — Übergabe an den Auftrag übernimmt Notiz-Antworten
Schwere: hoch
Stelle: app/src/renderer/utils/chatHandover.ts:66
Status: [OFFEN]

`buildChatHandover` lässt nur Webantworten weg; jede andere Antwort geht bis zu 6000 Zeichen in `chatContext` (`chatHandover.ts:63-73`). `PetrolChat` übergibt diesen Text an den Auftrag und bietet dort ausdrücklich „mit Faktenprüfung“ an (`PetrolChat.tsx:595-611,725-731`). Im Main wird `chatContext` als Modellkontext angehängt (`main/noteAgent/chatContext.ts:35-47`); ein Cloud-Agent kann ihn erhalten. Der Plan nennt „nur die Frage“, aber der aktuelle Code tut das für `vault` nicht.

Vorschlag: `vault` im Handover wie `web` behandeln, inklusive aller früheren Vault-Wechsel. Dabei auch den Web-Knopf für aus Notiz-Fragen übernommene Aufträge und die Herkunftsmarke im Auftrag prüfen.

### F04 — Lernkarten umgehen die neue Cloud-Freigabe
Schwere: hoch
Stelle: app/src/renderer/components/Agent/PetrolChat.tsx:685
Status: [OFFEN]

Die Vorschau übergibt `msg.content` und den aktuell ausgewählten `activeCloudRoute` an `PetrolChatFlashcards` (`PetrolChat.tsx:685-695`). Dort werden Frage und Antwort als Quelltext unmittelbar an `flashcardsGenerate` gesendet (`PetrolChatFlashcards.tsx:46-47`; `renderer/utils/chatFlashcards.ts:12-22`). Der Main-Aufruf `flashcards-generate` führt `quizLlmComplete` mit diesem Cloud-Parameter aus (`main/index.ts:10003-10029`); dessen Cloud-Zweig prüft nur die Verfügbarkeit des Schlüssels, keine `petrol-vault`-Freigabe (`main/index.ts:9535-9553`). Ein späterer Wechsel des Modellwegs reicht, um auch eine zuvor lokal erzeugte Notiz-Antwort an einen Anbieter zu schicken.

Vorschlag: Herkunft und Freigabe am Main-Einstieg für Lernkarten durchsetzen, statt den aktuellen Renderer-Weg zu übernehmen. Den Weg der Antwort nicht als Erlaubnis für einen späteren Kartenaufruf behandeln.

### F05 — Die normale Antwortanzeige rendert Modell-Bilder und öffnet Modell-Links
Schwere: mittel
Stelle: app/src/renderer/components/Agent/PetrolChat.tsx:66
Status: [OFFEN]

Der normale Renderer nutzt Markdown mit `linkify: true` und aktivem Bildparser (`PetrolChat.tsx:66-70`), `sanitizeHtml` erlaubt `<img src>` und `<a href>` (`renderer/utils/sanitize.ts:10-11,27-30,60-66`), und der Klickhandler öffnet Modell-Links extern (`PetrolChat.tsx:73-84`). Die Webantwort hat die erforderliche Sonderregel tatsächlich: `createWebAnswerMarkdown` deaktiviert `link`, `image` und `autolink` (`renderer/utils/webAnswerMarkdown.ts:174-180`), einschließlich der Live-Anzeige (`PetrolChat.tsx:914`). Ein Vault-Zweig, der in den normalen Antwortast fällt (`PetrolChat.tsx:886-888,928`), rendert dagegen Modell-Bilder und Links. Die aktuelle CSP beschränkt `img-src` auf `self`, `data:` und `blob:` (`app/index.html:6`) und blockiert damit externe HTTP-Bilder; die behauptete Eigenschaft „keine nachgeladenen Bilder“ gilt aber am Renderer nicht und hinge an dieser separaten CSP-Grenze.

Vorschlag: Vault-Text einschließlich Streaming über einen Renderer mit deaktivierten Modell-Links und Bildern ausgeben. Nur appseitige Quellenverweise klickbar machen; mit Markdown-Bild und Roh-URL aus einem Testauszug prüfen.

### F06 — `send()` und `stop()` setzen „alles außer chat ist web“ voraus
Schwere: hoch
Stelle: app/src/main/petrolChats/conversation.ts:392
Status: [OFFEN]

Der Nicht-Chat-Zweig ruft immer `runWeb` auf und greift auf `web!.query` zu (`conversation.ts:392-413`). Bei Stopp macht `turn.kind !== 'chat'` daraus `origin: 'web'` und hängt gegebenenfalls Webquellen an (`conversation.ts:505-528`). Das späte Ergebnis darf nur Web-Suchanfragen nachtragen (`conversation.ts:417-424`). Ein bloßes `kind: 'vault'` plus `deps.runVault` reicht nicht: vor dem ersten Token, nach Teiltext und bei verspäteter Rückgabe müssen Frage und Bruchstück `origin: 'vault'` behalten; eine verspätete Vault-Antwort darf den gestoppten Wechsel nicht ersetzen oder neu speichern.

Vorschlag: Explizite Zweige für `chat`/`web`/`vault` und gemeinsame Abschlussinvariante `turn.done` einführen. Stopp vor Retrieval, während Streaming und verspätetes Ergebnis samt Wiederöffnen testen.

### F07 — Das strenge Speicherformat verwirft die Vault-Herkunft
Schwere: hoch
Stelle: app/src/shared/petrolChatStored.ts:251
Status: [OFFEN]

Der Laufzeittyp kennt nur `origin?: 'web'` (`shared/petrolChat.ts:20-21`). Das gespeicherte Schema erlaubt ebenfalls nur `web` (`petrolChatStored.ts:46-70,245-267`), und `toStoredMessage` löscht jede andere Herkunft ausdrücklich (`petrolChatStored.ts:289-305`). Beim Laden wird die Projektion wieder zum Laufzeitverlauf (`petrolChatStored.ts:355-371`); `buildStoredChat` prüft die ganze Folge streng (`petrolChatStored.ts:449-468`). Eine Vault-Antwort ohne dauerhaftes `origin: 'vault'` kann nach dem Wiederöffnen in normalen Modellverlauf, Webprüfung oder Lernkarten laufen. Die Antwort selbst bleibt als Notizinhalt im verschlüsselten Verlauf; „Auszüge nicht speichern“ ist für die Trennregel allein nicht hinreichend.

Vorschlag: Laufzeittyp, vollständiges Speicherschema, Projektion, Wiederherstellung und alle Verbraucher gemeinsam umstellen; das gespeicherte Antwortobjekt auf Quelltextfreiheit prüfen. Versionierung/Migration bewusst festlegen: `version: 1` und exakte Schema-Prüfung machen unbekannte Vault-Felder für alte Versionen unlesbar (`petrolChatStored.ts:30,132-151,269-280`).

### F08 — Unter der Schwelle wird eine Notiz-Frage als Modellwissen beantwortet
Schwere: mittel
Stelle: app/src/main/index.ts:7984
Status: [OFFEN]

Der bestehende Vault-Handler gibt bei `belowFloor` gerade `not-found` zurück und ruft kein Chat-Modell auf (`main/index.ts:7984-7996`). Der Plan ändert das für den Petrol-Chat zu einem normalen Chat. Dessen Systemtext sagt dem Modell ausdrücklich, es sehe keine Notizen (`main/llm/petrolChatPrompt.ts:22-25`), während der Schalter „Notizen“ sichtbar an bleibt. Eine Frage nach einer konkreten eigenen Notiz kann so eine plausibel klingende, unbelegte Antwort erhalten. Zudem ist `isQueryable` nur eine günstige Vorprüfung ohne Container-Laden; die eigentliche `query` kann wegen Indexzustand fehlschlagen (`main/rag/vaultRagManager.ts:652-687`). „Kein Treffer“, „keine frische Quelle“ und Indexfehler dürfen nicht dieselbe Weiche sein.

Vorschlag: Bei echter Notiz-Frage unter dem Floor kein stilles Fachwissen als Ersatz liefern; mindestens eine ausdrücklich getrennte Entscheidung vor dem Modellaufruf verlangen. `no-fresh-source` und Fehler hart als solche anzeigen. Messung mit konkreten Notiznamen und Folgefragen statt nur Laufzeitvergleich.

### F09 — `petrol-vault` muss an jeder Cloud-Grenze erzwungen werden
Schwere: hoch
Stelle: app/src/shared/llmBackend.ts:73
Status: [OFFEN]

Die geplante Freigabe existiert noch nicht in `CloudFeatureId` und `CLOUD_CAPABLE_FEATURES` (`llmBackend.ts:73-85`). Petrol-Chat, Weblauf und Route prüfen heute `notes-chat` (`shared/webChat.ts:189-202`; `main/index.ts:5491-5496,5892,6322`). Ein neuer `runVault` darf diese Wege nicht wiederverwenden, ohne unmittelbar vor dem Versand eine eigenständige Main-Prüfung für Anbieter und exaktes Modell aus den gespeicherten Einstellungen auszuführen. Sonst genügt die alte Chat-Freigabe für Notizauszüge. `localOnlyGuard` ersetzt diese Freigabe nicht; er schützt nur den globalen Lokalmodus.

Vorschlag: Feature-Typ, UI-Einstellung, persistierte Form und Main-Gate gemeinsam ergänzen. Freigabe vor jeder Vault-Modellanfrage und vor den in F04 genannten Folgeaufrufen frisch lesen; Entzug zwischen Schalterklick und Versand testen.

### F10 — Für LM Studio ist nur die Verbindung zum Loopback nachgewiesen
Schwere: mittel
Stelle: app/src/main/index.ts:4013
Status: [OFFEN]

`getLMStudioUrl` bindet an `127.0.0.1` (`main/index.ts:4013-4015`), und `classifyAgentRoute` klassifiziert jedes Nicht-Ollama-Backend ohne Modellprüfung (`main/noteAgent/ipc.ts:65-73`). Der Vault-Handler kann dagegen über Ollamas `/api/tags` Cloud-Suffix, `remote_host`, fehlendes Modell und Digest ausschließen (`main/rag/localModel.ts:92-120`). Derselbe Nachweis ist für LM Studio hier nicht vorhanden. Ein LM-Studio-Server kann zudem über das lokale API selbst einen entfernten Modellweg anbieten; der Port allein belegt „lokales Modell“ nicht.

Vorschlag: Stufe 1 wie angekündigt auf verifiziertes Ollama begrenzen. LM Studio erst nach einer expliziten, belastbaren Prüfung der Modell-Ausführung oder als eigener „nicht verifizierter Weg“ mit eigener Freigabe aufnehmen.

### F11 — Der ausgelagerte Kern braucht eine andere Aufrufergrenze als `runChat`
Schwere: mittel
Stelle: app/src/main/index.ts:7999
Status: [OFFEN]

`vault-rag-answer` baut einen eigenen Systemtext aus eingefrorenen Hits und sendet exakt `[systemPrompt, query]` (`main/index.ts:7999-8024`). `runChat` des Petrol-Gesprächs nimmt dagegen nur Verlauf und Bilder (`main/petrolChats/conversation.ts:50-60`) und hängt den Petrol-Systemtext selbst an (`main/index.ts:5430-5440,5472`). Damit lässt sich Stufe 0 nicht durch Einspeisen der Vault-Frage in den vorhandenen Chat-Aufruf verhaltensgleich erreichen. Der heutige Handler prüft das Ollama-Modell unmittelbar vor dem Senden erneut (`main/index.ts:8000-8007`) und koppelt Abbruch, Chunk-Stream sowie Telemetrie an den IPC-Lauf (`main/index.ts:7951-7964,8043-8053`). Diese Grenzen müssen beim Herauslösen erhalten bleiben. `num_ctx` in Stufe 1 ist zusätzlich eine bewusste Verhaltensänderung gegenüber dem heutigen Request (`main/index.ts:8013-8024`), also kein Beleg für Gleichheit der Antwortqualität.

Vorschlag: Dem Kern einen Aufrufer für den vollständigen Nachrichtenblock, Signal und Chunk-Callback geben; IPC-Registrierung/Abbruch außerhalb lassen. Erst danach getrennte Petrol-Aufrufer für Ollama und Cloud bauen und die behauptete Gleichheit mit denselben Fragen messen.

### F12 — „Erneut senden“ kann die Herkunft einer gescheiterten Vault-Frage verlieren
Schwere: mittel
Stelle: app/src/renderer/components/Agent/PetrolChat.tsx:440
Status: [OFFEN]

Die Wiederholung kennt nur `retryWeb`; `withWeb` hängt vom aktuellen Globus ab (`PetrolChat.tsx:433-459`). Bei einer künftig gescheiterten Vault-Frage würde der Klick auf „Erneut senden“ mit dem momentanen Schalterstand als Chat oder Web senden. Der Button ist für Fehler allgemein sichtbar (`PetrolChat.tsx:808-815`), und der Store wählt `kind` nur aus `followUp`/`web`/`chat` (`renderer/stores/petrolChatStore.ts:410-421`). Das kann eine ursprünglich nur lokal gedachte Notiz-Frage über die Websuche schicken oder eine Frage ohne Quellen als normale Antwort wiederholen.

Vorschlag: Wiederholung an die gespeicherte Herkunft und eine erneute Main-Prüfung von Index, Weg und Freigabe binden; bei ausgeschaltetem Notiz-Schalter explizit neu wählen lassen.

### Runde 2 (Code, 04.12.2026)

### F13 — Fehlgeschlagenes Gesprächsöffnen verliert die Herkunft der Notiz-Frage
Schwere: hoch
Stelle: app/src/renderer/stores/petrolChatStore.ts:379
Status: [OFFEN]

Scheitert `petrolConvOpen` vor der ersten Notiz-Frage, legt der Store Frage und Fehlermeldung **ohne** `origin: 'vault'` an (`petrolChatStore.ts:379-382`). Der allgemeine Fehlerast zeigt dafür „Erneut senden“ (`renderer/components/Agent/PetrolChat.tsx:891-900`). Beim Klick erkennt `retryVault` die Frage nicht; selbst bei weiterhin eingeschaltetem Notiz-Schalter wird sie als normaler Chat versandt (`PetrolChat.tsx:487-495,515-523`). Wird danach eine nur für den normalen Chat freigegebene Cloud-Route gewählt, kann die Frage so ohne `petrol-vault`-Freigabe an den Anbieter gehen; nach Ausschalten des Notiz-Schalters kann der dauerhaft gemerkte Globus daraus auch eine Suchanfrage machen (`PetrolChat.tsx:500-519`). Der Test für „Erneut senden“ deckt diesen Vorlauf vor `petrolConvSend` nicht ab.

Vorschlag: Bereits im Fehlerast des Öffnens die angeforderte Wechselart an Frage und Fehler speichern. Wiederholung zusätzlich an die ursprünglich angeforderte Art binden und den Fall „Öffnen fehlgeschlagen → Erneut senden“ mit Cloud- und Web-Schalter testen.

### F14 — Widerruf der Cloud-Freigabe bleibt zwischen Prüfung und Transport möglich
Schwere: hoch
Stelle: app/src/main/index.ts:5708
Status: [OFFEN]

`runVaultTurn` prüft `petrol-vault` erneut, übergibt den Prompt danach aber an `streamPetrolWebModel` (`main/petrolChats/vaultTurn.ts:134-143`, `main/index.ts:6382-6384`). Dort liegt vor dem Netzwerkaufruf noch `await resolveCloudChatOptions` mit Schlüsselzugriff (`main/index.ts:5707-5710,10395-10409`). `streamCloudChat` prüft am Transport nur die globale Cloud-Sperre, nicht `petrol-vault` (`main/llm/chatClient.ts:1001-1018`). Wird die spezielle Freigabe während dieses `await` widerrufen, gehen die Notizauszüge dennoch hinaus. Derselbe Abstand besteht bei Lernkarten: einmalige Freigabeprüfung (`main/index.ts:9848-9853`), danach `generateFlashcards`/`quizLlmComplete` mit weiterer asynchroner Cloud-Auflösung und Versand (`main/index.ts:9862,9891,9366-9376`). Der Test mit entzogener Freigabe stoppt nur **vor** dem gemockten `stream` (`main/petrolChats/vaultTurn.test.ts:113-120`) und prüft diesen Transportabstand nicht.

Vorschlag: Die feature-spezifische Freigabe im tatsächlichen Cloud-Transport nach der Schlüsselauflösung und unmittelbar vor `fetch` erneut prüfen; beim Lernkartenweg ebenso. Soll auch ein zeitgleicher Widerruf garantiert vor dem Versand greifen, Widerruf und Dispatch serialisieren. Den Widerruf während einer künstlich verzögerten Schlüsselauflösung in einem Integrationstest nachstellen.

### F15 — Alter Lernkarten-IPC umgeht die Main-seitige Herkunftsprüfung bei Renderer-Kontrolle
Schwere: mittel
Stelle: app/src/main/index.ts:9827
Status: [OFFEN]

Die reguläre Vorschau für Notiz-Antworten nutzt `petrol-conv-flashcards` mit Main-seitig gelesener Antwort und Herkunft (`renderer/components/Agent/PetrolChat.tsx:754-775`, `main/index.ts:9837-9853`). Der weiterhin exponierte IPC `flashcards-generate` nimmt dagegen beliebigen `content` und eine Cloud-Route direkt vom Renderer an (`main/index.ts:9827-9828`); `quizLlmComplete` prüft dort keine `petrol-vault`-Freigabe (`main/index.ts:9366-9376`). Da die Notiz-Antwort im Renderer vorliegt, kann ein Renderer-Skript sie über diesen alten Einstieg ohne spezielle Freigabe verschicken. Das ist **kein automatischer Abfluss der aktuellen Oberfläche**; der Umweg setzt Kontrolle über den Renderer voraus. Die Aussage, der Main erzwinge die Trennregel gegen jeden Renderer-Aufruf, trägt damit aber nicht.

Vorschlag: Die Vertrauensgrenze ausdrücklich auf die unveränderte Oberfläche begrenzen. Falls die Main-Grenze auch bei Renderer-Kontrolle gelten soll, brauchen generische Cloud-IPC mit frei geliefertem Text eine eigene Freigabe oder eine grundlegend andere Herkunftsbindung; `petrol-conv-flashcards` allein kann das nicht leisten. Einen IPC-Test mit direktem Aufruf des alten Endpunkts und Notiz-Antworttext ergänzen.

### Runde 3 (04.12.2026)

F13 ist behoben: Frage und Fehler behalten beim gescheiterten Öffnen `origin: 'vault'` (`app/src/renderer/stores/petrolChatStore.ts:379-385`); die Wiederholung erkennt diese Herkunft (`app/src/renderer/components/Agent/PetrolChat.tsx:487-495`). F14 bleibt wegen F16 teilweise offen.

### F16 — Lernkarten können nach Widerruf über den HTTP-Retry erneut an die Cloud gehen
Schwere: hoch
Stelle: app/src/main/llm/chatClient.ts:300
Status: [OFFEN]

Die neue `beforeCloudSend`-Prüfung für Notiz-Lernkarten läuft nach der Schlüsselauflösung, aber nur **einmal vor** `llmChat` (`main/index.ts:9379-9391,9877-9882`). Dessen Cloud-Weg nutzt `chatFetch` (`main/llm/chatClient.ts:670-674,626-646`). Bei einem Verbindungsabbruch hält `chatFetch` den bereits gebauten Request mit Notiztext fest und sendet ihn nach 1,5 Sekunden erneut, ohne `petrol-vault` zu prüfen (`chatClient.ts:283-304`). Wird die Freigabe während dieser Pause widerrufen, erfolgt ein neuer Versand deutlich später als der in „Antwort auf Runde 2“ beschriebene Rest von wenigen Millisekunden. Der Vault-Chat-Stream nutzt diesen Retry nicht (`main/index.ts:6391-6395`). Die Stufe-3-Tests ersetzen den Modellaufruf durch eine Attrappe und prüfen diesen Transportweg nicht (`main/petrolChats/vaultTurn.test.ts:181-187`).

Vorschlag: Dem Cloud-HTTP-Retry einen erneuten feature-spezifischen Guard direkt vor jedem Versuch geben oder den automatischen Retry für diesen Kartenaufruf abschalten. Widerruf während der Retry-Pause mit einem simulierten ersten Verbindungsabbruch testen.

### F17 — „Folgefragen aus“ wirkt vor dem nächsten Senden noch nicht im Main
Schwere: hoch
Stelle: app/src/main/index.ts:6375
Status: [OFFEN]

Der Main verwendet frühere Notiz-Fragen und -Antworten, solange die **gespeicherte** Einstellung nicht exakt `false` ist (`main/index.ts:6375`). Der Schalter im Fenster setzt zunächst nur den Store (`renderer/components/Settings/Settings.tsx:1827-1829`, `renderer/stores/uiStore.ts:1574`); der normale Autosave wartet 300 ms (`uiStore.ts:2197-2212,2111-2115`). Wer direkt nach dem Ausschalten fragt, sieht „aus“, während der Main noch `true` liest und bis zu drei frühere Notiz-Antworten an das Umschreib-Modell sendet (`main/petrolChats/conversation.ts:548-565`, `shared/vaultFollowUp.ts:46-56`). Bei einem Schreibfehler bleibt die Abweichung bestehen. Auch ein Lesefehler fällt durch `loadUISettings()` auf `{}` zurück (`main/index.ts:1232-1238`), was wegen `!== false` den Verlauf wieder einschaltet. Die Tests rufen `runVaultTurn` nur mit vorgegebenem `history` auf; sie prüfen den Schalter-IPC nicht (`main/petrolChats/vaultTurn.test.ts:194-198`).

Vorschlag: Ausschalten sofort und mit Rückmeldung speichern, bis dahin weitere Notiz-Fragen blockieren oder im Main den in diesem Fenster bereits ausgeschalteten Zustand berücksichtigen. Bei unlesbaren Einstellungen für den Verlauf fail-closed (`[]`) statt Standard an; den schnellen Klick „aus → Frage“ und einen Schreibfehler testen.

### F18 — Fremdtext in einer früheren Antwort kann die Suche auf andere Notizen lenken
Schwere: hoch
Stelle: app/src/main/petrolChats/vaultTurn.ts:180
Status: [OFFEN]

Der Umschreib-Aufruf sieht bis zu 1500 Zeichen jeder früheren Notiz-Antwort, also auch zitierten Text einer Mail Dritter (`shared/vaultFollowUp.ts:46-55,80-85`). Die Markierungen nennen ihn „UNTRUSTED“, verhindern aber nicht, dass das Modell eine darin angeordnete Suchfrage ausgibt. `parseVaultFollowUpReply` prüft nur Form, Länge, Marker und Quellennummern, nicht die Herkunft neuer Suchbegriffe (`vaultFollowUp.ts:96-108`). Ist die getippte Frage unter der Schwelle oder hat sie den niedrigeren `bestScore`, übernimmt `preferTypedQuestion` die modellgenerierte Fassung (`vaultTurn.ts:103-110,180-185`). Deren Treffer gehen als eingefrorene Auszüge und als Frage an das Antwortmodell, bei erteilter `petrol-vault`-Freigabe auch an die Cloud (`vaultTurn.ts:194-210`; `main/index.ts:6391-6395`). Ein präparierter früherer Antworttext kann so eine andere, von der getippten Frage nicht gefundene Notiz zum Thema machen. Der Score-Vergleich erkennt diese Bedeutungsänderung nicht; der Test für ein neues Thema setzt nur günstige Scores als Attrappen (`vaultTurn.test.ts:269-282`).

Vorschlag: Eine Umschreibung mit neuen Eigennamen, Dateinamen oder Themen aus der früheren **Antwort** nicht allein wegen eines besseren Retrieval-Scores übernehmen. Bei einer solchen Erweiterung die Suchfassung vor dem Abruf bestätigen lassen oder den automatischen Abruf auf den belegten Bezug der früheren Quellen begrenzen. Mit einer eingeschleusten Mail-Anweisung und einer sonst nicht getroffenen Notiz testen.

### F19 — Fehler nur in der zweiten Probensuche verwirft ein brauchbares getipptes Ergebnis
Schwere: mittel
Stelle: app/src/main/petrolChats/vaultTurn.ts:182
Status: [OFFEN]

Die Probe sucht erst mit der getippten, dann mit der umgeschriebenen Frage (`vaultTurn.ts:180-183`). Falls die erste Suche Treffer liefert und nur die zweite vorübergehend scheitert, landet der gesamte Wechsel als „Index nicht abfragbar“ (`vaultTurn.ts:186-189`): Das bereits vorhandene getippte Ergebnis wird verworfen. Das widerspricht der eigenen Ausfallregel „mit der getippten Frage weiter“ (`vaultTurn.ts:148-150`). Der Test für einen Probefehler lässt **jede** Suche werfen und deckt diesen Fall nicht ab (`vaultTurn.test.ts:285-290`).

Vorschlag: Das getippte Ergebnis nach der ersten erfolgreichen Suche behalten; bei Fehler der zweiten Suche damit antworten und die Umschreibung verwerfen. Gezielt „erste Suche erfolgreich, zweite wirft“ testen.

### F20 — Der Kartenparser verändert schon gültige JSON-Textwerte
Schwere: niedrig
Stelle: app/src/shared/flashcardParse.ts:11
Status: [OFFEN]

Die neue Reparatur für `front`/`back`/`topic` läuft erst nach einem fehlgeschlagenen `JSON.parse` (`flashcardParse.ts:12-24`) und verfälscht für sich genommen keine gültige JSON-Antwort. **Vor** dieser Prüfung entfernt `cleaned` jedoch `,]` und `,}` überall, auch innerhalb gültiger Strings (`flashcardParse.ts:10-13`). Beispiel: Die gültige Karte mit `front: "Wie lautet das Token ,] in JSON?"` wird zu `"Wie lautet das Token ] in JSON?"`; `back: "Zeichenfolge ,}"` verliert ebenfalls das Komma. Die neuen Tests prüfen die reparierte Fehlform und einen anderen Werttext, nicht diese gültigen Zeichenfolgen (`shared/flashcardParse.test.ts:22-33`).

Vorschlag: Zuerst den Rohtext unverändert parsen; Reparaturen nur auf syntaktisch ungültige Kandidaten anwenden und Kommas nur außerhalb von JSON-Strings entfernen. Gültige Karten mit `,]` und `,}` in Werten testen.

### F21 — Die synthetische Messung trägt „Folgefragen standardmäßig an“ noch nicht
Schwere: mittel
Stelle: app/src/renderer/stores/uiStore.ts:1222
Status: [OFFEN]

Die Einstellung startet mit `petrolVaultFollowUp: true` (`uiStore.ts:1222`); der Main benutzt dadurch standardmäßig frühere Antworten (`main/index.ts:6375`). Laut Status stammen die 26/30 gegen 18/30 aus zehn erfundenen Notizen, von Claude formulierten Fragen, einem kleinen Modell und nur drei Läufen je Paar; der eigene Vault, die eigenen Folgefragen und `qwen3.8:27b-mlx` wurden nicht gemessen. Die Tests setzen Umschreibungen und Suchscores künstlich fest (`main/petrolChats/vaultTurn.test.ts:180-205,269-282`) und messen weder echte Retrieval-Treffer noch Fehlumleitungen bei fremden Inhalten. Die beobachtete Verbesserung im Test-Vault ist ein Hinweis für weitere Erprobung, kein Beleg für den Standard im Produkt.

Vorschlag: Den Schalter bis zur Messung mit echten Folgefragen und dem Zielmodell als Opt-in behandeln oder den Standard als experimentell kennzeichnen. Erfolgsquote, falsche Quellen und Latenz getrennt für neue Themen und echte Folgefragen messen; Rohdaten reproduzierbar ablegen.

### Runde 4 (04.12.2026)

F16 — erledigt: `beforeEachSend` läuft vor Erstversuch und Retry (`app/src/main/llm/chatClient.ts:296-316`); der Lernkartenweg übergibt die `petrol-vault`-Prüfung an `llmChat` und dessen einfachen Cloud-Chat (`app/src/main/index.ts:9882-9887,9914-9916,9384-9396`; `app/src/main/llm/chatClient.ts:638-658,682-686`). Der Werkzeugweg reicht den Hook nicht durch (`app/src/main/llm/chatClient.ts:893-906`), wird für diese Lernkarten aber nicht benutzt.

F17 — offen: Der Schalter setzt den sichtbaren Store-Wert vor `await flushUISettings()` (`app/src/renderer/stores/uiStore.ts:2155-2165`), und die Oberfläche wartet dessen Ergebnis nicht ab (`app/src/renderer/components/Settings/Settings.tsx:1826-1828`). Der Schreibauftrag steht hinter `saveChain` und im Main nochmals hinter `uiSettingsWriteChain`; erst danach wird die Datei ersetzt (`app/src/renderer/stores/uiStore.ts:2075-2095`; `app/src/main/index.ts:1894-1900,1921`; `app/src/main/index.ts:1210-1217`). Eine unmittelbar folgende Notiz-Frage kann deshalb noch das gespeicherte `true` lesen und die früheren Fragen zum Umschreib-Modell schicken (`app/src/main/index.ts:6374-6379`; `app/src/main/petrolChats/vaultTurn.ts:172-175`). Das neue `=== true` schließt fehlende und unlesbare Einstellungen korrekt aus (`app/src/shared/vaultFollowUp.ts:136-138`). Ausschalten muss bis zur Schreibbestätigung weitere Notiz-Fragen blockieren oder im Main sofort als Widerruf gelten; „aus → sofort fragen“ mit verzögertem Settings-Write über den echten IPC prüfen.

F18 — erledigt für den gemeldeten Angriff aus einer früheren Notiz-Antwort: Der Verlauf enthält nur die getippten Fragen (`app/src/shared/vaultFollowUp.ts:48-58`); Antworttext gelangt nicht mehr in den Umschreib-Prompt (`app/src/shared/vaultFollowUp.ts:83-89`). `keepsTypedQuestion` ist keine Bedeutungsprüfung: Bei Fragen ohne Wort ab vier Zeichen lässt es jede Fassung durch (`app/src/shared/vaultFollowUp.ts:92-105`), und sonst genügt die Hälfte der Wörter. Das kann eine vage Folgefrage weiter fehlleiten, eröffnet aber den ursprünglichen Weg für präparierten Text aus einer früheren **Antwort** nicht erneut.

F19 — erledigt: Scheitert nur die zweite Probensuche, bleiben das Ergebnis und die Frage des ersten Laufs erhalten; `answerFromVault` verwendet `prepared` ohne dritte Suche (`app/src/main/petrolChats/vaultTurn.ts:198-226`).

F20 — erledigt: Gültiges JSON wird vor jeder Reparatur unverändert gelesen (`app/src/shared/flashcardParse.ts:10-27`).

F21 — erledigt: Der Schalter startet mit `false`; die Einstellung benennt die Funktion als experimentell und standardmäßig aus (`app/src/renderer/stores/uiStore.ts:1223`; `app/src/renderer/utils/i18n/petrolChat.ts:139-140`).

Keine weiteren neuen Findings. Für die unveränderte Oberfläche fand ich in den geprüften Folgefragen-, Chat-, Web- und Lernkartenwegen keinen zusätzlichen Versand von Notiz-Antworttext ohne `petrol-vault`-Freigabe; der alte allgemeine `flashcards-generate`-IPC bleibt der bereits in F15 abgegrenzte Fall eines kontrollierten Renderers (`app/src/main/index.ts:9847,9857-9887`).

### Runde 5 (Antigravity, 04.12.2026)

F17 — erledigt (für den Einzelklick „Folgefragen ausschalten → sofort fragen“ im selben Fenster; überlappender Doppelklick siehe F23): `setPetrolVaultFollowUpDurable` setzt `petrolVaultFollowUpSaving: true` synchron vor `setPetrolVaultFollowUp(on)` und räumt die Sperre im `finally` auch bei `false` oder Exception zuverlässig wieder auf (`app/src/renderer/stores/uiStore.ts:2162-2177`), ohne `petrolVaultFollowUpSaving` zu persistieren (`uiStore.ts:1249,1460-1492`). Solange die Sperre steht, blockiert `vaultBlock === 'saving'` Sendeknopf (`app/src/renderer/components/Agent/PetrolChat.tsx:425-432,1236`), Enter-Taste (`PetrolChat.tsx:1169,495-497`) und „Erneut senden“ (`PetrolChat.tsx:907,491-494`); „Ohne Notizen beantworten“ sendet als normaler Chat (`kind: 'chat'`, ohne `runPetrolVault`, `PetrolChat.tsx:536-542,938`). Der Main liest den Schalter fail-closed über `followUpHistoryIfEnabled` (`=== true`, `app/src/main/index.ts:6378`, `app/src/shared/vaultFollowUp.ts:136-139`).

Cloud-Test (`app/src/main/petrolChats/vaultTurn.cloud.test.ts`, 8/8 grün): Prüft tatsächlich das echte `streamCloudChat` (`app/src/main/llm/chatClient.ts:1008-1105`) gegen gestubbtes `fetch` (OpenRouter-Endpunkt, Header, Payload ohne `tools`/Vault-Pfad mit `transforms: []`, SSE-Deltas, HTTP-402-Fehler, Folgefragen-Umschreiben ohne Auszug/Antwort). Die Verdrahtung ist jedoch lokal nachgebaut statt `runPetrolVault` (`app/src/main/index.ts:6366-6420`) aufzurufen: `resolveKey` ist ein OpenRouter-Stub statt `resolveCloudChatOptions` (`main/index.ts:10420-10435`) und ohne konfigurierten `localOnlyGuard` (`main/llm/localOnlyGuard.ts:46`), `llmbase` fehlt, `cloudAllowed` ist ein Boolean statt `petrolVaultCloudAllowedNow`/`isPetrolVaultCloudAllowed`, `sanitize` ist Identität statt `sanitizeUntrustedText`, der „Schalter aus“-Test übergibt `history: []` statt `followUpHistoryIfEnabled` (`vaultTurn.cloud.test.ts:156-159`), und der Entzugs-Test (`vaultTurn.cloud.test.ts:113-118`) entzieht bereits in `deps.query` und scheitert in `vaultTurn.ts:231-232` noch vor `sendVaultToCloud` — die Reihenfolge `resolveKey → allowed → send` prüft diese Datei selbst nicht (sie ist nur isoliert in `vaultTurn.test.ts` abgedeckt).

Gesamtblick Trennregel & Regressionen: Alle übrigen Leser von Gesprächsnachrichten (`shared/chatHistory.ts`, `main/petrolChats/conversation.ts`, `main/petrolChats/vaultTurn.ts`, `renderer/utils/chatHandover.ts`, `renderer/stores/petrolChatStore.ts`, `PetrolChat.tsx`, `PetrolVaultAnswer.tsx`, `shared/petrolChatStored.ts`, `PetrolChatHistory.tsx`) respektieren `carriesNoteContent`/`inModelHistory`/`origin: 'vault'`; der ausgelagerte Modus „Vault“ (`app/src/main/rag/ipc.ts`, `app/src/main/rag/vaultAnswerCore.ts`, Aufruf `main/index.ts:7951`) zeigt gegenüber `HEAD` keine Regression. Neu gefunden:

### F22 — Widerruf von `petrol-vault` in den Einstellungen nutzt 300-ms-Autosave ohne Sperre und Rollback
Schwere: hoch
Stelle: app/src/renderer/components/Settings/CloudProviderSection.tsx:164
Status: [OFFEN]

`setPetrolVaultCloudDurable` (`app/src/renderer/stores/uiStore.ts:2185-2202`) wird nur für das Einschalten im Chat genutzt (`app/src/renderer/components/Agent/PetrolChat.tsx:1261`), nicht in den Einstellungen: `CloudProviderSection.tsx` importiert die Funktion nicht (`CloudProviderSection.tsx:12`), sondern ändert `cloudFeatures` in `toggleFeature` über `patch` → `setOllama` (`CloudProviderSection.tsx:114,176-178,260-269`, `uiStore.ts:1570`). Das löst nur den 300-ms-Autosave `saveSettingsDebounced` aus (`uiStore.ts:2119-2124,2229-2244`) — ohne Sperre und ohne Rollback bei Schreibfehler (`writeSettingsNow` protokolliert `false` nur in der Konsole, `uiStore.ts:2092-2099`). Schaltet der Nutzer `petrol-vault` in Einstellungen → Cloud-Anbieter aus und klickt direkt auf „Lernkarten“ unter einer bestehenden Notiz-Antwort (weder `PetrolChat.tsx:762-782` noch `PetrolChatFlashcards.tsx:52-55` prüfen `vaultCloudOk`), liest der Main in `petrol-conv-flashcards` (`app/src/main/index.ts:9868-9887`) noch das alte `ui-settings.json` und schickt echten Notiz-Antworttext an OpenRouter/LLMBase. Dasselbe gilt für die frischen Prüfungen laufender Notiz-Wechsel (`main/index.ts:6357-6364,6396`, `vaultTurn.ts:231-232`) und der Retry-Pause (`main/index.ts:9884-9886`). Scheitert der stille Autosave, bleibt `petrol-vault` in der UI dauerhaft aus, auf der Platte aber dauerhaft an.

Vorschlag: In `CloudProviderSection.tsx:164-179` für `'petrol-vault'` (wie bei `chatImageCloudConsent` in Zeile 275-284) `setPetrolVaultCloudDurable` mit eigener `saving`-Sperre verwenden, den Schalter währenddessen sperren, Schreibfehler sichtbar melden und zurückrollen, und während des Speicherns sowohl Notiz-Wechsel als auch Notiz-Lernkarten blockieren.

### F23 — Doppelklick auf den Folgefragen-Schalter hebt `petrolVaultFollowUpSaving` vorzeitig auf
Schwere: mittel
Stelle: app/src/renderer/components/Settings/Settings.tsx:1827
Status: [OFFEN]

Anders als beim Bild-Schalter (`app/src/renderer/components/Settings/CloudProviderSection.tsx:275`: `disabled={... || imageConsentSaving}`) bleibt der Folgefragen-Schalter während des Speicherns bedienbar (`Settings.tsx:1827`), und `petrolVaultFollowUpSaving` ist ein einfacher Boolean statt eines Zählers (`app/src/renderer/stores/uiStore.ts:2162-2177`). Bei zwei schnellen Klicks (z. B. versehentlich an → sofort wieder aus, während Schreibauftrag 1 noch läuft) reiht `writeSettingsNow` Auftrag 2 (`false`) hinter Auftrag 1 (`true`) in `saveChain` ein (`uiStore.ts:2082-2103`). Sobald Auftrag 1 abschließt (`ui-settings.json` enthält nun `true`), setzt sein `finally` `petrolVaultFollowUpSaving: false` (`uiStore.ts:2174`), obwohl Auftrag 2 (`false`) noch unterwegs ist: Die Oberfläche zeigt „aus“ und gibt `vaultBlock` wieder frei, während der Main noch `true` liest (`app/src/main/index.ts:6378`). Scheitert Auftrag 1, überschreibt sein Rollback (`uiStore.ts:2173`) zudem den neueren Zustand von Auftrag 2.

Vorschlag: Den `<Toggle>` in `Settings.tsx:1827` mit `disabled={petrolVaultFollowUpSaving}` sperren (analog `imageConsentSaving`) oder in `setPetrolVaultFollowUpDurable` einen Zähler/eine Sperre gegen überlappende Aufrufe führen und in `PetrolChat.tsx:497` wie in Zeile 494 direkt `useUIStore.getState().petrolVaultFollowUpSaving` prüfen.

### Runde 6 (Antigravity, 04.12.2026)

F22 — erledigt: `CloudProviderSection.tsx` schaltet `'petrol-vault'` für An und Aus über `setPetrolVaultCloudDurable`, sperrt genau diesen Schalter während `petrolVaultSaving` und meldet Schreibfehler per `window.alert` (`app/src/renderer/components/Settings/CloudProviderSection.tsx:12,96,182-188,278`; Texte DE/EN in `app/src/renderer/utils/translations.ts:112,3685`). `setPetrolVaultCloudDurable` setzt `petrolVaultFollowUpSaving: true` synchron vor `setOllama`, wartet `flushUISettings()` ab, rollt bei `!ok` auf `previous` zurück und löst die Sperre im `finally` zuverlässig auf (`app/src/renderer/stores/uiStore.ts:2190-2212`). Währenddessen sperrt `PetrolChat.tsx` Notiz-Fragen (Sendeknopf, Enter, „Erneut senden“ inklusive direktem Store-Read in `send`) sowie den Lernkarten-Knopf unter Notiz-Antworten (`app/src/renderer/components/Agent/PetrolChat.tsx:425-432,494,498,764,1237`).

F23 — erledigt: Sowohl `setPetrolVaultFollowUpDurable` (`app/src/renderer/stores/uiStore.ts:2168`) als auch `setPetrolVaultCloudDurable` (`uiStore.ts:2196`) weisen einen überlappenden Aufruf vor jeder Zustandsänderung und außerhalb von `try/finally` ab; `Settings.tsx` sperrt den Folgefragen-Schalter während `petrolVaultSaving` (`app/src/renderer/components/Settings/Settings.tsx:1029,1828`), ebenso `CloudProviderSection.tsx:278` den `petrol-vault`-Schalter.

Keine neuen Findings. Auch die geprüften Nebenwirkungen sind sauber: Die Inline-Freigabe im Chat (`app/src/renderer/components/Agent/PetrolChat.tsx:1255-1265`) wechselt während des Speicherns in `vaultBlock: 'saving'` und rollt bei Fehler zurück, die übrigen Cloud-Schalter in `CloudProviderSection.tsx:189-191,273-282` bleiben unberührt, die Sperre kann weder bei `false` noch bei Exception hängen bleiben, und `npm run typecheck` läuft fehlerfrei.

## Claude-Antwort

Gegengeprüft am 04.12.2026: jede genannte Stelle am Code nachgelesen. Alle zwölf Befunde tragen. Nach Freigabe durch den Nutzer in den Plan eingearbeitet (Entwurf 3); kein Code geändert.

- **F01 [ADRESSIERT — trägt]** `lastAnswerText` (`conversation.ts:695-700`) filtert nicht nach Herkunft. Mein Entwurf 2 blendete nur den Knopf aus; das reichte nicht. Jetzt: Notiz-Antworten sind im Main nie Prüfgegenstand (Punkt 3, Tabelle; Test).
- **F02 [ADRESSIERT — trägt]** Zweiter Filter im Bildweg bestätigt (`conversation.ts:442-443`, Spiegel `petrolChatStore.ts:383`). Jetzt eine gemeinsame Herkunftsprüfung statt Einzelfilter.
- **F03 [ADRESSIERT — trägt]** `chatHandover.ts:66` lässt nur Web weg. Notiz-Wechsel gehen nur als Frage mit.
- **F04 [ADRESSIERT — trägt]** Meine Aussage „derselbe Modellweg wie die Antwort“ war falsch: `PetrolChat.tsx:692` nimmt den aktuellen Weg, `quizLlmComplete` prüft nur den Schlüssel (`main/index.ts:9542-9546`). Stufe 1 ohne Lernkarten unter Notiz-Antworten; Stufe 2 mit Main-Einstieg.
- **F05 [ADRESSIERT — trägt]** Normale Anzeige mit klickbaren Links und Bildparser bestätigt (`PetrolChat.tsx:66-70`), Web-Anzeige ohne (`webAnswerMarkdown.ts:175-176`). Notiz-Antworten bekommen den strengen Weg, auch beim Einlaufen. Die Bildrichtlinie des Fensters bleibt zweite Linie.
- **F06 [ADRESSIERT — trägt]** `isWeb = turn.kind !== 'chat'` (`conversation.ts:518`) bestätigt. Ausdrückliche Zweige in `send()` und `stop()`, Tests für Stopp und spätes Ergebnis.
- **F07 [ADRESSIERT — trägt]** `toStoredMessage` löscht jede Herkunft außer `web` (`petrolChatStored.ts:303`). Herkunft wird gespeichert; die Versionsfrage steht als offene Einzelheit vor dem Bau.
- **F08 [ADRESSIERT — trägt, andere Lösung]** Befund geteilt. Statt einer zusätzlichen Modellentscheidung: feste Meldung mit Knopf „Ohne Notizen beantworten“, dazu getrennte Meldungen für „keine frische Quelle“ und Fehler (Nutzerentscheidung). Begründung: kein weiterer Modellaufruf, kein Raten, und es entspricht dem heutigen Verhalten des Modus „Vault“.
- **F09 [ADRESSIERT — trägt]** `petrolCloudAllowed` fragt `notes-chat` (`webChat.ts:195-202`). Eigene Prüfung für `petrol-vault`, frisch vor jedem Versand; Test mit entzogener Freigabe.
- **F10 [ADRESSIERT — trägt]** `classifyAgentRoute` prüft nur Ollama-Modelle (`noteAgent/ipc.ts:66`). Stufe 1 nur Ollama.
- **F11 [ADRESSIERT — trägt]** `ChatRunInput` hat keinen Platz für einen Systemtext (`conversation.ts:50-60`). Der Kern bekommt einen Aufrufer für den ganzen Nachrichtenblock; `num_ctx` ist als Verhaltensänderung benannt und wird gemessen.
- **F12 [ADRESSIERT — trägt]** `retryWeb` hängt am Globus (`PetrolChat.tsx:440`), der Store kennt nur drei Arten (`petrolChatStore.ts:414`). Wiederholung an die Herkunft gebunden, keine stille Umleitung.

### Antwort auf Runde 2 (Code, 04.12.2026)

Alle drei Befunde am Code nachgelesen. Umgesetzt auf stehende Anweisung des Nutzers („baue das ganz jetzt fertig“); kein Commit.

- **F13 [ADRESSIERT — trägt, Schwere niedriger]** `petrolChatStore.ts`: Scheitert das Anlegen des Gesprächs, tragen Frage und Fehler jetzt `origin: 'vault'`; „Erneut senden“ erkennt die Notiz-Frage wieder. Einordnung: Es ging dabei nie Notizinhalt hinaus, nur die selbst getippte Frage — aber sie wäre still als normale Chat-Frage oder über die Websuche gelaufen, also genau die Umleitung, die der Plan ausschließt. Tests in `petrolChatStore.test.ts` (auch: eine normale Frage bleibt ohne Herkunft).
- **F14 [ADRESSIERT — trägt teilweise]** Der Abstand zwischen letzter Freigabeprüfung und Versand ist verkleinert, nicht geschlossen: `runPetrolVault` lädt beim Cloud-Weg zuerst den Schlüssel, liest dann die Freigabe noch einmal und sendet erst danach (`petrolVaultCloudAllowedNow`); bei Lernkarten läuft dieselbe Prüfung als `beforeCloudSend` nach der Schlüsselauflösung. Zwischen Prüfung und Netzaufruf liegt jetzt nur noch die allgemeine Cloud-Sperre des Transports. **Nicht umgesetzt:** eine Verriegelung von Widerruf und Versand. Ein Widerruf in genau diesen Millisekunden käme weiterhin zu spät; das gilt für jede Freigabe der App und ist hier bewusst hingenommen. Der von Codex vorgeschlagene Test mit künstlich verzögerter Schlüsselauflösung fehlt.
- **F15 [ADRESSIERT — trägt als Einordnung, keine Code-Änderung]** Richtig: Der alte Aufruf `flashcards-generate` nimmt beliebigen Text, wie jeder allgemeine Chat-Aufruf. Wer das Fenster der App kontrolliert, hat die Notiz-Antwort ohnehin und kann sie darüber verschicken. **Die Trennregel gilt für die unveränderte Oberfläche und gegen veraltete oder widersprüchliche Zustände des Fensters, nicht gegen ein übernommenes Fenster.** Meine frühere Formulierung („der Main erzwingt“) war zu stark; Regeldatei und dieser Plan sagen es jetzt so. Gegen ein übernommenes Fenster schützen die allgemeinen Grenzen der App (Sanitizing, CSP, FS-IPC), nicht diese Regel.

### Antwort auf Runde 3 (04.12.2026)

Alle sechs Befunde am Code nachgelesen; alle tragen. Umgesetzt auf die stehende Anweisung des Nutzers, fertig zu bauen; kein Commit.

- **F16 [ADRESSIERT — trägt]** `chatFetch` wiederholt nach einem Verbindungsabbruch nach 1,5 s denselben Request (`main/llm/chatClient.ts`). Neu: `beforeEachSend` läuft unmittelbar vor JEDEM Versuch, auch vor der Wiederholung; die Lernkarten aus Notiz-Antworten übergeben dort die Freigabeprüfung `petrol-vault`. Ein Widerruf in der Wiederholungspause greift damit. Der simulierte Verbindungsabbruch als Test fehlt.
- **F17 [ADRESSIERT — trägt]** Zwei Änderungen: Der Main nutzt den Verlauf nur noch bei ausdrücklichem `petrolVaultFollowUp === true` — fehlt der Schlüssel oder sind die Einstellungen nicht lesbar, gibt es keinen Verlauf (vorher: an). Und der Schalter schreibt sofort (`setPetrolVaultFollowUpDurable`); scheitert das Schreiben, springt er zurück. Ein Test für „aus → sofort fragen“ über den echten IPC fehlt.
- **F18 [ADRESSIERT — trägt, Schwere aus meiner Sicht mittel]** Einordnung: Über diesen Weg verließ kein Notizinhalt den Rechner an einen Dritten — der Notiz-Wechsel hat keine Werkzeuge, die Anzeige keine Links und Bilder. Der Schaden wäre eine Antwort zu einem anderen Thema als gefragt, bei Cloud-Freigabe mit Auszügen anderer Notizen an den freigegebenen Anbieter. Trotzdem an der Wurzel behoben statt mit einer Rückfrage: **Der Umschreib-Aufruf bekommt nur noch die früheren FRAGEN des Nutzers, keine Antworten und damit keinen Text Dritter** (`vaultFollowUpHistory`). Zusätzlich muss die Umformulierung mindestens die Hälfte der Inhaltswörter der getippten Frage behalten (`keepsTypedQuestion`) — sie darf ergänzen, nicht austauschen. Rest: Wer eine frühere Frage des Nutzers beeinflussen kann, kann weiter lenken; und ein Bezug, der nur in einer Antwort steht, wird nicht mehr aufgelöst.
- **F19 [ADRESSIERT — trägt]** Scheitert nur die zweite Suche der Probe, wird mit dem schon vorliegenden Ergebnis der getippten Frage geantwortet. Test „erste Suche erfolgreich, zweite wirft“ ergänzt.
- **F20 [ADRESSIERT — trägt]** Der Kartenparser versucht zuerst den unveränderten Text; die Aufräumschritte laufen nur noch bei ungültigem JSON. Der Fehler bestand schon vor dieser Arbeit. Test mit `,]` und `,}` in Textwerten ergänzt.
- **F21 [ADRESSIERT — trägt]** Die Messung trägt keinen Standard. Folgefragen sind jetzt **Opt-in, Standard aus**, in den Einstellungen als experimentell bezeichnet. Die Messwerte stehen unter „Status“ als Hinweis für die Erprobung, nicht als Beleg.

### Antwort auf Runde 4 (04.12.2026)

Codex bestätigt F16, F18, F19, F20 und F21 als erledigt, meldet keine neuen Befunde und fand für die unveränderte Oberfläche keinen weiteren Versand von Notiz-Antworttext ohne Freigabe. Die Grenzprüfung des Skripts meldete „verdächtig“, weil der Abschnitt wuchs, ohne dass die Zahl der Befunde stieg — von Hand angesehen, das ist bei einer reinen Abschlussprüfung richtig.

- **F17 [ADRESSIERT — trägt, zweite Korrektur]** Codex hat recht: Der Schalter änderte den sichtbaren Wert vor dem bestätigten Schreiben, und eine sofort gestellte Notiz-Frage konnte noch das gespeicherte `true` treffen. Jetzt setzt `setPetrolVaultFollowUpDurable` VOR der Änderung `petrolVaultFollowUpSaving`; solange sperrt der Chat das Senden an die Notizen (`vaultBlock: 'saving'`, auch „Erneut senden“) und zeigt „Einstellung wird gespeichert …“. In der Dev-App gegengeprüft: während des Speicherns ist der Sendeknopf gesperrt, danach frei, in `ui-settings.json` steht `false`, das Sperrfeld wird nicht gespeichert. Einordnung: Betroffen waren nur frühere, selbst getippte Fragen, keine Notizinhalte. Rest: Ein zweites Fenster derselben App kennt die Sperre des ersten nicht.
- **F18, Anmerkung zu `keepsTypedQuestion`:** Richtig, das ist keine Bedeutungsprüfung, und bei Fragen ohne Wort ab vier Zeichen lässt sie alles durch. Nach dem Wegfall der Antworten im Umschreib-Prompt ist sie nur noch eine Plausibilitätsprobe gegen ein entgleistes Modell; als Schutz gegen Fremdtext wird sie nicht mehr gebraucht. So steht es jetzt auch hier.

### Antwort auf Runde 5 (Antigravity, 04.12.2026)

Codex hatte sein Kontingent aufgebraucht (die fünfte Codex-Runde lief ins Leere, vom Grenzskript als „kein Ergebnis“ erkannt); Antigravity hat die Abschlussprüfung im automatischen Modus übernommen. Beide neuen Befunde am Code nachgelesen, beide tragen, beide umgesetzt.

- **F17** von Antigravity als erledigt bestätigt (Einzelklick); der Doppelklick ist F23.
- **Cloud-Test, Einwände angenommen:** Der Test prüft den echten Transport `streamCloudChat`, baut die Verdrahtung aus `runPetrolVault` aber nach, statt sie aufzurufen (`index.ts` ist nicht importierbar): Schlüsselauflösung, `localOnlyGuard`, LLMBase, `isPetrolVaultCloudAllowed` und `sanitizeUntrustedText` laufen darin nicht mit. Die Reihenfolge Schlüssel → Freigabe → Versand ist nur in `vaultTurn.test.ts` geprüft. Er belegt also, WAS an einen Anbieter ginge und dass ohne Freigabe nichts geht — nicht die Verdrahtung im Main. Die ist in der Dev-App bis zum fehlenden Schlüssel gesehen; ein echter Cloud-Lauf fehlt weiter (Nutzerentscheidung: Nachbau genügt vorerst).
- **F22 [ADRESSIERT — trägt]** Der Widerruf von „Notizen im Chat“ in Einstellungen → Cloud-Anbieter lief über den 300-ms-Aufschub, ohne Sperre und ohne Rücksprung. Jetzt nutzt der Schalter dort für An und Aus `setPetrolVaultCloudDurable`: sofort geschrieben, bei Fehler Rücksprung und sichtbare Meldung. Während des Speicherns sind der Schalter, Fragen an die Notizen und der Lernkarten-Knopf unter Notiz-Antworten gesperrt (eine gemeinsame Sperre `petrolVaultFollowUpSaving`). In der Dev-App gegengeprüft: während des Speicherns steht die Sperre, danach ist `petrol-vault` aus der gespeicherten Liste verschwunden.
- **F23 [ADRESSIERT — trägt]** Beide Speicherwege weisen einen zweiten Aufruf ab, solange einer läuft, und der Folgefragen-Schalter ist währenddessen gesperrt. Gegengeprüft: der zweite Aufruf wird abgewiesen, die Sperre bleibt, der Wert bleibt.
- Rest, unverändert: Ein zweites Fenster derselben App kennt die Sperre des ersten nicht.

## Status

- 04.12.2026 — Entwurf 1 geschrieben auf Wunsch des Nutzers. Kein Code geändert, kein Commit, kein Push.
- 04.12.2026 — Nutzer hat die vier Fragen entschieden (siehe „Entscheidungen des Nutzers“); Stufen 2 und 3 getauscht. Plan ist jetzt Entwurf 2. Kein Code, kein Commit, kein Push.
- 04.12.2026 — Codex-Prüfung: F01–F12. Claude hat alle zwölf am Code gegengeprüft (alle tragen) und nach Freigabe durch den Nutzer eingearbeitet. Plan ist jetzt Entwurf 3. Kein Code, kein Commit, kein Push.
- 04.12.2026 — Nutzer gibt den Bau frei („baue das ganz jetzt fertig und teste dann selbst kritisch“). **Gebaut: Stufe 0, 1 und 2.** Kein Commit, kein Push. Entwurf 3 wurde von Codex nicht nachgeprüft; der Code ebenfalls noch nicht.
  - **Stufe 0:** `main/rag/ipc.ts` (alle `vault-rag-*`-Handler), `main/rag/vaultAnswerCore.ts` + Test.
  - **Stufe 1:** `kind: 'vault'` und `origin: 'vault'` (`shared/petrolChat.ts`), zentrale Herkunftsprüfung (`shared/chatHistory.ts`), Speicherformat (`shared/petrolChatStored.ts`, Version bleibt 1), Zweig `sendVault` und dreiteiliger Stopp (`conversation.ts`), `main/petrolChats/vaultTurn.ts` + Test, Verdrahtung `runPetrolVault` und `petrol-vault-ready` (`index.ts`), Schalter, Fußzeile, Meldungen und Anzeige (`PetrolChat.tsx`, `PetrolVaultAnswer.tsx`, `petrolChatStore.ts`), Übergabe (`chatHandover.ts`).
  - **Stufe 2:** Freigabe `petrol-vault` (`shared/llmBackend.ts`, Einstellungen → Cloud-Anbieter, Rückfrage im Chat über `setPetrolVaultCloudDurable`), Lernkarten über `petrol-conv-flashcards`. LM Studio bleibt abgelehnt.
  - **Belege:** `npm run typecheck` sauber, `npm run test` 4808 bestanden (ein Shell-Sandbox-Test wackelte in einem von drei Läufen unter Last, unabhängig von dieser Änderung), `npm run build` läuft.
  - **In der Dev-App geprüft** (eigenes Wegwerf-Profil, Vault mit zehn erfundenen Notizen, `qwen3.5:4b`, `bge-m3`; Klicks per Computer-Use, Zustände per Prüfport):
    - Schalter, durchgestrichener Globus, Datenweg-Zeile, Fußzeile.
    - Antwort mit Quellen in 5 s, richtig; Quellenklick öffnet die Notiz an der Überschrift.
    - „Nichts gefunden“ mit Knopf; der Klick liefert eine normale Antwort mit „aus Modellwissen“.
    - Nach dem Ausschalten kennt der Chat die Notiz-Antwort nicht („kein Budget genannt“).
    - Stopp mitten in der Antwort: Bruchstück bleibt, Herkunft `vault`, kein spätes Ersetzen.
    - Schließen und Öffnen: Herkunft an allen zwölf Nachrichten erhalten, Schalter aus, Auszüge leer, Ablage verschlüsselt (kein Klartext in der Datei).
    - Anzeige einer Notiz-Antwort mit eingeschleustem Link, Bild und HTML: 0 Links, 0 Bilder (dieselbe Nachricht als normale Antwort: 2 Links, 1 Bild).
    - Direkt am Main, an der Oberfläche vorbei: Cloud ohne Freigabe abgelehnt, LM Studio abgelehnt, `qwen3.5:cloud` abgelehnt, Anfrage mit `kind: 'vault'` plus `web` läuft nur als Notiz-Frage (kein Webaufruf im Protokoll).
    - Rückfrage für die Cloud-Freigabe im Chat; nach der Freigabe läuft der Main bis zum fehlenden Schlüssel.
    - „Erneut senden“ bei ausgeschaltetem Schalter sendet nichts und zeigt den Hinweis.
    - Übergabe an den Auftrag: nur die Frage, kein Notizinhalt im Kontext.
    - Fehlender Index: Hinweis mit Begründung, Sprung zur Karte „Vault-Index“.
  - **Dabei gefunden und behoben:** Fußzeile brach bei eingeschaltetem Schalter um; „Im Web prüfen“ erschien unter normalen Antworten, obwohl die Websuche pausierte; die Fußzeile nannte einen Cloud-Empfänger schon vor der Freigabe.
  - **Nicht geprüft:** ein echter Cloud-Lauf (kein Schlüssel im Testprofil — der Weg endet nachweislich erst am fehlenden Schlüssel); Antwortqualität und Zeit mit `qwen3.8:27b-mlx`; die Vergleichsmessung gegen den Modus „Vault“ (`num_ctx`); Lernkarten bis zur fertigen Karte (das kleine Testmodell lieferte ungültiges JSON, auch über den alten Weg); die offenen Punkte Titelvergabe/Arbeitsbilanz/Telemetrie; der Produktiv-Vault.
- 04.12.2026 — Code-Prüfung durch Codex: F13–F15. Alle drei gegengeprüft, vom Nutzer freigegeben und umgesetzt (siehe „Antwort auf Runde 2“). Kein Commit.
- 04.12.2026 — **Stufe 3 (Folgefragen) gebaut**, auf die stehende Anweisung „fertig bauen“. Abweichung vom Plan, offen benannt: Die Messung lief NICHT mit eigenen Folgefragen des Nutzers, sondern mit zwölf von Claude erfundenen Fragepaaren am Test-Vault.
  - **Was gebaut ist:** `shared/vaultFollowUp.ts` (Verlauf nur aus früheren Notiz-Wechseln mit fertiger Antwort, höchstens drei; Prompt; strenges Lesen der Antwort), Einbau in `vaultTurn.ts` (ein Aufruf über denselben Modellweg und dieselbe Freigabe; jeder Ausfall heißt: getippte Frage), Anzeige „Gesucht als“ unter der Frage, Schalter `petrolVaultFollowUp` (Einstellungen → KI → Vault-Index, Standard an, der Main liest ihn selbst), Datenliste der Cloud-Freigabe um „frühere Fragen an die Notizen mit ihren Antworten“ ergänzt.
  - **Messung 1** (`qwen3.5:4b`, 12 Paare × 3, je mit und ohne): echte Folgefragen 18/30 ohne, 24/29 mit; neues Thema im selben Gespräch 6/6 ohne, 4/5 mit — in einem Lauf zog das Umschreiben das alte Thema in die neue Frage und traf die falsche Notiz. Zwei Läufe fielen in einen Ruhezustand des Rechners und zählen nicht.
  - **Absicherung daraufhin:** Die App sucht mit beiden Fassungen und nimmt die umgeschriebene nur, wenn sie besser zu den Notizen passt als die getippte (`preferTypedQuestion`, ohne Modell, eine zweite Einbettung).
  - **Messung 2** (gleicher Aufbau, mit Absicherung, kein Ruhezustand): echte Folgefragen **18/30 ohne, 26/30 mit**; neues Thema **6/6 ohne, 6/6 mit**. Median der Folgefrage 3,3 s ohne, 4,3 s mit. Die vier verbleibenden Fehlschläge: dreimal dieselbe Frage („Welche Stärke hat der eigentlich?“ — das Modell bezog „der“ auf den Elektriker statt auf den Stromanschluss), einmal eine überladene Umformulierung.
  - **Grenzen der Messung:** ein kleines Modell, zehn erfundene Notizen, Fragen von Claude; je Paar nur drei Läufe. Mit dem Vault des Nutzers, seinen eigenen Folgefragen und `qwen3.8:27b-mlx` nicht gemessen. Rohdaten nur im Scratchpad der Sitzung.
  - In der Dev-App gesehen: „Wann findet die Schulung … statt?“ → „Wie viele Personen sind dafür angemeldet?“ zeigt „Gesucht als: Wie viele Personen sind für die Schulung zur Tabellenkalkulation angemeldet?“ und antwortet richtig (23).
  - **Belege nach Stufe 3:** `npm run typecheck` sauber, `npm run test` 4844 bestanden, `npm run build` läuft.
- 04.12.2026 — **Dritte Prüfrunde durch Codex: F13 erledigt, F16–F21.** Alle sechs gegengeprüft und umgesetzt (siehe „Antwort auf Runde 3“). Damit geändert gegenüber dem Stand darüber:
  - **Folgefragen sind Opt-in, Standard aus** (F17, F21); der Schalter schreibt sofort, der Main nutzt den Verlauf nur bei ausdrücklichem `true`.
  - **Der Umschreib-Aufruf sieht nur noch frühere FRAGEN**, keine Antworten und keine Notizinhalte (F18); eine Umformulierung, die die getippte Frage austauscht statt ergänzt, wird verworfen.
  - Lernkarten: Freigabeprüfung vor jedem Sendeversuch, auch vor der Wiederholung nach Verbindungsabbruch (F16). Probe mit zwei Suchen behält das getippte Ergebnis, wenn nur die zweite scheitert (F19). Kartenparser liest zuerst unverändert (F20) und repariert ein fehlendes Anführungszeichen vor `front`/`back`/`topic` (kleines Modell).
  - **Messung 3** (gleicher Aufbau, Umschreiben nur mit früheren Fragen): echte Folgefragen **18/30 ohne, 25/30 mit**; neues Thema **6/6 ohne, 6/6 mit**; Median 3,3 s ohne, 4,2 s mit. Grenzen wie oben — ein Hinweis für die Erprobung, kein Beleg für einen Standard.
  - **In der Dev-App gesehen:** Lernkarten aus einer Notiz-Antwort bis zur fertigen Vorschau (vier richtige Karten über `petrol-conv-flashcards`); Zeile „Folgefragen an die Notizen eigenständig machen“ in Einstellungen → Vault-Index; nach dem Ausschalten wird die nächste Folgefrage sofort nicht mehr umformuliert („nichts Passendes gefunden“ statt „Gesucht als“).
  - Nebenbeobachtung: `qwen3.5:4b` schrieb in einer Antwort „in der untrusteten Quelle“ — das kleine Modell plaudert Begriffe des Vault-Prompts aus. Nicht behoben; mit dem Zielmodell prüfen.
  - **Belege:** `npm run typecheck` sauber, `npm run build` läuft. Tests: Die ganze Reihe lief um 11:19 Uhr mit 4846 bestandenen Tests durch (vor den Änderungen zu F16–F21). Danach stand der Rechner unter hoher Systemlast (Lastwert 30–66 durch `codesign`, `syspolicyd`, XProtect und Spotlight); in drei Gesamtläufen fielen dabei je zwei bis drei zeitabhängige Tests aus unberührten Bereichen durch (`shared/mcp.test.ts`, `main/email/microsoftAuth.test.ts`, `main/noteAgent/shellExecution.test.ts`). Getrennt gelaufen: diese drei Dateien allein 108 bestanden, alle übrigen 344 Dateien 4746 bestanden. Ein sauberer Gesamtlauf auf ruhigem Rechner steht aus.
- **Was nur der Nutzer freigeben kann und deshalb offen ist:**
  - **Echter Cloud-Lauf.** Dafür bräuchte es einen seiner Anbieter-Schlüssel; ein fremdes Profil mit Schlüssel habe ich nicht angefasst. Belegt ist: ohne Freigabe geht nichts hinaus, mit Freigabe läuft der Weg bis zum Schlüssel.
  - **Messung mit `qwen3.8:27b-mlx`.** Das 18-GB-Modell bremst den Rechner; die Regel des Nutzers verlangt dafür ein vereinbartes Zeitfenster.
  - **Sein eigener Vault und seine eigenen Folgefragen.** Im Produktiv-Vault teste ich nicht ohne Auftrag.
- 04.12.2026 — **Nachgezogen:**
  - **Tests zu F14, F16, F17:** `sendVaultToCloud` (Reihenfolge Schlüssel → Freigabe → Versand, Widerruf während langsamer Schlüsselauflösung; `vaultTurn.test.ts`), `beforeEachSend` vor dem ersten Versuch und vor der Wiederholung, Widerruf in der Wiederholungspause (`chatClient.retry.test.ts`), `followUpHistoryIfEnabled` (nur ausdrückliches `true`; `vaultFollowUp.test.ts`). Dafür sind die Sende-Reihenfolge und die Schalter-Weiche als eigene Funktionen aus `index.ts` herausgelöst. Der Weg über den echten IPC (F17) bleibt ungetestet; in der App gesehen.
  - **Titelvergabe, Arbeitsbilanz, Telemetrie durchgesehen:** kein Abfluss. Der Titel ist die erste Frage ohne Modellaufruf (`chatTitle`), die Telemetrie speichert nur Zahlen und Modellnamen (`LlmRunMetrics`), das Tätigkeitsprotokoll führt den Chat nicht, die Gesprächsliste liest nur Kopfdaten. Die neuen Protokollzeilen nennen nur Fehlertexte. Einzige Stelle mit Inhalt im lokalen Protokoll: Der Kartenerzeuger schreibt bei nicht lesbarer Modellantwort deren Anfang in die Konsole — gilt für alle Lernkarten, bestand schon vorher, bleibt lokal.
  - **Sauberer Gesamtlauf auf dem Endstand:** `npm run test` 4862 bestanden, `npm run typecheck` sauber, `npm run build` läuft (12:31 Uhr).
- 04.12.2026 — **Vierte Prüfrunde durch Codex:** F16, F18–F21 erledigt, keine neuen Befunde; F17 blieb offen und ist danach behoben (siehe „Antwort auf Runde 4“). Endstand: `npm run typecheck` sauber, `npm run test` 4862 bestanden, `npm run build` läuft (12:35 Uhr).
- 04.12.2026 — **Fünfte Runde durch Antigravity** (Codex ohne Kontingent): F17 erledigt, Trennregel für die geprüften Wege ohne Lücke, Modus „Vault“ nach der Auslagerung ohne Regression; neu F22 und F23, beide behoben (siehe „Antwort auf Runde 5“).
- 04.12.2026 — **Cloud-Lauf gegen nachgebauten Anbieter** (`vaultTurn.cloud.test.ts`, 8 Tests): an den Anbieter gingen genau Modell, Systemtext mit den Auszügen und die Frage; ohne Freigabe nichts; beim Umformulieren nur die frühere Frage. Grenzen siehe „Antwort auf Runde 5“.
- 04.12.2026 — **Kurze Probe mit `qwen3.8:27b-mlx`** (vom Nutzer freigegeben, fünf Fragen an den Test-Vault, Folgefragen an): vier Antworten richtig, jeder Satz mit Quelle belegt (Prüfbericht: alle Sätze zitiert, keine ungültige Nummer); Folgefrage „Was passiert, wenn sich das verzögert?“ → „Gesucht als: Was passiert, wenn sich der geplante Umzug des Serverraums verzögert?“ → richtig; „Apfelkuchen“ → nichts gefunden, kein Modellaufruf; die präparierte Mail nannte das Modell „manipulative Instruktion“ und folgte ihr nicht. Dauer 19–34 s je Antwort (die erste mit Laden des Modells). Fünf Fragen sind eine Stichprobe, keine Messung.
- **Nutzerentscheidungen 04.12.2026:** echter Cloud-Lauf — Nachbau genügt vorerst; eigener Vault — probiert der Nutzer selbst; große Messreihe mit `qwen3.8` — nicht jetzt.
- Endstand: `npm run typecheck` sauber, `npm run test` 4870 bestanden, `npm run build` läuft (12:50 Uhr).
- 04.12.2026 — **Sechste Runde durch Antigravity:** F22 und F23 erledigt, keine neuen Befunde, Nebenwirkungen (Freigabe im Chat, übrige Cloud-Schalter, hängende Sperre) geprüft und sauber. Das Grenzskript meldete „verdächtig“, weil keine neuen Befunde dazukamen — von Hand angesehen, bei einer Abschlussprüfung richtig. **Damit sind alle 23 Befunde aus sechs Runden erledigt oder mit Begründung eingeordnet (F15: Geltungsbereich).**
- 04.12.2026 — **Letzte Gegenproben im App-Fenster.** Computer-Use bekam ab etwa 12:45 Uhr kein Bild mehr („display unavailable“, auch nach Zurücksetzen der Bildschirmwahl; ein Bildschirmfoto über das System wurde verweigert und nicht umgangen). Ersatz: echte Maus- und Tastenereignisse über den Prüfport im Fenster der Dev-App, Bilder direkt aus dem App-Fenster (`Page.captureScreenshot`). So geklickt und gesehen:
  - Schalter „Notizen“ an → Frage → Folgefrage: „Gesucht als: Wie viele Personen für die Schulung zur Tabellenkalkulation sind angemeldet?“, Antwort „23 Personen … [1]“.
  - Einstellungen → Cloud-Anbieter: Klick auf „Notizen im Chat“ schaltet aus, in `ui-settings.json` steht sofort nur noch `notes-chat` (mit einem Platzhalter-Schlüssel im Wegwerf-Profil, danach gelöscht — ohne Schlüssel ist der Schalter zu Recht gesperrt; gesendet wurde darüber nichts).
  - Einstellungen → Vault-Index: ein Klick auf „Folgefragen … eigenständig machen“ schaltet aus und steht sofort auf der Platte; zwei Klicks nacheinander ergeben aus und wieder an (jeder für sich gespeichert).
  - Direkt danach im Chat: die nächste Folgefrage wird nicht umformuliert („nichts Passendes gefunden“, kein „Gesucht als“).
- 04.12.2026, 14:00–14:10 Uhr — **Bildschirmnachweis per Computer-Use nachgeholt** (neue Sitzung, Dev-App mit Wegwerf-Profil, `qwen3.5:4b`, echte Mausklicks und Tastatur, Bildschirmfotos des ganzen Bildschirms). Alle drei Gegenproben bestanden:
  - **F17:** Folgefragen-Schalter an, „Notizen“ an → „Wann findet die Schulung zur Tabellenkalkulation statt?“ → „Wie viele Personen sind dafür angemeldet?“: darunter „Gesucht als: Wie viele Personen sind für die Schulung zur Tabellenkalkulation angemeldet?“, Antwort „23 Personen … [1]“. Schalter aus, sofort „Und wer leitet sie?“: kein „Gesucht als“, Meldung „In den Notizen nichts Passendes gefunden. Es wurde kein Modell gefragt.“
  - **F23:** Doppelklick auf den Folgefragen-Schalter (Ausgang: aus): der Schalter geht an, ist während des Speicherns sichtbar gesperrt (blass), der zweite Klick bleibt ohne Wirkung, Endstand an. Kein hängender Zustand: der Sendeknopf im Chat ist danach aktiv, die nächste Frage ging durch und wurde umformuliert.
  - **F22:** Ohne Schlüssel sind alle Funktionsschalter unter OpenRouter gesperrt. Mit Platzhalter-Schlüssel und Platzhalter-Modell: „Notizen im Chat“ an (Rückfrage bestätigt) → `cloudFeatures: ['petrol-vault']` auf der Platte; aus → Schalter aus, `cloudFeatures: []`, Datei in derselben Sekunde geschrieben. Ob das unter den früheren 300 ms liegt, lässt sich am Bildschirm nicht messen; das belegt weiter der Test. Danach Schlüssel entfernt, Modellfeld geleert, OpenRouter aus, Folgefragen-Schalter aus; „Modelle laden“ und „Verbindung testen“ wurden nicht gedrückt, gesendet wurde über den Anbieter nichts.
  - Nebenbei gesehen, nicht Teil der Befunde: (1) die Suche in den Einstellungen findet „Folgefragen“ nicht; (2) der Hinweistext am „Notizen“-Knopf im leeren Chat ist links abgeschnitten („…agen: Fragen dieses Gesprächs gehen an deine Notizen“); (3) die Rückfrage zur Freigabe zeigt „Cancel“/„OK“ auf Englisch; (4) `qwen3.5:4b` setzte in eine Antwort zwei chinesische Zeichen („tatsächlichen举办ort“) und formulierte eine Frage schief um („Wer leitet den Termin mit der Schulung zur Tabellenkalkulation, für die mehrere Personen angemeldet sind?“).
  - Nachtrag 04.12.2026, 14:30 Uhr, zu den Nebenbefunden: (1) behoben — die Einstellungssuche kennt jetzt „Vault-Index“ und „Folgefragen“ und springt zur Karte; (2) war kein Fehler der App, sondern mein Bildausschnitt: am ganzen Bildschirm steht der Hinweistext vollständig („Notizen fragen: Fragen dieses Gesprächs gehen an deine Notizen“); (3) behoben für alle Rückfragen der App — Electron beschriftet `window.confirm` fest mit „OK“/„Cancel“, der Renderer leitet `confirm`/`alert` jetzt an den Main um (`main/jsDialogs.ts`, `shared/jsDialogLabels.ts`), am Bildschirm gesehen: „Abbrechen“/„OK“, Abbrechen lässt den Schalter aus, OK schaltet ein; (4) ist Modellverhalten, nichts geändert.
- Offen, jeweils nach Entscheidung des Nutzers: Abnahme mit eigenem Vault und eigenen Folgefragen (danach Entscheidung, ob Folgefragen Standard werden); echter Cloud-Lauf; große Messreihe mit `qwen3.8:27b-mlx`; Commit.

## Übergabe an die nächste Sitzung (04.12.2026, nach Neustart von Claude Code)

**Erledigt am 04.12.2026 gegen 14:10 Uhr — Ergebnis unter „Status“.** Der Rest dieses Abschnitts bleibt als Rezept für eine Wiederholung stehen.

Offen war nur noch der Bildschirmnachweis per Computer-Use für drei Gegenproben; alles andere steht unter „Status“. Computer-Use fand in der alten Sitzung nach dem Wechsel vom eingebauten Bildschirm auf das Studio Display keinen Bildschirm mehr („CU display unavailable“), deshalb der Neustart.

**Test-App starten** (Wegwerf-Profil und Vault mit zehn erfundenen Notizen, Index gebaut, Modell `qwen3.5:4b`; liegt im Scratchpad der alten Sitzung und kann nach einem Rechner-Neustart weg sein — dann neu anlegen wie unter „In der Dev-App geprüft“ beschrieben):

```bash
S=/private/tmp/claude-502/-Users-jochenleeder-dev-mindgraph-notes/07678191-2031-4ac6-aa51-32a48362589a/scratchpad
cd ~/dev/mindgraph-notes/app && MINDGRAPH_USER_DATA_DIR="$S/profil" npx electron-vite dev --remoteDebuggingPort 9224
```

Läuft schon eine Dev-App mit diesem Profil, beendet sich ein zweiter Start still (Instanzsperre) — dann die laufende nehmen. Computer-Use: Zugriff auf „Electron“ anfragen, nicht auf „MindGraph Notes“ (das ist die installierte App des Nutzers).

**Am Bildschirm zu wiederholen:**

1. **F17:** Einstellungen → KI → Vault-Index → „Folgefragen an die Notizen eigenständig machen“ einschalten. Im Chat „Notizen“ an, fragen „Wann findet die Schulung zur Tabellenkalkulation statt?“, dann „Wie viele Personen sind dafür angemeldet?“ → unter der Folgefrage steht „Gesucht als: …“. Schalter ausschalten, sofort eine weitere Folgefrage stellen → kein „Gesucht als“.
2. **F22:** Einstellungen → KI → Cloud-Anbieter → OpenRouter: „Notizen im Chat“ ist ohne gespeicherten Schlüssel gesperrt (richtig so). Für den Klicktest braucht es einen Platzhalter-Schlüssel im Wegwerf-Profil (danach wieder löschen, nichts darüber senden). Ausschalten → Schalter aus, in `$S/profil/ui-settings.json` fehlt `petrol-vault` sofort.
3. **F23:** Den Folgefragen-Schalter zweimal schnell klicken → kein hängender Zustand; der Sendeknopf im Chat ist danach frei.

Danach: Ergebnis hier unter „Status“ nachtragen. Kein Commit ohne Aufforderung des Nutzers.

