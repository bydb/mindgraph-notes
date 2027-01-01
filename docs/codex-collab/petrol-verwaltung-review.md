# Petrol in der Verwaltung – Codeprüfung vor der Planung

## Aufgabe

Vor einem Ausbau von „Auf wen warte ich?“, Vorgangsgedächtnis und Morgenbriefing die vorhandenen Wege prüfen. Keine Implementierung.

**Übergabe an Claude am 01.01.2027 auf Wunsch von Jochen.** Bitte F01–F10 am aktuellen Code unabhängig gegenprüfen. Beginne mit den beiden kritischen Fällen F01 und F02 und dem verspäteten Laden in F03. Prüfe mit synthetischen Daten, ob die falsche Zuordnung bis zum Schreiben durchschlägt und wie sich parallele Änderungen im selben Vault auswirken. Halte pro Befund Bestätigung oder Widerspruch mit Beleg und passendem Regressionstest unter „Claude-Antwort“ fest. Bitte trenne Fehlerbehebung von späteren Funktionserweiterungen. Die Freigabe zur Umsetzung steht aus.

**Runde 2, 01.01.2027: Umsetzung prüfen.** Stand: Branch `fix/mail-vault-wechsel`, Commits `9104593f` (Vault-Wechsel) und `27141c2e` (überfällige Zusagen), dazu uneingecheckt F04 (`dashboardData.ts` mit Test, `DashboardView.tsx`, `MorningBriefing.tsx`, `voice/actions.ts`, alle unter `app/src/renderer/`). Gesucht sind Löcher in der Umsetzung, zuerst neuer Datenverlust. Alle anderen uneingecheckten Dateien (Website, übrige Reviews) gehören nicht dazu. Neue Befunde ab F11 in „Codex-Findings“ unter „Runde 2“.

Anker für Runde 2 (relativ zu `app/src/`):
- `renderer/stores/emailStore.ts`: `enterVault`, `isCurrentVault`, `saveIntoOtherVault`, `changeEmail`, `listEpoch`, `loadSeq`, dazu `loadEmails`, `saveEmails`, `sendEmail`, `moveEmail`, `setSeen`, `removeLocalEmails`, `createNotesForRelevantEmails`, `fetchEmails`, `analyzeEmails`.
- `main/email/store.ts:434–493` und `shared/emailMerge.ts`: Trägt `emailSave` ohne Basisrevision als Vereinigung, auch bei Löschmarken, Abruf-Merkern und beschädigter Datei?
- `renderer/App.tsx`: Reihenfolge der Effekte und Prüfung des Mail-Schalters nach dem Wechsel. Ist der Readwise-Ablauf daneben genauso betroffen?
- `shared/nowImportant.ts`, `tierOf`: Zusagen bis 14 Tage überfällig Stufe 1, bis 60 Tage Stufe 4 (Nutzerentscheidung, nicht die Entscheidung prüfen, sondern die Umsetzung).
- Tests: `emailStore.vaultSwitch.test.ts`, `dashboardData.test.ts`. Welche Fehler würden sie nicht bemerken?

**Runde 3, 01.01.2027: Umbau auf Einzeländerungen prüfen.** Stand: `27141c2e` plus uneingecheckt `app/src/main/email/{ipc,store}.ts`, `app/src/main/preload.ts`, `app/src/shared/{emailStoreOps,types}.ts`, `app/src/renderer/stores/{emailStore,vaultSettingsStore}.ts`, `app/src/renderer/App.tsx`, `app/src/renderer/utils/{readwiseAutoSync,dashboardSnapshotProvider,dashboardData}.ts`, `app/src/renderer/voice/actions.ts`, `InboxPanel.tsx` und die zugehörigen Tests. Antworten auf F11–F21 stehen unter „Claude-Antwort“. Neue Befunde ab F22 unter „Runde 3“.

**Runde 4, 01.01.2027: nur die Korrekturen zu F22–F31 und F33 prüfen.** Stand `27141c2e` plus uneingecheckt, wie Runde 3, dazu `app/src/main/deviceId.ts`, `app/src/shared/{emailSync,emailMerge}.ts`. Nicht Teil der Runde: weitere Fehler, die schon vor dem Umbau bestanden. Sie bitte nur als Einzeiler sammeln, ohne eigene Nummer. Neue Befunde ab F34 unter „Runde 4“.

## Kontext/Anker

Stand 01.01.2027, HEAD `16f3a659`. Alle kurzen Codepfade unten relativ zu `app/src/`. Geprüft wurden Mailversand, Abruf, Ablage, Verlauf, Einteilen, Jetzt wichtig, Workflow-Auslöser, Dashboard, Brain und die Schnittstellen des Notiz-Agenten. Frühere agy-Reviews zu Mailverläufen und Hermes als Hintergrund. Kein neuer agy-Lauf möglich.

Gegenproben mit synthetischen Daten und den per esbuild im Speicher geladenen Originalfunktionen. Beim Zustand-Store waren Electron-IPC, Einstellungen, Notiz-Store und Zeitmessung simuliert. Speicheraufrufe wurden aufgezeichnet. Keine echten Mails versendet oder Vault-Dateien beschrieben. Die Folgen im Main sind aus dem Code abgeleitet. F01–F06 betreffen Fehler oder widersprüchliche Zustände, F07–F10 Grenzen für die Wiederverwendung.

## Codex-Findings

### F01 — Später Versandabschluss kann die Mailliste eines anderen Vaults ersetzen
Schwere: kritisch  
Stelle: renderer/stores/emailStore.ts:1055,1069,1118–1130,433–443 · main/email/ipc.ts:990–997 · main/email/store.ts:456–463  
Status: [OFFEN]

Reproduziert. Versand aus A starten und die Antwort offenhalten. B vollständig laden, dann Versand für A erfolgreich zurückmelden. Ergebnis im Store war Pfad B mit den Mails von A und der gesendeten Mail aus A. Der Speicheraufruf für A wird korrekt abgewiesen. Beim nächsten Speichern für B erhielt die IPC jedoch die Liste aus A mit der gültigen Revision B1. Bei passender Revision übernimmt der Main die übergebene Liste direkt. So können Inhalte von A in B gelangen und B-Mails lokal verschwinden. Auch ein neuer Entwurf und sein Sicherungstimer werden ohne Identitätsprüfung zurückgesetzt.

Im selben Vault ebenfalls reproduziert. Zwischen Start und Abschluss kam per Nachladen eine neue Mail mit Revision A2 hinzu. Der Speicheraufruf enthielt die alte Liste plus Versandkopie, ohne Neuzugang, mit Revision A2.

Vorschlag: Versandkopie als einzelne Änderung im Ursprungsvault verbuchen. Aktuellen Stand verwenden, nach Message-ID deduplizieren, Entwurf und Timer nur bei passender Identität abschließen. Beide Reihenfolgen mit kontrolliert verzögerter IPC testen. Ein lokaler Ablagefehler darf keinen zweiten Versand auslösen.

### F02 — Verzögerte Notizerstellung verbindet Ziel A mit dem Mailinhalt aus B
Schwere: kritisch  
Stelle: renderer/stores/emailStore.ts:420–425,705–748 · main/email/ipc.ts:2024–2041,2187  
Status: [OFFEN]

Reproduziert. A mit relevanter analysierter Mail ohne Notiz laden, vor Ablauf der 500 ms B mit einer anderen relevanten Mail laden, dann den Timer von A ausführen. Beobachtet wurde der Aufruf `emailCreateNote(A, B-Mail, …)`. Der Timer hält den alten Pfad fest, die Funktion liest die aktuelle globale Liste. Die Pfadprüfung im Main prüft die Freigabe von A. Die Herkunft der Mail wird dabei nicht geprüft. Die spätere Sperre in saveEmails kommt erst nach dem Notizaufruf. Auch die am Ende zurückgeschriebene Listenkopie kann zwischenzeitliche Änderungen verdrängen.

Vorschlag: Timer an die aktive Vault-Sitzung binden und bei Wechsel verwerfen. Mail im Main anhand des Ursprungsvaults und der ID auflösen. Nach jedem asynchronen Schritt nur noch passende Einzeländerungen übernehmen. Test auch mit Wechsel während der ersten von zwei Notizen.

### F03 — Ein älteres Ladeergebnis kann den neueren Vault verdrängen
Schwere: hoch  
Stelle: renderer/stores/emailStore.ts:352–374,388–405,537,637 · renderer/components/DashboardPanel/MorningBriefing.tsx:18–35 · renderer/components/OverduePanel/OverduePanel.tsx:445–449  
Status: [OFFEN]

Reproduziert. Laden A beginnen, Laden B abschließen, A zuletzt auflösen. Der Store endet mit emailsVaultPath A. Abruf und Analyse können ebenfalls ein Nachladen für einen früheren Vault anstoßen. „Jetzt wichtig“ prüft den Pfad beim Lesen, das Morgenbriefing übernimmt die globale Liste direkt. Dort besteht das Risiko einer falschen Anzeige.

Vorschlag: Aktive Vault-Sitzung und Reihenfolge der Ladeaufträge getrennt prüfen, auch bei A → B → A. Veraltete Folgeaktionen verwerfen. Beim Briefing bis zum passenden Datenstand „noch nicht geladen“ anzeigen.

### F04 — Das Morgenbriefing zählt bereits beantwortete Mails
Schwere: hoch  
Stelle: renderer/utils/dashboardData.ts:140–154,286 · renderer/components/DashboardPanel/MorningBriefing.tsx:77,167–176 · shared/emailLabel.ts:70–73,96–110  
Status: [OFFEN]

Reproduziert mit einer direkt adressierten Mail, Relevanz 80, needsReply wahr, IMAP-Flag \Answered, ohne manuelles replyHandled. collectEmailActions liefert einen Eintrag, buildMailLabels liefert answered. Die Dashboard-Auswahl übersieht auch Teamantworten und den Ausschluss bei null Punkten. Dieser Unterschied betrifft die Antwortpflicht. Eine weiterhin offene Sachaufgabe muss getrennt sichtbar bleiben.

Vorschlag: Antwortstatus gemeinsam berechnen. Gegenproben mit Teamantwort, IMAP-Flag, manuellem Abschluss, neuer Rückfrage und offener Zusage.

### F05 — Erneutes Verschieben löscht den hinterlegten Wartegrund
Schwere: mittel  
Stelle: shared/taskTriage.ts:127–132,239–248,259–265 · shared/nowImportant.ts:193–202 · renderer/components/OverduePanel/TriageView.tsx:291–293,339  
Status: [OFFEN]

„Einteilen“ kennt bereits einen freiwilligen Wartegrund. Reproduziert mit decide → waitFor („Liste“) → erneutes postponeRow. Der neu erzeugte Eintrag enthält kein waitFor mehr. Damit entfällt auch die vorzeitige Wiedervorlage über hasArrived in „Einteilen“. „Jetzt wichtig“ kann dieselbe Aufgabe unabhängig davon bei neuer Post wieder zeigen.

Vorschlag: Den Wartegrund bei reinem Aufschub erhalten, bis er ausdrücklich geändert oder erledigt wird. Bei einer Nachricht nur den Eingang melden, bis klar ist, was tatsächlich geliefert wurde.

### F06 — Die Zahl offener Entscheidungen kann beim Fristablauf auf null stehen bleiben
Schwere: mittel  
Stelle: renderer/components/OverduePanel/OverduePanel.tsx:603–614,670–683,1085–1089 · shared/nowImportant.ts:84–86,127–133 · shared/taskTriage.ts:127–132  
Status: [OFFEN]

