# Aufgaben & Termine: weniger Redundanz, schnelle Hilfe an der Aufgabe (Prüfung durch Codex)

Stand 26.12.2026, Commit bd09d771. Nichts umgesetzt, nichts beschlossen. Das Repo ist öffentlich: keine
Namen, Betreffe oder Aufgabentexte aus dem Vault oder den Mails in diese Datei schreiben.

## Aufgabe

Der Nutzer findet die doppelten Aufgaben „teilweise extrem“ und hält den Erzeugungsweg für veraltet (aus den
Anfangszeiten der App). Außerdem wünscht er sich **schnelle Hilfe direkt an einer Aufgabe**: Der Kontext
(Quellmail, Verlauf, Notiz) sei ja bekannt. Er bittet um eure ehrliche Einschätzung. Widerspruch ist erwünscht.

Vorschlag von Claude, zu prüfen:
- **A Erzeugung:** Kein erfundenes Datum mehr: Prompt-Regel „kein Datum → morgen“ und Rückfall „Maildatum + 1 Tag“
  entfallen; solche Aufgaben laufen als „ohne feste Frist“ in einem eigenen Abschnitt.
- **B Redundanz:** Aufgaben je Mailverlauf statt je Mail. Kommt eine neue Mail im Verlauf, werden die offenen
  Aufgaben des Verlaufs berücksichtigt (ergänzen, ersetzen, erledigt vorschlagen), statt neue danebenzustellen.
- **C Schnelle Hilfe:** An der Aufgabe ein Knopf, der aus Quellmail, Verlauf und Notiz das Nächstliegende
  vorbereitet (Antwortentwurf, Terminvorschlag, kurze Zusammenfassung „worum geht es“). Nie automatisch senden.
- **D Fenster:** Termine von heute/morgen oben; Knöpfe Antworten, Morgen, Nächste Woche, Zeit blocken.

Prüffragen:
1. Stimmt die Ursachenanalyse unten? Was fehlt?
2. **Redundanz:** Welcher Weg ist richtig: Zusammenfassen nur in der Anzeige, beim Anlegen der Notiz oder schon in der
   Analyse (Verlauf mit ins Modell)? Was macht deterministischer Code, was das Modell? Wie werden verschiedene
   Aufgaben im selben Verlauf NICHT fälschlich verschmolzen? Was gilt für Mails ohne Verlaufskopf?
3. **Altbestand:** Wie wird mit den vorhandenen Aufgaben umgegangen, ohne Notizen des Nutzers ungefragt zu ändern?
4. **Schnelle Hilfe:** Was ist der kleinste nützliche Umfang? Vorhandenes nutzen (Antwortassistent, Notiz-Agent,
   Zeit blocken) oder Neues bauen? Reicht der Kontext wirklich? Welche Grenzen (Mail ist nicht vertrauenswürdiger
   Inhalt, Cloud-Zustimmung für Mail, 8-GB-Rechner, Wartezeit)?
5. Reihenfolge: Womit anfangen, was weglassen? Woran messen wir vorher/nachher, dass es besser ist?

Am Ende ein Finding „Gesamturteil“: höchstens fünf Sätze mit klarer Empfehlung.

## Kontext/Anker

Gemessen am 26.12.2026 an einem echten Bestand (nur Zählwerte):
- 1684 Mails, 1372 analysiert, 507 mit `inReplyTo`/`references`. 994 Aufgabenvorschläge.
- 111 offene datierte Aufgaben im sichtbaren Bereich, alle aus Mail-Notizen; 109 davon einer gespeicherten Mail zuordenbar.
- **64 dieser 109 liegen in nur 9 Verläufen**, in denen mehrere Mails je eigene Aufgaben erzeugt haben (Verlauf =
  verbundene `id`/`inReplyTo`/`references`). Nicht geprüft: wie viele der 64 inhaltlich wirklich doppelt sind.
- 25 Mails haben mehr als eine offene Aufgabe (zusammen 75).
- Datum im Modellvorschlag: 355 von 994 genau der Tag nach der Analyse, 116 leer, 523 anderes. Ob die 355 geraten sind,
  ist nicht belegbar, passt aber zur Prompt-Regel. In den Notizen liegen 671 von 1906 Fristen (offen + erledigt)
  genau einen Tag nach dem Maildatum.
- Quellmail schon beantwortet: 6 offene Aufgaben, davon 2 Antwort-Aufgaben. Automatisches Abhaken lohnt danach kaum.

Code (`app/src/`):
- `main/email/ipc.ts:1604-1606` jede Mail wird einzeln ausgewählt; Prompt ab etwa `:1675`, Text auf 3000 Zeichen gekürzt,
  kein Verlauf, keine bestehenden Aufgaben. `:1709` „Kein Datum erkennbar → morgen“, das Ausgabeschema derselben Anweisung
  erlaubt dagegen „oder leer“. Termine müssen zugleich in `extractedInfo` und `suggestedActions` stehen.
- `main/email/ipc.ts:1479` `normalizeSuggestedActions` (keine Dublettenprüfung)
- `main/email/ipc.ts:2066-2330` `email-create-note`: Dublettenprüfung nur über `email-id`; ab `:2231` Rückfall-Datum
  (erstes Datum aus `extractedInfo`/`summary`, sonst Maildatum + 1), auch die erste gefundene Uhrzeit wird übernommen
- `renderer/stores/emailStore.ts:688` `createNotesForRelevantEmails`; `:1104` `startReply`
- `renderer/components/OverduePanel/OverduePanel.tsx` Fenster „Aufgaben & Termine“: nur datierte Aufgaben, keine
  Kalendertermine; Klick öffnet die Notiz, nicht die Mail
- `renderer/components/DashboardPanel/DashboardView.tsx:1448` `TimeblockModal`; `renderer/utils/dashboardData.ts`
- `shared/taskExtractor.ts` Aufgaben-Parser (Aufgabe = Zeile in der Notiz, keine Kennung)
- Regeln: `CLAUDE.md`, `.claude/rules/email.md`, `.claude/rules/dashboard.md`, `.claude/rules/note-agent.md`

## Runde 2: Prüfung der Umsetzung von Schritt 1 (26.12.2026)

Stand: Commit bd09d771 plus nicht committete Änderungen. Zu prüfen ist der CODE, nicht der Plan:
- `app/src/shared/emailQuote.ts` (Zitat abtrennen), `app/src/shared/emailTasks.ts` (Aufgaben, Fristen, Entschärfen)
- `app/src/main/email/analysisPrompt.ts`, `app/src/main/email/mailNoteIndex.ts`
- `git diff -- app/src/main/email/ipc.ts app/src/renderer/components/OverduePanel/OverduePanel.tsx app/src/renderer/styles/index.css app/src/renderer/utils/translations.ts .claude/rules/email.md`
- die vier neuen Testdateien daneben

Prüffragen:
1. **Gehen echte Aufgaben oder Fristen verloren?** Suche konkrete Mailtexte, bei denen `splitMailBody` neuen Text abschneidet,
   `isDateSupported`/`isTimeSupported` eine echte Angabe verwirft, `dropPastAppointments` oder `dedupeTasks` zu viel entfernt.
