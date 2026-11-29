# Workflow Canvas: Laufprotokoll im Vault und Freigabe mitten im Ablauf (29.11.2026)

> Plan von Claude, Entwurf 1. Noch kein Code. Schritt 3 aus `workflows-geschaeftseinsatz-n8n.md`.

## Aufgabe

Zwei Dinge, die den Workflow Canvas vom Vorführstück zum prüfbaren Arbeitsmittel machen und die ein
angebundenes n8n nicht ersetzt:

- **A — Laufprotokoll:** Jeder echte Lauf hinterlässt einen dauerhaften, nachlesbaren Nachweis.
- **B — Freigabe mitten im Ablauf:** Ein Lauf kann an einer Stelle anhalten, auf den Menschen warten
  und danach weiterlaufen.

Nicht Teil: Verzweigungen, Schleifen, Wiederholung nach Fehler, Auslöser im Main-Prozess, der
n8n-Webhook-Baustein (Schritt 4).

## Kontext/Anker

- Lauf: `app/src/main/workflows/runner.ts` (`runWorkflow`, lineare Abarbeitung, Abbruch beim ersten
  Fehler; Prüf-Bausteine `human.reviewText` / `human.reviewDraftReply` sind Endpunkte mit `handoff`).
- Start: `app/src/main/index.ts` Handler `workflow-run` (der Renderer schickt den ganzen Workflow mit).
- Zustand: `app/src/renderer/stores/workflowStore.ts` — `run: WorkflowRun | null`, ein Lauf im Speicher,
  nach Neustart weg. Anzeige `app/src/renderer/components/WorkflowCanvas/WorkflowRunPanel.tsx`.
- Datenmodell: `app/src/shared/workflow/model.ts` (`WorkflowRun`, `WorkflowRunStep`, `WorkflowHandoff`).
- Frühere Entscheidung: `docs/workflow-canvas-plan.md`, Nr. 6 „Human-Review = Hand-off, terminal — kein
  resumierbarer Pause-Zustand“. Teil B hebt sie auf.
- Strategie: `docs/codex-collab/strategische-einordnung-2026-09.md` (Lücke 1 „dauerhafter
  Arbeitsnachweis“, „datenschutzbewusst“). Für Agentenläufe gibt es ihn noch nicht; Teil A ist die erste
  Ausprägung und soll später dafür wiederverwendbar sein.

## Teil A — Laufprotokoll

**Problem.** Ein Lauf steht nur im Fenster. Nach dem Schließen oder einem Neustart lässt sich nicht mehr
sagen, was wann mit welchem Modell und welchem Ergebnis lief. Läufe, die ein Auslöser im Hintergrund
startet, sieht der Nutzer nie als Lauf, nur als Aufgabe oder Notiz.

**Mögliche Folge.** Die Frage einer Revision oder eines Vorgesetzten („Woher kommt dieser Entwurf, wer
hat ihn geprüft?“) ist nicht beantwortbar. Fehlgeschlagene Läufe verschwinden spurlos.

**Vorschlag.**

1. **Ablage:** je Lauf eine Datei `<vault>/.mindgraph/workflow-runs/JJJJ-MM/<laufId>.json`. Geschrieben
   wird ausschließlich im Main, im Handler `workflow-run`, für jeden echten Lauf (nicht für
   „Simulieren“): erfolgreich, fehlgeschlagen, übersprungen. Vom Sync ausgenommen, wie die Sicherungen.
2. **Inhalt, ohne Arbeitsinhalte:**
   - Ablauf: Kennung, Name und Prüfsumme der Definition zum Zeitpunkt des Laufs
   - Auslöser, Beginn, Ende, Ergebnis des Laufs
   - je Schritt: Baustein, Status, Dauer, Modell (falls eines gearbeitet hat), Fehlertext
   - je Schritt: Länge und Prüfsumme von Eingang und Ausgang, **nicht der Text**
   - Quellen als Verweis: Mail-Kennung, Notizpfad, Projektordner
   - Ergebnis: Pfad und Prüfsumme der angelegten Notiz oder Aufgabe, bzw. „Entwurf ins Schreibfenster“
   - was NICHT erfasst wurde (z. B. ob der Entwurf gesendet wurde)
3. **Verweis im Ergebnis:** Eine vom Lauf angelegte Notiz bekommt im Frontmatter `ki-lauf: <laufId>`
   neben dem vorhandenen KI-Stempel.
4. **Anzeige:** Reiter „Verlauf“ im Lauf-Panel: die letzten Läufe dieses Ablaufs mit Zeit, Auslöser,
   Ergebnis und Sprung zum Artefakt; ein Klick zeigt die Schritte. Läufe aus dem Hintergrund erscheinen
   dort ebenfalls.
5. **Aufbewahrung:** höchstens 12 Monate und 2 000 Läufe je Vault; ältere werden beim Schreiben
   entfernt, die Anzeige sagt, ab wann der Verlauf reicht.

Regeln wie bei der Zeitbilanz: Fehlgeschlagenes zählt mit, nicht Erfasstes heißt „nicht erfasst“ und
nie null, und das Protokoll behauptet nichts über Dinge außerhalb der App.

## Teil B — Freigabe mitten im Ablauf

**Problem.** „Mensch prüft“ ist heute immer das Ende. Ein Ablauf „Entwurf → Freigabe → ablegen und
Aufgabe anlegen“ lässt sich nicht bauen; alles nach der Prüfung macht der Mensch von Hand.

**Mögliche Folge.** Für Geschäftsabläufe fehlt genau der Schritt, der eine Automatisierung vertretbar
macht: Die Maschine bereitet vor, der Mensch gibt frei, die Maschine erledigt den Rest.

**Vorschlag.**

1. **Neuer Baustein „Freigabe“** (`human.approve`): nimmt einen Text oder Entwurf und gibt ihn nach der
   Freigabe unverändert oder geändert weiter. Die bestehenden Prüf-Bausteine bleiben Endpunkte.
2. **Anhalten:** Erreicht der Lauf den Baustein, endet der Durchgang mit Status „wartet“. Der Main legt
   den Zwischenstand ab (Ausgänge der erledigten Schritte, Prüfsumme der Definition, Modelle, Auslöser)
   unter `.mindgraph/workflow-runs/wartend/<laufId>.json`.
3. **Wo der Mensch entscheidet:**
   - von Hand gestartet: im Lauf-Panel erscheint der Text mit „Freigeben“, „Ändern und freigeben“,
     „Ablehnen“;
   - vom Auslöser gestartet: eine Aufgabe „Freigabe nötig: <Ablauf>“; sie öffnet den Canvas mit
     demselben Panel. Wartende Läufe stehen zusätzlich im Reiter „Verlauf“.
4. **Fortsetzen** über einen neuen Handler `workflow-resume`. Der Main prüft vorher:
   - der Lauf wartet wirklich und ist nicht abgelaufen (Frist 14 Tage, danach „verfallen“);
   - die Definition ist unverändert (Prüfsumme) — sonst wird nicht fortgesetzt, sondern erklärt;
   - Modell- und Modulsperren gelten für die restlichen Schritte neu.
   Danach laufen nur die noch offenen Schritte. Ablehnen beendet den Lauf mit „abgelehnt“.
5. **Datenschutz des Zwischenstands:** Er enthält Arbeitsinhalte, weil sonst nichts fortzusetzen wäre.
   Er liegt nur lokal, ist vom Sync ausgenommen und wird nach Freigabe, Ablehnung oder Verfall gelöscht;
   im Laufprotokoll bleiben nur Prüfsummen, Zeiten und die Entscheidung („freigegeben“, „geändert und
   freigegeben“, „abgelehnt“).
6. **Kein Doppellauf:** Der Merker „für diese Mail/Buchung gelaufen“ wird schon beim Anhalten gesetzt.
   Wartende Läufe blockieren die Warteschlange nicht.

## Reihenfolge

1. Teil A (klein, eigenständig, sofort nützlich).
2. Teil B, baut auf der Ablage aus A auf.
3. Je Teil eine Prüfrunde, weil beide neue Dateien im Vault schreiben und B Inhalte zwischenspeichert.

## Beleg nach dem Bau

- Tests: Protokollinhalt ohne Arbeitstext, Aufbewahrung, Fehlschlag wird protokolliert; Anhalten und
  Fortsetzen im Runner (erledigte Schritte laufen nicht erneut), geänderte Definition, Verfall,
  Ablehnen, Löschen des Zwischenstands.
- `npm run typecheck`, `npm run test`, `npm run build`.
- Gegenprobe in der Dev-App mit dem Testprofil: ein Beispielablauf von Hand, ein Ablauf mit Freigabe,
  Neustart der App während ein Lauf wartet.

## Offene Entscheidungen beim Nutzer

- **N1 — Inhalt des Protokolls:** nur Prüfsummen und Verweise (Vorschlag), oder zusätzlich ein kurzer
  Textanfang je Schritt (lesbarer, aber Mail-Inhalte lägen dauerhaft in der Protokolldatei)?
- **N2 — Aufbewahrung:** 12 Monate / 2 000 Läufe (Vorschlag) oder anders?
- **N3 — Ändern vor der Freigabe:** soll der Mensch den Text im Panel ändern können (Vorschlag: ja,
  das Protokoll vermerkt „geändert“), oder nur freigeben/ablehnen?
- **N4 — Ort der Ablage:** `.mindgraph/workflow-runs/` (Vorschlag: unsichtbar, nicht im Sync, räumt
  sich selbst auf), oder lesbare Notizen in einem Ordner des Vaults (sichtbar und durchsuchbar, aber
  sie füllen den Vault und gehen mit in den Sync)?

## Stand Teil A (gebaut 29.11.2026, nicht committet) — Anker für die Prüfung

Nutzer folgt den Empfehlungen zu N1–N4 (nur Prüfsummen und Verweise; 12 Monate / 2 000 Läufe; Ändern vor
der Freigabe erlaubt; Ablage unter `.mindgraph/workflow-runs/`).

Vorab, eigener Commit `0307905a` ohne Verhaltensänderung: die Handler `workflow-load/save/run` liegen
jetzt in `app/src/main/workflows/ipc.ts` (`registerWorkflowIpc(deps)`).

- Inhalt des Protokolls, rein und getestet: `app/src/shared/workflow/runRecord.ts` (`buildRunRecord`,
  `definitionMaterial`, `summarizeRunRecord`, `isValidRunId`, `runRecordsToPrune`).