Codebefund. Der Fünf-Minuten-Takt aktualisiert „Jetzt wichtig“. openDecisions verwendet Date.now() in einem useMemo ohne tick. Bleiben Aufgaben, Einteilung und Mailverlauf identisch, fehlt nach Ablauf der einzigen Wiedervorlage weiterhin der Einstieg in „Einteilen“. Außerdem nutzt lastIncoming nur mail.sent und das Nachrichtendatum. „Jetzt wichtig“ erkennt zusätzlich Gesendet-Ordner und berücksichtigt bei frischen Mails den Abrufzeitpunkt.

Vorschlag: Gemeinsame Zeitbasis und Eingangsregel. Mit simulierter Uhr bei unveränderten Daten die Rückkehr des Knopfes prüfen, zusätzlich verspäteten Abruf und ältere Gesendet-Daten ohne Flag.

### F07 — Mailverlauf und Aufgabenschlüssel sind keine dauerhafte Vorgangskennung
Schwere: hoch  
Stelle: shared/emailThreads.ts:43–68,113–115 · shared/taskTriage.ts:98–103 · renderer/components/OverduePanel/OverduePanel.tsx:430,453–466 · shared/nowImportant.ts:89–95,172–187  
Status: [OFFEN]

Reproduziert. Eine Antwort a@x auf z@x ändert den Verlaufsschlüssel von z@x auf a@x. Nach Umbenennen der Notiz gilt eine zurückgestellte Aufgabe wieder als unentschieden. Die Einteilung liegt lokal je Vault-Pfad. Ähnliche Aufgaben verschiedener Verläufe können vorübergehend dieselbe Anzeigezeile teilen.

Vorschlag: Bei dauerhaften Vorgängen eine eigene stabile Kennung mit getrennten Quellenbezügen verwenden. Zusammenführen und Trennen müssen möglich bleiben. Die vorhandene Anzeigegruppierung darf keine automatische Entscheidung über alle zugehörigen Aufgaben auslösen.

### F08 — Gesendete Aufträge und Rückmeldungen sind nur teilweise erfasst
Schwere: hoch  
Stelle: renderer/stores/emailStore.ts:413–417,505–517,1094–1116 · main/email/ipc.ts:1079,1267,1571–1575 · shared/taskReplies.ts:195–215 · renderer/stores/workflowStore.ts:688–698 · renderer/components/WorkflowCanvas/WorkflowCanvasView.tsx:110,217–222 · renderer/App.tsx:1643–1647  
Status: [OFFEN]

Lokale Antworten speichern inzwischen In-Reply-To und References. Der Abruf liest pro Konto nur den aktiven Ordner. Eine extern gesendete Bitte fehlt daher möglicherweise. Die normale Analyse überspringt gesendete Mails bewusst. Der vorhandene Workflow email.replyReceived setzt eine bekannte gesendete ID und eine analysierte Antwort voraus. Sein Effekt läuft im aktiven Canvas und beobachtet nur die Anzahl aller und relevanter Mails. Wenn eine vorher unanalysierte Antwort als nicht relevant eingestuft wird, können beide Zahlen unverändert bleiben. Eine Rückmeldung aus dem Verlauf belegt zudem keine vollständige Lieferung.

Vorschlag: Mit einer ausdrücklich markierten ausgehenden Bitte beginnen. Pro Empfänger festhalten, was bis wann fehlt. Abwesenheit, Teilantwort und vollständige Lieferung getrennt prüfen. Den erfassten Zeitraum und fehlende Ordner anzeigen. Keine ungefragte Analyse aller Ausgangsmails.

### F09 — „Jetzt wichtig“ kann überfällige eigene Zusagen ausblenden
Schwere: hoch  
Stelle: shared/nowImportant.ts:11,68–81,146–159,184–188 · shared/nowImportant.test.ts:70–75 · renderer/components/OverduePanel/OverduePanel.tsx:619–635 · main/brain/dailyConsolidation.ts:116 · main/noteAgent/skills.ts:1291–1292  
Status: [OFFEN]

Reproduziert für eine nicht fokussierte offene Aufgabe mit eigener Antwort ohne Folgepost und ohne weitere Signale. Am Fälligkeitstag eine Zeile, am nächsten Tag null. Das ist eine gewollte Auswahlregel. Die Aufgabe bleibt in den übrigen Abschnitten. Auch die Obergrenze von sieben Zeilen, die drei offenen Fäden im Brain-Rückblick und das rückblickende day_overview ohne Mailinhalte schließen diese Quellen als alleinige Fristenliste aus.

Vorschlag: Vor jeder Kürzung alle offenen Verpflichtungen prüfen. Explizite Zusage, nachgewiesene Antwort und tatsächliche Erledigung getrennt halten. Test mit acht gleichzeitig fälligen Vorgängen und einer überfälligen Zusage trotz Antwort.

### F10 — Das vorhandene Morgenbriefing kann vor dem ersten Abruf erscheinen
Schwere: mittel  
Stelle: renderer/App.tsx:446–451,523–546,693–702 · renderer/components/DashboardPanel/MorningBriefing.tsx:25–53,76–85 · renderer/stores/workflowStore.ts:290–305,851–879  
Status: [OFFEN]

Das Briefing plant nach der Initialisierung 1,5 Sekunden Verzögerung ein, der erste automatische Mailabruf startet regulär nach 15 Sekunden. Während das Fenster offen ist, können Daten nachlaufen. Frühes Schließen markiert den Tag dennoch als gesehen. Die Tageskennung nutzt UTC. Der unabhängige Workflow-Zeitplan prüft bei aktivem Modul nur den heutigen Termin und vermerkt den Versuch vor Ausführung. Ein am Montag verpasster Wochenlauf wird am Dienstag nicht nachgeholt. Ein fehlgeschlagener Versuch ist kein erfolgreicher Bericht.

Vorschlag: Vorhandenes MorningBriefing mit Datenstand, Abruffehlern und prüfbaren nächsten Schritten ergänzen. Lokalen Kalendertag verwenden. Bei wiederkehrenden Aufträgen zwischen geplant, versucht, erfolgreich und ungeklärt unterscheiden. Nachholen nur bei sicher wiederholbaren Schritten.

### Runde 2

Stand 01.01.2027, HEAD `27141c2e` einschließlich `9104593f`, F04 im Arbeitsbaum. Pfade relativ zu `app/src/`. **Die Speicheränderung würde ich so nicht freigeben.** F11 ist ein neuer Verlustpfad beim Wechsel. F12 und F13 zeigen, warum auch ohne Wechsel eine Revision nur zusammen mit dem zugehörigen vollständigen Bestand übernommen werden darf.

Gegenproben mit esbuild im Speicher und Wegwerf-Ordnern im System-Temp-Verzeichnis. Originale Zustand-Stores für Mail und Vault-Einstellungen, echte `loadEmailStore`, `saveEmailStore`, `mutateEmailStore` und Dateizugriffe. IPC nachgebildet, Antworten gezielt zurückgehalten, UI-Einstellungen, Notizen, Zeitmessung und localStorage simuliert. Versand, Servererfolg und Abruf unten bezeichnen simulierte Antworten bzw. aufgezeichnete Aufrufe. Aussagen über die echten IPC-Handler und React-Effekte beruhen auf Codeprüfung.

### F11 — Wechsel während des Nachladens überschreibt die gerade vereinigte Datei
Schwere: kritisch
Stelle: renderer/stores/emailStore.ts:31–50,413–416,517–525,1200–1207 · main/email/store.ts:460–463,484–491 · shared/emailMerge.ts:348–353 · main/email/ipc.ts:970–977
Status: [OFFEN]

A zeigt x,y. Auf der Platte kommt neu hinzu. Speichern vereinigt korrekt zu x,y,neu. Die Antwort setzt sofort die neue Revision auf die alte Liste. Das anschließende Laden angehalten, einen Versand abgeschlossen und wegen des noch laufenden Speicherns eingereiht, dann B betreten. Die zusätzliche Sicherung beim Wechsel schreibt x,y,gesendet mit der schon passenden Revision. **Auf der Platte fehlt neu**, auch nach Abschluss beider Aufträge. Zweiter Lauf mit zwischenzeitlich gelöschtem x und wartender Sicherung ergab erst y, beim Wechsel wieder x,y samt Löschmarke für x. Bei passender Revision entfällt die Löschprüfung, beim Laden werden nur Dubletten entfernt. Der Test in renderer/stores/emailStore.vaultSwitch.test.ts:196–203 wechselt vor diesem Zwischenstand und erzeugt keinen Revisionskonflikt.

Vorschlag: Nach einer Vereinigung die neue Revision erst mit dem vollständigen Ergebnis veröffentlichen. Die Wechsel-Sicherung über dieselbe Warteschlange mit festgehaltenen Änderungen führen. Beide Abläufe als Dateitests mit gesperrtem Nachladen aufnehmen.

### F12 — Ohne Wechsel verschluckt das Nachladen die wartende Versandkopie
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:31–50,454–474,503–525,1185–1212 · renderer/stores/emailStore.vaultSwitch.test.ts:81–105
Status: [OFFEN]

Wieder x,y im Speicher und zusätzlich neu auf der Platte. Ersten Schreibauftrag vor der Ablage angehalten, Versand abgeschlossen. Im Speicher stand x,y,gesendet. Ersten Auftrag freigegeben. Dessen Vereinigung lädt x,y,neu und ersetzt damit die Liste, bevor der zweite Auftrag seine Daten liest. Beide Vorgänge meldeten Erfolg, Datei am Ende x,y,neu. Der Entwurf wurde bereits entfernt. Die Tests prüfen Nachladen vor Abschluss des Versands und den Transportstatus bei Ablagefehler, diese Reihenfolge fehlt.

Vorschlag: Ausstehende Änderungen unabhängig von der austauschbaren Liste halten und nach jedem Laden erneut anwenden. Insbesondere die Versandkopie als eigene Operation im Main speichern. Im Test die Datei nach beiden Promises prüfen.

### F13 — Lokales Entfernen übernimmt die Revision bisher ungesehener Mails
Schwere: kritisch
Stelle: renderer/stores/emailStore.ts:1386–1400 · main/email/ipc.ts:1021–1039 · main/email/store.ts:460–463,510–528 · renderer/stores/emailStore.vaultSwitch.test.ts:205–214
Status: [OFFEN]

E3 prüft inzwischen den Pfad. Im selben Vault löscht der Main auf dem frischen Bestand, der Renderer filtert seinen älteren und übernimmt die Revision des frischen. Gegenprobe mit nachgebildetem Löschhandler über die echte Mutation ergab nach dem Löschen von x auf Platte neu,z,y, nach gewöhnlichem Speichern nur z,y. Selbst bei null Treffern liefert die Mutation die aktuelle Revision zurück (main/email/store.ts:519–520). Der Test gibt eine fremde Revision bei bereits offenem B zurück.

Vorschlag: Nur bei nachweislich identischem Ausgangsstand lokal fortschreiben, sonst vollständigen Stand samt Revision abgleichen. Auch null Treffer und einen parallelen Abruf testen.

### F14 — Ein Nachtrag ohne Abruf zieht den eigenen Merker auf das andere Gerät vor
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:225–233 · main/email/ipc.ts:976,990–998,1113–1125 · main/email/store.ts:301–324,460–479 · shared/emailMerge.ts:459–468 · renderer/stores/emailStore.vaultSwitch.test.ts:39–44
Status: [OFFEN]

Gegenprobe mit eigenem Merker 01.01. und fremdem 01.02. für denselben Schlüssel. Eine einzelne Mail mit leerem Merker, Basis null und eigener Geräte-ID gespeichert. Danach standen beide auf 01.02. Die Vereinigung bildet das Maximum aller Geräte und schreibt es als eigenen Fortschritt zurück. Damit kann der nächste inkrementelle Abruf das Zwischenfenster auslassen. Auch normale Revisionskonflikte nehmen diesen Weg. Der Testadapter lässt die Geräte-ID weg.

