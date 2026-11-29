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