2. **Kommt noch Geratenes oder Eingeschleustes durch?** Fristen, Uhrzeiten, Checkboxen, Zeilenumbrüche, Marker.
3. **Notizsuche:** Falsche oder fehlende Treffer, Wettläufe, veralteter Index, große Vaults, Kopien, Archiv, Sync-Konfliktdateien.
4. **Aufgabenfenster:** Zähler, Leerzustand, viele Aufgaben ohne Frist, Zusammenspiel mit dem Dashboard.
5. Rückschritte gegenüber vorher, tote Reste, Tests, die etwas nur scheinbar belegen.

Bekannt: Messung nur mit qwen3.5:4b an 16 erfundenen Mails; eine Rechnung ergab keine Aufgabe mehr, bei „Schulung mit
Anmeldefrist“ fehlte der Termin selbst. `#dringend` gilt weiter für alle Aufgaben der Mail. Zwei Geräte können vor dem Sync
weiter zwei Notizen anlegen. Altbestand unverändert. Verlaufsgruppierung und schnelle Hilfe sind Schritt 2 und 3.

## Runde 3: Prüfung der Umsetzung von Schritt 2 (26.12.2026)

Stand: Commit abf590d8 (Schritt 1, abgenommen) plus nicht committete Änderungen. Zu prüfen ist der CODE:
- `app/src/shared/emailThreads.ts` und `emailThreads.test.ts` (Verlauf zuordnen, Aufgaben gruppieren; `readEmailId` ist aus
  `main/email/mailNoteIndex.ts` hierher gezogen)
- `git diff HEAD -- app/src .claude/rules/email.md`, vor allem `renderer/components/OverduePanel/OverduePanel.tsx`

Gewollt: reine Anzeige, keine Notiz wird durch das Gruppieren geändert, nichts wird zusammengelegt oder mit abgehakt.
Gruppen nur innerhalb eines Abschnitts, Verbindung nur über `id`/`inReplyTo`/`references`, nie über den Betreff.

Prüffragen:
1. **Verdeckt eine Gruppe etwas, das der Nutzer sehen muss?** Frühere Frist, dringende Aufgabe, fremde Aufgabe, Zähler, Vorschau.
2. **Falsche oder fehlende Verbindungen:** mehrere Konten, fremde oder kaputte Referenzen, sehr große Verläufe, Kreise,
   Mails, die nicht (mehr) im Bestand liegen, ausgeschalteter Mailclient, Ersatz-Kennungen.
3. **Bedienung:** Aufklappzustand nach Abhaken, Verschieben der Frist, Nachladen, Abschnittswechsel; React-Schlüssel, Eingaben, die
   beim Neuzeichnen verloren gehen; Tastatur und Vorlesehilfe; Sammelverschlagwortung bei zugeklappten Aufgaben.
4. Tempo bei vielen Mails, Notizen und Aufgaben; unnötiges Neuzeichnen durch den Mail-Store.
5. Rückschritte gegenüber Schritt 1, Tests, die etwas nur scheinbar belegen.

Bekannt: Am Bestand 111 Aufgaben mit Frist → 43 Einträge, größte Gruppe 20. Das Dashboard gruppiert nicht. Beim Antworten wird nur
die letzte Mail als `references` mitgegeben (`emailStore.ts`), das ist bewusst nicht Teil dieses Schritts. Schritt 3 ist nicht begonnen.

## Codex-Findings

### F01 — Ein gleicher Dateiname kann die falsche Quellmail verknüpfen
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:2100–2134`, `app/src/main/email/ipc.ts:2316–2324`, `app/src/renderer/stores/emailStore.ts:707–715`  
Status: [OFFEN]

Die Diagnose „nur über email-id“ übersieht einen stillen Verlust. Zwei verschiedene Mails vom selben Tag mit gleichem gekürztem ersten Satz bekommen denselben Pfad. Sowohl beim Vorabtest als auch bei gleichzeitiger Anlage gilt eine vorhandene Datei als Erfolg. Der Store merkt sich dann für die zweite Mail den fremden Pfad, ihre Aufgaben fehlen. Schon die ID-Suche akzeptiert einen Treffer im Fließtext und übersieht verschobene Notizen außerhalb der obersten Ordnerebene.

Vorschlag: Vor jeder Wiederverwendung die genaue Kennung im geparsten Frontmatter prüfen. Bei fremder Datei einen eindeutigen Namen exklusiv anlegen. Verschobene Quellen über einen Index finden. Bei widersprüchlicher Zuordnung keine Antwort vorbelegen.

### F02 — Ein Verlauf belegt keine gemeinsame Verpflichtung
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:1055`, `app/src/main/email/ipc.ts:1178–1202`, `app/src/main/email/ipc.ts:2180–2189`, `app/src/shared/taskExtractor.ts:5–14`  
Status: [OFFEN]

Die 64 Aufgaben sind Prüfmaterial, keine Dublettenzahl. Zwei unabhängige Antworten auf dieselbe Ausgangsmail verbinden beide Zweige. Eine fremde Mail kann auch eine fremde Referenz behaupten. Der Import prüft bekannte IDs über den ganzen Bestand, die Ersatz-ID aus Konto und UID enthält keinen Ordner. In der Notiz fehlt das Konto, an der Aufgabe eine eigene Kennung. Eine Verbindung kann daher weder Identität noch Erledigung beweisen.

Vorschlag: B zunächst als aufklappbare Ansicht bauen. Referenzen pro Konto normalisieren, direkte Antwort und gemeinsamen Vorfahren unterscheiden, fehlende oder mehrdeutige Bezüge einzeln lassen. Betreff allein genügt nie. Neue Aufgaben mit eigener Kennung und Quellbeleg versehen. Nur Wiederholungen derselben belegten Aktion automatisch unterdrücken. Andere Zuständigkeit, anderer Gegenstand oder weiterer Termin bleiben getrennt. Bei möglicher Friständerung beide Belege zur Auswahl zeigen.

### F03 — Der Prompt verlangt selbst bei reiner Information eine Aufgabe
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:1674–1686`, `app/src/main/email/ipc.ts:1697–1703`, `app/src/main/email/ipc.ts:1712–1724`, `app/src/main/email/ipc.ts:1482–1509`, `app/src/renderer/stores/emailStore.ts:695–699`  
Status: [OFFEN]

Die eigene Buchungsbestätigung gilt als aktionslos, zugleich muss jeder genannte Termin als Aktion erscheinen. Alte Zitate, Weiterleitungen und abgesagte Termine können so erneut Aufgaben liefern. Die ersten 3000 Zeichen können die Korrektur abschneiden. Selbst „bereits beantwortet“ soll das Modell aus einer Einzelmail erkennen. Der Normalisierer lässt Wiederholungen durch. Ab der Relevanzschwelle entsteht die Notiz unabhängig vom Handlungsbedarf.

Vorschlag: Bereits bei der Analyse aktuelle Bitte, bloße Termininformation, Zitat, Änderung und Absage unterscheiden. Nur eine offene eigene Handlung mit zugehöriger Textstelle als Aufgabe übernehmen. Bei abgeschnittenem oder unklarem Bezug einen prüfbaren Hinweis geben. Innerhalb derselben Mail identische Vorschläge zur selben Stelle vor dem Speichern zusammenfassen.

### F04 — A lässt mehrere Wege zu falschen Fristen offen
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:1679–1681`, `app/src/main/email/ipc.ts:1705–1710`, `app/src/main/email/ipc.ts:1726–1729`, `app/src/main/email/ipc.ts:2230–2289`, `app/src/shared/taskExtractor.ts:35–44`  
Status: [OFFEN]