Vorschlag: Nur den vom Aufrufer gelieferten eigenen Merker in das Gerätefach schreiben, das gemeinsame Maximum separat ableiten. Bei leerem Nachtrag bestehende Fächer unverändert lassen. Mit zwei Geräten und mehreren Ordnern testen.

### F15 — Eine alte Ladeantwort füllt die Liste im erneut betretenen A trotz ausgeschalteter Mail
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:398–399,419–438,464–495,790–812 · renderer/App.tsx:523–542 · renderer/stores/emailStore.vaultSwitch.test.ts:157–170
Status: [OFFEN]

Laden A angehalten, B und A jeweils nur mit `enterVault` betreten, alte Antwort freigegeben. Drei alte Mails erschienen wieder. Das ist bei ausgeschalteter Mail relevant, weil dann kein neues Laden folgt. Der Vergleich mit der letzten angewandten Antwort entwertet den alten Auftrag beim Wechsel nicht. Auch die Timer prüfen nur den Pfad. Im vorhandenen Test sind B und das zweite A bereits fertig geladen. Bei zwei Aufträgen im selben A kann außerdem der ältere vor dem jüngeren noch automatische Aktionen planen.

Vorschlag: Bei jedem tatsächlichen Wechsel eine Generation erhöhen und sie auch an Timer und laufende Notizschleifen binden. Doppelte Ladeaufträge koordinieren und automatische Aktionen einmal für den gültigen Stand ausführen. Beide Wechsel ohne Laden und beide Antwortreihenfolgen testen.

### F16 — Verschieben und Gelesen-Markierung gehen bei A → B → A verloren
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:220–246,421–428,990–1011,1343–1350,1369–1383
Status: [OFFEN]

Verschieben von x in A gestartet, B und wieder A betreten, vor dem Laden von A Erfolg mit neuer UID 42 geliefert. Ergebnis Erfolg, auf Platte weiter INBOX. Der leere Bestand mit passendem Entwurfspfad gilt als aktuell, die Änderung per `map` trifft nichts. Zweite Probe mit vollständig neu geladenem A und verspätetem Erfolg von `setSeen` ergab Erfolg und leere Flags auf Platte. Die optimistische Änderung war beim Nachladen verschwunden. Bei Fehler setzt der Rückweg sogar das gesamte alte Flag-Array zurück, einschließlich inzwischen geänderter anderer Flags.

Vorschlag: Serverergebnisse unter der Vault-Sperre gezielt auf die betroffene Mail anwenden, bei Verschiebungen Quellordner und UID prüfen. Bei Gelesen nur das einzelne Flag ändern und spätere Bedienung berücksichtigen. Beide Wechselzeitpunkte testen.

### F17 — Abruf von A verwendet nach dem Vorladen den Merker von B
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:564–570,589–595,602–615 · main/email/ipc.ts:1062,1113–1125,1348–1356
Status: [OFFEN]

Erstes Laden innerhalb von `fetchEmails(A)` angehalten, B mit eigenem Merker geladen, A freigegeben. Aufgezeichneter Aufruf für A enthielt den Merker aus B. Der Main verwendet ihn für das Zeitfenster und übernimmt die übergebene Karte als Ausgangspunkt für die Speicherung. Auch ein verworfenes Laden beendet den Abruf nicht. Fehler und Erfolgszeiten werden vor der späteren Pfadprüfung veröffentlicht.

Vorschlag: Nach dem Warten Generation und erfolgreich geladenen Ursprung prüfen. Merker im Main aus diesem Vault lesen. Auch Statusmeldungen dem Auftrag zuordnen. Test mit verschieden weit fortgeschrittenen Merkern und abgebrochenem Laden.

### F18 — Beschädigte Datei bleibt erhalten, die ungesicherte Kopie geht beim Wechsel verloren
Schwere: hoch
Stelle: main/email/store.ts:443–453 · renderer/stores/emailStore.ts:227–235,413–425,440–451,529–542,1185–1212 · renderer/stores/emailStore.vaultSwitch.test.ts:95–105
Status: [OFFEN]

Nach gültigem Laden die Testdatei auf eine öffnende geschweifte Klammer gekürzt. Nachladen und Speichern erkannten den Schaden. Versand meldete Erfolg, die Kopie lag noch im Speicher. Wechsel nach B entfernte Liste und Konflikt, die Datei blieb beschädigt und unverändert. Ohne wartenden Auftrag gibt es keinen weiteren Sicherungsversuch. Bei Abschluss erst in B wird auch das negative Ergebnis des Nachtrags ignoriert. Der Transporterfolg ist richtig, bei fehlender Serverkopie kann der lokale Nachweis fehlen.

Vorschlag: Versandstatus und Ablagestatus getrennt anzeigen. Ungesicherte Änderungen je Vault bis zur erfolgreichen Ablage oder bewussten Verwerfung aufbewahren. Test mit beschädigter Datei vor und nach Wechsel, Wiederherstellung und erneutem Ablegen ohne erneuten Versand.

### F19 — Späte Vault-Einstellungen bestehen die neue Mail-Prüfung mit falschen Schaltern
Schwere: hoch
Stelle: renderer/stores/vaultSettingsStore.ts:34–55 · renderer/App.tsx:458–468,525–542
Status: [OFFEN]

Im echten Einstellungsstore A angefordert, B ohne Einstellungsdatei fertig geladen, danach A mit Mail und Readwise aktiv aufgelöst. Ergebnis Pfad B, geladen, beide Schalter an. Der Pfad wird vor dem Warten gesetzt, die späte Antwort ersetzt nur Eigenschaften. Somit bestehen sämtliche Prüfungen in App.tsx:535–536 und Setup und Laden können für B starten.

Vorschlag: Für jeden Einstellungsauftrag eine Nummer vergeben, bei Erfolg, fehlender Datei und Fehler nur den letzten Auftrag anwenden. A → B und A → B → A einschließlich der Aufrufe von Setup und Laden prüfen.

### F20 — Laufender Readwise-Abgleich veröffentlicht Baum und Notizen im falschen Vault
Schwere: hoch
Stelle: renderer/App.tsx:465–485,486–501,513–521
Status: [OFFEN]

Der alte Schalter aus dem Render plant zunächst nur Timer. Das Aufräumen vor Ablauf der zehn Sekunden kann diesen Start verhindern. Ein bereits gestarteter Abgleich von A läuft dagegen weiter. Nach Wechsel zu B setzt er den gemeinsamen Zeitstempel, installiert den Baum von A und fügt Notizen aus A dem aktuellen Store hinzu. Der IPC-Aufruf selbst behält den Pfad A. Ein Schreiben dieser Dateien nach B ist damit nicht belegt.

Vorschlag: Vor dem Start aktuelle Einstellungen prüfen und nach jedem Warten vor Store-Änderungen die Generation abgleichen. Test mit Wechsel während Sync, Verzeichnislesen und Notizaufbereitung.

### F21 — Sprachbriefing behält bei gleicher Anzahl die falsche offene Mail
Schwere: mittel
Stelle: renderer/voice/actions.ts:243–280 · renderer/utils/dashboardSnapshotProvider.ts:40,50–51,104–113 · renderer/utils/dashboardData.test.ts:16–37
Status: [OFFEN]

Bei zwei Mails das Flag `\Answered` von b nach a verschoben. Die echte Auswahl wechselte von a@x auf b@x. Beide erzeugen die Mailrevision 63. Bei sonst gleichen Eingaben liefert der Provider bis zu 60 Sekunden den alten Stand oder teilt die laufende Berechnung. Die Sprachkarte liest daraus die ersten drei Mails. Die Tests rufen nur die Auswahl direkt auf.

Vorschlag: Revision aus den tatsächlich verwendeten geordneten Maildaten bilden oder die Mailauswahl beim Erstellen der Karte frisch einsetzen. Zwei Briefings mit gleich vielen, aber unterschiedlichen offenen Mails testen.

#### Tragfähige Teile und Prüfgrenzen

- Die Vereinigung ohne Basis behielt in der Gegenprobe verschiedene IDs und unterdrückte x mit Abruf vor der Löschmarke. Ungültiges JSON blieb unangetastet (main/email/store.ts:443–463, shared/emailMerge.ts:348–366). Die Gegenbeispiele F11 und F13 betreffen den direkten Ersatz mit passender Revision.
- Bei zwei Ladeaufträgen wurde eine ältere Schadensmeldung nach neuerem erfolgreichem Laden verworfen. Ein neuerer Schaden blockierte auch das ältere normale Ergebnis (renderer/stores/emailStore.ts:438–464). Der unmittelbare Wechsel zu einem anderen Pfad leert den Bestand vor dem Mail-Effekt. Die Notizschleife prüft den Pfad vor jedem Aufruf und setzt Marken auf der aktuellen Liste (renderer/App.tsx:523–542, renderer/stores/emailStore.ts:421–428,808–828). Das schützt den einfachen Wechsel nach B.
- F04 besteht alle vier Testgruppen aus renderer/utils/dashboardData.test.ts:16–37, im Speicher mit Node-Assertions ausgeführt. Die Auswahl verlangt den gemeinsamen Zustand `reply` (renderer/utils/dashboardData.ts:140–151, shared/emailLabel.ts:96–110). Eigene Adressen werden in renderer/components/DashboardPanel/DashboardView.tsx:206–211, renderer/components/DashboardPanel/MorningBriefing.tsx:33–38 und renderer/voice/actions.ts:246–257 übergeben. F21 betrifft die Wiederverwendung des Ergebnisses.
- F09 mit den Helfern aus shared/nowImportant.test.ts:9–28 und echter Antwortlogik gegen eine in fünf Tagen fällige Vergleichsaufgabe geprüft. Bei 14 Tagen Rückstand davor, bei 15 und 60 dahinter, bei 61 entfallen. Das entspricht shared/nowImportant.ts:56–57,68–77,170–171,185–189. Die bisherigen Beispiele in shared/nowImportant.test.ts:70–77 grenzen den Stufenwechsel nicht ein. Die vorhandenen Ausnahmen für freiwillige und kurzlebige Aufgaben sowie Fokus und Wiedervorlage bleiben bestehen (shared/nowImportant.ts:69–72,130–148).
- Keine echten Vaults, Profile, Mails, Server, Modelle oder Dev-App. Keine Prüfung realer Electron-Zustellung, React-Terminierung, Sync-Übertragung oder tatsächlicher Readwise-Schreibvorgänge. Keine vollständige Testsuite, Typprüfung oder Build. Keine Aussage über die Häufigkeit der erzwungenen Reihenfolgen.

### Runde 3

01.01.2027, Arbeitsbaum auf `27141c2e`. Pfade ab `app/src/`, Vergleichsstellen mit `HEAD` bezeichnen die Fassung vor dem Umbau. **Keine Freigabeempfehlung.** Die ursprünglichen Verluste ganzer Listen ließen sich nicht mehr auslösen. Die Einzeländerungen können aber jüngere Entscheidungen überschreiben, gelöschte Kopien zurückbringen und Erfolg für nicht gespeicherte Änderungen melden.

#### Nachprüfung der elf Befunde

