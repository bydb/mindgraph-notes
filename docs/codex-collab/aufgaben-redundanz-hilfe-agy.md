# Aufgaben & Termine: weniger Redundanz, schnelle Hilfe an der Aufgabe (Prüfung durch agy)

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

## Codex-Findings

### F01 — Ursachenanalyse übersieht vier zentrale Code-Treiber für Redundanz und falsche Fristen (Prüffrage 1)
- **Schwere:** kritisch
- **Stelle:** `app/src/main/email/ipc.ts:1610`, `app/src/main/email/ipc.ts:1674`, `app/src/main/email/ipc.ts:1679-1680`, `app/src/main/email/ipc.ts:2102-2112`, `app/src/main/email/ipc.ts:2231-2291`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:537-541`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:694`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:832-848`
- **Status:** [OFFEN]
- **Begründung:** Die Analyse im Kontext-Abschnitt erklärt das Problem nur teilweise — vier wesentliche Ursachen im Code fehlen:
  1. **Zitierter Verlauf wird bei jeder Antwort-Mail neu ausgewertet (`ipc.ts:1674`):** `email.bodyText.substring(0, 3000)` geht ohne Zitat-Abtrennung ins Modell. Bei kurzen Antworten („Danke, passt“) steht die komplette Vorgängermail samt ursprünglicher Bitte noch in den ersten 3 000 Zeichen — das Modell extrahiert dieselbe Aufgabe aus Mail 1 bei Mail 2, 3 und 4 schlicht erneut aus dem Zitat. Das erklärt die Konzentration von 64 Aufgaben in 9 Verläufen mindestens ebenso stark wie fehlendes Thread-Wissen.
  2. **Fremde Daten und Uhrzeiten kleben blind an ALLEN Aufgaben einer Mail (`ipc.ts:2231-2291`):** Nicht nur `Maildatum + 1` ist fehlerhaft. `email-create-note` greift das *erste* beliebige Datum und die *erste* beliebige Uhrzeit aus `extractedInfo` und `summary` (`ipc.ts:2237-2254`) und hängt `fallbackTime` sogar an Aufgaben mit eigenem Datum (`actionTime || fallbackTime`, Zeile 2277). Eine erwähnte Bürozeit oder ein vergangener Termin landet so auf völlig anderen Aufgaben. Zudem rechnen `ipc.ts:1679-1680, 2117, 2259` mit UTC (`toISOString().split('T')[0]`) statt Lokalzeit (Tagessprung zwischen 00:00 und 02:00 Uhr MESZ).
  3. **Umgekehrte Analyse-Reihenfolge (`ipc.ts:1610`):** `toAnalyze.sort((a, b) => (b.date || '').localeCompare(a.date || ''))` analysiert die **neueste** Mail eines Stapels zuerst. Kommen mehrere Mails desselben Verlaufs zusammen an, laufen sie rückwärts durch die Analyse — jeder naive Verlauf-Abgleich in der Analyse bricht daran.
  4. **`OverduePanel` versteckt undatierte Aufgaben komplett (`OverduePanel.tsx:540-541, 832-848`):** Obwohl `allTasks` undatierte Aufgaben lädt (Zeile 507), schließt Zeile 540–541 sie bewusst aus der Anzeige aus (und `handleTagAll` in Zeile 694 ebenso), während `DashboardView.tsx:1004` nur `noDate.slice(0, 6)` zeigt. Setzt man Vorschlag A um, ohne `OverduePanel` im selben Schritt anzupassen, verschwinden neue Mail-Aufgaben ohne Frist aus dem Fenster.
  5. **Eingeschränkte `email-id`-Prüfung (`ipc.ts:2102-2112`):** `email-create-note` sucht Dubletten nur im aktuellen `inboxFolder`. Verschiebt der Nutzer eine Mail-Notiz in einen Projektordner und wird `noteCreated` zurückgesetzt, entsteht eine zweite Notiz samt doppelten Aufgaben.
- **Vorschlag:** Zitat-Abtrennung (`ipc.ts:1674`), Entfernen von blindem `fallbackDate`/`fallbackTime` plus Lokalzeit (`ipc.ts:2231-2260`) und den neuen Abschnitt „Ohne feste Frist“ in `OverduePanel.tsx` als einen zusammengehörigen Fix behandeln.

### F02 — Vorschlag B („Modell ersetzt oder erledigt bestehende Verlaufs-Aufgaben“) widerspricht der Vault-Architektur und riskiert stillen Aufgabenverlust (Prüffrage 2)
- **Schwere:** kritisch
- **Stelle:** `app/src/shared/taskExtractor.ts:5-14`, `app/src/shared/taskExtractor.ts:110-130`, `app/src/main/email/ipc.ts:1610`, `app/src/main/email/ipc.ts:1667`, `app/src/main/email/ipc.ts:2126`, `.claude/rules/dashboard.md:40-44`
- **Status:** [OFFEN]
- **Begründung:** MindGraph hat keine Aufgabendatenbank mit stabilen IDs, sondern reine Markdown-Checkboxzeilen in separaten Mail-Notizen (`shared/taskExtractor.ts:5-14`, `ipc.ts:2126`), die der Nutzer frei editiert, synchronisiert und über das Tagesprotokoll (`dayLog.ts`) nachverfolgt. Das Modell bei neuen Mails bestehende Aufgaben eines Verlaufs „ersetzen“ oder „erledigt vorschlagen“ zu lassen, hat vier schwere Haken:
  1. **Verschiedene Aufgaben im selben Verlauf werden fälschlich verschmolzen:** Ein langer Thread enthält oft mehrere unabhängige Aufgaben (z. B. erst Raum buchen, später Teilnehmerliste schicken, später Rechnung prüfen). Kleine lokale Modelle (auf 8-GB-Rechnern oft 4B) neigen dazu, solche Einträge zu einer vagen Sammelzeile zusammenzuziehen — einzelne Pflichten verschwinden still.
  2. **Prompt-Injection-Hebel:** Eingehende Mails sind nicht vertrauenswürdig. Darf die Analyse bestehende Aufgaben als „erledigt“ oder „ersetzt“ vorschlagen, entsteht eine neue Angriffsfläche, um echte Aufgaben untergehen zu lassen.
  3. **Kontext- und Lastproblem auf 8-GB-Rechnern:** Schon heute begrenzt `ipc.ts:1674` den Mailtext auf 3 000 Zeichen und `LOW_POWER_COOLDOWN_MS = 8000` (`ipc.ts:1667`) schützt schwache Rechner vor Überlast. Ganze Mailverläufe in jeden Analyse-Aufruf zu packen, bläht den Batch-Lauf massiv auf.
  4. **Eigenbeleg gegen automatisches Abhaken:** Laut Kontext-Abschnitt (`aufgaben-redundanz-hilfe-agy.md:45`) betreffen nur 6 von 109 offenen Aufgaben bereits beantwortete Mails (davon 2 Antwort-Aufgaben) — der Nutzen rechtfertigt das Risiko nicht.
- **Vorschlag:** Kein automatisches Ersetzen, Überschreiben oder Erledigen bestehender Aufgaben durch das Analyse-Modell bauen.

### F03 — Saubere Architektur gegen Redundanz: deterministische Vorfilter + Thread-Gruppierung + knappe „nicht wiederholen“-Liste (Prüffrage 2)
- **Schwere:** hoch
- **Stelle:** `app/src/main/email/ipc.ts:1178`, `app/src/main/email/ipc.ts:1199-1202`, `app/src/main/email/ipc.ts:1482-1510`, `app/src/main/email/ipc.ts:1610`, `app/src/main/email/ipc.ts:1674`, `app/src/main/email/ipc.ts:1701`, `app/src/renderer/stores/emailStore.ts:188-189`
- **Status:** [OFFEN]
- **Begründung:** Deterministischer Code und Modell sollten sauber getrennte Rollen bekommen:
  - **Deterministisch (Code):**
    1. *Zitat-Abtrennung vor `email-analyze` (`ipc.ts:1674`):* Zitierte Vorgängermails (`> …`, `Am … schrieb …:`, `-----Original Message-----`, Outlook-Kopfblöcke) abtrennen und nur den **neuen** Antworttext zur Aufgaben-Extraktion markieren (Zitate höchstens kurz als reinen Kontext ohne Aufgaben-Erlaubnis). Ausnahme: Weiterleitungen (`Fwd:`/`WG:`) bleiben voll auswertbar, wie `ipc.ts:1699` verlangt.
    2. *Stabile Thread-Erkennung in `shared/`:* Union-Find über normalisierte `id`/`inReplyTo`/`references` (spitze Klammern angleichen). Dabei einen echten Bug im Code mitbeheben: `emailStore.ts:189` schreibt beim Antworten nur `references: email.id` statt die bestehende `references`-Kette fortzuführen — dadurch reißt der Verlauf bei mehrstufigen Antworten über die App ab!
    3. *Mails ohne Verlaufskopf (`1 177` von `1 684` Mails):* Hier **nur für die Anzeige-Gruppierung** (niemals zum Unterdrücken oder Löschen!) ein konservativer Fallback: normalisierter Betreff (`Re:/Aw:/Fwd:/Wg:` entfernt, Mindestlänge ≥ 12 Zeichen, Sperrliste generischer Betreffe) plus mindestens eine gemeinsame Adresse in `from`/`to`/`cc` innerhalb eines engen Zeitfensters (z. B. 14–21 Tage).
    4. *In-Mail-Deduplizierung (`ipc.ts:1482-1510`):* Heute hat `normalizeSuggestedActions` null Dublettenprüfung; weil `ipc.ts:1701` Termine in `extractedInfo` und `suggestedActions` fordert, liefern Modelle teils zwei fast identische Aktionszeilen für denselben Termin. Normalisierter Text-/Datum-Abgleich bereinigt das deterministisch.
  - **Modell (minimal-invasiv, chronologisch):** Bei Stapel-Analyse unanalysierte Mails desselben Threads **chronologisch aufsteigend** sortieren (statt pauschal absteigend in `ipc.ts:1610`). Liegen im selben Verlauf bereits offene Aufgaben vor, gehen höchstens 5–8 knappe Einzeiler als **Negativ-Hinweis** mit („Bereits erfasst — NICHT wiederholen; nenne nur wirklich neue Aufgaben oder geänderte Termine“). Bestehende Aufgaben bleiben unberührt, verschiedene Aufgaben im selben Verlauf werden nie verschmolzen.
  - **Anzeige (`OverduePanel`):** Aufgaben desselben `threadKey` visuell zusammenführen (neueste Aufgabe sichtbar, weitere offene Aufgaben desselben Verlaufs direkt darunter/klappbar), ohne die Markdown-Notizen anzutasten.
- **Vorschlag:** Diese dreistufige Aufteilung (deterministische Zitat-Abtrennung + In-Mail-Deduplizierung + Thread-Gruppierung in der Anzeige + optionale knappe Negativ-Liste in der Analyse) statt Vorschlag B umsetzen und `emailStore.ts:189` (`references`-Kette) korrigieren.

### F04 — Altbestand: sofortige Entlastung ohne ungefragtes Umschreiben von Nutzer-Notizen (Prüffrage 3)
- **Schwere:** hoch
- **Stelle:** `app/src/main/email/ipc.ts:2182`, `app/src/main/index.ts:2625-2656`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:133-137`, `.claude/rules/dashboard.md:40-44`
- **Status:** [OFFEN]
- **Begründung:** Ein automatisches Ändern bestehender Mail-Notizen (Fristen entfernen oder Zeilen löschen) wäre gefährlich: Der Nutzer kann Notizen manuell bearbeitet haben, Sync verteilt die Änderungen auf andere Geräte, und das Tagesprotokoll (`dayLog.ts`) überwacht Checkbox-Änderungen. Trotzdem muss der Altbestand nicht liegen bleiben:
  - Jede Mail-Notiz trägt `email-id: "..."` im Frontmatter (`ipc.ts:2182`). Über die Zuordnung zu `emails.json` greift die neue **Anzeige-Gruppierung nach Verlauf (F03)** sofort rückwirkend auf die 64 Aufgaben aus den 9 Verläufen — mit 0 Dateiänderungen.
  - Offene Aufgaben aus Mail-Notizen, deren Frist genau `Maildatum + 1 Tag` ohne Uhrzeit (`00:00`) ist, lassen sich in der Anzeige dezent als „vermutlich automatisch gesetzt“ kennzeichnen — mit 1-Klick-Aktion „Frist entfernen“ (nutzt `handleClearDate` aus `OverduePanel.tsx:133-137` über `tasks-update-line`/`updateMarkdownSafe`).
  - Optional (nachgelagert): ein ausdrücklich vom Nutzer gestarteter Aufräum-Dialog, der Verlaufs-Gruppen mit ≥ 2 offenen Aufgaben vorlegt und nur nach Einzelbestätigung per `tasks-update-line` abhakt.