Auch „sofort“ wird zu morgen. Relative Angaben beziehen sich auf den UTC-Analysetag, der bei Nachbearbeitung Wochen danebenliegen kann. Der Schreiber kombiniert das erste Datum und die erste Uhrzeit unabhängig voneinander und vererbt die Uhrzeit sogar an Aktionen mit eigenem Datum. Die Formprüfung lässt unmögliche Werte zu, die JavaScript in andere Tage verschiebt. Hohe Antwortdringlichkeit markiert alle Aktionen als dringend.

Vorschlag: Datum und Uhrzeit je Handlung belegen und auf gültige Kalenderwerte prüfen. Relative Angaben am Versandzeitpunkt mit nachvollziehbarer Zeitzone auflösen, sonst offenlassen. Beide Schreibzweige einschließlich alter Zeichenketten ohne globale Ersatzwerte behandeln. Ohne Datum den ganzen Reminder weglassen. Antwortdringlichkeit getrennt anzeigen.

### F05 — Zusätzliche Aufgaben können erst beim Schreiben entstehen
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:1502–1507`, `app/src/main/email/ipc.ts:2211–2223`, `app/src/main/email/ipc.ts:2275–2279`, `app/src/shared/taskExtractor.ts:29–37`, `app/src/shared/taskExtractor.ts:110–129`  
Status: [OFFEN]

Der Parser durchsucht die gesamte Notiz. Eine Checkboxzeile in der Zusammenfassung oder ein Informationseintrag mit führendem `[ ]` erzeugt eine Aufgabe auch bei leerer Aktionsliste. Das Entfernen von Zeilenumbrüchen im Aktionstext verhindert keinen eingebetteten Reminder. Der Parser nimmt den ersten Treffer vor dem angehängten geprüften Datum. Das ist ein möglicher zusätzlicher Erzeugungsweg, dessen Häufigkeit die Zählwerte offenlassen.

Vorschlag: Fremde Felder beim Schreiben gegen aktive Aufgabensyntax absichern. Nur der Schreiber darf Checkbox und Reminder erzeugen. Mit synthetischen Fällen die fertige Notiz erneut parsen und Anzahl, Text, Status und Frist mit den freigegebenen Aktionen vergleichen.

### F06 — Ein später verarbeiteter Altbrief kann eine Absage rückgängig machen
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:1600–1610`, `app/src/renderer/stores/emailStore.ts:413–418`, `app/src/renderer/stores/emailStore.ts:620–634`, `app/src/renderer/stores/emailStore.ts:689–725`  
Status: [OFFEN]

Die Analyse beginnt mit der neuesten Mail. Kommt die Absage zuerst, findet ein Abgleich nur mit offenen Aufgaben noch nichts. Die ältere Einladung kann anschließend eine Aufgabe erzeugen. Auch eine Korrektur unter der Notizschwelle fehlt im reinen Notizvergleich. Umgekehrt können schon gespeicherte alte Analysen beim Laden ohne neuen Prompt zu Notizen werden.

Vorschlag: Beim Anlegen zentral die bekannten Nachrichten einschließlich späterer Korrekturen und erledigter Aufgaben abgleichen, unabhängig von Verarbeitungsfolge und Notizschwelle. Das Modell darf bei Bedarf für wenige Kandidaten eine Beziehung mit Belegen vorschlagen. Ersetzen, Wiederöffnen und Abhaken einzeln bestätigen lassen. Beide Ankunftsfolgen, Wiederholung und verspäteten Import prüfen.

### F07 — Der Antwortassistent kann sachfremde Daten in die Cloud mitnehmen
Schwere: hoch  
Fundstelle: `app/src/renderer/utils/emailContextBuilder.ts:16–20`, `app/src/renderer/utils/emailContextBuilder.ts:230–255`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:118–132`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:209–229`, `app/src/main/index.ts:5361–5366`, `app/src/main/index.ts:5450–5461`  
Status: [OFFEN]

Der reduzierte Kontext enthält weiterhin bis zu zehn Kontaktmails mit Betreff und gegebenenfalls Zusammenfassung, ohne Konto- oder Verlaufsfilter. Beim Wechsel von lokal zu Cloud oder nach Abschalten des Vollkontexts gehen bisherige Chatbeiträge erneut mit. Darin können schon Notizinhalte stehen. Die Freigabe für Anbieter und Modell im Main begrenzt diese Nutzdaten nicht.

Vorschlag: C mit frischem Gespräch und sichtbarer Quellenauswahl starten. Bei engerer Freigabe oder Anbieterwechsel den bisherigen Chat ausschließen. Die Prüfung für `email-draft` beibehalten. Aufgabe, Notiz und Verlauf nur nach bewusster Auswahl als fremde Daten innerhalb der geschützten Kontextgrenzen übergeben, nie als Nutzeranweisung. Keine Werkzeuge aus Mailtext auslösen.

### F08 — A kann die Liste fälschlich leer erscheinen lassen
Schwere: hoch  
Fundstelle: `app/src/renderer/components/OverduePanel/OverduePanel.tsx:483–515`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:534–541`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:694`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:832–847`, `app/src/renderer/utils/dashboardData.ts:107–129`, `app/src/renderer/components/DashboardPanel/DashboardView.tsx:1002–1008`  
Status: [OFFEN]

Das Fenster lädt offene Aufgaben ohne Datum bereits. Bei ausschließlich undatierten Aufgaben verhindert die Leeransicht jede Ausgabe, auch wenn man darunter eine neue Gruppe ergänzt. Die Sammelverschlagwortung überspringt sie ebenfalls. Das Dashboard zeigt nur die ersten sechs. Ein Rückgang sichtbarer Aufgaben könnte allein durch den Datumsentzug entstehen.

Vorschlag: Zuerst eine vollständige Gruppe „Ohne feste Frist“ einschließlich Zähler, Leerzustand und Ordnerfiltern bereitstellen. Den Umfang der Sammelaktion kenntlich machen. Reine und gemischte Bestände sowie das Entfernen der letzten Frist prüfen. Erst dann A umstellen.

### F09 — Der Altbestand erlaubt keine sichere Massenkorrektur
Schwere: mittel  
Fundstelle: `app/src/shared/taskExtractor.ts:56–61`, `app/src/shared/taskExtractor.ts:114–129`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:555–574`, `app/src/main/index.ts:2633–2647`  
Status: [OFFEN]

Der bereinigte Text verliert Tags und Reminder. Gleicher Anzeigetext und ein Datum am Folgetag beweisen weder Gleichheit noch eine erfundene Frist. Die vorhandene Schreibsperre prüft Zeilennummer und Rohtext, erkennt aber keinen Austausch zweier identischer Zeilen mit unterschiedlichem Umfeld.

Vorschlag: Altbestand zunächst nur gruppieren, alle Originale erreichbar lassen. Vor jeder bestätigten Änderung Quelle, Umgebung und aktuelle Dateifassung erneut prüfen, bei Mehrdeutigkeit abbrechen. Die bestehende gesperrte Zeilenänderung mit Vorschau und Rücknahme nutzen. Keine pauschale Neuanalyse oder Bereinigung.