- **F11 behoben.** Fremde Mail hinzugefügt, Nachladen angehalten, gesendet, B betreten. In A blieben neu,x,y,gesendet. Im zweiten Lauf blieb y gelöscht und die Löschmarke erhalten. Kein Schreiben der alten Liste mehr (renderer/stores/emailStore.ts:226–256,440–464, main/email/store.ts:509–516). Andere Löschfälle siehe F23/F24.
- **F12 behoben.** Während blockierter Ablage eine weitere Kopie eingereiht. Nach Freigabe enthielten Datei und Anzeige beide Neuzugänge (renderer/stores/emailStore.ts:26–46,228–246,489–500,1147).
- **F13 behoben.** Nach fremdem Zugang, lokalem Entfernen und weiterer Projektänderung blieb der Zugang erhalten. Auch bei null Treffern folgt Nachladen statt Revisionsübernahme (renderer/stores/emailStore.ts:1329–1345, main/email/store.ts:523–537).
- **F14 behoben.** Zwei verschiedene Gerätemerker blieben bei einer Projektänderung unverändert (main/email/store.ts:509–516). Der erste Start ohne eigenes Fach ist separat zu betrachten, siehe F33.
- **F15 nicht vollständig behoben.** Die alte Ladeantwort selbst wurde bei A → B → A ohne erneutes Laden verworfen, Liste leer. Ein alter Abruf kann aber ein neues Laden im zweiten Besuch auslösen (renderer/stores/emailStore.ts:455,469–476,584–592, F26).
- **F16 behoben für die beiden gemeldeten Wechsel.** Verschieben vor und Gelesen nach dem erneuten Laden ergaben auf Platte Archiv, UID 42 und `\Seen` (renderer/stores/emailStore.ts:973,1286–1326, shared/emailStoreOps.ts:31–35). Weitere Serverfälle siehe F27/F30.
- **F17 behoben.** Aufgezeichnete Abrufargumente nach Pfad und Konten waren nur 5 und `incremental`. Main liest selbst und bricht bei unlesbarer Datei ab (renderer/stores/emailStore.ts:562–567, main/preload.ts:807–808, main/email/ipc.ts:1033–1049).
- **F18 behoben innerhalb der Sitzung für eine Kopie.** Datei auf `{` gekürzt, Versand, Wechsel, Datei wiederhergestellt, A geladen. Kopie nachgetragen, kein zweiter Versand. Die Warteliste existiert nur im Speicher (renderer/stores/emailStore.ts:210,238–250,490–500,1147). F28 betrifft mehrere Kopien.
- **F19 behoben.** B ohne Einstellungen zuerst fertig, danach A mit beiden Schaltern an. B behielt beide aus (renderer/stores/vaultSettingsStore.ts:37–57).
- **F20 behoben für die gemeldeten Store-Schreibvorgänge.** Bei ungültig gewordenem Lauf während Sync kein Zeitstempel, Baum oder Notizeintrag. Bei Wechsel während des Verzeichnislesens blieb nur der Zeitstempel, während des Dateilesens zusätzlich der zuvor gesetzte Baum (renderer/App.tsx:474–489, renderer/utils/readwiseAutoSync.ts:20–35).
- **F21 behoben.** Bei gleicher Dringlichkeit lieferten a und b verschiedene Schlüssel, die Sprachkarte verwendet diese Revision (renderer/utils/dashboardSnapshotProvider.ts:69–73, renderer/voice/actions.ts:246–267). Geänderter Betreff oder Absender bei identischer ID bleibt außerhalb des Schlüssels (renderer/voice/actions.ts:295).

#### Neue Fehler im Umbau

### F22 — Nachholen überschreibt die jüngere Projektentscheidung aus dem Sync
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:238–246,490–500,1047–1052 · shared/emailStoreOps.ts:46–50 · main/email/store.ts:509–516,577–585 · shared/emailMerge.ts:239–245
Status: [OFFEN]

Schreiben von „alt“ scheitern lassen. Über `mergeIncomingEmailStore` danach „remote“ mit späterem Zeitstempel eingespielt und auf Platte geprüft. Beim nächsten Laden zeigte und speicherte der Store wieder „alt“ samt älterem Zeitstempel. Die Sperre ordnet die Schreibaufrufe, die neue Operation ignoriert aber die zeitliche Reihenfolge der Entscheidungen. Auch `replyHandled` vergleicht die Zeit nicht (shared/emailStoreOps.ts:37–41), wird allerdings bei gemeldetem Fehler verworfen (renderer/stores/emailStore.ts:1031).

Vorschlag: Für Anzeige und Ablage dieselben Zeit- und Gleichstandsregeln wie beim Sync verwenden. Den Rettungstest in renderer/stores/emailStore.conflict.test.ts:71–99 um eine neuere Gegenentscheidung einschließlich Rückkehr zu „automatisch“ ergänzen.

### F23 — Nachgetragene Versandkopie übergeht eine neuere Löschmarke auf Platte
Schwere: hoch
Stelle: shared/emailStoreOps.ts:60–68 · main/email/store.ts:509–516,523–534 · shared/emailMerge.ts:348–353 · renderer/stores/emailStore.ts:489–500
Status: [OFFEN]

Versandkopie wegen Schreibfehler offen gehalten, anschließend per echter Sync-Vereinigung eine jüngere Löschmarke für dieselbe ID übernommen. Vor dem Nachholen fehlte die Mail. Danach enthielt die Datei sowohl die Kopie als auch die jüngere Löschmarke. Hier gab es keinen frischen Serverabruf. `applyEmailOps` erhält nur die Liste. Der Rettungstest in renderer/stores/emailStore.vaultSwitch.test.ts:322–342 stellt den alten Inhalt ohne konkurrierende Löschung wieder her.

Vorschlag: Löschmarken auch beim Anwenden und Anzeigen offener Kopien auswerten. Eine alte, bewusst gelöschte Kopie abschließend aus der Warteliste nehmen. Mit neuerem Grabstein und separat mit echtem späterem Abruf testen.

### F24 — Späte Schreibbestätigung bringt eine entfernte Mail nur in der Anzeige zurück
Schwere: hoch
Stelle: main/email/ipc.ts:994–1002 · renderer/stores/emailStore.ts:245–255,472–495,1332–1345 · renderer/stores/emailStore.conflict.test.ts:50–60
Status: [OFFEN]

Kopie mit UID 0 wirklich abgelegt, Antwort verzögert wie während der Kontaktübernahme. Dann lokal gelöscht und das Laden des bereits bereinigten Standes angehalten. Erst die Schreibbestätigung, dann die Ladeantwort freigegeben. Datei x,y, Anzeige x,y,gesendet, **identische Revision**. Das Löschen entfernt offene Änderungen, die späte Bestätigung legt sie über `settled` wieder auf jede laufende Ladung. Der Test kennt nur eine Antwort von vor dem Speichern. Hier stammt die Antwort von nach dem Löschen. Lokales Entfernen ist für UID 0 erreichbar (renderer/components/InboxPanel/InboxPanel.tsx:1050,1125).

Vorschlag: Bestätigungen nur über nachweislich ältere Schnappschüsse legen. Bei unklarer Reihenfolge frisch laden und Löschungen auch gegenüber laufenden Bestätigungen ordnen. Beide Antwortfolgen samt Liste, Datei und Revision prüfen.

### F25 — Alte Dubletten machen Haken und Verschieben zu scheinbaren Erfolgen
Schwere: hoch
Stelle: main/email/ipc.ts:972–979 · main/email/store.ts:496–516 · shared/emailStoreOps.ts:31–41,70–73 · renderer/stores/emailStore.ts:252–255,973–974,1031
Status: [OFFEN]

Datei mit zweimal x, zuerst UID 1 ohne Analyse, dann neuerer Abruf UID 88 mit Analyse. Laden wie im IPC mit `dedupeEmailsById` ergibt UID 88. Haken meldete true, anschließend Verschieben mit Ziel-UID 90 ebenfalls Erfolg. Anzeige Archiv mit Haken, Datei zweimal INBOX ohne Haken, Revision gleich. Der Main prüft nur den ersten Rohdatensatz. Bei wirkungsloser Operation entfällt sogar das nachgeschaltete Entdoppeln. Der frühere Renderer speicherte die bereits zusammengeführte Liste (HEAD renderer/stores/emailStore.ts:505–512).

Vorschlag: Vor dem Anwenden genau wie beim Laden entdoppeln. Je Operation zwischen schon erfüllt, angewandt, Ziel fehlt und widersprüchlichem Ausgangsort unterscheiden. Der Dublettentest main/email/store.test.ts:291–297 prüft einen schreibenden Mutator, keinen solchen wirkungslosen Auftrag.

### F26 — Alter Abruf startet die Analyse im falschen Besuch
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:276–291,468–476,582–593,606–611,661–673,686–702 · renderer/App.tsx:494–511 · HEAD renderer/stores/emailStore.ts:612–620
Status: [OFFEN]

**Neu** ist der Weg A → B. Abruf A mit einer neuen Mail erfolgreich, anschließendes Laden angehalten, B betreten, Antwort freigegeben. Das Laden verwirft die Antwort korrekt. Danach erfasst `scheduleAuto` aber die Generation von B für den Auftrag aus A. Nach 500 ms wurde `emailAnalyze(A)` bei offenem B aufgerufen. Vorher prüfte der Timer zusätzlich den Pfad. Der gemeinsame Timer kann dabei auch die Planung von B ersetzen.

**Schon vorher möglich** war A → B → A. Den Abruf selbst angehalten, beide Wechsel ohne Laden vollzogen, dann Erfolg gemeldet. Die leere Liste wurde wieder x,y. Der Abruf startet eine neue Ladung mit aktueller Generation, auch wenn der Mail-Effekt in A ausbleibt. Bei Analyseabschluss steht dieselbe reine Pfadprüfung. Die Tests in renderer/stores/emailStore.vaultSwitch.test.ts:177–192,274–285 trennen späten Abruf und späte Ladung.

Vorschlag: Generation beim Start von Abruf und Analyse festhalten. Vor und nach dem Nachladen, vor der Timerplanung und beim Ausführen prüfen. Die Ablage im Ursprung darf unabhängig davon fertig werden.

### F27 — Wartende Flag-Aufträge behalten die alte UID und Fehler rollen falsch zurück
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:937–974,1280–1326 · renderer/stores/emailStore.vaultSwitch.test.ts:296–313
Status: [OFFEN]

Neu mit der Warteschlange reproduziert. Gelesen angehalten, Ungelesen eingereiht, inzwischen erfolgreich nach Archiv/42 verschoben. Beide Flag-Aufrufe gingen an INBOX/1, der zweite erst nach dem Umzug. `onServer` verwendet das beim Klick festgehaltene Objekt. Getrennte Probe mit zwei abgelehnten Klicks aus ungelesenem Zustand ergab lokal gelesen, Datei ungelesen. Beim zweiten Fehler wird der erste, ebenfalls gescheiterte Zwischenstand hergestellt. Dieses Rücksetzproblem bestand prinzipiell vorher (HEAD renderer/stores/emailStore.ts:1344–1375). Der Test lehnt nur einen Klick ab.

Vorschlag: Verschieben und Flags je Mail gemeinsam ordnen, bestätigten Ort bei Ausführung ermitteln und die Anzeige aus dem letzten bestätigten Zustand plus noch offenen Klicks ableiten. Alle vier Erfolgskombinationen und Verschieben dazwischen testen.

### F28 — Nachholen in A löscht die Warnung für B
Schwere: mittel
Stelle: renderer/stores/emailStore.ts:248–252,454–462,1144–1147 · renderer/components/InboxPanel/InboxPanel.tsx:661–664,1619–1624
Status: [OFFEN]

Je eine Kopie in A und B scheitern lassen. Bei B stand `localCopyPending` auf true. Nur A repariert und geladen. Danach stand beim Betreff B false, Datei B enthielt weiterhin nur b. Jede bestätigte Versandoperation löscht den globalen Hinweis vor der Pfadprüfung. Auch der Betreff des anderen Vaults bleibt beim Wechsel im Store.