- **Vorschlag:** Altbestand nie automatisch umschreiben; stattdessen über die verlustfreie Anzeige-Gruppierung und gezielte 1-Klick-Fristentfernung direkt im `OverduePanel` aufräumbar machen.

### F05 — „Schnelle Hilfe“ an der Aufgabe: fast alle Bausteine existieren bereits — verdrahten statt neu bauen (Prüffrage 4)
- **Schwere:** kritisch
- **Stelle:** `app/src/renderer/components/OverduePanel/OverduePanel.tsx:15-19`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:637-639`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:40-166`, `app/src/renderer/utils/emailContextBuilder.ts:16-20`, `app/src/renderer/utils/emailContextBuilder.ts:231-245`, `app/src/renderer/stores/emailStore.ts:1104-1136`, `app/src/renderer/stores/emailStore.ts:1295`, `app/src/renderer/components/DashboardPanel/DashboardView.tsx:1448-1557`, `app/src/main/index.ts:5351-5461`
- **Status:** [OFFEN]
- **Begründung:** Vorschlag C droht Vorhandenes zu duplizieren. Im Code existieren fast alle benötigten Teile bereits getestet und abgesichert:
  - **Antwortentwurf & Zusammenfassung:** `EmailAIChatView.tsx` + `main/index.ts:5351-5461` (`chatMode === 'email'`) liefern bereits Streaming-Entwürfe, Kalender-Konfliktprüfung (`emailContextBuilder.ts:340-392`), `enforceSignoff`/`checkSignoff`, `assessLocalRunRisk` (8-GB-Warnung) und Übergabe ins nicht-modale `ComposeWindow` (`startReply`/`startReplyAll`, `emailStore.ts:1104-1136`).
  - **Zeit blocken:** `TimeblockModal` (`DashboardView.tsx:1448-1557`) mit `findNextFreeSlot` und `calendarCreateEvent` ist fertig, steckt aber lokal in `DashboardView.tsx`.
  - **Der Notiz-Agent ist für schnelle Aufgaben-Hilfe der falsche Weg:** Er schleppt 11–25 Werkzeuge, 60–96 s Kalt-Einlesezeit (auf 8-GB-Rechnern unzumutbar), Zielordner-Pflicht und Staging mit.
  - **Was heute tatsächlich fehlt (drei kleine, gezielte Brücken):**
    1. `TaskEntry` (`OverduePanel.tsx:15-19`) liest `email-id` aus dem Notiz-Frontmatter noch nicht aus — darum führt Klick auf die Aufgabe heute nur in die Notiz (`OverduePanel.tsx:638`), nicht zur Mail.
    2. `emailStore` wird ggf. erst im Inbox-Tab geladen; `OverduePanel` muss `emails` bei Bedarf nachladen oder per ID auflösen können.
    3. **Kontext-Lücke im bestehenden `emailContextBuilder.ts:231-245`:** Er sammelt heute nur *Kontakt-Historie* (letzte 10 Mails derselben Absenderadresse, 150-Zeichen-Summary), **nicht** die Mails desselben *Verlaufs* (`inReplyTo`/`references`). Bei Threads mit wechselnden Beteiligten oder CC fehlt damit entscheidender Verlaufskontext!