### F10 — Schnelle Hilfe braucht zuerst einen verlässlichen Sprung zur Quelle
Schwere: mittel  
Fundstelle: `app/src/renderer/components/OverduePanel/OverduePanel.tsx:505–514`, `app/src/renderer/stores/emailStore.ts:1104–1116`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:46–59`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:87–104`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:158`, `app/src/main/email/ipc.ts:1106–1120`  
Status: [OFFEN]

Die Aufgabenzeile kennt ihre Notiz, aber keine Mail. Auch eine später manuell ergänzte Zeile steht unter derselben Mailkennung. Der Abruf hat ein begrenztes Zeitfenster. Der Assistent lädt sogar für kleinen Kontext Notizen nach und stößt auf dem Mac eine Kalenderabfrage an. Das ist unnötige Wartezeit für die bloße Frage nach dem Anlass.

Vorschlag: Sofort Notizstelle, vorhandene Zusammenfassung und eindeutig zugeordnete Originalmail zeigen. Fehlt die Quelle, bei der Notiz bleiben. Für Antworten die konkrete Mail samt Konto und Antwortadresse prüfen lassen und `startReply` nutzen. Erst auf Wunsch den bestehenden Assistenten mit RAM-Warnung, begrenztem Kontext und Abbruch anbieten. Auf 8-GB-Geräten muss der direkte Weg ohne Modell funktionieren. Kein Notiz-Agent und kein automatischer Versand.

### F11 — Wiedervorlage, Fälligkeit und Kalendereintrag haben verschiedene Folgen
Schwere: mittel  
Fundstelle: `app/src/renderer/components/OverduePanel/OverduePanel.tsx:534–563`, `app/src/renderer/utils/dashboardData.ts:282–293`, `app/src/renderer/components/DashboardPanel/DashboardView.tsx:1448–1486`  
Status: [OFFEN]

„Morgen“ über die vorhandene Datumsbearbeitung verschiebt die dokumentierte Frist. Feste 24-Stunden-Schritte treffen an Zeitumstellungen die lokale Tagesgrenze nicht. „Zeit blocken“ schreibt einen echten Kalendereintrag samt Aufgabentext, Notiztitel und Pfad. Ein weiterer Klick kann einen zweiten Eintrag erzeugen. Ohne Kalenderfreigabe belegt eine leere Liste keinen freien Zeitraum.

Vorschlag: D zunächst auf getrennte Ansichten für Fristen und freigegebene Kalendertermine heute und morgen beschränken. Lokale Kalendertage verwenden. Wiedervorlage separat speichern. Das vorhandene Zeitfenster erst mit Vorschau, ohne voreingestellten Notizpfad und mit erkennbarem bestehendem Block übernehmen.

### F12 — Gesamturteil
Schwere: hoch  
Fundstelle: `docs/codex-collab/aufgaben-redundanz-hilfe.md:36–45`, `app/src/main/email/ipc.ts:1876–1889`, `app/src/renderer/stores/emailStore.ts:695–715`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:537–541`  
Status: [OFFEN]

Die 75 Aufgaben aus Mehrfachmails können sich mit den 64 aus Verläufen überschneiden, und 355 von 994 Vorschlägen nach Analysetag sind mit 671 von 1906 Notizfristen nach Mailtag nicht direkt vergleichbar.

Vorschlag: Zuerst Quellenzuordnung und Sichtbarkeit sichern, dann A samt Handlungsprüfung umsetzen und C ohne Modell anbieten. B zunächst nur anzeigen, automatische Verlaufsänderungen und den Ausbau von D zurückstellen. Vorher und nachher dieselbe manuell bewertete Stichprobe aus Einzelmails, verzweigten Verläufen, Terminänderungen, Absagen und Mails ohne Referenzen von der Analyse bis zur Anzeige verfolgen. Je 100 echte Verpflichtungen zusätzliche und fehlende Aufgaben zählen, falsche Zusammenlegungen und unbelegte Fristen getrennt ausweisen und die Zeit bis zur Quelle sowie zum brauchbaren Entwurf messen.

### Runde 2

#### R01 — Fremde Felder erzeugen weiterhin Checkboxen und Fristen
Schwere: hoch  
Fundstelle: `app/src/main/email/ipc.ts:1808`, `app/src/main/email/ipc.ts:2154–2159`, `app/src/shared/emailTasks.ts:112–116`, `app/src/shared/emailTasks.ts:162–173`, `app/src/shared/emailTasks.test.ts:17–27`  
Status: [OFFEN]

Ohne Aktionsvorschläge und mit dem synthetischen Kategorienwert `X\n- [ ] Y` sind null Aufgaben zu erwarten. Der Schreiber übernimmt den Umbruch ungeprüft, `extractTasks` findet eine. Auch bei einer einzelnen Aktion ohne Datumsfeld blieb im ausgeführten Rundtest mit `X (@[[a]] (@[[b]] (@[[2027-03-13]])))` nach beiden Normalisierungen der 13.03.2027 als Frist übrig. Jeder Durchgang entfernt nur die äußerste Marke. Der bisherige Rundtest prüft allein den Aufgabenblock und nur eine einfache Marke.

Vorschlag: Alle einzeiligen Fremdfelder einschließlich Kategorien und Kopfdaten auf eine Zeile begrenzen. Jeden Reminder-Anfang unabhängig von der Verschachtelung entschärfen. Die vollständige erzeugte Notiz mit dem echten Parser gegen Anzahl, Status und Fristen der zugelassenen Aufgaben prüfen.

#### R02 — Die Zusammenführung löscht unterscheidbare Aufträge
Schwere: hoch  
Fundstelle: `app/src/shared/emailTasks.ts:88–93`, `app/src/shared/emailTasks.ts:118–135`, `app/src/shared/emailTasks.ts:166–173`, `app/src/main/email/ipc.ts:1796–1797`, `app/src/main/email/ipc.ts:1822`  
Status: [OFFEN]

Für die künstlichen Aktionspaare `A #101` und `A #102` sowie `A +5` und `A -5` erwarte ich jeweils zwei Einträge. Ausgeführt blieb jeweils nur der erste. Noch gravierender ist ein undatierter Vorschlag `Termin X` neben einem gleichlautenden vom 13.03.2027 bei Versand am 14.03. Die Zusammenführung überträgt das alte Datum, anschließend löscht der Vergangenheitsfilter beide. Auch eine überfällige Bitte, einen Termin zu klären, fällt allein wegen des ersten Wortes weg.

Vorschlag: Zuerst pro Vorschlag die Belege prüfen. Ereignis und Handlung ausdrücklich unterscheiden. Nur bei gleicher Bedeutung, gleicher belegter Frist und gleichem Bezug zusammenführen. Kennziffern und Vorzeichen erhalten. Das Endergebnis einmal bilden, zählen und unverändert schreiben.

#### R03 — Ein Gruß oder ein altes Zitat genügt als Datumsbeleg
Schwere: hoch  
Fundstelle: `app/src/shared/emailTasks.ts:43–72`, `app/src/shared/emailTasks.test.ts:52–61`, `app/src/main/email/ipc.ts:1642–1645`, `app/src/main/email/ipc.ts:1794–1797`, `app/src/main/email/analysisPrompt.ts:93–100`  
Status: [OFFEN]

Für den Prüftag 13.03.2027 ergaben sowohl die isolierte Morgengrußformel als auch `13.03.2026` und das vollständige Testwort `Sonntagskind` jeweils wahr. Erwartet war dreimal falsch. Der Test kürzt das letzte Wort auf drei Zeichen. Selbst ein vollständig abgetrenntes Zitat zählt bei der Prüfung wieder mit. Umgekehrt verwirft der Filter bei Versand am 11.03. mittags eine korrekt auf den 13.03. berechnete Frist von 48 Stunden.