Vorschlag: Ausstehende Kopien nach Vault und Versand-ID führen, passende Hinweise beim Betreten ableiten. Den Einzelfall aus renderer/stores/emailStore.vaultSwitch.test.ts:322–342 mit zwei getrennten Fehlern und umgekehrter Reparaturfolge wiederholen.

#### Schon vor dem Umbau vorhandene Fehler

### F29 — Ein älterer Abruf überschreibt bestätigte Flags und meldet verschobene Mails als verschwunden
Schwere: hoch
Stelle: shared/emailSync.ts:87–126 · main/email/ipc.ts:1136–1141,1307–1325 · HEAD main/email/ipc.ts:1320–1336
Status: [OFFEN]

Mit `diffKnownMessages` für x eine Änderung auf `\Flagged` und für y das Fehlen in INBOX ermittelt. Vor dem Schreiben x als gelesen markiert und y nach Archiv/42 verschoben. Der originale Schreibblock des Abrufs hinterließ x nur mit `\Flagged` und y in Archiv/42 mit `missingOnServer: true`. Der Vergleich basiert auf dem Startbestand, die Anwendung prüft lediglich die ID. Damit wird y sogar zur lokalen Entfernung angeboten (renderer/components/InboxPanel/InboxPanel.tsx:609,1050,1662). F17 testet nur die Argumente des Aufrufs (renderer/stores/emailStore.vaultSwitch.test.ts:314–320).

Vorschlag: Beim Schreiben Startstand, aktuelle Mail und Serverbeobachtung je Feld vergleichen. Fehlend nur bei unverändertem Konto, Quellordner und UID setzen. Beide Zwischenänderungen im Abruf-Test erzwingen.

### F30 — Fehlende Ziel-UID wird durch die UID des Quellordners ersetzt
Schwere: hoch
Stelle: main/email/ipc.ts:402–418,559–584 · renderer/stores/emailStore.ts:953–974,985–999,1292–1304 · HEAD renderer/stores/emailStore.ts:1010 · app/node_modules/imapflow/lib/imap-flow.js:3428–3434 und lib/commands/move.js:30–58
Status: [OFFEN]

Verschieben mit Erfolg ohne `newUid` simuliert. Nächster Flag-Aufruf ging an Archiv/1, obwohl 1 nur für INBOX bekannt war. Damit kann eine andere Mail im Ziel getroffen werden. Auch der Anhangsabruf verwendet dieses Paar. Zusätzlich kann die installierte Bibliothek false zurückgeben. Der Handler meldet auch dafür Erfolg, sofern keine Ausnahme fliegt. Die neue Quellprüfung in shared/emailStoreOps.ts:31–32 kann beides nicht erkennen. Der Wechseltest in renderer/stores/emailStore.vaultSwitch.test.ts:286–294 liefert immer UID 42.

Vorschlag: Negatives Ergebnis ablehnen. Bei bestätigtem Umzug ohne Zuordnung Ziel-UID als unbekannt führen und vor weiteren UID-Aktionen im Ziel auflösen. Mit einer fremden Mail gleicher UID im Ziel testen.

### F31 — Neuanalyse entfernt die Workflow-Marke
Schwere: hoch
Stelle: main/email/ipc.ts:1560–1562,1581–1597,1787–1805 · HEAD main/email/ipc.ts:1602–1607,1802–1818 · renderer/stores/workflowStore.ts:685–715,750
Status: [OFFEN]

Den originalen Analyse-Schreibblock gegen eine Mail mit `workflowRuns` und `replyHandled` ausgeführt. Der Haken blieb, die Laufkennung fehlte danach. Die neue Analyse ersetzt das Objekt und übernimmt nur die Antwortmarken. Damit entfällt eine Sperre gegen erneutes Ausführen. Der Test in renderer/stores/emailStore.vaultSwitch.test.ts:147–159 endet vor einer erneuten Analyse.

Vorschlag: Laufkennungen aus dem frischen Bestand wie die Antwortmarken übernehmen. Zwischen Analysebeginn und Ablage einen Workflow abschließen und danach die Auslösebedingung prüfen.

### F32 — Frischer Notizindex übersieht eine inzwischen eingetroffene Notiz
Schwere: mittel
Stelle: main/email/mailNoteIndex.ts:12,93–116,120–125 · main/email/ipc.ts:2009,2025–2028,2165–2185 · HEAD main/email/ipc.ts:2022,2038
Status: [OFFEN]

Leeren Index aufgebaut, danach außerhalb der lokalen Anlage eine synthetische Markdown-Datei mit passender `email-id` unter anderem Namen eingespielt. Sofortige Suche lieferte null, nach Indexreset denselben Pfad. Innerhalb der 15 Sekunden wird ein unbekannter Treffer nicht neu gesucht. Bei anderem Zieldateinamen greift die exklusive Anlage nicht als Dublettenschutz. Nachgestellt ist der verpasste Treffer, die zweite Anlage ist aus dem Handler abgeleitet. Zwei gleichzeitige lokale Aufträge mit identischer ID unter `withMailNoteLock` und `rememberMailNote` ergaben dagegen nur eine Anlage (main/email/mailNoteIndex.ts:27–36,120–125).

Vorschlag: Index bei extern hinzugekommenen Notizen aktualisieren oder vor Anlage negative Treffer revalidieren. Test mit warmem Index und anders benannter Datei zwischen zwei Suchen. Die Renderer-Tests in renderer/stores/emailStore.vaultSwitch.test.ts:113–145 ersetzen den Notizhandler.

### F33 — Zwei erste Aufrufe können verschiedene Gerätekennungen erhalten
Schwere: mittel
Stelle: main/deviceId.ts:18–41 · main/email/ipc.ts:951–952,1033–1049,1335–1343,1524 · HEAD renderer/stores/emailStore.ts:564–568 · shared/emailMerge.ts:433–440
Status: [OFFEN]

Zwei parallele Aufrufe der originalen `getDeviceId` mit leerem Wegwerf-Verzeichnis als simuliertem userData ergaben unterschiedliche IDs. Beide passieren die Cacheprüfung vor dem ersten Warten. Laden und Abruf können daher beim ersten Start mit verschiedenen Gerätefächern arbeiten. Die Funktion war schon vorher unsynchronisiert. Der neue Abruf wartet im Fenster nicht mehr auf ein erstes Laden (renderer/stores/emailStore.ts:540–566). Keine konkrete übersprungene Mail nachgewiesen.

Der Rückfall auf den gemeinsamen Merker bei fehlendem eigenen Fach ist ausdrücklich vorgesehen (shared/emailMerge.ts:424–440, shared/emailMerge.test.ts:302–315). In der Gegenprobe mit zwei Fächern erhielt das dritte Gerät das gemeinsame Maximum. Bei ganz leerem Bestand gilt das dreitägige Erstfenster (main/email/ipc.ts:1096–1112). F14 prüft bereits vorhandene Fächer (renderer/stores/emailStore.vaultSwitch.test.ts:266–272).

Vorschlag: Eine laufende Initialisierung gemeinsam abwarten. Bei parallelem Erststart dieselbe ID für beide Rückgaben, Datei und ersten gespeicherten Merker prüfen.

#### Wiederholung, Reihenfolge und Grenzen der Prüfung

- Die sieben Einzeloperationen ergaben bei direkter Wiederholung auf passenden Testdaten denselben Inhalt, bei `sent` mit dem tatsächlich gesetzten `sent: true` (shared/emailStoreOps.ts:29–75, renderer/stores/emailStore.ts:1106–1120). Das gilt nicht allgemein für Stapel. Auf leerer Liste erst ungelesen für s, dann gesendetes s mit `\Seen` ergibt beim ersten Durchgang gelesen, beim zweiten ungelesen. Zwei Verschiebungen in umgekehrter Abhängigkeit ergaben erst den Zwischenordner, dann das Endziel. Das sind Funktionsgegenproben, kein Nachweis dieser Klickfolge in der Oberfläche. Der Main quittiert auch übersprungene Operationen pauschal (main/email/store.ts:496–516). Der Warteschlangentest bündelt verschiedene IDs (renderer/stores/emailStore.conflict.test.ts:100–120).
- Die Gegenproben liefen mit esbuild im Speicher und temporären Verzeichnissen außerhalb des Repos. Verwendet wurden die echten Stores, Dateiablage, Sync-Vereinigung und der Notizindex. Für F29 und F31 wurden die genannten Schreibblöcke direkt aus der aktuellen IPC-Datei geladen und mit synthetischen Eingaben ausgeführt. Electron, Server, Modell, UI-Einstellungen, lokale Entwürfe und Zeitmessung waren simuliert. Bei F20 wurde die Gültigkeitsfunktion vorgegeben, bei F21 die Revisionsfunktion isoliert geprüft.
- Keine echten Mails, Vaults oder Profile, keine GUI, keine echte IPC-Zustellung, kein Netzabgleich, kein Prozessabbruch und keine Mehrprozessprobe. Keine Aussage über die Häufigkeit der erzwungenen Abläufe. Tests im Arbeitsbaum gelesen und gezielte Gegenproben separat ausgeführt, keine vollständige Vitest-Suite, Typprüfung oder Build.

### Runde 4

01.01.2027, Arbeitsbaum auf `27141c2e`, Pfade ab `app/src/`. **Empfehlung: Diesen Stand noch nicht einchecken.** Insbesondere F34–F37 betreffen dauerhaft gespeicherte Entscheidungen oder das Ziel eines Serverauftrags. Einen erneuten Verlust ganzer Maillisten habe ich in diesen Abläufen nicht beobachtet. F32 blieb auftragsgemäß ausgeklammert.

#### Wiederholung der Gegenproben