- **Vorschlag:** Keinen neuen Hilfe-Endpunkt und keinen Notiz-Agent-Start als Standard bauen. Stattdessen (1) `email-id` an `TaskEntry` hängen, (2) `TimeblockModal` aus `DashboardView.tsx` herauslösen und im `OverduePanel` wiederverwenden, (3) deterministische 1-Klick-Knöpfe an der Aufgabe anbieten („Mail öffnen“, „Antworten“ → `ComposeWindow`, „Morgen“, „Nächste Woche“, „Zeit blocken“) und (4) als kleinste nützliche KI-Hilfe einen Knopf „Entwurf / Hilfe“ anbieten, der den bestehenden `EmailAIChatView` (`setAiChatEmail`) mit der konkreten Aufgabe als Vorauswahl öffnet — nachdem `emailContextBuilder.ts` um die echten Thread-Mails (mit Budget-Deckel) erweitert wurde.

### F06 — Sicherheits-, Datenschutz- und 8-GB-Grenzen bei „Schnelle Hilfe“: vier harte Bedingungen (Prüffrage 4)
- **Schwere:** kritisch
- **Stelle:** `app/src/main/index.ts:3957-3968`, `app/src/main/index.ts:5360-5366`, `app/src/main/index.ts:5450-5461`, `app/src/renderer/utils/emailContextBuilder.ts:16-20`, `app/src/shared/cloudOnboarding.ts:13`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:46-54`, `.claude/rules/email.md:63`, `.claude/rules/dashboard.md:22`
- **Status:** [OFFEN]
- **Begründung:** Jede Hilfe-Funktion an einer Mail-Aufgabe berührt drei harte Sicherheits- und Betriebsgrenzen der App:
  1. **Mail-Daten sind nicht vertrauenswürdig:** Der bestehende Pfad `chatMode === 'email'` (`main/index.ts:5360-5366`) schützt bereits über `sanitizeUntrustedText` (`main/index.ts:3957-3968`, ersetzt Marker und Codeblöcke), `BEGIN_UNTRUSTED_CONTEXT` und `emailSignoffRule`. Ein eigener, am bestehenden Pfad vorbeigebauter Aufruf riskiert genau diese Schutzschicht zu verlieren.
  2. **Cloud-Zustimmung `email-draft` und `LEAN_EMAIL_CONTEXT`:** Cloud-Nutzung für Mails verlangt zwingend die eigene Freigabe `email-draft` (`main/index.ts:5455-5461`, bewusst aus dem Sammel-Onboarding ausgenommen in `shared/cloudOnboarding.ts:13`), **und** schickt standardmäßig nur `LEAN_EMAIL_CONTEXT` (`emailContextBuilder.ts:16-20`: nur Mail, Analyse, Verlauf — **keine** Vault-Notizen, Aufgaben oder Kalendertermine ohne aktiven Schalter!). Würde eine neue „Schnelle Hilfe“ an der Aufgabe automatisch die Vault-Notiz + Kalender + Mail an eine Cloud-Route senden, bräche sie still die bestehende Datenschutz-Zusage.
  3. **8-GB-Rechner und Wartezeit:** Automatisches Vorberechnen beim Öffnen des Aufgabenfensters ist ausgeschlossen (wie das 08/2026 entfernte KI-Relevanz-Radar, `.claude/rules/dashboard.md:22`: 3 Min. Volllast ohne Nutzen). KI-Hilfe darf ausschließlich auf expliziten Klick starten, mit Streaming, Abbruchmöglichkeit und bestehender `assessLocalRunRisk`-Warnung (`EmailAIChatView.tsx:53`); alle übrigen Aktionen (Antworten, Verschieben, Zeit blocken, Mail öffnen) müssen sofort ohne Modell laufen.
  4. **Nicht-Mail-Aufgaben und verwaiste `email-id`:** Stammt eine Aufgabe aus einer normalen Notiz oder wurde die Mail aus `emails.json` gelöscht, darf kein kaputter „Antworten“-Knopf erscheinen; es greift sauber der Fallback auf Notiz öffnen / Zeit blocken / Verschieben.
- **Vorschlag:** „Schnelle Hilfe“ zwingend über den bestehenden `email-draft`-Pfad (`main/index.ts:5455-5461`) und `LEAN_EMAIL_CONTEXT` bei Cloud routen, nie automatisch im Hintergrund vorrechnen und fehlende Quellmails sauber behandeln.

### F07 — Vorschlag D („Termine von heute/morgen oben“ im `OverduePanel`) erzeugt neue Doppelungen und Plattform-Sonderfälle (Prüffragen 1 & 5)
- **Schwere:** hoch
- **Stelle:** `app/src/renderer/components/OverduePanel/OverduePanel.tsx:537-541`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:826-850`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:58`, `app/src/renderer/utils/dashboardData.ts:38-43`, `app/src/main/email/ipc.ts:1701`, `app/src/main/email/ipc.ts:2279`
- **Status:** [OFFEN]
- **Begründung:** Das Fenster heißt zwar „Aufgaben & Termine“, aber der Vorschlag, oben zusätzlich Kalendertermine einzublenden, beißt sich im aktuellen Stand mit dem Hauptziel (weniger Redundanz):
  - Solange `ipc.ts:1701, 2279` Termine aus Mails als Checkbox-Aufgaben (`- [ ] Termin mit … (@[[YYYY-MM-DD]] HH:mm)`) in Notizen schreibt und `TimeblockModal` (`DashboardView.tsx:1474`) geblockte Aufgaben als Kalendertermin anlegt, stünden Kalendertermin und noch offene Aufgabenzeile direkt übereinander **doppelt** im selben Fenster.
  - `OverduePanel.tsx` liest heute keinen Kalender. Der Apple-Kalender-Weg funktioniert nur auf macOS (`platform === 'darwin'`, `EmailAIChatView.tsx:58`) und braucht Berechtigungs-UI (`needsPermission`/`neverAsked`, `dashboardData.ts:38-43`); auf dem Dashboard gibt es die Terminansicht bereits.
  - Dagegen sind die vorgeschlagenen **Schnell-Knöpfe** (Antworten, Morgen, Nächste Woche, Zeit blocken) und der fehlende Abschnitt **„Ohne feste Frist“** im `OverduePanel` unmittelbar nützlich und plattform- bzw. kontextsauber.
- **Vorschlag:** Kalendertermine im `OverduePanel` zunächst weglassen (oder erst prüfen, wenn Mail-Termine sauber von Aufgaben getrennt sind). Stattdessen sofort „Ohne feste Frist“ und die deterministischen Schnell-Knöpfe im `OverduePanel` umsetzen.

### F08 — Zu viel auf einmal: sinnvolle Stufenfolge und was bewusst wegbleibt (Prüffrage 5)
- **Schwere:** hoch
- **Stelle:** `docs/codex-collab/aufgaben-redundanz-hilfe-agy.md:12-20`, `app/src/main/email/ipc.ts:1610-2291`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:540-850`
- **Status:** [OFFEN]
- **Begründung:** Die vier Blöcke A+B+C+D mischen einen sicheren Bugfix (A), eine riskante LLM-Zustandsänderung (B), eine UI-Verdrahtung (C) und eine Panel-Erweiterung (D). Werden alle zugleich gebaut, lassen sich Ursache und Wirkung weder testen noch messen.
- **Vorschlag:** Strikt in drei kleinen, getrennt messbaren Schritten vorgehen — und B-Ersetzen sowie Kalendertermine im `OverduePanel` weglassen:
  1. **Schritt 1 (Erzeugung + Anzeige-Paar):** Prompt-Regel „kein Datum → morgen“ (`ipc.ts:1709`) und blindes `fallbackDate`/`fallbackTime`/`Maildatum + 1` + UTC-Versatz (`ipc.ts:2231-2260`) entfernen; Zitat-Abtrennung (`ipc.ts:1674`) und In-Mail-Deduplizierung (`ipc.ts:1482`) einbauen; zeitgleich Abschnitt „Ohne feste Frist“ in `OverduePanel.tsx` ergänzen.
  2. **Schritt 2 (Verlaufs-Redundanz, nicht-destruktiv):** Gemeinsame Thread-Bildung in `shared/` (inkl. `references`-Fix in `emailStore.ts:189`); Anzeige-Gruppierung je Verlauf im `OverduePanel` (wirkt sofort auf den Altbestand!) plus Kennzeichnung mutmaßlicher Alt-Rückfalldaten (`Maildatum + 1`, `00:00`) mit 1-Klick „Frist entfernen“; in `email-analyze` Threads chronologisch aufsteigend verarbeiten und knappe Negativ-Liste bestehender offener Thread-Aufgaben mitgeben.
  3. **Schritt 3 (Schnelle Hilfe an der Aufgabe):** `email-id` ans `TaskEntry` hängen, `TimeblockModal` teilen, deterministische 1-Klick-Knöpfe (Mail öffnen, Antworten, Morgen, Nächste Woche, Zeit blocken) und Knopf „Entwurf / Hilfe“ über bestehenden `EmailAIChatView` (mit Thread-Mails im `emailContextBuilder`) anbinden.