Vorschlag: Als Beleg nur eine zur Handlung gehörende Passage im neuen Text oder Betreff zulassen. Explizite Jahre abgleichen, relative Angaben vom Versandzeitpunkt aus nachrechnen und die sieben Hilfsdaten im Prompt von den Quelldaten trennen. Die Gegenbeispiele mit identischem Sendetag und unterschiedlichen Vorschlägen testen.

#### R04 — Ein Kalenderdatum liefert eine erfundene Uhrzeit
Schwere: hoch  
Fundstelle: `app/src/shared/emailTasks.ts:75–84`, `app/src/shared/emailTasks.ts:96–101`, `app/src/shared/emailTasks.test.ts:63–70`  
Status: [OFFEN]

Ausgeführt bestätigte `13.03.2027` die Uhrzeit 13:03 und `2027-03-13` die Uhrzeit 03:00. Beide Eingaben enthalten nur einen Tag. Ebenso bestätigte 09:00 den Vorschlag 21:00 ohne Nachmittagsangabe. Bei der deutschen Halbstundenangabe für 08:30 wurde sogar 14:30 akzeptiert. Umgekehrt scheitert die übliche Kurzform `um 9` für 09:00.

Vorschlag: Datumsbereiche vor der Uhrzeitsuche ausnehmen. Stunden und Minuten gemeinsam auswerten, zwölf Stunden nur bei passender Tageszeit addieren. Bei ausgeschriebenen Uhrzeiten die Bezugsstunde prüfen. Die Tests jeweils um eine falsche Vergleichsuhrzeit ergänzen.

#### R05 — Ein zitierter Kopf verschluckt die neue Antwort oder holt alte Aufgaben zurück
Schwere: hoch  
Fundstelle: `app/src/shared/emailQuote.ts:21–30`, `app/src/shared/emailQuote.ts:64–89`, `app/src/main/email/ipc.ts:1642–1644`  
Status: [OFFEN]

Synthetische Zeilenfolge mit A und C als neuem Text, dazwischen vier mit `>` markierte Zeilen für Von, An, Datum und B. Erwartet sind A und C. Ausgeführt blieb nur A, weil der Kopf den gesamten Rest abschneidet. Bei A, zitiertem Weiterleitungsmarker und zitiertem B kam dagegen alles als neu zurück. Ein Marker innerhalb des Zitats hebt die Trennung der äußeren Antwort auf.

Vorschlag: Erst die Zitatebene feststellen. Markierte Zeilen blockweise überspringen und danach unmarkierte Antworten wieder aufnehmen. Nur Weiterleitungsmarker auf der äußeren Ebene dürfen die ganze Nachricht freigeben. Beide Fälle mit und ohne einleitendes A testen.

#### R06 — Eine zweite Notiz entsteht auch auf einem einzigen Gerät
Schwere: hoch  
Fundstelle: `app/src/main/email/mailNoteIndex.ts:71–94`, `app/src/main/email/mailNoteIndex.test.ts:30–37`, `app/src/main/email/ipc.ts:2036–2039`, `app/src/main/email/ipc.ts:2173–2189`, `app/src/main/index.ts:2480–2487`  
Status: [OFFEN]

Beispiel aus dem Kontrollfluss: Nach dem ersten Scan wird `A.md` nach `B.md` verschoben. Eine Sekunde später wird dieselbe Kennung ohne gesetztes Notizflag gesucht. Erwartet ist B. Der Index prüft nur A, entfernt den Treffer und meldet freie Bahn für eine neue A. Der Test meldet Neuzugänge ausdrücklich per `rememberMailNote` an. Bei zwei gleichzeitigen Anfragen mit gleicher Kennung und unterschiedlichen Zielnamen können zudem beide Suchen leer enden. Die Schreibsperre gilt nur je Pfad.

Vorschlag: Suche und Anlage je Vault und Mailkennung gemeinsam sperren. Änderungen durch Verschieben, Sync und Löschen in den Index übernehmen. Nach weggefallenem Treffer vor der Neuanlage erneut suchen. Den Verschiebefall ohne manuelle Indexpflege und zwei parallele Zielnamen testen.

#### R07 — Fließtext und Konfliktkopien können als Original gelten
Schwere: hoch  
Fundstelle: `app/src/main/email/mailNoteIndex.ts:9–11`, `app/src/main/email/mailNoteIndex.ts:22–34`, `app/src/main/email/mailNoteIndex.ts:55–62`, `app/src/main/email/mailNoteIndex.ts:78–85`, `app/src/main/sync/syncEngine.ts:1937`, `app/src/main/sync/fileTracker.ts:119`, `app/src/renderer/stores/emailStore.ts:707–715`  
Status: [OFFEN]

Bei `---\n---\nemail-id: "X"` ist der Kopf leer. Ausgeführt liefert der Leser trotzdem X aus dem Haupttext. Eine echte Kennung nach 4096 Byte fehlt dagegen im Suchindex. Liegen `A.sync-conflict-2026-12-26.md` im Mailordner und das Original in einem Projektordner, gewinnt die vom Sync ausgeschlossene Kopie. Auch eine Archivkopie kann allein durch alphabetische Reihenfolge gewinnen. Der Store merkt sich diesen Pfad als Erfolg.

Vorschlag: Einen vollständig geschlossenen Kopf einschließlich leerem Kopf erkennen, bei abgeschnittenem Kopf gezielt weiterlesen. Sync-Konflikte aussortieren und mehrere reguläre Treffer als mehrdeutig melden. Bei unbekanntem Lesestand keine neue Notiz auf Verdacht anlegen.

#### R08 — Gespeicherte Altanalysen erzeugen weiter neue Notizen mit unbelegten Fristen
Schwere: hoch  
Fundstelle: `app/src/renderer/stores/emailStore.ts:413–418`, `app/src/renderer/stores/emailStore.ts:695–707`, `app/src/main/email/ipc.ts:1794–1797`, `app/src/main/email/ipc.ts:2148–2151`, `app/src/shared/emailTasks.ts:147–159`  
Status: [OFFEN]

Eingabe ist eine bereits analysierte Mail oberhalb der Schwelle ohne Notiz, ohne Datumsangabe und mit gespeichertem Vorschlag A für den Folgetag. Erwartet ist eine neue Notiz ohne Frist. Beim Laden wird die Analyse übersprungen und das gespeicherte Datum direkt ausgegeben. Bei alten Zeichenketten genügt sogar ein eingebetteter Reminder, weil dessen Datum vor der Entschärfung ausgelesen wird. Das betrifft neu geschriebene Dateien, auch wenn bestehende Notizen unangetastet bleiben.

Vorschlag: Den Prüfstand der gespeicherten Analyse kennzeichnen. Vor der ersten Notizanlage ungeprüfte Vorschläge mit denselben Regeln am frischen Text validieren. Eingebettete Marken vor der Datumssuche entfernen. Keine vorhandene Notiz neu schreiben.

#### R09 — Ein langes Zitat bricht die Analyse vor dem Modellaufruf ab
Schwere: mittel  
Fundstelle: `app/src/shared/emailQuote.ts:61–80`, `app/src/main/email/ipc.ts:1641–1644`, `app/src/main/email/ipc.ts:1837–1845`  
Status: [OFFEN]