- **F15 nicht vollständig behoben.** Alte Ladeantwort und alter Abruf nach A → B → A ohne neues Laden ließen A leer. Eine späte Löschantwort füllt A weiterhin (renderer/stores/emailStore.ts:494–506,615–623,1376–1391, F40).
- **F22 behoben für jüngere Marken.** Nach fehlgeschlagener Ablage und Sync blieb „remote“ auf Platte und im Fenster. Ein erneuter Klick erhöhte eine vorgehende Marke um 1 ms (shared/emailStoreOps.ts:15–21,49–58, renderer/stores/emailStore.ts:1092–1097). Gleichstand siehe F34.
- **F23 nicht vollständig behoben.** Eine vor dem Fehler bereits erzeugte Kopie blieb nach neuerer Sync-Löschung weg. Bei später Versandantwort kehrt sie zurück (shared/emailStoreOps.ts:72–83, renderer/stores/emailStore.ts:1151–1165, F35).
- **F24 behoben.** Nach echtem Schreiben und Löschen beide Antwortfolgen erzwungen. Datei und Anzeige jeweils x,y ohne Versandkopie (renderer/stores/emailStore.ts:247–258,498–526). Last siehe F41.
- **F25 behoben.** Zwei x mit UID 1 ohne Analyse und neuerer UID 88 mit Analyse ergaben nach Haken und Verschieben genau einen Datensatz mit Haken und Ziel-UID 90 (main/email/store.ts:509–519, main/email/ipc.ts:995,1060,1326).
- **F26 behoben für den gemeldeten Abruf.** Bei Wechsel während des Nachladens kein Analyseaufruf nach Ablauf des Timers, beim Rückwechsel ohne Laden keine Übernahme (renderer/stores/emailStore.ts:296–298,615–623). Die Prüfung beim Anlaufen der Analyse hat noch eine Lücke, siehe F40.
- **F27 behoben für die Klickfolgen aus Runde 3.** Die beiden Flag-Aufrufe gingen an INBOX/1 und Archiv/42. Alle vier Erfolgskombinationen für Gelesen und Ungelesen endeten auf Platte und im Fenster beim jeweils bestätigten Stand (renderer/stores/emailStore.ts:304–317,986–1006,1335–1373). Fremde Ortsänderung siehe F38.
- **F28 nicht vollständig behoben.** Mit verschiedenen IDs blieb die Warnung für B beim Nachholen in A erhalten. Mit derselben ID verschwand sie trotz fehlender Kopie in B (renderer/stores/emailStore.ts:250–255,1188–1192, F42).
- **F29 behoben für die gemeldeten Überschreibungen.** Der alte Abruf nahm x das neue Gelesen-Zeichen nicht weg und markierte das nach Archiv/42 verschobene y nicht als verschwunden (shared/emailSync.ts:137–155, main/email/ipc.ts:1325–1328). Unabhängige Flag-Änderungen siehe F39.
- **F30 behoben für die alte Quell-UID und Ablehnung.** Der originale Handlerblock lieferte bei false einen Fehler und bei Zuordnung 1 → 42 die 42. Ohne Zuordnung oder Treffer verwendete der Store 0 statt 1 (main/email/ipc.ts:403–439, renderer/stores/emailStore.ts:1001–1006). F36/F37 betreffen die Ersatzsuche und den Folgeklick.
- **F31 behoben.** Der originale Analyse-Schreibblock erhielt bei neuer Zusammenfassung sowohl den Haken als auch die Workflow-Laufkennung (main/email/ipc.ts:1584–1596, shared/emailMerge.ts:188–196).
- **F33 behoben im selben Prozess.** Zwei parallele Erstaufrufe ergaben dieselbe Kennung wie die erzeugte Datei im Wegwerf-Verzeichnis (main/deviceId.ts:18–35).

### F34 — Bei gleichem Zeitstempel überschreibt der Nachtrag die Sync-Entscheidung
Schwere: hoch
Stelle: shared/emailStoreOps.ts:15–21,47–60 · shared/emailMerge.ts:131–138,246–257 · renderer/stores/emailStore.ts:519–530,1074–1076,1092–1097
Status: [OFFEN]

Die neue Erhöhung auf Vorgänger plus 1 ms erzeugt bei zwei Geräten mit derselben vorgehenden Ausgangsmarke denselben Folgestempel. Probe mit Ausgangsmarke 2030, Projekt A lokal fehlgeschlagen, Z per echter Sync-Vereinigung mit derselben Folgemarke übernommen. Vor dem Nachholen stand Z auf Platte, danach A in Datei und Anzeige. Der Sync würde bei Gleichstand Z behalten. Auch ein gleich datiertes false ersetzte in der Einzeloperation ein true, das der Sync behalten würde. Der Test in renderer/stores/emailStore.vaultSwitch.test.ts:356–369 trennt die Zeitpunkte oder prüft nur einen Klick.

Vorschlag: Gleichstände bei der Einzeländerung und beim Sync identisch entscheiden, einschließlich automatischer Projektwahl und Zurücknehmen des Hakens. Beide Auftragsreihenfolgen mit einer gemeinsamen vorgehenden Marke testen.

### F35 — Eine späte Versandantwort macht eine erfolgte Löschung rückgängig
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:222–224,247–258,1126,1151–1165,1192 · main/email/ipc.ts:2667–2675,2706–2722 · shared/emailStoreOps.ts:72–83 · main/email/store.ts:509–519,526–535
Status: [OFFEN]

Versandantwort angehalten, Kopie derselben ID über Sync eingebracht, geladen und lokal entfernt. Löschmarke auf Platte geprüft, dann die Versandantwort freigegeben. Die Datei enthielt wieder die Mail neben ihrer Löschmarke. Der Renderer setzt `fetchedAt` erst beim Eintreffen der Antwort. Zwischen Versand und Antwort liegen unter anderem IMAP-Ablage und Abmeldung. Die neue Prüfung wertet die späte Antwort wie einen frischen Abruf. Der Test in renderer/stores/emailStore.vaultSwitch.test.ts:371–377 löscht erst nach der Versandantwort.

Umgekehrte Probe mit bereits geladener, vorgehender Löschmarke für dieselbe ID ergab x,y auf Platte und x,y,gesendet im Fenster bei gleicher Revision. `addChange` kennt die Löschmarken nicht. Die wirkungslose Ablage gilt als Erfolg und löst bei passender Basis kein Nachladen aus.

Vorschlag: Lokalen Versandnachtrag von einem echten erneuten Serverabruf unterscheiden. Eine spätere Löschung gegenüber dem ursprünglichen Versand respektieren. Bei übersprungener Kopie den tatsächlichen Bestand auch im Fenster herstellen. Beide Zeitfolgen testen.

### F36 — Die Ersatzsuche kann eine fremde Ziel-UID übernehmen
Schwere: hoch
Stelle: main/email/ipc.ts:426–439,1146–1150,1188,1263–1266 · renderer/stores/emailStore.ts:985–1005,1044,1340–1349 · renderer/stores/emailStore.vaultSwitch.test.ts:451–458
Status: [OFFEN]

Ohne Message-ID erzeugt der Abruf eine lokale Kennung aus Konto und UID. Auch diese geht als angebliche Message-ID in die neue Suche. Bei einer Nachricht ohne diesen Header kann ein Treffer auf diesen Wert nicht die verschobene Nachricht anhand ihres Headers identifizieren. Im isolierten Handlerblock mit lokaler Ersatzkennung `a-1`, erfolgreichem MOVE ohne Zuordnung und einem synthetischen Suchtreffer 777 wurde 777 ungeprüft übernommen. Die nächsten UID-Aktionen können so eine andere Mail treffen. Der Test ersetzt den gesamten Move-Handler.

Vorschlag: Nur mit einer belegten echten Message-ID suchen, den Umschlag des Treffers exakt prüfen und bei Unklarheit keine UID übernehmen. Fehlenden Header, fremden Einzeltreffer und mehrere Treffer am Handler testen.

### F37 — UID 0 bestätigt Gelesen ohne Serverauftrag und verliert es beim nächsten Abruf
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:1002–1005,1335–1373 · shared/emailSync.ts:96–108,137–150 · renderer/components/InboxPanel/InboxPanel.tsx:1050,1064,1777 · renderer/stores/emailStore.vaultSwitch.test.ts:451–458
Status: [OFFEN]

Nach bestätigtem Umzug ohne Zielnummer ergab Gelesen Erfolg, null Flag-Aufrufe und lokal `\Seen`. Danach Zielabruf mit UID 42 und ungelesenem Serverstand über die echten Vergleichs- und Schreibfunktionen eingespielt. Auf Platte stand UID 42 ohne Haken. Es blieb kein Auftrag für die spätere Zustellung. Der Test endet vor diesem Abruf. UID 0 bietet außerdem lokales Entfernen an und blendet Verschieben aus. Ein schon laufender Zielabruf mit korrekter Nummer 42 wurde in einer zweiten Probe verworfen, weil sein Startstand noch INBOX/1 war und inzwischen Archiv/0 vorlag.

Vorschlag: „Zielnummer ausstehend“ von „nur lokal“ unterscheiden. Die Nummer gezielt auflösen und die letzte Flag-Entscheidung nachreichen oder vor dem Klick die Einschränkung anzeigen. Erst nach bestätigter Zustellung Erfolg melden.

### F38 — Die Serverwarteschlange behält trotz Neuladens den alten Ort
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:302–317,520–526,974–1006,1018–1019 · shared/emailStoreOps.ts:41–42 · main/email/store.ts:515–519
Status: [OFFEN]

Flag-Aufruf für INBOX/1 angehalten. Auf Platte dieselbe Mail nach Other/42 versetzt und neu geladen. Erst danach Verschieben nach Archive angeklickt. Der eingereihte Auftrag ging trotzdem an INBOX/1. Beide simulierten Serverantworten waren erfolgreich. Die lokale Quellprüfung verwarf den Umzug und die Datei blieb bei Other/42, obwohl die Oberfläche Erfolg zurückbekam. Die Warteschlange aktualisiert ihren Ort nur durch eigene Umzüge. Der Test in renderer/stores/emailStore.vaultSwitch.test.ts:421–430 ändert den Ort nur innerhalb derselben Schlange.

Vorschlag: Vor Ausführung den zuletzt geladenen Ort und das Konto gegen die Grundlage des Auftrags prüfen. Bei widersprüchlichen Orten neu abgleichen, bevor ein Serverauftrag abgeht. Eine verworfene lokale Änderung als solche zurückmelden.

### F39 — Eine lokale Flag-Änderung verwirft auch unabhängige Serveränderungen
Schwere: mittel
Stelle: shared/emailSync.ts:96–99,144–152 · main/email/ipc.ts:1296–1306,1325–1339 · shared/emailSync.test.ts:93–102
Status: [OFFEN]

Start ohne Flags, Server meldet `\Answered`, zwischenzeitlich setzt der Nutzer lokal `\Seen`. Nach Anwendung auf den frischen Bestand stand auf Platte nur `\Seen`. Die neue Prüfung verwirft den gesamten Flagsatz. Der Test erwartet sogar den unveränderten frischen Satz, obwohl der Server dort unabhängig `\Flagged` entfernt hat. Der Abruf-Merker kann trotzdem vorrücken. Eine spätere erneute Erfassung ist möglich, ein dauerhafter Serververlust ist nicht belegt.

Vorschlag: Änderungen pro Flag relativ zum Startstand anwenden. Nur bei Konflikt um dasselbe Flag die neuere lokale Änderung bevorzugen. Gleichzeitiges Hinzufügen und Entfernen verschiedener Flags testen.

### F40 — Späte Löschantwort umgeht die Besuchsprüfung
Schwere: hoch
Stelle: renderer/stores/emailStore.ts:289–298,480–487,494–506,1376–1391 · renderer/App.tsx:494–511
Status: [OFFEN]

x in A gelöscht und die Antwort nach dem tatsächlichen Schreiben angehalten. B und wieder A nur betreten, wie bei deaktivierter Mail. Vor Freigabe war die Liste leer, danach stand y aus A darin. Der Löschpfad prüft nur den Pfad und startet ein neues Laden unter der aktuellen Generation. Damit ist auch die Voraussetzung „bereits geladen“ von `stillShown` für weitere alte Aufträge erfüllt. Der Test in renderer/stores/emailStore.vaultSwitch.test.ts:402–419 deckt nur den Abruf ab.

Zusätzlich startete in der Gegenprobe ein in A angestoßener Analyseaufruf erst nach dem sofortigen Wechsel zu B beim simulierten IPC. Zwischen Eintrittsprüfung und Aufruf liegen zwei dynamische Importe. Die nächste Besuchsprüfung folgt erst nach dem Modellaufruf (renderer/stores/emailStore.ts:637–643,684–705,719–722). Das ist eine Lücke in der Abdeckung von F26, kein Nachweis einer Vermischung von Mailinhalten.

Vorschlag: Auch beim Entfernen den ursprünglichen Besuch festhalten. Die Änderung in A abschließen, Nachladen nur bei gültigem Besuch oder tatsächlich aktivem Mailbestand. Vor Analysebeginn nach den Importen erneut prüfen.

### F41 — Fortlaufende Bestätigungen können das Laden beliebig lange verzögern
Schwere: mittel
Stelle: renderer/stores/emailStore.ts:247–258,494–506,517–533,555–556 · main/email/ipc.ts:969–998 · renderer/stores/emailStore.conflict.test.ts:50–64
Status: [OFFEN]