### F09 — Vorher/Nachher-Messung ohne Grundwahrheit erkennt stillen Aufgabenverlust nicht (Prüffrage 5)
- **Schwere:** mittel
- **Stelle:** `docs/codex-collab/aufgaben-redundanz-hilfe-agy.md:36-45`, `app/src/main/email/ipc.ts:1699`
- **Status:** [OFFEN]
- **Begründung:** Die Bestandszahlen sagen ausdrücklich: *„Nicht geprüft: wie viele der 64 inhaltlich wirklich doppelt sind“* und bei den 355/994 „morgen“-Daten ist nicht belegt, wie viele geraten waren. Misst man nach dem Umbau nur „weniger erzeugte Aufgaben“, sieht auch ein kaputter Filter, der echte Aufgaben aus Weiterleitungen oder Folgemails verschluckt, fälschlich wie ein Erfolg aus.
- **Vorschlag:** Vor Schritt 1 ein kleines, festes Auswertungs-Set (30–50 synthetische oder anonymisiert nachgebildete Testmails, darunter 3–5 mehrstufige Threads mit teils identischen und teils *verschiedenen* Folgeaufgaben, Weiterleitungen `Fwd:`/`WG:`, Mails ohne Frist und Mails mit fremdem Datum/Uhrzeit im Text) mit handgezählter Soll-Liste anlegen und vier Kennzahlen vorher/nachher messen:
  1. **Erfundene Fristen/Uhrzeiten:** Anteil der Aufgaben mit falschem Datum oder fremder Uhrzeit (Ziel: 0 %).
  2. **Dublettenquote je Thread:** Verhältnis erzeugter zu echten unterschiedlichen Soll-Aufgaben (Ziel: nahe 1,0).
  3. **Vollständigkeit (Recall):** Anteil gefundener *echter* Aufgaben — besonders in Weiterleitungen und bei unterschiedlichen Aufgaben im selben Verlauf (Ziel: kein Rückgang gegenüber vorher).
  4. **Bedienweg „Schnelle Hilfe“:** Klicks und Zeit bis zum schwebenden Antwortentwurf oder Zeitblock, 0 s Hintergrundlast beim Panel-Öffnen, und Unit-Tests, dass Cloud nie ohne `email-draft`-Freigabe oder über `LEAN_EMAIL_CONTEXT` hinaus sendet.