- Ablage im Main: `app/src/main/workflows/runLog.ts` (`writeRunRecord`, `listRunRecords`,
  `readRunRecord`, `pruneRunRecords`).
- Runner meldet je Schritt Eingänge und Modell über `opts.observe`, Kennung über `opts.runId`
  (`app/src/main/workflows/runner.ts`).
- Handler: `workflow-run` schreibt nach jedem echten Lauf und gibt `recorded` / `recordError` zurück;
  neu `workflow-runs-list`, `workflow-run-record` (`app/src/main/workflows/ipc.ts`). Die vom Lauf
  angelegte Notiz trägt `workflow-lauf: <laufId>` im Frontmatter.
- Sync: `.mindgraph/workflow-runs/` ausgenommen (`app/src/main/sync/fileTracker.ts`). Hinweis:
  `.mindgraph` wird sonst mitgenommen, `workflows.json` also auch.
- Oberfläche: Reiter „Lauf“ / „Verlauf“ (`WorkflowRunPanel.tsx`, `WorkflowRunHistory.tsx`), Zustand in
  `workflowStore.ts` (`history…`, `loadHistory`, `openHistoryRecord`).
- Tests: `app/src/shared/workflow/runRecord.test.ts`, `app/src/main/workflows/runLog.test.ts`.

Abweichungen vom Entwurf: Das Feld heißt `workflow-lauf`, nicht `ki-lauf` (der Verweis gilt auch für
Läufe ohne Modell). Ein von Hand gestarteter Lauf, der mangels Daten gar nicht beginnt (Meldung im
Renderer, kein Aufruf im Main), wird nicht protokolliert; übersprungene SCHRITTE innerhalb eines Laufs
schon.

Fragen an den Prüfer: Kann irgendein Arbeitsinhalt ins Protokoll gelangen (Fehlertexte, Bezeichnungen,
Pfade, Ausgänge mit kurzen Werten, deren Prüfsumme sich erraten lässt)? Kann der Renderer über
`workflow-runs-list` / `workflow-run-record` oder über den mitgeschickten Workflow etwas lesen oder
schreiben, das er nicht dürfte? Was passiert bei Verknüpfungen im Protokollordner, bei gleichzeitigen
Läufen, bei vollem Datenträger, beim Vault-Wächter (Schreiben in `.mindgraph`)?

## Codex-Findings

Prüfer: Antigravity, 29.11.2026

### F01 — Symlink-Ausbruch in `runLog.ts` (`validatePath` statt `assertSafePath`) und Löschen von Fremddateien beim Aufräumen
Schwere: hoch
Stelle: `app/src/main/workflows/runLog.ts:31-38`, `runLog.ts:71`, `runLog.ts:78-82`, `runLog.ts:89-107`, `app/src/main/workflows/ipc.ts:400`, `ipc.ts:414`, `ipc.ts:423`, `app/src/main/index.ts:1337-1344`
Status: [OFFEN]

1. **Symlink-Ausbruch beim Schreiben, Lesen und Löschen:** `runLog.ts` prüft Pfade ausschließlich über `validatePath` (`app/src/main/index.ts:1337-1344`), das nur lexikalisch mit `path.resolve`/`path.relative` arbeitet und keine Verknüpfungen (`realpath`) auflöst — obwohl `registerWorkflowIpc` bereits `assertSafePath` (`app/src/main/index.ts:1473-1497`) in `deps` bekommt. Konkretes Beispiel: Ist `<vault>/.mindgraph` oder `<vault>/.mindgraph/workflow-runs` (bzw. ein Monatsordner `2026-11`) eine Verknüpfung auf `/tmp/aussen`, lässt `validatePath` den Pfad durch; `writeRunRecord` (`runLog.ts:78-82`) legt Dateien außerhalb des Vaults an (`mkdir`/`writeFile`/`rename`), `listRunRecords`/`readRunRecord` (`:33-34, 114-125, 142-145`) lesen dortige `run-*.json`-Dateien (das `lstat` in `readRecord:42` prüft nur die Datei selbst, nicht verknüpfte Elternordner), und `pruneRunRecords` (`:90-105`) löscht dortige `.json`-Dateien. Auch `fs.readFile(validatePath(vaultPath, noteRel))` an `:71` löst Symlinks nicht auf.
2. **`pruneRunRecords` löscht Dateien, die kein Laufprotokoll sind (`runLog.ts:96-105`):** Die Schleife nimmt jede Datei mit Endung `.json` (`if (!name.endsWith('.json')) continue`) — ohne `isValidRunId(name.slice(0, -5))`, ohne Prüfung, ob `readRecord` erfolgreich war, und ohne `lstat().isFile()`. Konkretes Beispiel: Liegt eine fremde Datei `notizen.json` oder ein Symlink `link.json` in `2024-01/` (oder bei > 2 000 Dateien in einem beliebigen Monatsordner), trägt `:101` sie mit Fallback `${month}-01T00:00:00.000Z` ein, und `:105` löscht sie per `fs.rm(file, { force: true })`. Außerdem zählen Fremddateien gegen `RUN_RECORD_MAX_COUNT` und verdrängen echte Protokolle (z. B. ein Ordner `2099-01/fremd.json` als vermeintlich neuester Eintrag).

Vorschlag: Alle Dateizugriffe in `runLog.ts` auf `assertSafePath` (`canonicalizeAllowingMissing` + Wurzelprüfung) umstellen und zusätzlich sicherstellen, dass `.mindgraph/workflow-runs` und die Monatsordner keine Symlinks sind; in `pruneRunRecords` ausschließlich reguläre Dateien (`lstat().isFile()`) mit gültiger `isValidRunId` im Dateinamen (`run-*.json`) zählen und löschen.

### F02 — Arbeitsinhalte im Protokoll: Klartext über `reviewNoteTitle`, erratbare ungesalzte Prüfsummen, unbereinigte Fehlertexte
Schwere: mittel
Stelle: `app/src/main/workflows/runner.ts:177-183`, `runner.ts:356`, `runner.ts:409`, `runner.ts:558`, `app/src/shared/workflow/runRecord.ts:110-117`, `runRecord.ts:163`, `runRecord.ts:172-180`, `runRecord.ts:195`, `app/src/main/workflows/runLog.ts:19`
Status: [OFFEN]

1. **Direkter Arbeitsinhalt im Dateinamen (`noteRel`):** Hat ein Ablauf keinen oder nur aus Leerzeichen bestehenden Namen (`workflow.name = ""`), erzeugt `human.reviewText` (`runner.ts:409`) den Titel über `reviewNoteTitle(text, opts.workflowName)` (`runner.ts:177-183`) und setzt die **ersten 60 Zeichen des Arbeitstexts** (z. B. Antwortentwurf oder Mail-Zusammenfassung mit Kundennamen/Kontonummer) in den Dateinamen ein (`…/202611291215 - Zur Prüfung – Sehr geehrte Frau Beispiel, Kontonummer GEHEIM-4711….md`). `buildRunRecord` übernimmt `noteRel` im Klartext in `result.noteRel` (`runRecord.ts:176`) und `sources.notes` (`:180`).
2. **Erratbare Prüfsummen kurzer Werte (`runLog.ts:19`, `runRecord.ts:110-117`):** `sha256Hex` bildet ungesalztes SHA-256 direkt über `valueText(value)` und speichert zusätzlich die exakte Länge `chars`. Konkretes Beispiel: `ollama.classify` (`runner.ts:356`) gibt `{ raw: "Kündigung" }` aus → `{ chars: 21, sha256: sha256('{"raw":"Kündigung"}') }`. Kurze Kategorien, Ja/Nein-Entscheidungen, leere Werte oder bekannte Mail-Vorlagen lassen sich mit einfachem Wörterbuch- oder Bestätigungsangriff aus der Protokolldatei direkt zurückgewinnen.
3. **Unbereinigte Fehlertexte (`runner.ts:558`, `runRecord.ts:163, 195`):** Jeder von einem Dienst geworfene Fehler landet unbereinigt (bis 500 Zeichen) in `step.error` und `run.error`. Konkretes Beispiel: Schlägt `notes.create`, `notes.append` oder `tasks.writeToNote` im Dateisystem fehl (`ENOENT`, `EACCES`, `ENAMETOOLONG` — etwa bei einem aus Port-Text gespeisten Pfad), schreibt Nodes Fehlermeldung den vollständigen absoluten Dateipfad samt Benutzername und übergebenem Pfadtext ins Protokoll.

Vorschlag: In `reviewNoteTitle` ohne `workflowName` schlicht `Zur Prüfung` verwenden (nie Arbeitstext in den Dateinamen ziehen); für `ValueDigest` entweder einen geräte-/vault-lokalen Schlüssel (HMAC) oder Per-Run-Salt nutzen (oder in `notRecorded` ehrlich benennen, dass ungesalzte Prüfsummen kurzer/bekannter Texte bestätigbar sind); Fehlertexte vor dem Schreiben bereinigen (absolute Benutzerpfade kürzen, keine Rohwerte einbetten).

