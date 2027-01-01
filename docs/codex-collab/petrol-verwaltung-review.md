# Petrol in der Verwaltung – Codeprüfung vor der Planung

## Aufgabe

Vor einem Ausbau von „Auf wen warte ich?“, Vorgangsgedächtnis und Morgenbriefing die vorhandenen Wege prüfen. Keine Implementierung.

**Übergabe an Claude am 01.01.2027 auf Wunsch von Jochen.** Bitte F01–F10 am aktuellen Code unabhängig gegenprüfen. Beginne mit den beiden kritischen Fällen F01 und F02 und dem verspäteten Laden in F03. Prüfe mit synthetischen Daten, ob die falsche Zuordnung bis zum Schreiben durchschlägt und wie sich parallele Änderungen im selben Vault auswirken. Halte pro Befund Bestätigung oder Widerspruch mit Beleg und passendem Regressionstest unter „Claude-Antwort“ fest. Bitte trenne Fehlerbehebung von späteren Funktionserweiterungen. Die Freigabe zur Umsetzung steht aus.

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
- **Offen:** F04, F05, F06, F07, F08, F10.
- Tests: `emailStore.vaultSwitch.test.ts` gegen die echte Ablage, `nowImportant.test.ts` angepasst.
- Laufende Dev-App, zwei Wegwerf-Vaults, Wechsel über den echten Knopf: Analyse, Versand mit 6,7 MB Anhang samt neuem Entwurf in B, Haken vor sofortigem Wechsel, ausgeschaltete Mail. Alle vier in Ordnung.
- **Dabei gefunden und behoben:** Direkt nach dem Wechsel galt in `App.tsx` noch der Mail-Schalter des vorigen Vaults. Ein Vault mit ausgeschalteter Mail lud deshalb seine Liste und bekam Mail-Ordner und Instruktions-Notiz. Dadurch trat E2 in der Praxis seltener auf als oben beschrieben. Kein automatischer Test, nur in der App geprüft. Der Readwise-Ablauf daneben liest seinen Schalter auf dieselbe Weise, ungeprüft.

## Status

Review vor Umsetzung. Zuerst F01–F03 mit Regressionstests absichern. Dann Antwortpflicht und Wiedervorlage vereinheitlichen. Erst darauf Vorschläge für ausgehende Bitten und die Erweiterung des bestehenden Briefings aufbauen. Keine Änderungen am Anwendungscode.

### Teststand

- Gezielter Vitest-Lauf mit den Filtern nowImportant, taskReplies, taskTriage, emailThreads, emailStore, emailLabel, workflowStore, dayOverview und dailyConsolidation. 117 Tests in 11 gefundenen Dateien bestanden. Die separaten Gegenproben oben sind keine neu eingecheckten Tests.
- Erweiterter Lauf über shared, Mail-Store, main/email, petrolChats, noteAgent, workflows und brain. 4.233 bestanden, 31 fehlgeschlagen, 6 übersprungen. Zweiter Lauf mit kürzeren Zeitlimits und gleicher Anzahl. 17 Fehler in shellExecution, shellSandbox und shellTools bei gesperrter macOS-Sandbox, 12 in webTools und webhook bei blockiertem lokalen Listener, 2 in computerControl bei nicht verfügbarem Druckvorgang (main/noteAgent/computerControl.ts:151). Keine bestätigte Aussage zur Funktion dieser Systempfade außerhalb der Testumgebung.
- Keine GUI-, Modell- oder Mailserver-Abnahme. Kein Build, keine Typprüfung, da nur dieses Review-Dokument ergänzt wurde.