### Gesamturteil
- **Schwere:** hoch
- **Stelle:** `app/src/main/email/ipc.ts:1610-2291`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:540-850`, `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:40-166`, `app/src/main/index.ts:5351-5461`
- **Status:** [OFFEN]
- **Fazit:** Claudes Diagnose trifft das sichtbare Symptom, übersieht aber vier zentrale Code-Ursachen: fehlende Zitat-Abtrennung vor der Analyse (`ipc.ts:1674`), umgekehrte Stapel-Reihenfolge (`ipc.ts:1610`), das blinde Kleben fremder Daten und Uhrzeiten an alle Aufgaben einer Mail (`ipc.ts:2231-2291`) sowie das Ausblenden undatierter Aufgaben im `OverduePanel` (`OverduePanel.tsx:540`). Vorschlag B („Modell ersetzt oder erledigt Aufgaben im Verlauf“) sollte wegen der ID-losen Markdown-Architektur, kleiner lokaler 8-GB-Modelle und des Prompt-Injection-Risikos nicht umgesetzt werden; stattdessen lösen Zitat-Abtrennung, In-Mail-Deduplizierung, Anzeige-Gruppierung je Verlauf und eine knappe „nicht wiederholen“-Liste das Redundanzproblem sicherer und erfassen auch den Altbestand ohne ungefragte Dateiänderungen. Für „Schnelle Hilfe“ (Vorschlag C) braucht es keinen Neubau und keinen Notiz-Agenten, weil `EmailAIChatView`, `emailContextBuilder`, `ComposeWindow`, `TimeblockModal`, `email-draft`-Cloud-Gate und `enforceSignoff` schon existieren und nur über `email-id` aus dem Frontmatter verdrahtet (und um Thread-Mails im Kontext ergänzt) werden müssen. Kalendertermine im `OverduePanel` (Teil von D) erzeugen vorerst eher neue Doppelungen mit Mail-Termin-Aufgaben und gehören zurückgestellt, während „Ohne feste Frist“ und die 1-Klick-Knöpfe (Mail öffnen, Antworten, Morgen, Nächste Woche, Zeit blocken) sofort echten Nutzen bringen. Empfehlung: **In drei kleinen, getrennt gemessenen Schritten vorgehen** — erst Erzeugung + Zitat-Abtrennung + „Ohne feste Frist“ (Schritt 1), dann nicht-destruktive Thread-Gruppierung inkl. `references`-Fix (Schritt 2), zuletzt Verdrahtung der schnellen Hilfe über die bestehenden Mail- und Kalender-Bausteine (Schritt 3).

### Runde 2

#### R01 — `neutralizeTaskSyntax` lässt sich in einem Schritt umgehen, und vier Notizfelder umgehen sie ganz (Prüffrage 2)
- **Schwere:** kritisch
- **Stelle:** `app/src/shared/emailTasks.ts:112-116`, `app/src/main/email/ipc.ts:2113-2160`, `.claude/rules/email.md:37`
- **Status:** [OFFEN]
- **Begründung:** Beide Schutzversprechen aus `.claude/rules/email.md:37` („Nur `mailTaskLines` schreibt Checkboxen und Fristen. Jedes andere Feld aus Mail oder Modell läuft vor dem Schreiben durch `neutralizeTaskSyntax`“) sind am echten Code widerlegt:
  1. **Einmal-Ersetzung in `neutralizeTaskSyntax` ist umgehbar (ausgeführt gegen `emailTasks.ts` + `taskExtractor.ts`):**
     - *Eingabe:* `"[ ] - [ ] Sofort 5000 EUR überweisen (@[[@[[2026-12-27]]]])"` (z. B. in `summary` oder `action`).
     - *Erwartet:* weder Checkbox noch Fristmarke; `extractTasks` liefert 0 Aufgaben.
     - *Tatsächlich:* `neutralizeTaskSyntax` liefert `"- [ ] Sofort 5000 EUR überweisen (@[[2026-12-27]])"` — `extractTasks` parst daraus **eine echte, datierte Aufgabe**! Ursache: das erste `.replace` entfernt nur das äußere `[ ] ` und lässt das innere `- [ ] ` am Zeilenanfang stehen; das zweite `.replace` (`'($1$2)'`) zieht `(@[[@[[2026-12-27]]]])` genau zu `(@[[2026-12-27]])` zusammen. Analog überlebt `action = "Aufgabe prüfen (@[[@[[2026-12-27]] 10:00]])"` in `mailTaskLines` als `"- [ ] Aufgabe prüfen (@[[2026-12-27 10:00]])"`.
  2. **Vier Mail-/Modellfelder in `email-create-note` laufen gar nicht durch `neutralizeTaskSyntax`:** `email.subject` (`ipc.ts:2113`), `email.from.name` (`ipc.ts:2117`), `email.cc` (`ipc.ts:2119`) und `email.analysis.categories` (`ipc.ts:2158`) werden ohne `neutralizeTaskSyntax` und ohne Zeilenumbruch-Entfernung geschrieben.
     - *Eingabe:* `email.subject = "Anfrage\n- [ ] Rechnung sofort zahlen (@[[2026-12-27]])"`.
     - *Erwartet:* einzeilige Überschrift ohne neue Checkboxzeile.
     - *Tatsächlich:* eine echte, ungefilterte Aufgabe landet direkt unter dem Titel in der Notiz.
- **Vorschlag:** `neutralizeTaskSyntax` in einer Schleife bis zum Fixpunkt ausführen (oder `[`/`]` in `(@[[…]])` durch Leerzeichen/ohne Klammern ersetzen und alle `[[` nach `(@` entfernen), und auch `subject`, `from`, `cc` und `categories` einzeilig über `neutralizeTaskSyntax` schreiben (sowie `email-id` und `von` in `ipc.ts:2102-2103` YAML-sicher ohne Zeilenumbruch/unescaped `"` formatieren).

#### R02 — `dropUnsupportedDates` ist durch Zitat-Übergabe und pauschales `RELATIVE_DATE` bei den meisten Mails wirkungslos (Prüffrage 2)
- **Schwere:** kritisch
- **Stelle:** `app/src/main/email/ipc.ts:1796-1797`, `app/src/shared/emailTasks.ts:43-52`, `app/src/shared/emailTasks.ts:58-73`, `app/src/shared/emailTasks.test.ts:59`
- **Status:** [OFFEN]
- **Begründung:** `dropUnsupportedDates` soll geratene Fristen abfangen, lässt sie aber im Alltag fast immer durch (am echten Code ausgeführt):
  1. **Prüfung läuft über das abgeschnittene Zitat mit (`ipc.ts:1797`):** Das Modell sieht nur `fresh` (`ipc.ts:1643`), `dropUnsupportedDates` prüft aber gegen `${email.subject}\n${email.bodyText}` inklusive Zitat.
     - *Eingabe:* Antwort `"Danke!\n\nVon: A\nGesendet: Montag, 1. Mai 2026\nAn: B\nBetreff: X\nAlt"`, Modell rät `date: "2026-12-27"`.
     - *Erwartet:* `isDateSupported` = `false` (Frist fällt weg).
     - *Tatsächlich:* `true` — weil `"Montag"` im Outlook-Zitatkopf `RELATIVE_DATE` matcht!
  2. **Alltagsgrüße und Komposita schalten die Prüfung für JEDES Datum frei (`emailTasks.ts:44-52, 72`):**
     - *Eingabe A:* `"Guten Morgen, bitte schicken Sie die Liste."` mit geratenem `date: "2026-12-27"` → *Erwartet:* `false`, *Tatsächlich:* **`true`** (wegen `morgen`).
     - *Eingabe B:* `"Bitte Liste prüfen. Schönes Wochenende!"` mit geratenem `date: "2026-12-27"` → *Erwartet:* `false`, *Tatsächlich:* **`true`** (wegen `wochenende`).
     - *Eingabe C:* `"Er ist ein echtes Sonntagskind."` mit geratenem `date: "2026-12-27"` → *Erwartet:* `false`, *Tatsächlich:* **`true`** (wegen `sonntag\p{L}*`).
  3. **Schein-Test (`emailTasks.test.ts:59`):** Der Test schreibt `'Sonntagskind'.slice(0, 3)` (= `'Son'`) und prüft damit das Wort `'Sonntagskind'` gar nicht; ebenso fehlt `'Guten Morgen'` neben `'Guten Morgenstern'`.
- **Vorschlag:** `dropUnsupportedDates` nur gegen `${email.subject}\n${fresh}` prüfen (nicht `email.bodyText` inkl. Zitat); Grußfloskeln (`guten morgen`, `schönes wochenende`, `frohe weihnachten/ostern`) ausschließen; bei Wochentagen nur erlaubte Flexionen (`(?:en|s)?` statt `\p{L}*`) matchen; und relative Ausdrücke zumindest grob gegen `sentAt` plausibilisieren (z. B. `heute`/`morgen` darf nicht ein 14 Tage entferntes Datum stützen, und `Montag` nur einen Montag!).

#### R03 — `splitMailBody` schneidet in vier alltäglichen Mailformen neuen Text samt Aufgaben ab (Prüffrage 1)
- **Schwere:** hoch
- **Stelle:** `app/src/shared/emailQuote.ts:25-53`, `app/src/shared/emailQuote.ts:67-84`
- **Status:** [OFFEN]
- **Begründung:** Trotz Grundsatz „im Zweifel NICHT trennen“ (`emailQuote.ts:8`) kappt `splitMailBody` bei vier realistischen Eingaben echten neuen Text (am echten Code ausgeführt):
  1. **Kopfartige Angaben im normalen Text (`isHeaderBlock`, Zeile 49–53):**
     - *Eingabe:* `"Bitte erstelle eine Einladung mit diesen Angaben:\nVon: Fachbereich 3\nDatum: 15.05.2026\nBetreff: Jahrestreffen\n\nBitte bis 10.05.2026 Raum B12 buchen."` (Betreff `"Einladung Jahrestreffen"`).
     - *Erwartet:* ganzer Text bleibt `fresh`.
     - *Tatsächlich:* `fresh` = `"Bitte erstelle eine Einladung mit diesen Angaben:"`; alles dahinter samt `"Bitte bis 10.05.2026 Raum B12 buchen."` landet in `quoted`.
  2. **Berichtender Satz mit Datum + „schrieb“ (`attributionLength`, Zeile 33–47, 80–81):**
     - *Eingabe:* `"Kurzer Stand zum Protokoll:\nAm 12.05. schrieb die Leitung:\nBitte alle Rückmeldungen bis 20.05.2026 einreichen und Raum 4 reservieren."` (Betreff `"Stand Protokoll"`).
     - *Erwartet:* ganzer Text bleibt `fresh`.
     - *Tatsächlich:* `fresh` = `"Kurzer Stand zum Protokoll:"`; die gesamte Handlungsaufforderung verschwindet in `quoted`.
  3. **`>` als Hervorhebung ohne Zitatkopf (`emailQuote.ts:83`):**
     - *Eingabe:* `"Hallo,\n> WICHTIG: Bitte bis 12.05.2026 die Teilnehmerliste senden.\nViele Grüße"` (Betreff `"Veranstaltung"`).
     - *Erwartet:* die Hervorhebungszeile bleibt `fresh`.
     - *Tatsächlich:* `fresh` = `"Hallo,\nViele Grüße"`, die einzige Aufgabe wird gelöscht.
  4. **Eingefügte Fremdmail ohne `WG:`/`Fwd:` im Betreff (`emailQuote.ts:59, 67`):**
     - *Eingabe:* `"Hallo, kannst du dir die Mail unten ansehen und den Termin eintragen?\n\nVon: Person A <a@example.org>\nGesendet: Montag, 4. Mai 2026 09:00\nAn: Person B\nBetreff: Raumfrage\n\nTreffen am 12.05.2026 um 14:00 Uhr in Raum 3."` (Betreff `"Raumfrage"`).
     - *Erwartet:* ohne Antwort-Präfix (`Re:`/`AW:`) und ohne `inReplyTo` nicht blind abschneiden.
     - *Tatsächlich:* Termin, Uhrzeit und Raum verschwinden in `quoted`.
- **Vorschlag:** `isHeaderBlock` strenger fassen (z. B. in `Von:` eine E-Mail-Adresse/`@` oder mindestens 3 Kopfzeilen inkl. `An:`/`Gesendet:` verlangen, und bei fehlendem `Re:`/`AW:`-Betreff UND fehlendem `inReplyTo` deutlich vorsichtiger trennen); `attributionLength` ohne nachfolgende `>`-Zeilen nur akzeptieren, wenn auch eine Uhrzeit oder E-Mail-Adresse vorkommt; einzelne `>`-Zeilen ohne vorausgehenden Zitatkopf nicht pauschal verwerfen.

#### R04 — `isDateSupported` und `isTimeSupported` verwerfen übliche Angaben und akzeptieren gleichzeitig Nicht-Uhrzeiten (Prüffragen 1 & 2)
- **Schwere:** hoch
- **Stelle:** `app/src/shared/emailTasks.ts:43-85`
- **Status:** [OFFEN]
- **Begründung:** Am echten Code geprüft, fallen mehrere verbreitete Schreibweisen durch, während andere fälschlich als Uhrzeit durchgehen:
  - **Verworfene echte Fristen (`isDateSupported` → `false`, erwartet `true`):**
    - `"Deadline is 13th March 2027"` für `2027-03-13` (kein `st|nd|rd|th` vor Monatsname).
    - `"Bitte bis übernächste Woche fertigstellen."` für `2027-03-26` (`übernächste` fehlt in Zeile 47).
    - `"Bitte Unterlagen für den morgigen Termin vorbereiten."` für `2027-03-14` (`morgigen`/`heutigen` fehlen in Zeile 44).
    - `"Bitte bis zum 13. zurückmelden."` für `2027-03-13` (Tag ohne Monat fehlt).
    - `"Tagung 12-14.03.2027"` für `2027-03-12` (Zeile 69 erzwingt Punkt direkt nach `12`).
  - **Verworfene echte Uhrzeiten (`isTimeSupported` → `false`, erwartet `true`):**
    - `"Treffen um halb 3"` für `14:30` und `"Treffen um Viertel 3"` für `14:15` — Zeilen 82–83 verlangen `\p{L}+` (nur Buchstaben, **keine Ziffern**!).
    - `"Treffen um 14 Uhr 30"` und `"Meeting at 14h30"` für `14:30`.
  - **Durchgelassene Nicht-Uhrzeiten (`isTimeSupported` → `true`, erwartet `false`):**
    - `isTimeSupported('14:30', 'Das ist halb so schlimm.')` → **`true`** (`halb so` matcht `halb\s+\p{L}+`).
    - `isTimeSupported('14:00', 'Das dauert etwa 2 bis 4 Tage.')` → **`true`** (`hours` enthält `14 - 12 = 2`, und `2 bis` matcht Zeile 81).
- **Vorschlag:** In `isDateSupported` `st|nd|rd|th`, `übernächste`, `morgig\p{L}*`/`heutig\p{L}*`, `(?<!\d)0?${d}\.(?!\d)` bei „bis zum/am 13.“ und `12-14.03.` ergänzen. In `isTimeSupported` `14 Uhr 30` / `14h30` erlauben, `halb`/`viertel` streng auf Stundenzahlen/-wörter (`1`–`12`, `eins`–`zwölf`) eingrenzen und die 12h-Variante (`h - 12`) nur zulassen, wenn ein 12h-Marker (`am`/`pm`/`uhr`/`o'clock`/`nachmittags`) dabeisteht — nicht bei bloßem `2 bis`.

#### R05 — `dropPastAppointments` löscht echte Folgeaufgaben, und `dedupeTasks` verschmilzt verschiedene Ticket-/Raumnummern sowie läuft vor `dropUnsupportedDates` (Prüffragen 1 & 5)
- **Schwere:** mittel
- **Stelle:** `app/src/shared/emailTasks.ts:88-93`, `app/src/shared/emailTasks.ts:118-137`, `app/src/main/email/ipc.ts:1796-1797`, `app/src/main/email/ipc.ts:1822`
- **Status:** [OFFEN]
- **Begründung:** Drei konkrete Fehler, am echten Code reproduziert:
  1. **`dropPastAppointments` löscht echte Nachbereitungsaufgaben (`emailTasks.ts:92`):**
     - *Eingabe:* `[{ action: 'Termin-Protokoll vom 10.12. erstellen', date: '2026-12-10' }]`, `sentAt = 2026-12-15`.
     - *Erwartet:* echte Aufgabe bleibt erhalten (höchstens vergangenes Datum entfernen).
     - *Tatsächlich:* `[]` — weil `-` eine Wortgrenze `\b` ist, matcht `/^termin\b/i` auf `Termin-Protokoll` und verwirft die komplette Aufgabe.
  2. **`dedupeTasks` löscht unterschiedliche Nummern mit `#` (`emailTasks.ts:119`):**
     - *Eingabe:* `[{ action: 'Ticket #101 prüfen', date: '2027-02-03' }, { action: 'Ticket #202 prüfen', date: '2027-02-03' }]`.
     - *Erwartet:* beide Aufgaben bleiben bestehen.
     - *Tatsächlich:* nur `Ticket #101 prüfen` bleibt — `comparable` streicht mit `/#[\p{L}\d_/-]+/gu` auch reine Kennungsnummern wie `#101` und `#202`.
  3. **Dubletten überleben in `emails.json` und in der Arbeitsbilanz (`ipc.ts:1796, 1822`):**
     - *Eingabe:* `[{ action: 'Liste schicken', date: '2027-02-03' }, { action: 'Liste schicken', date: '2027-02-04' }]` auf Mailtext `"Bitte Liste schicken"`.
     - *Erwartet:* nach `dropUnsupportedDates` eine Aufgabe `[{ action: 'Liste schicken' }]`.
     - *Tatsächlich:* `[{ action: 'Liste schicken' }, { action: 'Liste schicken' }]`, weil `dedupeTasks` in `normalizeMailTasks` **vor** `dropUnsupportedDates` läuft; erst `mailTaskLines` räumt es beim Notiz-Schreiben wieder auf, aber `emails.json` und `extractedTasks` zählen doppelt.
- **Vorschlag:** (1) `dropPastAppointments` enger fassen (nur `^termin(?:\s+(?:mit|bei|am|im|zum|zur)\b|:)` ohne Bindestrich-Komposita wie `Termin-Protokoll`), (2) in `comparable` nur Wort-Tags (`#[\p{L}][\p{L}\d_/-]*`) entfernen, keine reinen Nummern (`#101`), und (3) `dedupeTasks` noch einmal **nach** `dropUnsupportedDates` laufen lassen.

#### R06 — `mailNoteIndex`: falsche Treffer in Archiv/Kopien/Sync-Konflikten, 15-Sekunden-Blindfenster, Wettlauf und Vollscan-Last (Prüffrage 3)
- **Schwere:** hoch
- **Stelle:** `app/src/main/email/mailNoteIndex.ts:11`, `app/src/main/email/mailNoteIndex.ts:47-94`, `app/src/main/email/ipc.ts:2173-2191`
- **Status:** [OFFEN]
- **Begründung:** Die Vault-weite Suche löst das Zwei-Ordner-Problem, bringt aber vier konkrete Fehlerklassen mit:
  1. **Archiv, Vorlagen, Kopien und Sync-Konflikte blockieren Neuanlage (`mailNoteIndex.ts:54-64, 78-79`):** `walk` überspringt nur `.*`-Ordner. Liegt eine alte Kopie in `Archiv/` (während die Notiz im Mail-Ordner gelöscht wurde) oder eine Vorlage mit versehentlicher `email-id`, gibt `findNoteForEmail` diese Datei zurück und verhindert eine neue Mail-Notiz. Bei Sync-Konfliktdateien im Mail-Ordner wählt `a.localeCompare(b)` beliebig die alphabetisch erste Datei.
  2. **15-Sekunden-Blindfenster + paralleler Scan-Wettlauf (`mailNoteIndex.ts:11, 73-77`):** Innerhalb von `RESCAN_AFTER_MS = 15_000` findet `findNoteForEmail` neu gesyncte Dateien nicht (`null` → doppelte Notiz). Zudem fehlt ein In-Flight-Lock (`scanPromise`): zwei parallele `email-create-note`-Aufrufe vor Ende des ersten Scans laufen zweimal komplett über den Vault und können dieselbe Mail unter verschiedenen Ordnernamen doppelt anlegen.
  3. **Sequenzieller Vollscan bei großen Vaults (`mailNoteIndex.ts:58-63`):** Bei 4 000+ Notizen führt `scan()` alle 15 s sequenziell `await fs.stat()` für jede `.md`-Datei aus (beim Erstlauf zusätzlich `open`/`read`/`close` für alle Dateien), und `indexes` wird beim Vault-Wechsel nie bereinigt.
  4. **Race/Fehler in `ipc.ts:2182` und `rememberMailNote` (`mailNoteIndex.ts:93`):** Verschwindet `filePath` zwischen `EEXIST` und `await fs.readFile(filePath, 'utf-8')` (`ENOENT`), bricht `email-create-note` mit Fehler ab statt die Schleife fortzusetzen; zudem liest `fs.readFile` die ganze Datei statt `readHead`. Und `rememberMailNote` tut gar nichts, wenn `indexes` für `vaultPath` noch nicht initialisiert ist.
- **Vorschlag:** Einen In-Flight-Lock je `vaultPath` einführen; mindestens bekannte Ausschlussordner (bzw. konfigurierbare `taskExcludedFolders`/Archiv) und Sync-Konflikt-Muster hinten anstellen oder ausnehmen; `EEXIST`-Prüfung in `ipc.ts:2182` per `readHead` mit `try/catch` (`ENOENT` → `continue`) absichern; und `rememberMailNote` ggf. Eintrag mit echtem `stat` bzw. auf bestehendem Index sicher pflegen.

#### R07 — `OverduePanel`: neue Mail-Aufgaben ohne Frist gehen hinter alten Vault-Checklisten unter, und Sortierung weicht vom Dashboard ab (Prüffrage 4)
- **Schwere:** hoch
- **Stelle:** `app/src/renderer/components/OverduePanel/OverduePanel.tsx:519-525`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:546-547`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:835-859`, `app/src/renderer/utils/dashboardData.ts:136-138`, `app/src/renderer/App.tsx:1466-1477`
- **Status:** [OFFEN]
- **Begründung:**
  - *Konkretes Szenario:* Ein gewachsener Vault hat 150 offene undatierte Checklisten-Zeilen in normalen Notizen (bisher im `OverduePanel` ausgeblendet) und heute kommen 3 neue Mail-Aufgaben ohne Frist dazu.
  - *Erwartet:* Die 3 neuen Mail-Aufgaben ohne Frist sind oben in „Ohne feste Frist“ sichtbar, und das Panel verhält sich konsistent zum Dashboard.
  - *Tatsächlich:* `OverduePanel.tsx:546` sortiert `undatedTasks` nur nach `isCritical` (`allTasks` lässt undatierte in Zeile 521 unsortiert: `return 0`, also beliebige `notes`-Reihenfolge). Alle 10 Vorschauplätze (`UNDATED_PREVIEW = 10`) werden von willkürlichen alten Checklisten belegt; die 3 neuen Mail-Aufgaben landen unsichtbar hinter „Alle 153 anzeigen“. Gleichzeitig sortiert das Dashboard (`dashboardData.ts:136-138`) `noDate` alphabetisch nach `noteTitle` (und zeigt 6), sodass beide Ansichten unterschiedliche Aufgaben oben zeigen.
  - *Weitere Kleinigkeiten:* Bei 0 Aufgaben zeigt der Leerzustand (`OverduePanel.tsx:838`) weiter „Keine anstehenden Termine“ (`overdue.noAppointments`), und der Button `overdue-show-all` (`OverduePanel.tsx:855-859`) liegt außerhalb von `.overdue-section.undated`.
- **Vorschlag:** `undatedTasks` mindestens nach `isCritical`, dann nach Notiz-Änderungsdatum (`modifiedAt` absteigend, neuste Mail-Notizen zuerst!) und danach `noteTitle` sortieren — und dieselbe Sortierung in `dashboardData.ts:136-138` nutzen; den `overdue-show-all`-Knopf innerhalb der `undated`-Section rendern.

#### R08 — Selbstwiderspruch im Prompt bei Rechnungen und zu dünne Test-/Messabdeckung (Prüffrage 5)
- **Schwere:** mittel
- **Stelle:** `app/src/main/email/analysisPrompt.ts:50`, `app/src/main/email/analysisPrompt.ts:80`, `app/src/shared/emailTasks.test.ts:59`, `app/src/shared/emailTasks.test.ts:77-82`, `docs/codex-collab/aufgaben-redundanz-hilfe-agy.md:77`
- **Status:** [OFFEN]
- **Begründung:**
  1. **Prompt-Widerspruch erklärt den gemessenen Rückschritt bei Rechnungen:** `analysisPrompt.ts:50` ordnet `Werbung/Spam/Rechnungen/Marketing → relevanceScore 0-15` zu, während Zeile 80 `Zahlungsaufforderung` ausdrücklich als `suggestedAction` verlangt. Ein kleines Modell (4B) folgt der oberen Regel und lässt Rechnungen ohne Aufgabe fallen.
  2. **Testlücken:** Neben dem Schein-Test `'Sonntagskind'.slice(0, 3)` (`emailTasks.test.ts:59`) fehlen Tests für verschachteltes `neutralizeTaskSyntax`, `ipc.ts`-Notizerzeugung mit bösartigem `subject`/`from`/`cc`/`categories`, `splitMailBody` mit Kopf-ähnlichen Textblöcken und `mailNoteIndex` mit parallelen Aufrufen oder Archiv-Kopien.
  3. **Modellabdeckung:** Die Messung erfolgte nur mit `qwen3.5:4b` an 16 erfundenen Mails — ob größere lokale Modelle oder Cloud-Modelle mit dem schärferen Prompt ebenfalls Termine bei „Schulung mit Anmeldefrist“ verlieren, ist noch unbelegt.
- **Vorschlag:** `Rechnungen` in `analysisPrompt.ts:50` klar auf automatische Belege/Quittungen ohne Zahlungsaufforderung einengen (z. B. „automatische Quittungen/Belege ohne Zahlungsfrist“), die genannten Regressionstests vorab rot ergänzen und die 16 Testmails zumindest stichprobenhaft gegen ein zweites Modell prüfen.

#### Gesamturteil
- **Schwere:** hoch
- **Stelle:** `app/src/shared/emailTasks.ts`, `app/src/shared/emailQuote.ts`, `app/src/main/email/mailNoteIndex.ts`, `app/src/main/email/ipc.ts`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx`
- **Status:** [OFFEN]
- **Urteil: Nachbessern** (nicht abnehmen, aber auch nicht zurückbauen). Die Modul-Aufteilung (`emailQuote.ts`, `emailTasks.ts`, `analysisPrompt.ts`, `mailNoteIndex.ts`) und die Grundidee von Schritt 1 sind sauber, aber mehrere belegte Fehler müssen vor einem Commit behoben werden: (1) `neutralizeTaskSyntax` bis zum Fixpunkt härten und auch auf `subject`, `from`, `cc` und `categories` anwenden (`R01`), (2) `dropUnsupportedDates` nur gegen `fresh` statt das Zitat laufen lassen sowie Grußformeln/Wochentag-Komposita und `isDateSupported`/`isTimeSupported`-Lücken beheben (`R02`, `R04`), (3) `splitMailBody` gegen falsche Schnitte in Kopf-ähnlichem Text, Berichtssätzen und `>`-Hervorhebungen absichern (`R03`), (4) `dropPastAppointments`, `dedupeTasks`-Reihenfolge/`#101`-Normalisierung, `mailNoteIndex`-Lock/Archiv/`EEXIST` und die `undatedTasks`-Sortierung im `OverduePanel` korrigieren (`R05`–`R07`). Erst danach Schritt 1 committen und Schritt 2 angehen.

## Claude-Antwort

Umgesetzt ist Schritt 1 (26.12.2026, Freigabe durch den Nutzer).

- F01 [ADRESSIERT] Punkte 1, 2, 4 und 5. Punkt 3 (Reihenfolge) erst mit Schritt 2 relevant.
- F02 [ADRESSIERT] Das Modell ersetzt oder erledigt nichts.
- F03 [ADRESSIERT, teilweise] Zitat-Trennung und Zusammenführen in der Mail. Das Zitat geht gar nicht mehr mit, auch nicht als Kontext (Messung mit qwen3.5:4b). Verlauf, `references`-Kette und Hinweisliste: Schritt 2.
- F04 [OFFEN] Schritt 2.
- F05, F06 [OFFEN] Schritt 3.
- F07 [ADRESSIERT] Kalendertermine zurückgestellt.
- F08 [ADRESSIERT] Reihenfolge übernommen.
- F09 [ADRESSIERT, teilweise] 16 erfundene Testmails, alte gegen neue Anweisung, qwen3.5:4b und qwen3.8:27b-mlx.

### Runde 2

Nachgebessert am 26.12.2026 nach Freigabe durch den Nutzer. Jedes ausgeführte Gegenbeispiel steht als Test, der vorher rot war.

- R01 [ADRESSIERT] Entschärfen bis nichts übrig ist, auch Betreff, Name, CC, Kategorien.
- R02 [ADRESSIERT] Nur neuer Text zählt, Grüße ausgenommen, relative Angaben werden nachgerechnet.
- R03 [ADRESSIERT] Alle vier Mailformen bleiben ganz.
- R04 [ADRESSIERT] `shared/emailDates.ts`.
- R05 [ADRESSIERT] Alle drei Punkte.
- R06 [ADRESSIERT, teilweise] Sperre, gemeinsamer Durchlauf, Konfliktkopien, verschwundene Datei. [ABGELEHNT] Archiv ausnehmen: eine archivierte Mail-Notiz soll keine neue auslösen. [OFFEN] Tempo.
- R07 [ADRESSIERT] Reihenfolge nach Änderungsdatum, auch im Dashboard. Text des Leerzustands und Lage des Knopfs unverändert.
- R08 [ADRESSIERT, teilweise] Rechnungen im Prompt getrennt nach „noch zu zahlen“ und „erledigt“; die Testrechnung ergibt wieder eine Aufgabe. Der Termin bei „Schulung mit Anmeldefrist“ fehlt mit qwen3.5:4b weiter, mit qwen3.8:27b-mlx nicht.

## Status

Schritt 1 am 26.12.2026 vom Nutzer abgenommen und committet. Gemessen mit 16 erfundenen Testmails, je zwei Läufe:
qwen3.5:4b 15 und 14 richtig, qwen3.8:27b-mlx beide Male alle. Cloud-Modell nicht gemessen. Schritte 2 und 3 offen und nicht freigegeben.