### F03 — Lesekosten bei 2 000 Läufen je Lauf, Wettlauf bei parallelen Läufen und verwaiste `.tmp`-Dateien
Schwere: mittel
Stelle: `app/src/main/workflows/runLog.ts:80-84`, `runLog.ts:89-107`, `runLog.ts:118-133`, `app/src/main/workflows/ipc.ts:193-200`, `ipc.ts:400`, `app/src/renderer/stores/workflowStore.ts:456`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunHistory.tsx:119-121`
Status: [OFFEN]

1. **O(N)-Vollscan bei jedem einzelnen Lauf (`runLog.ts:84, 92-103`):** `workflow-run` wartet vor seiner Antwort auf `writeRunRecord` (`ipc.ts:400`), und `writeRunRecord` wartet an `:84` auf `pruneRunRecords`. Bei 2 000 Läufen im Vault führt `pruneRunRecords` bei **jedem einzelnen Lauf** 2 000 sequenzielle `lstat` + `readFile` + `JSON.parse`-Aufrufe aus (bei einem 5er-Mail-Batch 10 000 Dateilesevorgänge), obwohl meist weder die Alters- noch die Mengengrenze berührt ist. Ebenso liest `listRunRecords` (`:118-133`) alle 2 000 Dateien sequenziell durch, sobald der gewählte Ablauf weniger als 30 Einträge hat — ausgelöst bei jedem Lauf und jedem Ablaufwechsel durch `WorkflowRunHistory.tsx:119-121`.
2. **Verwaiste `.tmp`-Dateien nach Schreibfehler (`runLog.ts:80-82, 97`):** Schlägt `fs.writeFile(tmp, ...)` (z. B. `ENOSPC`, voller Datenträger) oder `fs.rename(tmp, abs)` fehl, wird `tmp` nie aufgeräumt; `pruneRunRecords` ignoriert an `:97` alles ohne `.json`-Endung, sodass `.tmp`-Reste dauerhaft liegen bleiben.
3. **Gleichzeitige Läufe ohne Serialisierung (`workflowStore.ts:456`, `ipc.ts:193`, `runLog.ts:80, 84`):** `workflowStore.execute()` (`:456`) prüft `triggerBatchRunning` nicht, kann also parallel zu `runForNewEmails`/`runTrigger`/`runScheduledIfDue` laufen. Im Main sind weder `writeRunRecord` noch `pruneRunRecords` serialisiert: Parallele `pruneRunRecords`-Läufe greifen gleichzeitig auf dieselben Dateien zu, und zwei Schreibvorgänge auf dieselbe `runId` im selben Prozess teilen sich denselben Temp-Namen `${abs}.${process.pid}.tmp` (`runLog.ts:80`) und korrumpieren sich gegenseitig.

Vorschlag: Schreib- und Aufräumoperationen in `runLog.ts` über eine Promise-Warteschlange serialisieren; Temp-Dateien mit Zufallsanteil benennen und im Fehlerfall per `fs.rm(tmp, { force: true })` entfernen; in `pruneRunRecords` zuerst nur Ordnernamen und Dateizahlen zählen und JSON-Dateien erst öffnen, wenn ein Ordner älter als die Monatsgrenze ist oder die Gesamtanzahl über `RUN_RECORD_MAX_COUNT` liegt.

### F04 — Lücken bei der Ehrlichkeit: „Verlauf reicht bis“, `model`, Schreib-Läufe ohne `result`, stilles `recorded: false`
Schwere: mittel
Stelle: `app/src/main/workflows/runLog.ts:105`, `runLog.ts:134-136`, `app/src/main/workflows/runner.ts:512-548`, `app/src/shared/workflow/runRecord.ts:150-181`, `app/src/main/workflows/ipc.ts:340`, `ipc.ts:402-405`, `app/src/renderer/stores/workflowStore.ts:481-498`, `workflowStore.ts:514-521`, `workflowStore.ts:678`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunPanel.tsx:65-66`, `WorkflowRunHistory.tsx:129`, `WorkflowRunHistory.tsx:135`
Status: [OFFEN]

1. **„Der Verlauf reicht bis {month} zurück“ stimmt nach dem Aufräumen nicht (`runLog.ts:105, 134-136`, `WorkflowRunHistory.tsx:135`):** `pruneRunRecords` löscht abgelaufene Dateien (`:105`), entfernt aber **niemals** leer gewordene Monatsordner. `listRunRecords` nimmt an `:135` den ältesten vorhandenen Ordnernamen (`months[months.length - 1]`). Konkretes Beispiel: Alle Dateien in `2024-01/` werden nach 12 Monaten gelöscht, der leere Ordner `2024-01/` bleibt bestehen, und die Anzeige behauptet weiterhin „Der Verlauf reicht bis 2024-01 zurück“. Zudem stammt `oldest` aus dem gesamten Vault statt aus dem gefilterten Ablauf und erscheint auch bei einem neuen Ablauf ohne Läufe direkt unter „Für diesen Ablauf ist noch kein Lauf protokolliert“ (`WorkflowRunHistory.tsx:129, 135`).
2. **Ungenaues `step.model` (`runner.ts:512-548`):** `opts.observe` wird an `:547` *vor* `executor` aufgerufen. Scheitert `ollamaGenerate` sofort (Ollama nicht erreichbar, HTTP 500), protokolliert der Schritt trotzdem `model: 'qwen3.8:27b-mlx'` („Modell, das in diesem Schritt gearbeitet hat“). Umgekehrt fehlt bei Hard-Lock- oder Cloud-Lock-Abbruch (`:518-535`) der `observe`-Aufruf ganz, sodass `step.model` und `step.inputs` fehlen. Trägt ein Nicht-LLM-Baustein zufällig `config.model` (z. B. `""`), greift `:512` (`node.config.model != null`) und ordnet einem reinen Datei-Baustein ein Modell zu. Zudem erfassen `project.context`/`project.rag` ihr verwendetes Embedding-Modell (`ipc.ts:271, 300`) nicht.
3. **Schreibende Läufe ohne `result` und verwaiste `workflow-lauf`-Verweise (`runRecord.ts:153, 170`, `ipc.ts:340, 402-405`, `workflowStore.ts:678`):** Endet ein Lauf mit `notes.create`, `notes.append` oder `tasks.writeToNote` (ohne `human.review*`-Hand-off), ist `run.handoff` leer und `record.result` bleibt `undefined` (keine `noteSha256`, kein Ergebnis-Eintrag, kein Sprung-Button in `WorkflowRunHistory.tsx:70-77`); die geschriebene Notiz landet stattdessen unter `sources.notes` (`runRecord.ts:153`), während Treffer von `notes.search` (Port `notes`, Plural) gar nicht in `sources.notes` erscheinen. Scheitert `writeRunRecord` (`ipc.ts:402-405`, z. B. volle Platte) oder stürzt die App nach `notes.create` ab, trägt die angelegte Notiz dennoch `workflow-lauf: run-...` (`ipc.ts:340`) ins Leere — und bei Hintergrundläufen (`workflowStore.ts:678`, `workflowTriggerDispatch.ts:89`, `workflowStore.ts:804`) geht `recorded: false` still unter, während die Mail/Aufgabe als erledigt markiert wird.
4. **Fehlschlag vor dem Main-Aufruf ohne „Nicht protokolliert“-Meldung (`workflowStore.ts:481-498, 514-521`, `WorkflowRunPanel.tsx:65-66`):** Wirft `manualProvider.collectManual()` (`:481-483`) oder `window.electronAPI.workflowRun` (`:513-521`), baut `workflowStore` einen `execute`-Lauf mit `recorded: undefined` (im ersten Fall sogar `status: 'success'`). `WorkflowRunPanel.tsx:65-66` prüft strikt auf `true`/`false` und zeigt nicht an, dass kein Protokoll existiert.

Vorschlag: Leer gewordene Monatsordner nach `pruneRunRecords` entfernen und `oldest` aus tatsächlich vorhandenen Protokollen ableiten; `model` nur bei echtem Modellaufruf bzw. klar getrennt für gesperrte/gescheiterte Versuche erfassen; Ausgaben von `notes.create`/`notes.append`/`tasks.writeToNote` als geschriebene Artefakte (mit `noteSha256`) statt unter `sources` festhalten; im Renderer bei `catch` `recorded: false` setzen und Protokollfehler bei Hintergrundläufen sichtbar machen.