Mit A, einem Originalnachricht-Marker und 150 000 einstelligen Folgezeilen sollte A übrig bleiben. Unter Node 22.22.3 brach `splitMailBody` mit `Maximum call stack size exceeded` ab. Der Spread-Aufruf übergibt jede Zeile als eigenes Argument. Die Kürzung auf 3000 Zeichen greift erst danach. Der Fehlerpfad meldet irreführend einen unerreichbaren Modellserver.

Vorschlag: Den Rest als einen Textabschnitt oder in einer Schleife übernehmen. Für die Analyse nur den benötigten neuen Text sammeln. Fehler der Textaufbereitung getrennt melden.

#### R10 — Der Index durchsucht für jede Kennung erneut alle Einträge
Schwere: mittel  
Fundstelle: `app/src/main/email/mailNoteIndex.ts:40–67`, `app/src/main/email/mailNoteIndex.ts:73–85`, `app/src/renderer/stores/emailStore.ts:703–708`  
Status: [OFFEN]

Rechenbeispiel ohne Laufzeitmessung: Bei 50 000 unveränderten Notizen und 100 erfolglosen Suchen erwarte ich nach dem Aufbau 100 direkte Nachschläge. Tatsächlich erzeugt jede Suche ein Array aller Einträge, zusammen fünf Millionen Vergleiche. Nach 15 Sekunden beginnt bei der nächsten Suche erneut ein serieller Dateistatusabruf je Notiz. Umgekehrt gilt eine gleich große Ersatzdatei mit erhaltener Änderungszeit selbst bei der Trefferkontrolle als unverändert.

Vorschlag: Zusätzlich nach Kennung indizieren, Änderungen gezielt einarbeiten und gleichzeitige Scans zusammenfassen. Vor der Zuordnung den ausgewählten Kopf wirklich neu lesen. Die Zahl der Dateizugriffe und Vergleiche für einen ganzen Stapel prüfen.

#### R11 — Eine unlesbare Notiz wird als erledigter Bestand angezeigt
Schwere: mittel  
Fundstelle: `app/src/main/index.ts:2324–2331`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:496–507`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:531–547`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:838–858`, `app/src/renderer/utils/dashboardData.ts:92–107`, `app/src/renderer/utils/dashboardData.ts:135–138`, `app/src/renderer/components/DashboardPanel/DashboardView.tsx:1002–1009`  
Status: [OFFEN]

Beispiel aus dem Code: Die einzige Notiz hat laut Statistik Aufgaben, keinen geladenen Inhalt und liefert beim Nachladen `null`. Erwartet ist ein Hinweis auf die unvollständige Liste. Das Fenster meldet „Keine Aufgaben“ und zeigt den Erledigt-Hinweis. Das Dashboard überspringt dieselbe Datei. Bei elf gleich dringlichen undatierten Aufgaben aus elf rückwärts alphabetisch gelieferten Notizen zählt das Fenster elf, zeigt zehn und lässt gerade die alphabetisch erste weg, die im Dashboard oben steht. Bei 5000 Aufgaben erzeugt „Alle anzeigen“ alle 5000 Karten zugleich.

Vorschlag: Lesefehler getrennt vom Leerzustand anzeigen, verspätete Ladeergebnisse verwerfen und für beide Ansichten dieselbe stabile Sortierung verwenden. Große Listen schrittweise einblenden. Tests für null, zehn und elf Aufgaben sowie eine fehlgeschlagene Datei ergänzen.

#### R12 — Gesamturteil
Schwere: hoch  
Fundstelle: `app/src/shared/emailTasks.ts:112–135`, `app/src/main/email/ipc.ts:2148–2159`, `app/src/main/email/mailNoteIndex.ts:73–88`  
Status: [OFFEN]

**Nachbessern.** Zwei verschiedene Kennziffern müssen zwei Aufgaben ergeben, tatsächlich bleibt eine. Ohne Aktionsvorschlag darf keine Checkbox entstehen, tatsächlich genügt ein mehrzeiliger Kategorienwert.

Vorschlag: Vor der Abnahme die Verlustfälle, unbelegten Fristen und falschen Notizzuordnungen beheben und die Gegenbeispiele vom Analyseergebnis bis zur erneut geparsten Notiz absichern. Die reinen Funktionen habe ich mit synthetischen Eingaben ausgeführt, die Dateiabläufe und das Fenster statisch geprüft.

### Runde 3

#### S01 — Die sichtbare Karte verschweigt die früheste Frist
Schwere: hoch  
Fundstelle: `app/src/shared/emailThreads.ts:64–81`, `app/src/shared/emailThreads.test.ts:35–38`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:536–542`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:777–798`  
Status: [OFFEN]

Ausgeführt mit drei heutigen Aufgaben um 08:00, 11:00 und 17:00. Die erste und letzte gehören zusammen, nur die letzte ist kritisch. Zu erwarten ist, dass 08:00 als nächste Frist erkennbar bleibt. Tatsächlich erscheinen zugeklappt 17:00 und danach 11:00. Der Knopf verrät nur die Zahl der weiteren Aufgaben. Bei zwei kritischen Aufgaben ist ebenfalls nur eine als kritisch erkennbar. Der Test schreibt die Bevorzugung der kritischen Karte fest, prüft aber keine Frist.

Vorschlag: Die früheste Aufgabe sichtbar lassen und am Gruppenkopf zusätzlich die Zahl kritischer Aufgaben anzeigen. Bei abweichender kritischer Frist auch diese nennen. Für den Test die sichtbaren Zeiten zweier Gruppen vergleichen.

#### S02 — Eine fremde Referenz verbindet unabhängige Aufgaben über Kontogrenzen
Schwere: hoch  
Fundstelle: `app/src/shared/emailThreads.ts:7–16`, `app/src/shared/emailThreads.ts:42–53`, `app/src/shared/emailThreads.ts:71–76`, `app/src/main/email/ipc.ts:1183–1186`, `app/src/main/email/ipc.ts:1258–1263`, `app/src/shared/emailThreads.test.ts:10–19`  
Status: [OFFEN]

Im Funktionstest genügten zwei verschiedene Konten mit demselben kaputten Antwortbezug `-` für eine Gruppe. Eine dritte Mail ohne eigene Aufgabe, die drei bisher unabhängige Kennungen referenziert, machte aus drei sichtbaren Karten eine. Sogar ohne Mailbestand landen die Notizkennungen `<>` und ein Leerzeichen gemeinsam unter dem leeren Schlüssel. Erwartet sind in diesen zweifelhaften Fällen getrennte Karten. Die Ersatzkennung aus Konto und UID wird genau wie eine fremd referenzierbare Nachrichtenkennung behandelt.

Vorschlag: Leere und missgebildete Kennungen einzeln lassen. Lokale Ersatzkennungen nur exakt derselben Quelle zuordnen. Bezüge je Konto prüfen und bei nicht eindeutig zuordenbaren Notizen oder widersprüchlichen Verbindungen auf automatisches Zuklappen verzichten. Fehlende, aber plausible gemeinsame Vorfahren gesondert testen.

#### S03 — Nach dem Ausschalten kann der vorige Mailbestand weiter gruppieren
Schwere: hoch  
Fundstelle: `app/src/renderer/App.tsx:523–553`, `app/src/renderer/stores/emailStore.ts:346–391`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:426–436`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:492–549`  
Status: [OFFEN]

Beispiel aus dem Ladeablauf: Zwei verschiedene Kennungen sind im geladenen Bestand verbunden. Mail ausschalten und das Aufgabenfenster erneut öffnen. Laut Regel sollen jetzt nur gleiche Kennungen verbinden. Tatsächlich beendet die App die Timer, das Fenster liest weiter das gefüllte Array. Bei einem Vault-Wechsel ohne neues erfolgreiches Laden kann damit sogar der alte Vault die Gruppierung bestimmen. Auch eine verspätete Antwort von `readFilesBatch` darf die neuere Aufgabenliste überschreiben.

Vorschlag: Den geladenen Bestand an den Vault binden und nur bei aktiver Mailfunktion und übereinstimmendem Vault verwenden. Veraltete Ladeantworten verwerfen. Vorschau und offene Gruppen beim Vault-Wechsel zurücksetzen. Ausschalten nach erfolgreichem Laden und Wechsel bei noch laufender Anfrage testen.

#### S04 — Nachgeladene Referenzen schließen offene Gruppen und verwerfen Eingaben
Schwere: hoch  
Fundstelle: `app/src/shared/emailThreads.ts:48–53`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:71–82`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:168–180`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:752–755`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:777–798`  
Status: [OFFEN]

Ausgeführt mit B und D als verbundenen Kennungen. Nach dem Nachladen eines alphabetisch früheren Vorfahren A wechselt der Gruppenschlüssel von B auf A, obwohl dieselben Aufgaben sichtbar bleiben sollen. React ersetzt damit die offene Gruppe durch eine geschlossene. Ein noch nicht bestätigter Text-, Datums- oder Tagentwurf liegt nur in der entfernten Karte. Auch beim Abhaken der ersten von zwei Aufgaben wechselt die zweite vom Gruppeninhalt zur Einzelkarte. Beim Verschieben in eine bestehende geschlossene Zielgruppe verschwindet sie aus dem Blick.

Vorschlag: Entwürfe und Fokus unabhängig vom Kartenstandort je Aufgabe halten. Offene Gruppen über verbleibende Mitglieder wiedererkennen und feste Abschnittskennungen statt übersetzter Titel verwenden. Nach einer Friständerung die Zielaufgabe sichtbar machen. Nachladen während der Eingabe und Abhaken per Tastatur als Bedienfälle testen.

#### S05 — Die lokale Kopie einer eigenen Antwort unterbricht den Verlauf
Schwere: mittel  
Fundstelle: `app/src/renderer/stores/emailStore.ts:188–190`, `app/src/renderer/stores/emailStore.ts:1058–1085`, `app/src/main/email/ipc.ts:1183–1187`, `app/src/main/email/ipc.ts:1204–1206`, `app/src/shared/emailThreads.ts:42–51`  
Status: [OFFEN]

Eingang A, eigene Antwort B, Eingang C mit einzigem Bezug auf B. Schon der bekannte direkte Bezug B auf A würde für eine Gruppe aus A und C genügen. Die lokale gesendete Kopie speichert aber weder diesen Bezug noch die Referenzen. Beim Abruf wird eine schon bekannte Kennung vor dem Auslesen der Kopfzeilen übersprungen. Mit der gespeicherten Form ergab der Funktionstest zwei Gruppen, mit dem direkten Bezug eine. Dafür ist keine vollständige ausgehende Referenzkette nötig.

Vorschlag: Den bereits vorhandenen direkten Antwortbezug in der lokalen Kopie erhalten und beim Abgleich bekannter Mails fehlende Kopfdaten ergänzen. Den Dreischritt mit der tatsächlich gespeicherten Struktur testen.

#### S06 — Eine manuell ergänzte Aufgabe wird versteckt und kann mitverschlagwortet werden
Schwere: mittel  
Fundstelle: `app/src/main/email/ipc.ts:2106`, `app/src/main/email/ipc.ts:2159`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:519–531`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:712–729`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:823–827`, `app/src/renderer/utils/translations.ts:1500`  
Status: [OFFEN]