Nach jedem gelesenen Schnappschuss vor Rückgabe eine Projektänderung gespeichert und bestätigt. 25 solche Überschneidungen ergaben 26 vollständige Leseaufrufe für einen Ladeauftrag. Erst danach wurde der Stand veröffentlicht. Jeder Main-Aufruf durchläuft auch die Kontaktübernahme. Der Test erzeugt nur eine Überschneidung. Kein selbsttragender Endloslauf bei ruhender Datei beobachtet. Die Schleife setzt die Bestätigung pro Versuch zurück und bricht bei Besuchswechsel oder bereits überholtem Auftrag ab. Bei stetigen Bestätigungen gibt es keine Obergrenze.

Vorschlag: Nachladungen je Vault bündeln und nach begrenzten direkten Versuchen einen neuen Abgleich mit Pause planen. Dabei keinen unbestätigten alten Stand veröffentlichen. Lasttest mit mehreren gleichzeitigen Lesern, fortlaufenden Änderungen und anschließendem Stillstand ergänzen.

### F42 — Die Warnung ist an die Mail-ID, aber nicht an den Vault gebunden
Schwere: niedrig
Stelle: renderer/stores/emailStore.ts:250–255,483–488,1188–1192 · renderer/components/InboxPanel/InboxPanel.tsx:661–664,1619–1624 · renderer/stores/emailStore.vaultSwitch.test.ts:439–448
Status: [OFFEN]

Wie bei F28 beide Ablagen scheitern lassen, diesmal mit identischer synthetischer Rückgabe-ID in A und B. Nach Reparatur allein von A war der Hinweis zu B gelöscht, Datei B enthielt weiterhin nur b. Der Vergleich erfolgt vor der Vault-Prüfung. Bei verschiedenen IDs blieb der Hinweis zu B auch im geöffneten A einschließlich des Betreffs im globalen Store. Gleiche Versand-IDs bei zwei echten Versendungen sind nicht nachgewiesen.

Vorschlag: Den Status je Ursprungsvault und Kopie führen und beim Wechsel nur die Meldung des aktiven Vaults anzeigen. Test mit identischen und verschiedenen Kennungen ergänzen.

#### Weitere Prüfgrenzen und ältere Beobachtungen

- Bei blockiertem MOVE wartete das Flag derselben Mail in A. Dieselbe ID in B lief unabhängig. Nach Freigabe ging das wartende Flag an die neue UID, nach geworfener Ausnahme lief ein Folgeauftrag weiter. Ohne Erfüllung oder Ablehnung bleibt der Eintrag mitsamt Folgeaufträgen stehen. Die Queue räumt nach Abschluss auf, die IMAP-Verbindungen haben Zeitlimits (renderer/stores/emailStore.ts:304–317, main/email/ipc.ts:394–398,591–595). Einen echten unbegrenzten Serverhänger habe ich nicht nachgewiesen.
- Bereits vorher außerhalb des engeren Auftrags: Der Flag-Handler wertet die Rückgabe von `messageFlagsAdd` und `messageFlagsRemove` nicht aus (main/email/ipc.ts:601–603).
- Gegenproben mit esbuild im Speicher und Wegwerf-Verzeichnissen außerhalb des Repos. Echte Zustand-Logik, Ablage, Sync-Vereinigung und gemeinsame Funktionen. Für MOVE und Analyse die Originalblöcke aus main/email/ipc.ts:403–439,1584–1600 isoliert ausgeführt. Electron, Serverantworten, Modell und UI-Abhängigkeiten simuliert. Für die Gerätekennung zeigte der simulierte Pfad ausschließlich auf ein temporäres Verzeichnis.
- Keine echten Mails, Vaults oder Profile, keine GUI, keine echte IPC-Zustellung, kein Netz-, Mehrprozess- oder Neustarttest. Keine Aussage über Häufigkeit, reale Serverantworten oder Laufzeit bei großen Beständen. Gezielte Gegenproben statt kompletter Testsuite, keine Typprüfung und kein Build.

## Claude-Antwort

Gegenprüfung am 01.01.2027, HEAD `16f3a659`, ohne Änderung am Anwendungscode. Eigene Gegenproben, nicht die von Codex. Für F01–F03 liefen der echte Mail-Store, die echten Handler `email-load`, `email-save`, `email-create-note` und die echte Ablage gegen Wegwerf-Ordner. Ersetzt waren Electron, die Pfadprüfung, `writeFileSafe` und der Mailserver. Die Pfadprüfung fängt die Fälle in der App nicht ab: freigegebene Vaults bleiben bis zum Beenden freigegeben (`main/index.ts:1328,1331`, kein Entfernen).

**Ergebnis:** F01–F08 und F10 bestätigt, F06/F10 mit Einschränkung. F09 stimmt als Beobachtung, ist aber eine gewollte Regel und kein Fehler. Drei Ergänzungen, E1–E3.

### F01 — bestätigt, kritisch, schlägt bis auf die Platte durch
- Wechsel während des Versands: in B standen `b1, b2`, nach dem nächsten Speichern `a1, gesendet`. Beide B-Mails aus der Datei verschwunden. Die Versandkopie fehlt zugleich in A.
- Gleicher Vault: die während des Versands nachgeladene Mail `neu` fehlt danach in der Datei.
- Der in B begonnene Entwurf wird geschlossen. Lag die letzte Eingabe unter 400 ms zurück, ist auch die Sicherung weg.
- Regressionstest: beide Abläufe gegen die echte Ablage, geprüft wird der Dateiinhalt von A und B, dazu Entwurf und Timer von B.

### F02 — bestätigt, kritisch, zwei getrennte Schäden
- Timer: in A liegt eine Notiz mit `email-id: "b1"`, also Inhalt aus B.
- Zusätzlich, im Befund nur angedeutet: Wechsel während `createNotesForRelevantEmails` läuft. Zeile 740 schreibt die alte Liste zurück. In B standen danach `a1, a2` statt `b1, b2`. Derselbe Datenverlust wie F01, und wahrscheinlicher als das 500-ms-Fenster, weil die Schleife auch nach jeder Analyse läuft.
- Regressionstest: Wechsel vor dem Timer und zwischen zwei Notizen; Notizordner und Mailliste beider Vaults prüfen.

### F03 — bestätigt, hoch, vermutlich der häufigste Fall
- Spätes Laden nachgestellt. Ebenso der Wechsel während einer laufenden Analyse: nach deren Ende steht der Store wieder auf A, obwohl B offen ist. Eine Analyse kann Minuten dauern, es braucht also kein knappes Zeitfenster.
- Speichern für B wird danach abgewiesen. Das schützt die Datei, aber Änderungen in B gehen nicht auf die Platte, bis neu geladen wird.
- Regressionstest: A spät auflösen, Analyse A über den Wechsel hinweg, A → B → A.

### F04 — bestätigt, hoch
Gezählt wurden eine Mail mit `\Answered`, eine vom Team beantwortete und eine mit 0 Punkten. Die 0-Punkte-Mail ist der Manipulationsverdacht und sollte im Briefing nicht als Auftrag stehen. Zusätzlich zählt eine Mail aus „Gesendet“ ohne `sent`-Kennzeichen mit. Dieselbe Auswahl speist das Dashboard, nicht nur das Briefing.
Regressionstest: `collectEmailActions` gegen `buildMailLabels` für diese vier Fälle, dazu neue Rückfrage nach Antwort.

### F05 — bestätigt, mittel
`waitFor` ist nach `postponeRow` und nach erneutem `decide(…, 'later')` weg, die vorzeitige Wiedervorlage entfällt. Ursache ist die Neuanlage des Eintrags in `taskTriage.ts:245`. „Einteilen“ bietet das Eingabefeld danach leer wieder an, „Jetzt wichtig“ nicht.
Regressionstest: Grund überlebt beide Wege; `focus` und Erledigen dürfen ihn entfernen.

### F06 — bestätigt, mittel, aber enger
Nur am Code geprüft. `openDecisions` hängt nicht an `tick`. Der veraltete Wert hält sich, solange das Fenster offen bleibt und sich weder Aufgaben, Einteilung noch Mailbezüge ändern. Die abweichende Eingangsregel stimmt ebenfalls, trifft beim Kennzeichen aber nur ältere Bestände: der Abruf setzt `sent` heute selbst (`main/email/ipc.ts:1267`).
Regressionstest: simulierte Uhr bei gleichen Daten; gemeinsame Eingangsfunktion mit spätem Abruf.

### F07 — bestätigt, heute mittel, für ein Vorgangsgedächtnis hoch
Schlüsselwechsel `z@x` → `a@x` und Verlust der Einteilung nach Umbenennen nachgestellt. Kein Code zieht die Einteilung beim Umbenennen oder Verschieben nach. Für die heutige Anzeige ist der wechselnde Verlaufsschlüssel unschädlich, offene Gruppen merken sich bereits die Mails. Die eigene Kennung ist Ausbau, das Mitziehen beim Umbenennen wäre eine Fehlerbehebung.
Regressionstest: Einteilung überlebt Umbenennen und Verschieben.