### F05 — `limit: NaN` umgeht `RUN_LOG_LIST_MAX`, Wettlauf in `openHistoryRecord` und `1 min 60 s`-Anzeige
Schwere: niedrig
Stelle: `app/src/main/workflows/ipc.ts:413`, `app/src/main/workflows/runLog.ts:113`, `runLog.ts:130`, `app/src/renderer/stores/workflowStore.ts:543-551`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunHistory.tsx:21`
Status: [OFFEN]

1. **`limit: NaN` hebelt die Obergrenze aus (`ipc.ts:413`, `runLog.ts:113, 130`):** Da `typeof NaN === 'number'` wahr ist, reicht `ipc.ts:413` `NaN` durch. `Math.min(100, Math.max(1, Math.floor(NaN)))` ergibt `NaN`, und `runs.length >= NaN` (`:130`) ist stets `false` — damit liefert `workflow-runs-list` statt höchstens 100 alle 2 000 Einträge zurück.
2. **Fehlender Stale-Guard in `openHistoryRecord` (`workflowStore.ts:543-551`):** Anders als `loadHistory` (`:537`) prüft `openHistoryRecord` nach dem `await` nicht, ob noch derselbe Lauf offen ist. Klickt man auf Lauf A und sofort auf „zurück zur Liste“ (`runId = null`), öffnet die verspätete Antwort von A das Detail unerwartet wieder.
3. **Dauerformatierung (`WorkflowRunHistory.tsx:21`):** `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` liefert z. B. für `119 600 ms` (`s = 119.6`) die Anzeige **`1 min 60 s`** statt `2 min 0 s`.

Vorschlag: In `ipc.ts:413` / `runLog.ts:113` `Number.isFinite(opts?.limit)` prüfen; in `openHistoryRecord` die zuletzt angeforderte `runId` vergleichen; in `duration` erst auf ganze Sekunden runden (`const sec = Math.round(ms / 1000)`), dann Minuten und Restsekunden teilen.

### F06 — Vault-Wächter, Sync-Ausnahme und Testlücken
Schwere: niedrig
Stelle: `app/src/main/sync/fileTracker.ts:117`, `fileTracker.ts:195-207`, `app/src/main/workflows/runLog.test.ts:1-153`, `app/src/shared/workflow/runRecord.test.ts:1-160`
Status: [OFFEN]

1. **Wächter & Sync-Ausnahme:** Der Vault-Wächter (`app/src/main/index.ts:7431-7435`) ignoriert alle Punkt-Ordner (`ignored: /(^|[\/\\])\../`), sodass Schreibvorgänge unter `.mindgraph/workflow-runs/` weder `file-changed`, noch Vault-RAG, noch `syncEngine.pushFile` auslösen. `fileTracker.ts:117` nimmt `.mindgraph/workflow-runs/` von `isSyncable` aus, und `syncEngine.ts:763, 769` filtert damit auch Remote- und Alt-Manifeste. Ein kleines Detail: Weil `:117` den abschließenden Schrägstrich verlangt, passiert das Verzeichnis `.mindgraph/workflow-runs` selbst an `:195` und `walkDirectory` öffnet es bei jedem Sync einmal unnötig, bevor die Monats-Unterordner abgewiesen werden. Außerdem fehlt in `app/src/main/sync/` ein Test für den Ausschluss von `.mindgraph/workflow-runs/`.
2. **Testlücken in `runLog.test.ts` und `runRecord.test.ts`:**
   - Kein Symlink-Test (weder am Ordner `.mindgraph/workflow-runs` noch an einem Monatsordner noch an einer Datei); `runLog.test.ts:13-17` verwendet nur ein nachgebautes lexikalisches `validatePath` und überdeckt damit F01.
   - Kein Test für `pruneRunRecords` mit Fremddateien (`fremd.json`), mit leer gewordenen Monatsordnern (`oldest` danach) oder mit `maxCount`-Aufräumen auf der Platte.
   - Kein Test für Schreibfehler (`recorded: false` / `recordError`, kein `.tmp`-Rest), gleichzeitige Läufe, `limit: NaN`, den IPC-Pfad samt `workflow-lauf`-Frontmatter in der angelegten Notiz sowie `reviewNoteTitle` bei leerem `workflow.name`.

Vorschlag: In `fileTracker.ts:117` auch `relativePath === '.mindgraph/workflow-runs'` ausschließen und gezielte Tests für Sync-Ausnahme, Symlinks mit echtem `canonicalizeAllowingMissing`, Fremddateien/leere Monatsordner beim Aufräumen, Schreibfehler und den IPC-Pfad ergänzen.

#### Runde 2 (Antigravity, 29.11.2026)

- F01: trägt — Beleg `app/src/main/workflows/runLog.ts:70-123`, `runLog.ts:169-213`, `app/src/main/workflows/ipc.ts:401-407`, `app/src/main/workflows/runLog.test.ts:153-197` (verbleibende Randgrenze: übliches lokales TOCTOU zwischen `lstat`/`readdir` und Folgezugriff ohne `O_NOFOLLOW` sowie `assertSafePath` gegen alle `approvedVaultRoots` statt strikt `vaultPath` an `ipc.ts:404`).
- F02: teilweise — Beleg `app/src/main/workflows/runner.ts:470` und `app/src/shared/workflow/runRecord.ts:27-33`, `runRecord.ts:129-136` tragen (kein Arbeitstext in `reviewNoteTitle`, HMAC-SHA-256 + `short: true` unter 100 Zeichen); aber `sanitizeRecordError` (`runRecord.ts:147`) scheitert an Leerzeichen in Ordnerpfaden (F07) und `loadDeviceKey` (`runLog.ts:42-65`) hat einen Kaltstart-Wettlauf sowie dauerhaften Ausfall bei leerer Schlüsseldatei (F08).
- F03: trägt — Beleg `app/src/main/workflows/runLog.ts:127-134`, `runLog.ts:169-213`, `runLog.ts:236-255`, `app/src/main/workflows/runLog.test.ts:199-207`.
- F04: trägt — Beleg `app/src/main/workflows/runLog.ts:211`, `runLog.ts:253`, `app/src/main/workflows/runner.ts:517-520`, `runner.ts:553-570`, `app/src/shared/workflow/runRecord.ts:170-182`, `app/src/renderer/stores/workflowStore.ts:117-123`, `workflowStore.ts:512`, `workflowStore.ts:538`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunHistory.tsx:142`, `WorkflowRunHistory.tsx:149`.
- F05: trägt — Beleg `app/src/main/workflows/ipc.ts:421`, `app/src/main/workflows/runLog.ts:240`, `app/src/renderer/stores/workflowStore.ts:566-573`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunHistory.tsx:22-23`.
- F06: teilweise — Beleg `app/src/main/sync/fileTracker.ts:117`, `app/src/main/sync/fileTracker.test.ts:42-48`, `app/src/main/workflows/runLog.test.ts:139-248` (IPC-Handler-Tests bleiben wie angegeben offen; Tests für Leerzeichen-Pfade in `sanitizeRecordError` und paralleles/beschädigtes `loadDeviceKey` fehlen, s. F07/F08).

### F07 — `sanitizeRecordError` scheitert an Ordnerpfaden mit Leerzeichen (inkl. MindGraph-Standardordner und Benutzernamen)
Schwere: mittel
Stelle: `app/src/shared/workflow/runRecord.ts:145-153`, `app/src/shared/workflow/runRecord.test.ts:78-84`
Status: [OFFEN]

Der reguläre Ausdruck in `sanitizeRecordError` (`runRecord.ts:147`) schließt jedes Leerzeichen aus (`(?:[A-Za-z]:)?(?:[\\/][^\\/\s'"`„“”()<>]+){2,}`). Sobald ein Benutzername, ein Vault-Ordner oder ein Unterordner ein Leerzeichen enthält — was bei MindGraphs eigenen Standardordnern `000 - 📥 inbox/010 - 📥 Notes` (`runner.ts:163`) und `100 - ✅ Projekte` (`ipc.ts:198`) der Normalfall ist — bricht der Treffer am ersten Leerzeichen ab und lässt den Rest des Ordnerpfads im Klartext stehen.

Konkrete Beispiele (exakte Ausgabe von `sanitizeRecordError`):
1. `ENOENT: no such file or directory, open '/Users/anna/Vault/100 - ✅ Projekte/Kunde Müller GmbH/Notiz.md'` → **`ENOENT: no such file or directory, open '…/100 - ✅ Projekte/Kunde Müller GmbH/Notiz.md'`** (`/Users/anna/Vault/100` wird zu `…/100`; der Projektordnername `Kunde Müller GmbH` bleibt ungekürzt stehen).
2. `EACCES: permission denied, open '/Users/Max Mustermann/Vault/000 - 📥 inbox/010 - 📥 Notes/Kunde Müller.md'` → **`EACCES: permission denied, open '…/Max Mustermann…/000 - 📥 inbox/010 - 📥 Notes/Kunde Müller.md'`** (sowohl Vor- und Nachname des Benutzers als auch die gesamten Unterordner bleiben sichtbar).
3. Im Test `runRecord.test.ts:79` fiel das nicht auf, weil dort kein Elternordner ein Leerzeichen hatte (`/Users/beispiel/Vault/Inbox/Kunde` wurde zu `…/Kunde` und dahinter blieb ` Müller.md` unverändert stehen, sodass zufällig `…/Kunde Müller.md` herauskam).

Vorschlag: Eingeklammerte/in Anführungszeichen stehende Pfade (wie Nodes `'…'` in `ENOENT`/`EACCES`, auch mit Leerzeichen zwischen den Trennzeichen) zuerst komplett bis zum schließenden Anführungszeichen auf `…/<Dateiname>` kürzen (oder Pfad-Segmente mit Leerzeichen zwischen `/` bzw. `\` erfassen) und gezielte Tests mit Leerzeichen im Benutzernamen, Vault-Namen und Projektordner (`100 - ✅ Projekte/Kunde Müller GmbH/…`) ergänzen.

### F08 — `loadDeviceKey`: Kaltstart-Wettlauf bei `wx` und dauerhafter Ausfall bei beschädigter Schlüsseldatei
Schwere: mittel
Stelle: `app/src/main/workflows/runLog.ts:39-65`, `app/src/main/workflows/ipc.ts:400`
Status: [OFFEN]

1. **Kaltstart-Wettlauf (`runLog.ts:39, 44-63`):** `keyCache` speichert erst den fertigen `Buffer` (`:63`), nicht das laufende `Promise`. Enden auf einem frischen Gerät zwei Läufe gleichzeitig (z. B. manueller Lauf neben Hintergrund-Auslöser), verpassen beide `keyCache` und rufen `fs.writeFile(file, key, { mode: 0o600, flag: 'wx' })` (`:55`) parallel auf. `writeFile` mit `wx` ist nicht atomar: Lauf A legt per `open(O_CREAT|O_EXCL)` zunächst eine 0-Byte-Datei an; Lauf B bekommt sofort `EEXIST`, springt in `:56-60` und liest über `fs.readFile(file)` die noch unvollständige 0-Byte-Datei, bevor Lauf A geschrieben hat → `raw.length !== 32` → Lauf B scheitert mit `Laufprotokoll: Geräteschlüssel unlesbar.` (`recorded: false`).
2. **Dauerhafter Ausfall nach Absturz (`runLog.ts:48-60`):** Bleibt nach einem Absturz zwischen `open` und `write` eine 0-Byte-Datei (oder eine gekappte Datei `length !== 32`) als `userData/workflow-run-key` liegen, überspringt `:49` sie, `:55` (`flag: 'wx'`) schlägt für immer mit `EEXIST` fehl, und `:58-59` wirft bei jedem künftigen Workflow-Lauf dauerhaft `Laufprotokoll: Geräteschlüssel unlesbar.`.
3. **Verknüpfung/Rechte/Ablage (`runLog.ts:48, 55`):** `loadDeviceKey` ruft `fs.readFile(file)` ohne `lstat().isFile()` auf (folgt einer Verknüpfung an `userData/workflow-run-key`) und prüft bestehende Dateirechte nicht. Außerdem liegt der Schlüssel im Klartext in `userData` (anders als MCP-/UI-Geheimnisse über `safeStorage`): wer eine Sicherung des Benutzerprofils samt Vault hat, hat damit auch den HMAC-Schlüssel.

Vorschlag: In `keyCache` das laufende `Promise<Buffer>` cachen (bei Fehler wieder entfernen); den Schlüssel atomar über eine eigene Zufalls-`.tmp`-Datei (`mode: 0o600, flag: 'wx'`) + `fs.link(tmp, file)` (mit Aufräumen von `tmp`) erzeugen, damit `file` nie mit 0 Bytes sichtbar ist; vor dem Lesen per `lstat(file)` echte Datei prüfen (und bei leerer 0-Byte-Datei nach Absturz kontrolliert neu erzeugen oder verständlich anleiten).

#### Teil B, Runde 1 (Antigravity, 29.11.2026)

### F09 — Zweiter Freigabe-Baustein im selben Ablauf verliert den Lauf dauerhaft
Schwere: hoch
Stelle: `app/src/main/workflows/ipc.ts:523-531`, `app/src/main/workflows/runner.ts:599-618`, `app/src/shared/workflow/validation.ts:98-163`
Status: [OFFEN]

`validateWorkflow` erlaubt mehrere `human.approve`-Bausteine in einem Ablauf (z. B. `Auslöser → Entwurf → Freigabe 1 → Nachbearbeitung → Freigabe 2 → Notiz anlegen`). Beim Fortsetzen nach Freigabe 1 löscht `workflow-resume` zuerst den bisherigen Zwischenstand (`ipc.ts:523`) und ruft dann `runWorkflow` (`:526-530`) **ohne `onPause`**, **ohne `approvalExpiresAt`** und **ohne anschließendes `savePendingRun`** auf.

Konkretes Beispiel: Erreicht der fortgesetzte Lauf Freigabe 2, liefert `runWorkflow` (`runner.ts:614-617`) erneut `status: 'waiting'` mit `waiting.nodeId = 'approve_2'` (und verwirft nebenbei `approval` von Freigabe 1). `workflow-resume` schreibt `status: 'waiting'` und `approval.decision: 'pending'` ins Protokoll (`ipc.ts:531`) und zeigt in der Oberfläche `ApprovalBox` für Freigabe 2 an — in `.mindgraph/workflow-runs/wartend/` liegt aber keine Datei mehr. Klickt der Nutzer auf „Freigeben“ oder „Ablehnen“, scheitert `workflow-resume` an `:500-501` mit „Dieser Lauf wartet nicht (mehr) auf eine Freigabe …“. Der Lauf ist dauerhaft tot und verbleibt im Protokoll für immer auf `waiting`, weil `expireOverdue` nur `wartend/` prüft.

Vorschlag: Entweder in `workflow-resume` bei `run.status === 'waiting'` denselben `onPause` + `approvalExpiresAt` + `savePendingRun`-Pfad ausführen (und mehrere Freigaben im Protokoll festhalten), oder höchstens einen `human.approve`-Baustein je Ablauf sowohl in `validateWorkflow` als auch im Runner/Handler erzwingen.

### F10 — Fortsetzen nach `human.approve` verliert KI-Provenienz (`aiTrace`) und `step.model` im Protokoll
Schwere: hoch
Stelle: `app/src/main/workflows/runner.ts:483`, `runner.ts:508-533`, `app/src/main/workflows/pendingRuns.ts:29-44`, `app/src/main/workflows/ipc.ts:361-364`, `ipc.ts:442-447`, `ipc.ts:525-531`
Status: [OFFEN]

Im Kern-Anwendungsfall von Teil B („KI erzeugt Entwurf → `human.approve` → `notes.create`“, so auch `WF` in `approval.test.ts:39-52`) sichert `PendingRun` weder `aiTrace.lastModel` noch die Beobachtungen (`model`/`modelTried`) der Schritte vor der Freigabe. Beim Fortsetzen initialisiert `runWorkflow` (`runner.ts:483`) `opts.aiTrace = { lastModel: null, calls: 0 }` und überspringt den erledigten Modell-Schritt (`:518`).

Konkrete Folgen:
1. **Fehlender KI-Stempel auf der geschriebenen Notiz:** `notes.create` (`runner.ts:393`), `notes.append` (`:399`), `tasks.writeToNote` (`:413`) und `human.reviewText` (`:427`) lesen `aiModelOf(opts) === null` — `ipc.ts:363` legt die KI-erzeugte Notiz im Vault **ohne KI-Provenienz-Stempel** ab.
2. **Verschwundene Modellangabe im Laufprotokoll:** `workflow-resume` startet mit `observations = []` (`ipc.ts:525`) und überschreibt an `:531` das bisherige Protokoll. Im endgültigen `RunRecord` fehlt `step.model` an allen Schritten vor der Freigabe und `summary.models` ist `[]`, sodass der Verlauf behauptet, kein Modell habe gearbeitet (das geht über die in „Bekannte Grenzen“ genannten Eingangs-Prüfsummen hinaus).

Vorschlag: Im Zwischenstand (`PendingRun`) das bisherige `lastAiModel` (für `aiTrace`) sowie `model`/`modelTried` (und optional die bereits gehashten Eingangs-Digests) der erledigten Schritte mitführen und beim Fortsetzen wiederherstellen.

### F11 — `human.approve` gibt beim Fortsetzen nur den Eingangs-Port weiter: `Entwurf → Freigabe → Notiz anlegen` schreibt eine leere Notiz
Schwere: hoch
Stelle: `app/src/shared/workflow/registry.ts:302-303`, `app/src/main/workflows/runner.ts:524`, `runner.ts:600-601`, `app/src/shared/workflow/simulation.ts:103-104`
Status: [OFFEN]

`human.approve` deklariert beide Eingänge (`text`, `draft`) und beide Ausgänge (`text`, `draft`) (`registry.ts:302-303`). `validateWorkflow` akzeptiert die Verbindung `ollama.generateReply (draft)` → `human.approve (draft)` → `notes.create (text)` ohne Fehler, und `simulateWorkflow` (`simulation.ts:104`) befüllt beide Ausgänge. Im echten Lauf merkt sich `runner.ts:600` jedoch nur den Eingangs-Port (`port = 'draft'`), und beim Fortsetzen schreibt `runner.ts:524` ausschließlich `out = { [resume.approval.port]: resume.approval.value }` — also `{ draft: value }` ohne `text`.

Konkretes Beispiel 1 (Kernbeispiel aus dem Plan, Zeile 66 „Entwurf → Freigabe → ablegen“): `ollama.generateReply` → `human.approve` (Eingang `draft`, Ausgang `text`) → `notes.create` (Eingang `text`). Der Nutzer gibt den Entwurf frei; `notes.create` erhält `inputs.text === undefined` und schreibt eine **leere Notiz** in den Vault. Umgekehrt übergibt `ollama.summarize (text)` → `human.approve` → `human.reviewDraftReply (draft)` einen leeren Entwurf.

Konkretes Beispiel 2: Sind beide Eingänge von `human.approve` verbunden und `inputs.text` ist leer (`""`), während `inputs.draft` Inhalt trägt, ergibt `inputs.draft != null && inputs.text == null` (`runner.ts:600`) `false` → der Lauf wählt `text` und bricht mit „Es liegt kein Text vor“ ab. Sind beide befüllt, wird `draft` still verworfen.

Vorschlag: Beim Fortsetzen (`runner.ts:524`) den freigegebenen Text auf **beide** Ausgänge (`{ text: value, draft: value }`) legen; beim Anhalten (`:600`) nach nicht-leerem String wählen (`asText(inputs.text).trim()` vs. `asText(inputs.draft).trim()`) und in `validation.ts` mindestens einen verbundenen Eingang für `human.approve` fordern.

### F12 — `ApprovalBox` verschluckt jede Fehlermeldung von `workflow-resume` und löscht ungespeicherte Textänderungen
Schwere: mittel
Stelle: `app/src/renderer/components/WorkflowCanvas/WorkflowRunPanel.tsx:46-48`, `WorkflowRunPanel.tsx:67`, `WorkflowRunPanel.tsx:113-122`, `app/src/renderer/stores/workflowStore.ts:572-586`, `workflowStore.ts:714`, `workflowStore.ts:794`, `workflowStore.ts:853`
Status: [OFFEN]

Klickt der Nutzer in `ApprovalBox` auf „Freigeben“, setzt `resolveApproval` (`workflowStore.ts:572`) sofort `running: true`. In `CurrentRun` (`WorkflowRunPanel.tsx:46-48`) rendert `if (running)` eine bloße „Läuft …“-Ansicht und **hängt `<ApprovalBox />` komplett aus (Unmount)**. Scheitert `workflow-resume` — z. B. weil der Ablauf seit dem Anhalten geändert wurde (`ipc.ts:516-517`), gelöscht wurde (`:515`) oder abgelaufen ist (`:501`) — setzt `resolveApproval` wieder `running: false` und liefert `res.error` an `decide` (`WorkflowRunPanel.tsx:120-121`). Das anschließende `setError(err)` trifft jedoch die bereits ausgehängte Komponenteninstanz und verpufft; `CurrentRun` mountet eine frische `<ApprovalBox />` mit `error = null`, `editing = false` und `text = original`.

Konkretes Beispiel: Nutzer ändert den Entwurf in `ApprovalBox` und klickt „Geändert freigeben“, während der Ablauf auf Platte eine geänderte Prüfsumme hat. Das Panel flackert kurz „Läuft …“, die Erklärung „Der Ablauf wurde seit dem Anhalten geändert …“ wird **nie angezeigt**, und die getippten Änderungen sind verloren. Dasselbe passiert, wenn ein Hintergrund-Auslöser (`workflowStore.ts:714, 794, 853`) `running: true` setzt, während der Nutzer in `ApprovalBox` editiert.

Vorschlag: `ApprovalBox` während des Fortsetzens gemountet lassen (eigener `resolving`-Zustand statt globalem `if (running)`-Unmount) und Fehler im Store halten; Hintergrundläufe dürfen einen im Panel geöffneten `waiting`-Lauf nicht still überschreiben.

### F13 — Absturzverlust nach `deletePendingRun`, Wettlauf `expireOverdue` ↔ `workflow-resume` und Liegenbleiben in `wartend/`
Schwere: mittel
Stelle: `app/src/main/workflows/ipc.ts:500-536`, `ipc.ts:540-555`, `app/src/main/workflows/pendingRuns.ts:72-84`, `app/src/main/workflows/runLog.ts:194-206`
Status: [OFFEN]

1. **Verlust bei Absturz während des Fortsetzens (`ipc.ts:523-531`):** `deletePendingRun` löscht `wartend/<runId>.json` *vor* `runWorkflow`. Stürzt die App während eines langen Folgeschritts (z. B. Ollama) ab oder wird beendet, ist der Zwischenstand weg (weder wiederholbar noch ablehnbar), während das Laufprotokoll für immer auf `status: 'waiting', approval.decision: 'pending'` eingefroren bleibt — auch `expireOverdue` findet ihn ohne Datei in `wartend/` nicht mehr.
2. **Wettlauf zwischen `expireOverdue` und `workflow-resume` (`ipc.ts:540-555`):** `expireOverdue` trägt `p.runId` nicht in `resuming` ein. Liest ein paralleles `workflow-pending-list` einen fälligen Lauf (`:543-544`) und hängt im `await`, während `workflow-resume` denselben Lauf in `resuming` aufnimmt (`:494`), `expireOverdue` überspringt (`:543`), den Lauf noch aus `wartend/` liest (`:500`), ihn erfolgreich ausführt und als `success`/`approved` protokolliert (`:531`), überschreibt der verzögerte `expireOverdue`-Aufruf an `:550` das Protokoll nachträglich mit `status: 'cancelled', approval: 'expired'`.
3. **Verfall nur bei UI-Aufruf & `.tmp`-Reste in `wartend/` (`ipc.ts:540`, `runLog.ts:194-206`):** `expireOverdue` wird nie automatisch (z. B. beim App-Start oder bei `workflow-run`) aufgerufen; ohne Öffnen des Verlaufs bleiben abgelaufene Dateien mit Arbeitsinhalten über die 14-Tage-Frist hinaus in `wartend/` liegen. Und `pruneUnlocked` (`runLog.ts:194-206`) räumt `.tmp`-Reste nur in Monatsordnern (`MONTH_DIR`), nie in `wartend/` auf.

Vorschlag: `expireOverdue` je `runId` über `resuming` serialisieren; statt vor `runWorkflow` endgültig zu löschen, den Zwischenstand atomar als „in Arbeit“ markieren (z. B. Umbenennen/Lock) und erst nach `recordRun` entfernen (bei Neustart verwaiste „in Arbeit“-Einträge ehrlich als abgebrochen protokollieren); `expireOverdue` zusätzlich beim Start/bei `workflow-run` anstoßen und stale `.tmp`-Dateien in `wartend/` mit aufräumen.

### F14 — Parallele Äste um `human.approve`, Renderer-`features` bei `workflow-resume` und Anzeige-Ungenauigkeiten
Schwere: mittel
Stelle: `app/src/main/workflows/runner.ts:515-618`, `app/src/shared/workflow/validation.ts:71-96`, `app/src/main/workflows/ipc.ts:230-233`, `ipc.ts:440-451`, `ipc.ts:477`, `ipc.ts:524`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunHistory.tsx:102`
Status: [OFFEN]

1. **Parallele Äste laufen je nach Knotenreihenfolge an der Freigabe vorbei (`runner.ts:515-618`, `validation.ts:71-96`):** `topoSort` arbeitet parallele Äste in der Array-Reihenfolge von `workflow.nodes` ab. Steht ein schreibender paralleler Ast (z. B. `Auslöser → notes.create`) in `workflow.nodes` vor `human.approve`, schreibt er bereits **vor** dem Anhalten in den Vault — auch wenn der Nutzer die Freigabe danach ablehnt; steht er dahinter, wartet er. Auf der Leinwand ist diese Reihenfolge unsichtbar.
2. **Modulsperren bei `workflow-resume` aus Renderer-Payload (`ipc.ts:230-233, 524`):** Während Modell-Hard-Lock und Cloud-Lock im Main erzwungen werden, übernimmt `workflow-resume` `features` (Modulsperren) unverändert aus `req.features` des Renderers statt aus den Vault-Einstellungen im Main. Ein kompromittierter Renderer kann so aktivierte Module beim Fortsetzen beliebig vorgeben.
3. **Ehrlichkeit bei Aufgabe, `recorded` und Statusanzeige (`runner.ts:612`, `ipc.ts:448-450`, `ipc.ts:477`, `WorkflowRunHistory.tsx:102`):** Bei einem Auslöser-Lauf legt `runner.ts:612` die Aufgabe `- [ ] Freigabe nötig: …` *vor* `savePendingRun` an; scheitert `savePendingRun` (`ipc.ts:448-450`), ist der Lauf `failed`, die verwaiste Aufgabe steht aber trotzdem in `Workflow-Aufgaben.md`. `workflow-pending-get` (`ipc.ts:477`) behauptet fest `recorded: true`, auch wenn `recordRun` beim Anhalten gescheitert war (`recorded: false`). In `WorkflowRunHistory.tsx:102` bekommen `waiting` und `cancelled` die Klasse `wf-run-step--success`, und bei `rejected`/`expired` behält der `human.approve`-Schritt in `pending.steps` den Schrittstatus `success` („erledigt“).

Vorschlag: Parallele Schreib-Äste vor einer Freigabe in `validation.ts` warnen/sperren oder `human.approve` erst nach vorgelagerten Schritten und vor unabhängigen Schreibschritten einordnen; die Aufgabe „Freigabe nötig“ erst nach erfolgreichem `savePendingRun` anlegen; `features` im Main aus den Vault-Einstellungen laden; `recorded` in `workflow-pending-get` nicht blind auf `true` setzen und Status-/Schrittdarstellung für `waiting`/`cancelled` trennen.

### F15 — Testlücken zu Teil B
Schwere: niedrig
Stelle: `app/src/main/workflows/approval.test.ts:1-199`
Status: [OFFEN]

`approval.test.ts` testet nur den geradlinigen Einzelfall im Runner und Basisfälle in `pendingRuns.ts`. Es fehlen Tests für:
- zwei `human.approve`-Bausteine in einem Ablauf (F09),
- KI-Provenienz (`aiModel` an `createNote`) und `step.model` im finalen `RunRecord` nach dem Fortsetzen (F10),
- Port-Kombinationen an `human.approve` (`draft` → `text`, beide Ports verbunden, fehlender Eingang — F11),
- den IPC-Pfad (`workflow-resume` mit `approve`/`edit`/`reject`, geänderte `definitionHash`, fehlender Workflow, `resuming`-Sperre, `expireOverdue`, `savePendingRun`-Fehler),
- `workflowTriggerDispatch`/`workflowStore` für `status: 'waiting'` (Exactly-once) sowie Fehlerverhalten von `ApprovalBox` (F12).

Vorschlag: Die genannten Fälle in `approval.test.ts`, `workflowTriggerDispatch.test.ts` und (über extrahierte, testbare Handler-Logik) für `workflow-resume`/`expireOverdue` ergänzen.

#### Teil B, Runde 2 (Antigravity, 29.11.2026)

- F09: teilweise — Beleg `app/src/main/workflows/ipc.ts:433-456`, `ipc.ts:607` und `app/src/main/workflows/runner.ts:514-515`, `runner.ts:540-541`, `runner.ts:624-630` legen den zweiten Zwischenstand ab und führen `approvals` mit; aber `app/src/renderer/components/WorkflowCanvas/WorkflowRunPanel.tsx:69` nutzt `key={run.id}`, sodass `ApprovalBox` bei der zweiten Freigabe desselben Laufs den alten Text/Zustand von Freigabe 1 behält (F16).
- F10: trägt — Beleg `app/src/main/workflows/pendingRuns.ts:45-47`, `app/src/main/workflows/runner.ts:490`, `runner.ts:624`, `app/src/main/workflows/ipc.ts:422-426`, `ipc.ts:445-446`, `ipc.ts:459-461`, `ipc.ts:601`, `ipc.ts:607-608`, `app/src/main/workflows/approval.test.ts:86`, `approval.test.ts:100` (der KI-Stempel `aiLastModel` und `stepModels` bleiben im Code auch über zwei Freigaben hinweg erhalten; der Zwei-Freigaben-Test an `approval.test.ts:166-191` prüft `aiLastModel` allerdings nicht mit).
- F11: trägt — Beleg `app/src/main/workflows/runner.ts:534`, `runner.ts:612-616`, `app/src/shared/workflow/validation.ts:180-182`, `app/src/main/workflows/approval.test.ts:126-164`, `approval.test.ts:193-195`.
- F12: teilweise — Beleg `app/src/renderer/components/WorkflowCanvas/WorkflowRunPanel.tsx:48`, `WorkflowRunPanel.tsx:117`, `WorkflowRunPanel.tsx:138` und `app/src/renderer/stores/workflowStore.ts:575`, `workflowStore.ts:583-595`, `workflowStore.ts:803`, `workflowStore.ts:820`, `workflowStore.ts:862`, `workflowStore.ts:877` tragen für `resolveApproval`, `runTrigger` und `runScheduledIfDue`; aber `runForNewEmails` löscht an `workflowStore.ts:722` `run: null` trotzdem sofort, sodass `:759` toter Code bleibt (F16).
- F13: teilweise — Beleg `app/src/main/workflows/pendingRuns.ts:144-199` und `app/src/main/workflows/ipc.ts:480`, `ipc.ts:573`, `ipc.ts:585`, `ipc.ts:609`, `ipc.ts:625-656` verhindern Doppelfortsetzen per atomarem `rename`, schützen laufende Läufe über `resuming` vor `housekeeping` und räumen `.tmp` in `wartend/` auf; aber bei Fehler/Absturz zwischen `recordRun`/`persistPause` und `releaseClaim` überschreibt `housekeeping` fertige Protokolle als „unterbrochen“ bzw. lässt einen zweiten Zwischenstand daneben stehen (F17).
- F14: teilweise — Beleg `app/src/main/workflows/ipc.ts:452-454`, `ipc.ts:521-524`, `ipc.ts:532-536` und `app/src/shared/workflow/validation.ts:183-190` tragen für Aufgabe, `recorded`, Schrittstatus und Parallel-Warnung; aber `vaultFeatures` (`ipc.ts:464-474`) mischt `req.features` vom Renderer weiter als Fallback ein (F18).
- F15: teilweise — Beleg `app/src/main/workflows/approval.test.ts:76-202`, `approval.test.ts:279-304` schließen die Runner-, Validierungs- und `pendingRuns`-Lücken; IPC-Handler-Tests bleiben wie vermerkt offen, und der Zwei-Freigaben-Test (`:166-191`) prüft `aiLastModel`/KI-Stempel nicht.

### F16 — `ApprovalBox` behält bei zweiter Freigabe den alten Text (`key={run.id}`), und `runForNewEmails` setzt `run: null`
Schwere: hoch
Stelle: `app/src/renderer/components/WorkflowCanvas/WorkflowRunPanel.tsx:69`, `WorkflowRunPanel.tsx:114-116`, `app/src/renderer/stores/workflowStore.ts:722`, `workflowStore.ts:759`
Status: [OFFEN]

1. **Veralteter Text bei zweiter Freigabe im selben Lauf (`WorkflowRunPanel.tsx:69, 114-116`):** `CurrentRun` rendert `<ApprovalBox key={run.id} />`. Hält ein Ablauf mit zwei `human.approve`-Bausteinen (`Freigabe 1 → Nachbearbeitung → Freigabe 2`) nach Freigabe 1 an Freigabe 2 erneut an, liefert `workflow-resume` denselben Lauf (`run.id` unverändert) mit neuem `run.waiting.nodeId` und neuem Text (`Text B`). Weil `key={run.id}` gleich bleibt, mountet React `ApprovalBox` nicht neu — der lokale `useState`-Zustand (`text` und `editing`) bleibt auf Freigabe 1 stehen:
   - Konkretes Beispiel A: Nutzer klickt bei Freigabe 1 auf „Ändern“, ändert auf `'Text A (geändert)'` und gibt frei. Bei Freigabe 2 bleibt `editing === true` und die Textarea zeigt weiterhin `'Text A (geändert)'` statt `'Text B'`; ein Klick auf „Freigeben“ schickt still den alten Text aus Freigabe 1 als freigegebenes Ergebnis von Freigabe 2 weiter.
   - Konkretes Beispiel B: Nutzer gibt Freigabe 1 unverändert frei (`editing === false`). Bei Freigabe 2 zeigt `<pre>` zwar `'Text B'`, aber ein Klick auf „Ändern“ öffnet die Textarea mit dem alten `'Text A'` aus Freigabe 1.
2. **Toter Schutz in `runForNewEmails` (`workflowStore.ts:722, 759`):** `runForNewEmails` ruft an `:722` vor dem Lauf weiterhin `set({ running: true, run: null })` auf. Geht während der Arbeit in `ApprovalBox` eine neue Mail ein, wird `run` sofort `null`, `WorkflowRunPanel.tsx:48` hängt `ApprovalBox` aus (ungespeicherte Änderungen weg), und der neue Schutz `get().run?.status === 'waiting'` an `:759` greift danach nie mehr.

Vorschlag: An `WorkflowRunPanel.tsx:69` `key={`${run.id}:${run.waiting.nodeId}`}` setzen; an `workflowStore.ts:722` `run` bei offenem `waiting`-Lauf nicht auf `null` setzen (`set(s => ({ running: true, ...(s.run?.status === 'waiting' ? {} : { run: null }) }))`).

### F17 — `housekeeping` überschreibt fertige Protokolle bei Claim-Resten und erzeugt Konflikt nach zweiter Pause
Schwere: mittel
Stelle: `app/src/main/workflows/ipc.ts:548-555`, `ipc.ts:584-585`, `ipc.ts:607-616`, `ipc.ts:631-637`, `ipc.ts:650-651`, `app/src/main/workflows/pendingRuns.ts:172-199`
Status: [OFFEN]

1. **Fertiges Protokoll wird nachträglich als „unterbrochen“ überschrieben (`ipc.ts:584-585, 608-609, 631-637, 650-651`):** In allen drei Pfaden (`approve`, `reject`, `expire`) läuft `recordRun` vor `releaseClaim`. Stürzt die App zwischen `recordRun` und `releaseClaim` ab oder wirft `releaseClaim`, bleibt `<runId>.json.in-arbeit` liegen. Beim nächsten `housekeeping` nimmt `takeOrphanClaims` die Datei und `ipc.ts:632` schreibt ungeprüft `status: 'failed'` („Fortsetzen nach der Freigabe wurde unterbrochen …“) über das bereits abgeschlossene `success`- oder `cancelled`-Protokoll.
2. **Zwei Freigaben + Absturz zwischen `:607` und `:609`:** `persistPause` (`:607`) legt die neue `<runId>.json` für Freigabe 2 an, bevor `releaseClaim` (`:609`) die alte `<runId>.json.in-arbeit` von Freigabe 1 löscht. Bei Absturz dazwischen liegen beide Dateien auf Platte: `housekeeping` protokolliert den Lauf als `failed` („unterbrochen“) und löscht nur `.in-arbeit`, während die neue `<runId>.json` für Freigabe 2 in `wartend/` liegen bleibt und weiter freigebbar ist.
3. **Fehler nach `claimPendingRun` in `workflow-resume` (`ipc.ts:548, 553, 611-616`):** Wirft `workflow-resume` nach `:573`, bleibt `<runId>.json.in-arbeit` liegen, `resuming.delete(runId)` läuft im `finally`, und `ApprovalBox` bleibt offen. Beim erneuten Klick auf „Freigeben“ trägt `:548` `runId` *vor* `await housekeeping(vaultPath)` (`:553`) wieder in `resuming` ein — `takeOrphanClaims` überspringt die eigene Waise, `:554` meldet „vielleicht schon entschieden oder verfallen“, und `.in-arbeit` bleibt bis zum Aufruf eines anderen Handlers auf Platte.

Vorschlag: In `housekeeping` (`:631-637`) vor dem Schreiben prüfen, ob im Protokoll bereits ein abgeschlossener Stand (`readRunRecord` mit `status !== 'waiting'`) oder eine neuere `<runId>.json` in `wartend/` existiert (dann nur `.in-arbeit` löschen, Protokoll nicht überschreiben); bei einem Fehler nach `claimPendingRun` im `catch` von `workflow-resume` selbst entscheiden (vor Schritt-Ausführung zurückbenennen oder direkt als `failed` protokollieren und Claim freigeben).

### F18 — `vaultFeatures` übernimmt Renderer-`features` bei fehlender Datei und fehlenden Schlüsseln
Schwere: mittel
Stelle: `app/src/main/workflows/ipc.ts:464-474`, `ipc.ts:483`, `ipc.ts:591`, `app/src/renderer/stores/vaultSettingsStore.ts:4-10`, `vaultSettingsStore.ts:44-47`
Status: [OFFEN]

`vaultFeatures` (`ipc.ts:464-474`) soll Modul-Freigaben beim Fortsetzen aus `.mindgraph/vault-settings.json` statt vom Renderer beziehen (F14), fällt aber in zwei Normalfällen auf `req.features` des Renderers zurück:
1. **Neue Vaults ohne `.mindgraph/vault-settings.json`:** Laut `vaultSettingsStore.ts:4-10, 44-47` gelten ohne diese Datei alle Module als deaktiviert (`false`). `vaultFeatures` gibt im `catch` (`ipc.ts:473`) aber `fallback` (= `req.features`) zurück — ein kompromittierter Renderer kann so jedes Modul (`{ email: true, edoobox: true }`) aktivieren.
2. **Fehlende Schlüssel in älterer `vault-settings.json`:** Zeile 468 initialisiert `out` mit `{ ...(fallback ?? {}) }` und überschreibt nur in `raw.features` vorhandene Schlüssel. Für jedes dort nicht eingetragene Modul (Standard `false`) gewinnt weiterhin das `true` aus `req.features`. Zudem liest `:466` über `validatePath` statt `assertSafePath`, und `workflow-run` (`:483`) nutzt `vaultFeatures` gar nicht.

Vorschlag: In `vaultFeatures` immer mit leerem Objekt `{}` starten (fehlende Datei oder fehlende Schlüssel bedeuten `false`, nie `fallback` vom Renderer einmischen), über `assertSafePath` lesen und `vaultFeatures` auch in `workflow-run` (`:483`) verwenden.

## Stand Teil B (gebaut 29.11.2026, nicht committet) — Anker für die Prüfung

- Baustein `human.approve` (`app/src/shared/workflow/registry.ts`): Eingänge `text` / `draft`, gleiche
  Ausgänge; nicht terminal.
- Runner (`app/src/main/workflows/runner.ts`): hält am Baustein an (`status: 'waiting'`, `run.waiting`
  mit Text, Port, Frist), gibt die Ausgänge der erledigten Schritte über `onPause` heraus; bei Auslöser
  eine Aufgabe „Freigabe nötig: …“. Fortsetzen über `opts.resume`: erledigte Schritte laufen nicht
  erneut, der Freigabe-Schritt wird durch die Entscheidung ersetzt, Sperren gelten für die restlichen
  Schritte neu.
- Zwischenstand: `app/src/main/workflows/pendingRuns.ts` unter `.mindgraph/workflow-runs/wartend/`
  (Arbeitsinhalte! Rechte 600, echte Ordner, gültige Kennungen; vom Sync ausgenommen über den
  Präfix `workflow-runs`).
- Handler (`app/src/main/workflows/ipc.ts`): `workflow-run` legt beim Anhalten den Zwischenstand ab
  (scheitert das, wird der Lauf als fehlgeschlagen geführt); neu `workflow-pending-list`,
  `workflow-pending-get`, `workflow-resume` (Definition aus `workflows.json`, nicht vom Renderer;
  Prüfsumme muss der beim Anhalten entsprechen; Zwischenstand wird vor dem Fortsetzen gelöscht;
  `resuming`-Sperre gegen Doppelklick), `expireOverdue` (14 Tage, dann „verfallen“ protokolliert).
  Dienste für Start und Fortsetzen aus `buildServices`.
- Protokoll: `approval` mit `pending` / Entscheidung, ohne Text (`app/src/shared/workflow/runRecord.ts`).
- Oberfläche: `ApprovalBox` im Lauf-Panel (Freigeben, Ändern, Ablehnen), wartende Läufe im Verlauf,
  Reiter im Store (`panelTab`); Auslöser zählen `waiting` als ausgelöst (`workflowStore.ts`,
  `workflowTriggerDispatch.ts`).
- Tests: `app/src/main/workflows/approval.test.ts`.

Bekannte Grenzen: Nach dem Fortsetzen fehlen im Protokoll die Eingangs-Prüfsummen der Schritte VOR
der Freigabe (das wartende Protokoll hatte sie, das endgültige ersetzt es). Die Handler sind nicht
durch Tests abgedeckt; der Live-Test in der Dev-App steht noch aus.

Fragen an den Prüfer: Kann ein Lauf an der Freigabe vorbei weiterlaufen, doppelt fortgesetzt werden
oder mit einer anderen Definition / einem anderen Text als dem vorgelegten? Kann der Renderer über
`workflow-resume` etwas erzwingen (fremde Kennung, anderer Vault, geänderte Modelle/Module)? Gelangt
der Zwischenstand irgendwohin außer `wartend/` (Protokoll, Sync, Renderer-Listen)? Verfall,
Wettläufe, Absturz zwischen Löschen des Zwischenstands und Ende des Laufs.

## Claude-Antwort

Runde 1 (29.11.2026). Alle sechs am Code nachgelesen, sie treffen zu. Umsetzung nach Freigabe des
Nutzers; F01 und F02 gehen in eine kurze Nachprüfung. Nicht committet.

- **F01 [ADRESSIERT]** — `app/src/main/workflows/runLog.ts`: `.mindgraph`, `workflow-runs` und jeder
  Monatsordner müssen echte Ordner sein (`realDir`, `lstat`; sonst Fehler, außen wird nichts gelesen,
  geschrieben oder gelöscht); verknüpfte Monatsordner fallen über `Dirent.isDirectory()` weg; angefasst
  werden nur echte Dateien `<gültige Kennung>.json` (`runIdFromFileName`), eine Datei wird nur
  übernommen, wenn ihre `runId` zum Dateinamen passt. Geschriebene Notizen liest der Handler über
  `assertSafePath` (löst Verknüpfungen auf). Tests mit echten Verknüpfungen (Ablage, Monatsordner,
  Datei) und mit fremden Dateien.
- **F02 [ADRESSIERT]**, in der Form, die der Nutzer gewählt hat — Zwischenwerte mit HMAC-SHA-256 über
  einen Geräteschlüssel (`userData/workflow-run-key`, 32 Byte, Modus 600, nie im Vault), unter 100
  Zeichen ohne genaue Länge (`short: true`); geschriebene Notizen behalten eine OFFENE Prüfsumme
  (`written[].sha256`, `result.noteSha256`). Fehlertexte über `sanitizeRecordError` (Ordnerpfade auf den
  Dateinamen gekürzt, einzeilig, 300 Zeichen); `notRecorded` sagt, dass Wortlaut fremder Dienste bleiben
  kann. Ein Ablauf ohne Namen heißt im Lauf „Ablauf ohne Namen“, damit `reviewNoteTitle` keinen
  Arbeitstext in den Dateinamen zieht. Schema jetzt Version 2.
- **F03 [ADRESSIERT]** — Aufräumen liest keine Datei mehr (Beginn aus der Kennung,
  `startedAtFromRunId`); die Liste liest höchstens 400 Dateien (`RUN_LOG_SCAN_MAX`, sonst `more`);
  Schreiben und Aufräumen je Vault nacheinander; Zwischendatei mit Zufallsanteil, `wx`, bei Fehler
  entfernt; eigene `.tmp`-Reste älter als eine Stunde räumt das Aufräumen weg. Test mit sechs
  gleichzeitigen Läufen.
- **F04 [ADRESSIERT]** — leere Monatsordner werden entfernt; „aufbewahrt ab“ kommt aus dem ältesten
  vorhandenen Protokoll, sagt dazu „alle Abläufe dieses Vaults“ und erscheint nur, wenn es Läufe gibt.
  Modell: nur, wenn der Schritt wirklich eines aufgerufen hat (Zähler der Modell-Spur), sonst
  `modelTried`; gesperrte Modelle ebenfalls als `modelTried`. Geschriebene Notizen (`notes.create`,
  `notes.append`, `tasks.writeToNote`, Prüfnotiz) stehen unter `written`, gelesene (`notes.search`) unter
  `sources.notes`. Hintergrundläufe ohne Protokoll setzen `recordWarning` (im Verlauf sichtbar);
  ein von Hand gestarteter Lauf, der nicht beginnt oder den Main nicht erreicht, zeigt „nicht
  protokolliert“ mit Grund. Offen: Die Notiz trägt `workflow-lauf`, auch wenn danach das Schreiben des
  Protokolls scheitert — die Oberfläche meldet das, die Notiz nicht.
- **F05 [ADRESSIERT]** — `limit` nur als endliche Zahl; Verlaufsdetail mit laufender Nummer;
  Dauer erst auf ganze Sekunden gerundet.
- **F06 [ADRESSIERT]** — Sync-Ausnahme auch für den Ordner selbst, Test in
  `app/src/main/sync/fileTracker.test.ts`; Regeldatei `sync.md` ergänzt. Tests für den IPC-Pfad mit
  nachgestelltem Electron bleiben **[OFFEN]** (wie in den Schritten davor).

Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4597 bestanden, 2
Zeitüberschreitungen in `shellExecution.test.ts` (unberührt).

Runde 2 (29.11.2026). F01, F03–F05 tragen laut Prüfer; F07 und F08 am Code nachgelesen, sie treffen zu.
Umgesetzt ohne weitere Rückfrage, weil sie F02 vervollständigen. Keine dritte Runde.

- **F07 [ADRESSIERT]** — `sanitizeRecordError` kürzt Pfade in Anführungszeichen ganz bis zum
  schließenden Zeichen, auch mit Leerzeichen in Benutzernamen und Ordnern; Tests mit den
  Standardordnern der App und einem Windows-Pfad.
- **F08 [ADRESSIERT]** — `loadDeviceKey` teilt das laufende Laden, legt den Schlüssel über eine
  Zwischendatei und `link` an (nie 0 Byte sichtbar), ersetzt eine beschädigte Datei und liest keine
  Verknüpfung. **[OFFEN]**, bewusst: Der Schlüssel liegt unverschlüsselt im Profil (Rechte 600), nicht
  über `safeStorage` — wer eine Sicherung von Profil UND Vault hat, kann kurze Werte durchprobieren.
- Randgrenze aus F01 bleibt: zwischen `lstat` und dem folgenden Zugriff kann ein lokaler Prozess den
  Ordner tauschen (kein `O_NOFOLLOW` auf Ordnern). `readNote` prüft gegen alle bestätigten Vaults,
  nicht nur gegen den des Laufs.


## Status

- 29.11.2026: Entwurf 1, wartet auf Entscheidung des Nutzers.
- 29.11.2026: Entscheidungen N1–N4 wie empfohlen. Teil A gebaut, zur Prüfung.
- 29.11.2026: Teil A nach zwei Prüfrunden (F01–F08) fertig, zum Commit.

Teil B, Runde 1 (29.11.2026). F09–F15 am Code nachgelesen, sie treffen zu; Umsetzung nach Freigabe des
Nutzers. Nicht committet.

- **F09 [ADRESSIERT]** — Mehrere Freigaben: `persistPause` (`ipc.ts`) legt auch nach einer Freigabe
  erneut ab; der Runner führt `approvals` (alle Entscheidungen) und `priorApprovals` beim Fortsetzen;
  das Protokoll speichert `approvals`.
- **F10 [ADRESSIERT]** — Zwischenstand mit `aiLastModel` und `stepModels`; der Runner startet beim
  Fortsetzen mit dieser Modell-Spur (KI-Stempel bleibt), das endgültige Protokoll bekommt die Modelle
  der Schritte vor dem Halt. Eingangs-Prüfsummen dieser Schritte fehlen weiter (bekannte Grenze).
- **F11 [ADRESSIERT]** — Der freigegebene Text liegt auf `text` UND `draft`; beim Anhalten zählt der
  Eingang, der wirklich Text trägt; die Ablaufprüfung verlangt einen verbundenen Eingang.
- **F12 [ADRESSIERT]** — `ApprovalBox` bleibt während des Fortsetzens stehen, Fehler im Store
  (`approvalError`); Hintergrundläufe überschreiben einen offenen wartenden Lauf nicht.
- **F13 [ADRESSIERT]** — Fortsetzen nimmt den Zwischenstand per Umbenennen (`claimPendingRun`, nur ein
  Aufruf gewinnt) und entfernt ihn erst nach dem Protokoll (`releaseClaim`); verwaiste „in Arbeit“-
  Einträge protokolliert `housekeeping` als „unterbrochen“ (fehlgeschlagen, mit Hinweis, dass offen
  ist, was danach geschrieben wurde). Verfall läuft auch bei jedem Lauf, gesperrt über `resuming`;
  alte Zwischendateien in `wartend/` werden entfernt.
- **F14 [ADRESSIERT]** — Aufgabe „Freigabe nötig“ erst nach dem Ablegen (im Main); Modul-Freigaben
  beim Fortsetzen aus `vault-settings.json` (sonst Angabe des Aufrufs); `workflow-pending-get` behauptet
  kein `recorded`; Ablaufprüfung warnt vor Schreib-Bausteinen, die nicht an der Freigabe hängen;
  abgelehnte und verfallene Freigaben zeigen den Freigabe-Schritt als übersprungen; Listenfarben für
  „wartet“ und „abgebrochen“ getrennt. Nicht geändert: Die Reihenfolge paralleler Zweige selbst — nur
  die Warnung.
- **F15 [DISKUSSION]** — Tests für zwei Freigaben, KI-Stempel nach dem Fortsetzen, Port-Kombinationen,
  Ablaufprüfung, Nehmen und verwaiste Einträge ergänzt (`approval.test.ts`). **[OFFEN]**: Handler-Tests
  mit nachgestelltem Electron; Live-Test in der Dev-App folgt nach dieser Runde.

Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4616 bestanden, 2
Zeitüberschreitungen in `shellExecution.test.ts` (unberührt).

Teil B, Runde 2 (29.11.2026). F10 und F11 tragen laut Prüfer; F16–F18 am Code nachgelesen, sie treffen
zu; umgesetzt ohne weitere Rückfrage, weil sie die Korrekturen aus Runde 1 vervollständigen. Keine
dritte Runde.

- **F16 [ADRESSIERT]** — `ApprovalBox` je Freigabe-Baustein neu (`key` mit `waiting.nodeId`);
  `runForNewEmails` leert einen offenen wartenden Lauf nicht mehr.
- **F17 [ADRESSIERT]** — `housekeeping` überschreibt kein schon abgeschlossenes Protokoll und lässt
  einen neueren Halt in Ruhe; ein Fehler nach dem Nehmen, aber vor dem ersten Schritt gibt den Lauf
  zurück (`unclaimPendingRun`), danach bleibt er für das Protokoll „unterbrochen“ liegen.
- **F18 [ADRESSIERT]** — Modul-Freigaben für Start UND Fortsetzen nur aus `vault-settings.json` (über
  `assertSafePath`), fehlende Datei oder Schlüssel = aus; Angaben des Renderers werden nicht mehr
  verwendet.

Live-Test (29.11.2026, Dev-App mit Testprofil, Test-Vault `~/dev/mindgraph-test/vault`, über die
echten Handler, Ablauf „Zeitplan → Freigabe → Notiz anlegen“ ohne Modell):
1. Start → `waiting`, Frist gesetzt, Protokoll geschrieben, ein wartender Eintrag in der Liste.
2. Geändert freigegeben → `success`, Entscheidung „edited“, Notiz enthält genau den geänderten Text und
   `workflow-lauf: <id>`, Protokoll mit `written` + offener Prüfsumme; kein wartender Eintrag mehr.
3. Zweites Fortsetzen desselben Laufs → abgelehnt („wartet nicht mehr“).
4. Ablehnen → `cancelled`, „rejected“, Freigabe-Schritt „übersprungen“.
5. Ablauf nach dem Anhalten geändert → Fortsetzen abgelehnt mit Erklärung, Lauf wartet weiter;
   Ablehnen geht.
6. Keines der drei Protokolle enthält den vorgelegten oder freigegebenen Text.
Testablauf, Notiz und Protokolle danach aus dem Test-Vault entfernt, Testprofil zurückgestellt.
Nicht gesehen: die Oberfläche (Computer Use war nicht verfügbar), ein Auslöser-Lauf mit Aufgabe,
Verfall nach 14 Tagen, Absturz mitten im Fortsetzen (nur in Tests).

Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4617 bestanden, 2
Zeitüberschreitungen in `shellExecution.test.ts` (unberührt).
- 29.11.2026: Teil B nach zwei Prüfrunden (F09–F18) und Live-Test fertig, zum Commit.