Eine Mailnotiz enthält eine erzeugte Aufgabe und unter einer eigenen weiteren Überschrift eine unabhängige manuelle Aufgabe. Beide sind heute fällig und ohne Tags. Erwartet sind zwei erkennbare Aufgaben. Der gesamte Notizinhalt erbt dieselbe Mailkennung, die zweite Karte verschwindet unter der ersten. Der Sammelknopf verarbeitet trotzdem beide und kann bei gelieferten Tags beide Zeilen ändern. Das Gruppieren allein schreibt nichts. Der Knopf lässt den Umfang vor dem Start offen.

Vorschlag: Aufgaben außerhalb des erzeugten Aufgabenbereichs standardmäßig einzeln zeigen. Bei unklarer Herkunft keine sichere Zuordnung behaupten. Vor der Sammelaktion die Zahl der betroffenen und davon eingeklappten Aufgaben mit Frist nennen.

#### S07 — „Alle 110 anzeigen“ zeigt elf Karten
Schwere: mittel  
Fundstelle: `app/src/renderer/components/OverduePanel/OverduePanel.tsx:420–421`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:767–798`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:896–900`, `app/src/renderer/utils/translations.ts:1476–1478`  
Status: [OFFEN]

110 undatierte Aufgaben in elf gleich großen Verläufen ergaben elf Gruppen. Anfangs sieht man zehn Karten. „Alle 110 anzeigen“ verspricht 110 sichtbare Aufgaben, gibt aber nur eine weitere Karte frei. Der Abschnittszähler 110 stimmt. In der Knopfliste einer Vorlesehilfe heißen alle elf Schalter gleich, auch geöffnet nennen sie weiterhin neun weitere Aufgaben. Die nativen Knöpfe sind per Tastatur bedienbar, der jeweilige Bezug fehlt.

Vorschlag: Den Vorschauknopf nach den tatsächlich freigegebenen Einträgen beschriften oder wirklich alle Aufgaben aufklappen. Die Gruppenschalter mit ihrer jeweiligen Leitkarte verknüpfen, das Ziel über `aria-controls` zuordnen und geöffnet „Einklappen“ anbieten.

#### S08 — An der Zeitumstellung kann morgen unter heute verschwinden
Schwere: mittel  
Fundstelle: `app/src/renderer/components/OverduePanel/OverduePanel.tsx:48–50`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:551–571`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:891–896`  
Status: [OFFEN]

Für den 28.03.2027 in der Zeitzone Europe/Berlin ergab die verwendete Rechnung für morgen den 29.03. um 01:00. Zwei Aufgaben desselben Verlaufs am Sonntagmittag und am Montag ohne Uhrzeit gehören in verschiedene Abschnitte. Tatsächlich fallen beide unter „Heute“, die Montagsaufgabe kann zugeklappt werden. Der Grenzfehler bestand schon vorher, das Verbergen kommt neu hinzu.

Vorschlag: Tages- und Wochenanfänge über lokale Kalenderdaten bilden. Beide Zeitumstellungen mit Aufgaben um Mitternacht und gleichen Verlaufskennungen testen.