### F08 — bestätigt, Grenze statt Fehler
Nur am Code geprüft. Je Konto nur der aktive Ordner, gesendete Mails ohne Analyse, Auslöser nur bei offenem Canvas-Tab (dort als Entscheidung #4 vermerkt). Ein echter Fehler steckt darin: das Signal in `WorkflowCanvasView.tsx:110` ändert sich nicht, wenn eine Antwort nach der Analyse als nicht relevant gilt, der Workflow bleibt dann stehen.
Regressionstest: nur für dieses Signal. Der Rest gehört in die Planung.

### F09 — Beobachtung bestätigt, als Fehler abgelehnt: [DISKUSSION]
Heute fällig eine Zeile, gestern fällig keine. `nowImportant.test.ts:70–74` legt genau das fest. Die Aufgabe verschwindet nicht, sie steht im eingeklappten Rest unter „Überfällig“ und zählt dort mit. Ob eine überfällige eigene Zusage oben stehen soll, ist eine Produktentscheidung von Jochen. Richtig bleibt: „Jetzt wichtig“ taugt nicht als vollständige Fristenliste.
Test erst nach der Entscheidung.

### F10 — bestätigt, mittel, mit Einschränkung
Nur am Code geprüft. Das Briefing zeigt beim Öffnen den zuletzt gespeicherten Bestand, nicht nichts, und zieht bei offenem Fenster nach. Falsch sind der UTC-Tag (zwischen 0 und 1 Uhr, im Sommer bis 2 Uhr, gilt noch der Vortag) und der fehlende Hinweis auf den Datenstand. Der verpasste Wochenlauf wird nicht nachgeholt. Höchstens ein Versuch je Zeitraum ist im Code ausdrücklich gewollt.
Regressionstest: Tageskennung um 0:30 Uhr Ortszeit; Wochenlauf nach verpasstem Montag, falls Nachholen gewünscht ist.

### Ergänzungen

**E1 — Verschieben einer Mail hat denselben Fehler wie F01. Kritisch, nachgestellt.** `emailStore.ts:888,916–930` schreibt nach dem Serveraufruf die alte Liste zurück. In B stand danach `a1` statt `b1`. Gehört in dieselbe Behebung.

**E2 — Ist Mail im neuen Vault ausgeschaltet, bleibt die alte Liste stehen. Hoch, nur am Code geprüft.** `App.tsx:525–526` kehrt vor `loadEmails` um, der Store behält A. Dashboard (`DashboardView.tsx:156`) und der automatische Tagesabschluss des Gehirns (`App.tsx:612`) lesen die Liste ohne Pfadprüfung. Mails aus A könnten so in der Tagesnotiz von B landen. Braucht kein Zeitfenster.

**E3 — `removeLocalEmails` übernimmt die Revision ohne Vault-Prüfung** (`emailStore.ts:1312–1316`). Nur am Code geprüft, beim Beheben mitnehmen.

### Empfohlene Reihenfolge

1. **Fehler mit Datenverlust:** F01, F02, E1, E3 über einen gemeinsamen Weg: nach jedem Warten nur Einzeländerungen auf den aktuellen Stand, und nur wenn der Vault noch passt. Die Versandkopie muss trotzdem in A ankommen, etwa über eine Einzeländerung im Main.
2. **Falscher Vault in der Anzeige:** F03, E2. Beim Wechsel Liste leeren, veraltete Ladeergebnisse verwerfen.
3. **Kleine Fehler, einzeln:** F04, F05, F06, UTC-Tag aus F10, Signal aus F08, Umbenennen aus F07.
4. **Ausbau, getrennt planen:** Vorgangskennung, ausgehende Bitten, Briefing-Datenstand, Nachholen. F09 vorher entscheiden.

### Umsetzung 01.01.2027 (Freigabe durch Jochen)

- **[ADRESSIERT] F01, F02, F03, E1, E2, E3:** `enterVault`, `isCurrentVault` und `changeEmail` in `emailStore.ts`, Aufruf in `App.tsx`. Versandkopie, Verschieben und Workflow-Marke landen nach einem Wechsel im Ursprungsvault. Mitbehoben: Dateibaum aus A in B, wartender Speichervorgang beim Wechsel, Revision nach zwischenzeitlichem Nachladen.
- **[ADRESSIERT] F09:** überfällige eigene Zusage bleibt oben, bis 14 Tage als drängend, bis 60 Tage nachrangig. Die Grenze von sieben Zeilen gilt weiter.
- **Abweichung bei F02:** Die Mail wird nicht zusätzlich im Main anhand von Vault und ID aufgelöst. Die Sperre sitzt im Store vor jedem Notizaufruf.
- **[ADRESSIERT] F04:** `collectEmailActions` nutzt `buildMailLabels`, wirkt in Morgenbriefing, Dashboard und Sprachbriefing. Tests in `dashboardData.test.ts`.
- **Offen:** Ausbauten aus F07, F08, F10.
- Tests: `emailStore.vaultSwitch.test.ts` gegen die echte Ablage, `nowImportant.test.ts` angepasst.
- Laufende Dev-App, zwei Wegwerf-Vaults, Wechsel über den echten Knopf: Analyse, Versand mit 6,7 MB Anhang samt neuem Entwurf in B, Haken vor sofortigem Wechsel, ausgeschaltete Mail. Alle vier in Ordnung.
- **Dabei gefunden und behoben:** Direkt nach dem Wechsel galt in `App.tsx` noch der Mail-Schalter des vorigen Vaults. Ein Vault mit ausgeschalteter Mail lud deshalb seine Liste und bekam Mail-Ordner und Instruktions-Notiz. Dadurch trat E2 in der Praxis seltener auf als oben beschrieben. Kein automatischer Test, nur in der App geprüft. Der Readwise-Ablauf daneben liest seinen Schalter auf dieselbe Weise, ungeprüft.

### Antwort auf Runde 2, 01.01.2027 (freigegeben durch Jochen, nicht eingecheckt)

Alle elf Befunde tragen. F11–F19 und F21 habe ich vorab nachgestellt, F20 am Code. Am Stand vor `9104593f` traten F12, F13, F14, F16 und F19 ebenso auf; F11, F15, F17 und F18 kamen in dieser Form durch den Umbau.

Gemeinsame Ursache F11–F18: Das Fenster schrieb ganze Listen. Neu sind `shared/emailStoreOps.ts` und `email-apply`; `email-save` und `saveEmails` gibt es nicht mehr.

- F11, F12 [ADRESSIERT]: `commitOps`/`flushChanges` im `emailStore`, `applyOpsToStore` in `main/email/store.ts`. Offene Änderungen hängen nicht an der Liste und werden über jede Ladeantwort gelegt.
- F13 [ADRESSIERT]: nach dem Entfernen wird nachgeladen, keine Revision mehr übernommen (`deleteFromStore`).
- F14 [ADRESSIERT]: Einzeländerungen fassen Merker nicht an; die `deviceId`-Option von `saveEmailStore` ist entfallen. Schon vorgerückte Merker werden nicht zurückgedreht.
- F15 [ADRESSIERT]: `vaultGeneration` für Ladeantworten, Timer und Notizschleife.
- F16 [ADRESSIERT]: `moved` prüft Ausgangsordner und UID, `seen` ändert nur dieses Zeichen; Serveraufrufe je Mail nacheinander.
- F17 [ADRESSIERT]: Merker liest der Main aus dem Vault; beschädigte Datei bricht den Abruf vorher ab.
- F18 [ADRESSIERT, mit Grenze]: offene Änderungen überleben den Wechsel, Hinweis `localCopyPending` getrennt vom Versand. Nach Beenden der App sind sie weg.
- F19 [ADRESSIERT]: `loadSeq` in `vaultSettingsStore.ts`.
- F20 [ADRESSIERT]: `utils/readwiseAutoSync.ts` mit Prüfung nach jedem Warten.
- F21 [ADRESSIERT]: `computeEmailRevision` aus Kennungen, Reihenfolge und Dringlichkeit.

### Antwort auf Runde 3, 01.01.2027 (freigegeben durch Jochen, nicht eingecheckt)

Alle zwölf Befunde tragen. F22–F28, F30, F33 nachgestellt, F29, F31, F32 am Code.

- F22 [ADRESSIERT]: `project` und `replyHandled` verlieren gegen eine jüngere Entscheidung. Neue Klicks bekommen über `decisionStamp` nie einen älteren Stempel als der vorhandene.
- F23 [ADRESSIERT]: `applyEmailOps` wertet Löschmarken aus, in Datei und Anzeige.
- F24 [ADRESSIERT]: kein `settled` mehr. Kam während des Ladens eine Schreibbestätigung mit anderer Revision, wird neu gelesen.
- F25 [ADRESSIERT]: `applyOpsToStore` fasst Dubletten vor dem Anwenden zusammen und schreibt das Ergebnis.
- F15/F26 [ADRESSIERT]: `stillShown` bindet Abruf und Analyse an den Besuch, in dem sie gestartet wurden, oder an eine bereits geladene Liste.
- F27 [ADRESSIERT]: `onServer` ordnet Verschieben und Flags je Mail, mit zuletzt bestätigtem Ort und Gelesen-Stand.
- F28 [ADRESSIERT]: `localCopyPending` trägt die Kennung der Kopie.
- F29 [ADRESSIERT]: `applyKnownUpdates` in `shared/emailSync.ts` vergleicht mit dem Startstand.
- F30 [ADRESSIERT]: Ablehnung wird gemeldet; ohne Zuordnung Suche über die Message-ID im Zielordner, sonst UID 0. Nicht gegen einen echten Server geprüft.
- F31 [ADRESSIERT]: `withUserMarks` in `shared/emailMerge.ts`.
- F32 [ZURÜCKGESTELLT durch Jochen]: höchstens eine doppelte Notiz.
- F33 [ADRESSIERT]: `getDeviceId` merkt sich das Versprechen.

### Antwort auf Runde 4, 01.01.2027 (freigegeben durch Jochen)

F34, F35, F37–F40 nachgestellt, F36, F41, F42 am Code. Alle tragen. Keine weitere Prüfrunde, Entscheidung Jochen; die Korrekturen sind durch eigene Tests abgedeckt, nicht durch Codex nachgeprüft.

- F34 [ADRESSIERT]: Gleichstand in `emailStoreOps.ts` wie in `emailMerge.ts`, gegen `mergeEmailRecord` getestet.
- F35 [ADRESSIERT]: `fetchedAt` der Kopie ist der Zeitpunkt vor dem Versand. Verwirft der Main eine Kopie, meldet er `dropped`, und das Fenster lädt nach.
- F36 [ADRESSIERT]: `main/email/movedUid.ts` vergleicht die Message-ID im Umschlag des einzigen Treffers. Nicht gegen einen echten Server geprüft.
- F37 [ADRESSIERT]: `uidPending` unterscheidet „Nummer offen“ von „nur lokal“. Gelesen meldet dann einen Fehler statt Erfolg, Entfernen wird nicht angeboten, ein laufender Abruf trägt die Nummer nach.
- F40 [ADRESSIERT]: Entfernen an den Besuch gebunden, Analyse prüft nach den Importen erneut.
- F38, F39, F41, F42 [ZURÜCKGESTELLT durch Jochen].

### F05–F08 und F10 umgesetzt, 01.01.2027 (Auftrag Jochen)

Behoben sind die Fehler, nicht die vorgeschlagenen Ausbauten. Nicht durch Codex nachgeprüft.

- F05 [ADRESSIERT]: `decide(…, 'later')` behält `waitFor`, auch über `postponeRow`. „Einteilen“ zeigt den Grund im Feld, Leeren entfernt ihn. `focus` und Erledigen beenden ihn.
- F06 [ADRESSIERT]: `openDecisions` hängt am Fünf-Minuten-Takt. `buildLastIncoming` in `shared/nowImportant.ts` gilt für „Einteilen“ und „Jetzt wichtig“, mit `isSentMail` und Abrufzeit.
- F07 [TEILWEISE]: Einteilung und „nicht dieselbe“ ziehen bei Umbenennen und Verschieben in der App mit (`moveTriage`, angestoßen in `applyVaultMoves`). Nicht erfasst: Umbenennen außerhalb der App und über den Sync. Stabile Vorgangskennung ist Ausbau.
- F08 [TEILWEISE]: `emailTriggerSignal` erkennt auch Antworten, die als nicht relevant eingestuft werden. Mehrere Ordner je Konto und verfolgte ausgehende Bitten sind Ausbau.
- F10 [TEILWEISE]: lokaler Kalendertag, Hinweis auf den Mailstand samt laufendem und fehlgeschlagenem Abruf. Verpasste Wochen- und Monatsläufe werden weiterhin nicht nachgeholt, das ist eine Entscheidung für Jochen.

## Status

Review vor Umsetzung. Zuerst F01–F03 mit Regressionstests absichern. Dann Antwortpflicht und Wiedervorlage vereinheitlichen. Erst darauf Vorschläge für ausgehende Bitten und die Erweiterung des bestehenden Briefings aufbauen. Keine Änderungen am Anwendungscode.

### Teststand

- Gezielter Vitest-Lauf mit den Filtern nowImportant, taskReplies, taskTriage, emailThreads, emailStore, emailLabel, workflowStore, dayOverview und dailyConsolidation. 117 Tests in 11 gefundenen Dateien bestanden. Die separaten Gegenproben oben sind keine neu eingecheckten Tests.
- Erweiterter Lauf über shared, Mail-Store, main/email, petrolChats, noteAgent, workflows und brain. 4.233 bestanden, 31 fehlgeschlagen, 6 übersprungen. Zweiter Lauf mit kürzeren Zeitlimits und gleicher Anzahl. 17 Fehler in shellExecution, shellSandbox und shellTools bei gesperrter macOS-Sandbox, 12 in webTools und webhook bei blockiertem lokalen Listener, 2 in computerControl bei nicht verfügbarem Druckvorgang (main/noteAgent/computerControl.ts:151). Keine bestätigte Aussage zur Funktion dieser Systempfade außerhalb der Testumgebung.
- Keine GUI-, Modell- oder Mailserver-Abnahme. Kein Build, keine Typprüfung, da nur dieses Review-Dokument ergänzt wurde.