#### S09 — Eine reine Flagänderung baut alle Verläufe neu auf
Schwere: mittel  
Fundstelle: `app/src/renderer/stores/emailStore.ts:1224–1232`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:434–435`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:559`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:683`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:751`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:798`, `app/src/shared/emailThreads.test.ts:21–25`  
Status: [OFFEN]

Bei 20 000 Mails ändert das Gelesen-Flag einer einzigen Mail keine Verbindung. Trotzdem ersetzt der Store das Array und löst den vollständigen Neuaufbau aus. Undatierte Aufgaben werden pro Darstellung zweimal gruppiert. Ein synthetischer Kreis aus 20 000 Kennungen ergab eine Gruppe mit 19 999 weiteren Aufgaben. Aufklappen erzeugt alle Karten auf einmal. Der Test „bleibt … schnell“ prüft nur die Gleichheit zweier Schlüssel, weder Aufwand noch Darstellung.

Vorschlag: Die Zuordnung nur bei Änderungen der relevanten Kopfdaten erneuern. Dieselben berechneten Gruppen für Vorschau und Ausgabe verwenden. Große Gruppen abschnittsweise anzeigen. Bei unveränderten Kopfdaten die Zahl der Neuaufbauten und beim Öffnen die Zahl gleichzeitig erzeugter Karten prüfen.

#### S10 — Gesamturteil
Schwere: hoch  
Fundstelle: `app/src/shared/emailThreads.ts:42–53`, `app/src/shared/emailThreads.ts:78–81`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:777–798`  
Status: [OFFEN]

**Nachbessern.** Im ausgeführten Gegenbeispiel bleibt von 08:00 und 17:00 nur die spätere Frist sichtbar. Ein einzelner zusätzlicher Bezug kann mehrere unabhängige Karten verbergen oder eine offene Gruppe schließen.

Vorschlag: Vor der Abnahme die früheste Frist sichtbar halten, unsichere Verbindungen getrennt lassen und laufende Eingaben beim Umgruppieren schützen. Die reinen Funktionen habe ich mit erfundenen Daten ausgeführt, die Bedienung und die Ladeabläufe am Code geprüft.

## Claude-Antwort

Umgesetzt ist Schritt 1 (26.12.2026, Freigabe durch den Nutzer).

- F01 [ADRESSIERT] Kennung nur aus dem Frontmatter, Suche im ganzen Vault, eigener Name bei Namensgleichheit (`main/email/mailNoteIndex.ts`). Nachgemessen: 7 Mails zeigten auf eine fremde Notiz; der Altbestand ist nicht korrigiert.
- F02 [ADRESSIERT] Schritt 2: reine Anzeige, aufklappbar, nur über Kopfdaten, je Abschnitt. Nicht je Konto getrennt.
- F03 [ADRESSIERT, teilweise] Zitate gehen nicht mehr mit, wortgleiche Vorschläge werden zusammengeführt, vergangene Termine fallen weg. Relevanzschwelle und Buchungsbestätigungen unverändert.
- F04 [ADRESSIERT] `shared/emailTasks.ts`, Ortszeit, Sendetag als Bezug, gültige Kalenderwerte. Offen: `#dringend` gilt weiter für alle Aufgaben der Mail.
- F05 [ADRESSIERT] `neutralizeTaskSyntax`, Rundtest mit `extractTasks`.
- F06 [OFFEN] Nicht Teil der Anzeige-Gruppierung: es wird nichts ersetzt oder abgehakt.
- F07 [OFFEN] vor Schritt 3 (Cloud-Wechsel im Assistenten).
- F08 [ADRESSIERT] Abschnitt „Ohne feste Frist“ samt Zähler und Leerzustand; Sammelverschlagwortung bleibt bei Aufgaben mit Frist.
- F09 [ADRESSIERT] Altbestand nicht angefasst.
- F10, F11 [OFFEN] Schritt 3.

Übersehen von allen dreien: 436 Mails hatten zwei Notizen in zwei Ordnern (zwei Geräte, verschiedene Ordnernamen).

### Runde 2

Nachgebessert am 26.12.2026 nach Freigabe durch den Nutzer. Jedes ausgeführte Gegenbeispiel steht als Test, der vorher rot war.

- R01 [ADRESSIERT] Entschärfen bis nichts übrig ist, alle Felder einzeilig (`mailFieldLine`); in der App mit präparierter Mail geprüft.
- R02 [ADRESSIERT] Kennziffern und Vorzeichen zählen, erst prüfen, dann zusammenführen; nur Ereignisse fallen als vergangen weg.
- R03 [ADRESSIERT] `shared/emailDates.ts` rechnet ab dem Versandtag nach; Zitat zählt nicht, Jahr muss passen.
- R04 [ADRESSIERT] Daten werden vor der Uhrzeitsuche entfernt, Stunde und Minute gemeinsam geprüft.
- R05 [ADRESSIERT] Zitatebene zuerst.
- R06 [ADRESSIERT] Sperre je Mail, gemeinsamer Durchlauf, neue Suche nach weggefallenem Treffer. Rest: bis zu 15 Sekunden für frisch gesyncte Dateien.
- R07 [ADRESSIERT, teilweise] Leerer, offener und langer Kopf, Konfliktkopien. Mehrere reguläre Treffer werden nicht gemeldet; der im Mail-Ordner gewinnt.
- R08 [ADRESSIERT] Prüfung auch beim Anlegen der Notiz.
- R09 [ADRESSIERT] Kein Spread mehr; der Fehlertext im Handler ist unverändert.
- R10 [OFFEN] Gemessen 1,6 s kalt, 2 ms warm; kein Handlungsdruck.
- R11 [ADRESSIERT, teilweise] Gleiche Reihenfolge in Fenster und Dashboard. Hinweis auf unlesbare Notizen offen (bestand schon vorher).

### Runde 3

Nachgebessert am 26.12.2026 nach Freigabe durch den Nutzer. Rechenbeispiele als Tests (vorher rot), Bedienung in der App mit erfundenen Mails geprüft.

- S01 [ADRESSIERT] Früheste Frist vorn, Knopf nennt weitere dringende.
- S02 [ADRESSIERT, teilweise] Leere und missgebildete Kennungen verbinden nicht, mehrteilige Felder werden zerlegt. [ABGELEHNT] Trennung nach Konto: 38 Verläufe im Bestand laufen über mehrere Konten, es ist dasselbe Gespräch.
- S03 [ADRESSIERT] Bestand an den Vault gebunden, verspätete Ladeantworten verworfen, Zustand beim Vault-Wechsel zurückgesetzt.
- S04 [ADRESSIERT, teilweise] Eingaben und offene Gruppen überstehen das Umgruppieren. Offen: Nach einer Friständerung kann die Aufgabe in einer zugeklappten Zielgruppe liegen.
- S05 [OFFEN] Eigene kleine Änderung zusammen mit der `references`-Kette beim Antworten.
- S06 [OFFEN] Kein Fall im Bestand; Hinweis zur Sammelverschlagwortung offen.
- S07 [ADRESSIERT] Knopf zählt Einträge, Schalter nennen ihre Aufgabe und „einklappen“. Ohne `aria-controls`, weil es keinen eigenen Container mehr gibt.
- S08 [ADRESSIERT] `splitTaskSections` rechnet in Kalendertagen.
- S09 [ADRESSIERT, teilweise] Neuaufbau nur bei geänderten Bezügen, Gruppen einmal je Stand. Große Gruppen erscheinen beim Aufklappen weiter vollständig.

## Status

Schritt 1 am 26.12.2026 vom Nutzer abgenommen und committet. Gemessen mit 16 erfundenen Testmails, je zwei Läufe:
qwen3.5:4b 15 und 14 richtig, qwen3.8:27b-mlx beide Male alle. Cloud-Modell nicht gemessen. 
Schritt 2 (Anzeige nach Mailverlauf) umgesetzt und nach Runde 3 nachgebessert, wartet auf Abnahme. Schritt 3 offen und nicht freigegeben.
