# Gewählte Laufzeit macht alles — Prüfung des Umbaus (12.12.2026)

Bauender: Claude · Prüfer: agy · Abnahme: Nutzer

## Aufgabe

Adversariale Prüfung des uncommitteten Umbaus im Arbeitsbaum (`git diff`, dazu die neuen Dateien
`app/src/main/llm/localRuntime.ts` und `app/src/main/llm/localRuntime.test.ts`). Der Prüfer ändert
**keinen Code**; er schreibt seine Befunde ausschließlich in den Abschnitt „Codex-Findings“ dieser Datei
(nummeriert F01, F02 …, je Befund: Schwere, `datei:zeile`, was passiert, wie nachstellen).

**Was gebaut wurde.** Nutzerentscheidung vom 12.12.2026: Ist ein lokaler OpenAI-kompatibler Server
(llama.cpp, PolyStrata, LM Studio) als Laufzeit gewählt, laufen die KI-Funktionen im Main über dessen
Standardmodell statt über Ollama. Ist Ollama gewählt, bleibt jeder Aufruf wie bisher. Ausnahmen: Einbettungen
und Bild-/Texterkennung bleiben bei Ollama. Das Gehirn darf nur über Ollama oder über ein nachweislich
lokales llama.cpp laufen.

**Zugesagte Eigenschaften — bitte gezielt angreifen:**

1. **Die Laufzeit kommt aus den gespeicherten Einstellungen, nie vom Renderer.** Ein vom Fenster genanntes
   Modell oder `backend` darf auf dem Serverweg keine Wirkung haben.
2. **Kein stilles Ausweichen auf Ollama**, wenn ein Server gewählt ist (nicht erreichbar, kein Modell).
3. **Gehirn-Grenze:** Tagesinhalte gehen nur an Ollama (`localhost:11434`, kein Cloud-Tag) oder an ein
   llama.cpp, das `verifyLlamaCppLocal` besteht. LM Studio, PolyStrata, Cloud: abgewiesen. Gibt es einen
   Weg, auf dem das Gehirn doch an einen ungeprüften Server sendet (Zeitfenster zwischen Prüfung und
   Aufruf, anderes Modell, anderer Port, Einstellungswechsel mitten im Lauf)?
4. **„KI nur auf diesem Rechner“ (`ollama.localOnly`):** Auf dem Serverweg gilt dann für jede Funktion
   die strenge Prüfung. Gibt es eine umgestellte Funktion, die den Schalter jetzt umgeht, wo vorher
   `assertLocalOllamaModel` griff?
5. **Sperre je Modell (`isHardLocked`, `task-extraction`)** greift auf dem Serverweg gegen das Modell,
   das wirklich läuft — nicht gegen die ruhende Ollama-Vorgabe.
6. **Cloud-Wege unverändert:** Wo eine Funktion per eigener Freigabe an einen Cloud-Anbieter geht
   (Mail-Analyse, E-Mail-Assistent, Lernkarten/Quiz, Termin aus Mail), darf der Serverweg weder die
   Freigabeprüfung umgehen noch einen Cloud-Lauf verdrängen oder ersetzen.
7. **Ollama-Weg unverändert:** Bei Ollama als Laufzeit darf sich an Anfrage, Fehlertexten und Messung
   nichts geändert haben (Regression durch die Umbauten in den Handlern?).
8. **Lernkarten aus Notiz-Antworten** (`petrol-conv-flashcards`): vorher für `lm-studio` hart abgewiesen,
   jetzt bei geprüft lokalem llama.cpp erlaubt. Ist die Grenze noch so dicht wie vorher (Codex F04/F14,
   agy F35 in den älteren Dateien)?
9. **Oberfläche stimmt mit dem Main überein:** `effectiveModuleModel` im Fenster gegen
   `serverRuntimeFromSettings` im Main; Texte der Einstellungen behaupten nichts, was der Code nicht tut.

**Ausdrücklich auch gesucht:** Funktionen, die im Text der Einstellungen als „läuft über den Server“
genannt sind, es aber nicht tun — und umgekehrt direkte Ollama-Aufrufe für Chat-Modelle, die übersehen
wurden (`grep -rn "11434\|/api/generate\|/api/chat" app/src/main app/src/plugins`).

**Nicht Teil dieser Runde:** `vault-rag-answer` und `project-rag-answer` sind bewusst nicht umgestellt
(brauchen weiter Ollama als Laufzeit). Befunde dazu nur, wenn der Umbau dort etwas verschlechtert hat.

## Kontext/Anker

Regeln und Stand: `.claude/rules/local-servers.md`, Abschnitt „Gewählte Laufzeit macht alles“;
`CLAUDE.md`, Abschnitt „Brain — lokales Tagesgedächtnis“.

Kern:
- `app/src/main/llm/localRuntime.ts` — `activeServerRoute(need, what)`, `serverComplete`, strenge Prüfung
- `app/src/shared/localServer.ts` — `serverRuntimeFromSettings`, `effectiveModuleModel`, `localServerBaseUrl`
- `app/src/main/llm/localServerProps.ts:45` — `verifyLlamaCppLocal` (unverändert, Grundlage der Grenze)
- `app/src/main/llm/chatClient.ts` — `lmstudioNoThink` (`chat_template_kwargs`), `lmstudioServerName`
- `app/src/main/index.ts` — `configureLocalRuntime(loadUISettings)` (bei `configureLocalOnlyGuard`)

Aufrufstellen (`activeServerRoute`):
- `app/src/main/brain/dailyConsolidation.ts:328` — Gehirn, `verified-local`
- `app/src/main/email/ipc.ts:1542` — Mail-Analyse (Reihenfolge Cloud → Server → Sperre → `assertLocalOllamaModel`)
- `app/src/main/projectStatus/crystallizer.ts:871`, `synonymGenerator.ts:190` — Projekt-Status
- `app/src/main/workflows/ipc.ts:238`, `:253` — Workflow (`serverModelNow`, `resolveModel`, `ollamaGenerate`)
- `app/src/main/index.ts:784` — Plugin-`llmGenerate`
- `app/src/main/index.ts:4611` — `ollama-generate` delegiert an `lmstudioGenerateHandler`
- `app/src/main/index.ts:4781` — Aufgaben-Tags
- `app/src/main/index.ts:5177` — Bewertung ähnlicher Notizen (Reranker)
- `app/src/main/index.ts:5594` — `ollama-chat` (E-Mail-Assistent u. a.) über `streamPetrolWebModel`
- `app/src/main/index.ts:9562`, `:9622` — Lernkarten/Quiz (`quizLlmComplete`, `quiz-generate-questions`)
- `app/src/main/index.ts:10056` — `petrol-conv-flashcards` (`cardNeed`)
- `app/src/main/index.ts:11022` — Termin aus Mail
- `app/src/main/index.ts:11826` — Zettel-Vorschlag

Fenster:
- `app/src/renderer/components/Shared/ActiveModelBadge.tsx`, `DashboardPanel/DashboardView.tsx`,
  `ProjectStatusPanel/ProjectStatusWidget.tsx`, `stores/emailStore.ts`, `App.tsx` (Gehirn automatisch)
- `app/src/renderer/components/Settings/ModelCompatibilitySection.tsx`, `ModelMixRamNote.tsx`,
  `utils/i18n/settingsPages.ts` (`settings.aiTab.localServerRunsAll`, `…BrainNeedsProof`, `moduleOverridesDormant`)
- `app/src/renderer/components/Agent/PetrolChatFlashcards.tsx` (Ablehnung für lokale Server entfernt)

Vom Bauenden geprüft: Typprüfung, 5369 Tests, Build grün. Am laufenden Programm (Testprofil, llama.cpp mit
Qwen 4): Aufgaben-Tags, Zettel, Reranker, Termin aus Mail, Lernkarten, Gehirn, KI-Aktion, E-Mail-Assistent
über llama.cpp, `ollama ps` ohne Chat-Modell; Gehirn bei „LM Studio“ abgewiesen; toter Port → Fehler.
**Nicht gelaufen:** Mail-Analyse, Projekt-Status, Quiz, Workflows, Plugins; echtes LM Studio/PolyStrata; Windows.

Bekannte Schwäche (nicht als Befund nötig): Bei LM Studio/PolyStrata wird das Nachdenken nicht abgestellt;
kurze Ausgabegrenzen (Aufgaben-Tags, 120 Token) können dort Unsinn liefern.

## Codex-Findings

### F01 — `configureLocalRuntime(loadUISettings)` schluckt Lesefehler von `ui-settings.json` und fällt still auf Ollama zurück
Schwere: hoch
Stelle: `app/src/main/index.ts:1249-1268`, `app/src/main/llm/localRuntime.ts:55-58`
Status: [BEHOBEN] _(Runde 2: `configureLocalRuntime(readUISettingsOrThrow)` nutzt nun `readUISettingsStrict()`; `selectedServerRuntime` wirft bei Lesefehler `LocalRuntimeError`, getestet in `localRuntime.test.ts:55-59`.)_
**Was passiert:** `configureLocalOnlyGuard` (`index.ts:1264-1268`) liest `ui-settings.json` über `readUISettingsStrict()` (Codex F27: fehlende Datei = `{}`, Lese- oder JSON-Parsefehler = Ausnahme, Fail-Closed). Direkt darüber wird `configureLocalRuntime(loadUISettings)` (`index.ts:1263`) jedoch an `loadUISettings()` (`index.ts:1249-1256`) gehängt, das jeden Fehler per `catch { return {} }` schluckt. Ist `ui-settings.json` beschädigt oder kurzzeitig gesperrt (z. B. unter Windows beim nicht-atomaren Fallback-Write in `writeUISettingsAtomic`, `index.ts:1239`), liefert `serverRuntimeFromSettings({})` `null`. `activeServerRoute` meldet keinen Fehler, sondern weicht still auf Ollama (`localhost:11434`) mit dem vom Renderer übergebenen Modellnamen aus (Eigenschaften 1 und 2 verletzt). Bei allen umgestellten Funktionen, deren Ollama-Pfad kein `assertLocalOllamaModel` aufruft (`dailyConsolidation.ts:350`, `crystallizer.ts:879`, `synonymGenerator.ts:196`, `workflows/ipc.ts:259`, `index.ts:799`, `index.ts:5201`, `index.ts:9570`, `index.ts:9658`, `index.ts:11861`), greift dabei auch bei aktiviertem `ollama.localOnly` keine Sperre — selbst das Gehirn sendet dann direkt an Ollama (einschließlich `remote_host`-Modellen ohne `-cloud`-Tag).
**Wie nachstellen:** In `ui-settings.json` `ollama.backend: "lm-studio"`, `localServer: "lmstudio"` und `localOnly: true` eintragen, anschließend die Datei syntaktisch beschädigen (z. B. `{` anhängen) oder Leserechte entziehen (`chmod 000`). Danach `brain-consolidate-day` oder `zettel-suggest-meta` mit einem Ollama-Modellnamen auslösen → `activeServerRoute` liefert `null` statt eines Fehlers, und der Aufruf geht an `http://localhost:11434/api/generate`.
Vorschlag: `configureLocalRuntime` denselben strikten Leser übergeben wie `configureLocalOnlyGuard` (`readUISettingsStrict()`), sodass Lese-/Parsefehler als `LocalRuntimeError` abbrechen.

### F02 — `petrol-conv-flashcards` prüft `activeServerRoute` zweimal und überspringt dabei `resolveLocalModel` (TOCTOU-/Fehler-Umgehung der Notiz- und Zeitraum-Grenze)
Schwere: hoch
Stelle: `app/src/main/index.ts:10052-10076`, `app/src/main/index.ts:9561-9589`
Status: [BEHOBEN] _(Runde 2: `cardRoute` wird in `petrol-conv-flashcards` einmal entschieden und als `presetRoute` bis `quizLlmComplete:9589` durchgereicht; alle anderen Aufrufer lassen `presetRoute` `undefined`.)_
**Was passiert:** `petrol-conv-flashcards` löst zuerst `cardRoute = await activeServerRoute(cardNeed, ...)` auf (`:10056`). Ist `cardRoute` gesetzt (geprüftes `llama.cpp`), wird der Zweig `else if (!cardRoute)` (`:10067-10069`) mit `resolveLocalModel(model, { fresh: true })` übersprungen — `model` bleibt der ungeprüfte Parameter `r.model` aus dem Renderer (z. B. `qwen3.5:cloud` oder ein Ollama-`remote_host`-Modell). Anschließend wird `cardRoute` verworfen und nur `(model, ..., cardNeed)` an `generateFlashcards` → `quizLlmComplete` übergeben (`:10076`, `:10105`). Dort ruft `quizLlmComplete` (`:9562`) `activeServerRoute(serverNeed, ...)` ein zweites Mal auf. Liefert der zweite Aufruf `null` — entweder durch einen Einstellungswechsel auf Ollama zwischen `:10056` und `:9562` oder durch einen `loadUISettings`-Fehler (F01) —, schickt `:9570` den Antworttext (einschließlich einer `src.localOnly`-Zeitraum-Zusammenfassung mit Mail-Inhalten, agy F35) direkt an `localhost:11434/api/chat` mit dem ungeprüften Renderer-Modell `model`. `quizLlmComplete` ruft auf dem Ollama-Pfad weder `resolveLocalModel` noch `assertLocalOllamaModel` auf. Zudem verursacht der doppelte Aufruf im Normalfall zwei `/props`+`stat`-Prüfungen und loggt in `:10080` das ruhende Renderer-Modell statt `cardRoute.model`.
**Wie nachstellen:** Laufzeit auf geprüftes `llama.cpp` setzen und `petrol-conv-flashcards` für eine Notiz- oder Zeitraum-Antwort ohne `cloud` und mit `r.model = "deepseek-v3.1:671b-cloud"` aufrufen; zwischen dem ersten `activeServerRoute` (`:10056`) und dem zweiten in `quizLlmComplete` (`:9562`) `ollama.backend` auf `"ollama"` wechseln (oder `ui-settings.json` kurz unlesbar machen) → `:10068` wurde übersprungen, `:9562` liefert `null`, `:9570` sendet die Notiz-/Zeitraum-Antwort an `localhost:11434/api/chat` mit `deepseek-v3.1:671b-cloud`.
Vorschlag: Die Route nur an einer Stelle entscheiden und durchreichen (oder in `quizLlmComplete` bei `serverNeed === 'verified-local'` auf dem Ollama-Pfad zwingend `resolveLocalModel(model, { fresh: true })` ausführen).

### F03 — `responseFormat: 'json'` schickt `response_format: { type: 'json_object' }` an LM Studio → HTTP 400 in vier umgestellten Funktionen
Schwere: hoch
Stelle: `app/src/main/llm/chatClient.ts:87, 699`, `app/src/main/email/ipc.ts:1769`, `app/src/main/index.ts:5199, 11093`, `app/src/main/projectStatus/synonymGenerator.ts:194`
Status: [BEHOBEN] _(Runde 2: `lmstudioJsonMode` in `chatClient.ts:709` und `SERVER_ABILITIES` in `localRuntime.ts:72-76` unterdrücken `response_format` für LM Studio; Cloud- und Ollama-Wege bleiben unverändert.)_
**Was passiert:** `chatViaOpenAiCompatible` (`chatClient.ts:699`) setzt bei `opts.responseFormat === 'json'` pauschal `response_format: { type: 'json_object' }` — auch für `backend === 'lmstudio'` (ursprünglich war die Option laut Kommentar in `:87` nur für Cloud-Anbieter gedacht). Vier umgestellte Funktionen übergeben diese Option jetzt auf dem Serverweg: Mail-Analyse (`email/ipc.ts:1769`), Bewertung ähnlicher Notizen (`index.ts:5199`, obwohl `format: 'json'` auf dem Ollama-Pfad `:5207` ausdrücklich entfernt wurde), Termin aus Mail (`index.ts:11093`) und Projekt-Synonyme (`synonymGenerator.ts:194`). LM Studios OpenAI-kompatibler Endpunkt `/v1/chat/completions` unterstützt `response_format.type = "json_object"` nicht und antwortet mit HTTP 400 (`'response_format.type' must be 'json_schema' or 'text'`). Alle vier Funktionen scheitern daher bei echtem LM Studio durchgängig (Mail-Analyse läuft durch den Retry in `email/ipc.ts:1838` sogar doppelt pro Mail ins Leere; der Reranker fällt in `reranker.ts:64` still auf Score `0` zurück).
**Wie nachstellen:** LM Studio als Laufzeit wählen (Port 1234, beliebiges Chat-Modell geladen) und Termin aus Mail, Mail-Analyse, Reranker oder Projekt-Synonyme auslösen → LM Studio lehnt `POST /v1/chat/completions` mit HTTP 400 wegen `response_format.type: "json_object"` ab.
Vorschlag: `response_format: { type: 'json_object' }` in `chatViaOpenAiCompatible` nur für Cloud-Backends oder nachweislich unterstützende Server (z. B. `llama.cpp`) senden — für LM Studio weglassen, da alle vier Aufrufer ohnehin JSON-Prompts und tolerante Parser haben.

### F04 — `lmstudio-generate`, `lmstudio-chat` und `streamPetrolWebModel` umgehen `activeServerRoute`, gespeicherte Laufzeit und `ollama.localOnly` (und `ollama-generate` verliert `lmstudioNoThink`)
Schwere: hoch
Stelle: `app/src/main/index.ts:4611-4614, 5788-5802, 6569-6572, 7092-7198, 7201-7370`, `app/src/renderer/components/Editor/MarkdownEditor.tsx:2278, 2359`, `app/src/renderer/components/Editor/AIContextMenu.tsx:96`, `app/src/renderer/components/NotesChat/NotesChat.tsx:942`
Status: [BEHOBEN] _(Runde 2: Teil 4 für `llamacpp` in `lmstudioGenerateHandler:7175` umgesetzt; zu PolyStrata/LM Studio dort siehe G02. Teile 1–3 sind unter der Nutzerentscheidung „127.0.0.1 genügt“ kein `localOnly`-Loch mehr, da `getLMStudioUrl` + `redirect: 'error'` greifen; dass die Alt-Direktwege Port/Modell aus dem Fenster nehmen, bleibt wie dokumentiert außerhalb dieses Umbaus.)_
**Was passiert:**
1. `ollama-generate` (`index.ts:4611-4614`) prüft `activeServerRoute` und delegiert an `lmstudioGenerateHandler`. Die echten Renderer-Aufrufer für Editor-KI-Aktionen (`MarkdownEditor.tsx:2278, 2359`, `AIContextMenu.tsx:96`) rufen bei gewähltem lokalen Server jedoch direkt `window.electronAPI.lmstudioGenerate(...)` auf (`index.ts:7198`), das ohne `activeServerRoute`, ohne `isLocalOnlyActive()`/`verifyLlamaCppLocal` und mit `request.model`/`request.port` direkt aus dem Renderer an `http://127.0.0.1:${port}/v1/chat/completions` sendet.
2. Dasselbe gilt für Notes-Chat (`NotesChat.tsx:942`) und Petrol-Chat (`index.ts:6569-6572`), die direkt `lmstudioChatHandler` (`index.ts:7201-7296`) aufrufen, sowie für `streamPetrolWebModel` (`index.ts:5788-5791`), das bei `isLmStudio` weder `activeServerRoute` noch `localOnly`/`verifyLlamaCppLocal` prüft und `params.model`/`params.lmStudioPort` direkt übernimmt.
3. Ist `ollama.localOnly: true` („KI nur auf diesem Rechner“) mit LM Studio, PolyStrata oder einem nicht bestätigten llama.cpp aktiv, blockieren `ollama-generate` und `ollama-chat` zwar, aber Editor-KI-Aktionen, Notizen-Chat und Petrol-Chat laufen ungehindert weiter an den ungeprüften Server (und akzeptieren auch bei gespeicherter Laufzeit `ollama` einen vom Renderer gesendeten lokalen Port/Modellnamen).
4. Selbst über die Delegation `ollama-generate` → `lmstudioGenerateHandler` (`index.ts:4614`) wird `genRoute.chatOptions.lmstudioNoThink` verworfen: `lmstudioGenerateHandler` (`:7144-7155`) sendet nie `chat_template_kwargs: { enable_thinking: false }`, sodass z. B. `summarize` (`max_tokens: 500`, `:7153`) bei Thinking-Modellen unter llama.cpp weiter Token fürs Nachdenken verbraucht.
**Wie nachstellen:** In Einstellungen → KI `backend: 'lm-studio'`, `localServer: 'lmstudio'` (Port 1234) und `ollama.localOnly: true` einschalten. Im Editor Text markieren → KI-Aktion (z. B. „Zusammenfassen“) oder im Notizen-Chat eine Nachricht senden → der Aufruf geht über `lmstudio-generate` bzw. `lmstudio-chat` direkt an `127.0.0.1:1234/v1/chat/completions`, ohne `LocalRuntimeError` oder `verifyLlamaCppLocal`.
Vorschlag: `lmstudioGenerateHandler`, `lmstudioChatHandler` und `streamPetrolWebModel` (auf dem `lmstudio`-Weg) ebenfalls über `activeServerRoute` absichern (gespeicherte Laufzeit/Port/Modell, strenge Prüfung bei `localOnly`, `lmstudioNoThink` bei `llamacpp`).

### F05 — `pluginRegistry.setHardLockGuard` prüft weiter die ruhende Ollama-Modul-Vorgabe statt des Server-Modells
Schwere: hoch
Stelle: `app/src/main/index.ts:1729-1736`, `app/src/main/plugins/registry.ts:447-450`, `app/src/plugins/edoobox/main/index.ts:298-299`
Status: [BEHOBEN] _(Runde 2: `setHardLockGuard` in `index.ts:1730-1740` prüft über `selectedServerRuntime` bei gewähltem Server `server.model` und sperrt bei unlesbaren Einstellungen.)_
**Was passiert:** `buildPluginHostServices().llmGenerate` (`index.ts:784-785`) wurde auf `activeServerRoute` umgestellt, der vorgeschaltete Hard-Lock-Guard der `PluginRegistry` (`index.ts:1729-1736`) jedoch nicht:
`const model = ollama?.moduleModelOverrides?.[moduleId] || ollama?.selectedModel || ''`.
Die Registry ruft diesen Guard vor jeder Plugin-Action mit `def.hardLockModule` auf (`plugins/registry.ts:447-450`). Da Plugins wie `edoobox` (`plugins/edoobox/main/index.ts:298-299`) `host.llm.generate(...)` ohne `opts.module` aufrufen, greift in `llmGenerate` (`index.ts:787`) keine zweite Modul-Prüfung. Folge in beiden Richtungen (Eigenschaft 5 verletzt):
1. **Hard-Lock umgangen:** Lokaler Server läuft mit einem für `moduleId` gesperrten Modell (z. B. `llama3.1:8b` für `dashboard-snapshot`), gleichzeitig ruht in `ollama.moduleModelOverrides[moduleId]` eine grüne Ollama-Vorgabe (`qwen3.8:27b-mlx`) → `setHardLockGuard` prüft die ruhende grüne Vorgabe, gibt frei, und `llmGenerate` führt das gesperrte Server-Modell aus.
2. **Fehlblockade:** Lokaler Server läuft mit einem grünen Modell (`qwen4-35b-a3b`), eine ruhende Ollama-Vorgabe steht auf einem roten Modell → die Plugin-Action wird fälschlich gesperrt.
**Wie nachstellen:** In `ui-settings.json` `ollama.backend: "lm-studio"`, `selectedModel: "llama3.1:8b"` und `moduleModelOverrides: { "dashboard-snapshot": "qwen3.8:27b-mlx" }` setzen und eine Plugin-Action mit `hardLockModule: 'dashboard-snapshot'` aufrufen → Guard prüft `qwen3.8:27b-mlx` statt `llama3.1:8b`.
Vorschlag: In `pluginRegistry.setHardLockGuard` `serverRuntimeFromSettings(ui)` bzw. `effectiveModuleModel` verwenden.

### F06 — Workflows (`workflows/ipc.ts`): `serverModelNow()` verschluckt Fehler und entkoppelt `resolveModel`, Hard-Lock und Protokoll vom ausgeführten Server-Modell
Schwere: mittel
Stelle: `app/src/main/workflows/ipc.ts:234-274`, `app/src/main/workflows/runner.ts:280-283, 593-615`
Status: [BEHOBEN] _(Runde 2: `RunContext.server` über `runServerNow()` bei `workflow-run:558` und `workflow-resume:670` eint `resolveModel`, Sperrprüfung, Protokoll und `ollamaGenerate`; bei `ctx.server.error` scheitert der Schritt an der Server-Meldung statt an ruhenden Ollama-Vorgaben.)_
**Was passiert:** `serverModelNow()` (`workflows/ipc.ts:234-242`) fängt jeden Fehler von `activeServerRoute('any', 'Der Workflow')` ab und liefert `''`. `resolveModel` (`:271-272`) fällt dann auf `(override) || (hint && models.overrides[hint]) || models.selected` (Renderer-/Knoten-Ollama-Namen) zurück. `runner.ts:593-615` führt Hard-Lock (`isHardLocked`) und Cloud-Guard (`isCloudModel`) nur gegen `resolveModel` aus; `ollamaGenerate` (`workflows/ipc.ts:250-256`) fragt dagegen `activeServerRoute` frisch neu ab, ignoriert das übergebene `model` und prüft `isModelHardLocked` nicht erneut. Daraus entstehen zwei Fehler:
1. **Irreführender Abbruch wegen ruhendem Ollama-Modell:** Ist ein lokaler Server gewählt, aber nicht prüfbar (`localOnly: true` mit LM Studio, oder Server ohne Modell), gibt `serverModelNow()` `''` zurück. Steht im Knoten oder in den ruhenden Ollama-Einstellungen noch ein `:cloud`- oder hard-locked Ollama-Modell, scheitert der Schritt schon in `runner.ts:597/609` mit einem Ollama-Cloud-/Hard-Lock-Fehler statt der Server-Meldung aus `activeServerRoute`.
2. **Hard-Lock-Umgehung und falsches Laufprotokoll bei Zustandswechsel im Lauf:** Scheiterte `serverModelNow()` beim Start (z. B. `llama-server` lädt noch unter `localOnly: true` oder `selectedModel` wird während eines mehrstufigen Laufs auf ein gesperrtes Modell umgestellt), prüft `runner.ts:597` das grüne Ollama-/Alt-Modell, `ollamaGenerate` (`:253`) führt dann aber das aktuelle Server-Modell ohne Hard-Lock-Prüfung aus, und `noteAiModel` (`runner.ts:283, 344, ...`) schreibt das falsche Modell ins Laufprotokoll und in die Frontmatter-Provenienz erzeugter Notizen.
**Wie nachstellen:** `ollama.backend: "lm-studio"`, `localServer: "lmstudio"`, `localOnly: true`, `selectedModel: "qwen4-35b-a3b"` konfigurieren; in einem Workflow mit KI-Schritt `node.config.model = "qwen3.5:cloud"` (oder ein gesperrtes Ollama-Override) belassen und starten → bricht wegen `qwen3.5:cloud` statt wegen LM Studio + `localOnly` ab. Für Fall 2 während eines zweistufigen Laufs vor dem KI-Schritt `selectedModel` in `ui-settings.json` auf ein hard-locked Modell ändern.
Vorschlag: Das Server-Modell für `resolveModel` direkt aus `serverRuntimeFromSettings` lesen (ohne `verifyLlamaCppLocal` zu verschlucken), in `ollamaGenerate` das tatsächlich aufgelöste `route.model` zusätzlich gegen `isHardLocked` prüfen und das tatsächlich genutzte Modell zurückmelden.

### F07 — Übersehene Ollama-Chat-Aufrufe: Telegram (`/briefing`, `/ask`, `/agent`, Morning-Briefing) nutzt `activeServerRoute` nicht
Schwere: mittel
Stelle: `app/src/main/telegram/commands.ts:296-306, 350-353`, `app/src/main/telegram/briefing.ts:163-173`, `app/src/main/telegram/scheduler.ts:264`
Status: [BEHOBEN] _(Runde 2: Telegram bleibt eingefroren bei Ollama und ist nun in `settingsPages.ts:13, 445` ausdrücklich als Ausnahme genannt.)_
**Was passiert:** Alle drei KI-Funktionen des Telegram-Bots rufen `chat(...)` bzw. `runAgent(...)` (`chatWithTools`) ohne `backend` und ohne `activeServerRoute` auf (`{ ollamaModel: deps.ollamaModel(), ... }`). In `chatClient.ts:744` und `:1349` fällt das immer hart auf Ollama (`localhost:11434`) — mit `telegramConfig.ollamaModel` oder `pickDefaultOllamaModel` (`chatClient.ts:397-423`). Ist llama.cpp/PolyStrata/LM Studio als Laufzeit gewählt, ignoriert Telegram diese Wahl: läuft Ollama nicht, schlagen `/briefing`, `/ask`, `/agent` und das geplante Morning-Briefing mit „Ollama ist nicht erreichbar (localhost:11434)“ fehl; läuft Ollama im Hintergrund, lädt Telegram ein zweites Chat-Modell in den RAM. Das widerspricht zudem dem Einstellungstext `settings.aiTab.localServerRunsAll` („Ollama wird nur noch für Einbettungen … und die Bild- und Texterkennung gebraucht“).
**Wie nachstellen:** Laufzeit auf `llama.cpp` setzen, Ollama stoppen (oder `ollama ps` beobachten) und über Telegram `/briefing`, `/ask Test` oder `/agent ...` senden → Aufruf geht an `localhost:11434` statt an den gewählten lokalen Server.
Vorschlag: `commands.ts` und `briefing.ts` über `activeServerRoute('any', 'Der Telegram-Assistent')` an den gewählten Server anbinden (bzw. Telegram ausdrücklich als Ausnahme dokumentieren, falls bewusst nicht umgestellt).

### F08 — Zeitfenster zwischen Prüfung und Senden in `email-analyze` (Batch-Schleife) und beim `chatFetch`-Retry (`beforeEachSend` ungenutzt, `isLmStudioReachable` ohne `redirect: 'error'`)
Schwere: mittel
Stelle: `app/src/main/email/ipc.ts:1542, 1765-1780`, `app/src/main/llm/localRuntime.ts:87-95`, `app/src/main/llm/chatClient.ts:330-352, 382-389, 737`
Status: [BEHOBEN] _(Runde 2: `isLmStudioReachable` nutzt `redirect: 'error'` in `chatClient.ts:390`; Teile 1–2 entfallen unter der Nutzerentscheidung ohne `verifyLlamaCppLocal`.)_
**Was passiert:**
1. In `email-analyze` (`email/ipc.ts:1542`) wird `activeServerRoute('any', 'Die Mail-Analyse')` genau einmal vor der Schleife über alle zu analysierenden Mails aufgerufen. Ein Batch über viele Mails läuft mehrere Minuten (bis 5 Min. je Mail plus `LOW_POWER_COOLDOWN_MS`). Schaltet der Nutzer mitten im Lauf „KI nur auf diesem Rechner“ (`ollama.localOnly`) ein (bei gewähltem LM Studio/PolyStrata) oder wechselt Laufzeit/Modell, laufen alle übrigen Mails weiter über das alte `serverRoute`-Objekt an den ungeprüften Server.
2. Für strenge Routen (`need === 'verified-local'` wie Gehirn und `petrol-conv-flashcards` oder bei `localOnly: true`) verdrahtet `localRuntime.ts` den bereits vorhandenen `beforeEachSend`-Hook von `chatFetch` (`chatClient.ts:331`, Codex F16) nicht. Bricht die Verbindung beim Senden mit einem transienten Socket-Fehler ab (`ECONNRESET` — genau das Muster bei Server-Neustart/Port-Wechsel), wartet `chatFetch` (`:347`) 1,5 s und wiederholt `POST /v1/chat/completions`, ohne `verifyLlamaCppLocal` erneut auszuführen.
3. Zusätzlich ruft `chat()` (`chatClient.ts:737`) vor jedem Server-Request `isLmStudioReachable(url)` (`:384`) ohne `redirect: 'error'` auf (im Gegensatz zu `verifyLlamaCppLocal` und `chatFetch`, agy F01).
**Wie nachstellen:** (1) `email-analyze` mit LM Studio für mehrere Mails starten; nach Mail 1 in den Einstellungen `ollama.localOnly` einschalten → Mail 2 ff. werden weiter an LM Studio gesendet. (2) Bei `serverComplete` mit `need: 'verified-local'` im ersten `net.fetch` `ECONNRESET` auslösen → Retry erfolgt nach 1,5 s ohne erneuten `verifyLlamaCppLocal`-Aufruf.
Vorschlag: In `email-analyze` `activeServerRoute` (oder zumindest `isLocalOnlyActive`/Einstellungsstand) je Mail prüfen; in `localRuntime.ts` bei `strict === true` einen `beforeEachSend`-Callback setzen, der vor einem Retry erneut `verifyLlamaCppLocal` prüft; in `isLmStudioReachable` `redirect: 'error'` setzen.

### F09 — Oberfläche widerspricht dem Main in `ModelCompatibilitySection` (`ModuleRow`), `EmailSettingsTab`, weiteren Renderer-Stellen und im Einstellungstext
Schwere: mittel
Stelle: `app/src/renderer/components/Settings/ModelCompatibilitySection.tsx:70, 495-514`, `app/src/renderer/components/Settings/EmailSettingsTab.tsx:217-265`, `app/src/renderer/components/OverduePanel/OverduePanel.tsx:433-434`, `app/src/renderer/transport/TransportCapture.tsx:346-348`, `app/src/renderer/components/InboxPanel/InboxPanel.tsx:386-387`, `app/src/renderer/utils/i18n/settingsPages.ts:13-14`
Status: [BEHOBEN] _(Runde 2: `ModuleRow` wertet bei `dormant` `activeModel` aus und sperrt die Auswahl, `EmailSettingsTab` zeigt den Hinweis auf das ruhende Analyse-Modell, `OverduePanel`/`TransportCapture`/`InboxPanel` nutzen `effectiveModuleModel`, `settingsPages.ts` ergänzt Bilderzeugung und Telegram.)_
**Was passiert:**
1. **`ModelCompatibilitySection.tsx`:** Oben (`:495-499`) zeigt das `<Note>` an, dass alle Modul-Vorgaben ruhen und jede Funktion über das Server-Standardmodell läuft. Direkt darunter rechnet `ModuleRow` (`:70`) aber weiter `const effectiveModel = (tabOverride?.model) || override || activeModel` statt `effectiveModuleModel(...)`. Bei gewähltem lokalen Server zeigen die Modulzeilen daher weiterhin Verdict, roten Hard-Lock-Rahmen/Banner, `ModelRamWarning`, `DetailDrawer` und den gelben „Tab-Override aktiv“-Hinweis für die **ruhenden** Ollama-Vorgaben bzw. `email.analysisModel`. Außerdem filtert `:506` (`viaLocalServer && ollamaModels && moduleId !== 'note-agent' ? ollamaModels : availableModels`) noch nach der alten Vor-Umbau-Regel.
2. **`EmailSettingsTab.tsx:217-265`:** Bei gewähltem lokalen Server zeigt „Analyse-Modell“ weiter ein gewähltes lokales Ollama-Modell samt Kompatibilitäts-Chip und `ModelRamWarning` ohne Hinweis, dass eine lokale Auswahl hier ruht (nur Cloud-Sentinels greifen noch).
3. **`OverduePanel.tsx:433-434`, `TransportCapture.tsx:346-348`, `InboxPanel.tsx:386-387`:** Alle drei verwenden noch die alte Kette statt `effectiveModuleModel`. Ist ein lokaler Server ohne Standardmodell gewählt (`selectedModel: ''`), existiert aber eine ruhende Ollama-Vorgabe, halten sie ein Modell für konfiguriert; bei leerem Servermodell ohne Vorgabe meldet `TransportCapture.tsx:348` weiterhin „Kein Ollama-Modell konfiguriert.“.
4. **`settingsPages.ts:13-14` (`localServerRunsAll` / `localServerBrainNeedsProof`):** Der Text nennt Ollama nur für Einbettungen, Bild-/Texterkennung sowie Fragen an Notizen/Projekt — unerwähnt bleiben Bilderzeugung (`ollama-generate-image`, `index.ts:6910`), Telegram (F07) sowie dass bei LM Studio/PolyStrata neben dem Gehirn auch Lernkarten aus Notiz-Antworten (`petrol-conv-flashcards`, `index.ts:10052`) abgewiesen werden.
**Wie nachstellen:** Laufzeit auf `llama.cpp` mit `qwen4-35b-a3b` stellen, eine alte `moduleModelOverrides.brain` (z. B. `llama3.1:8b`) oder ein lokales `email.analysisModel` gesetzt lassen und Einstellungen → KI → „Modell-Kompatibilität pro Modul anzeigen“ bzw. Einstellungen → E-Mail öffnen → der Text sagt, Vorgaben ruhen, die Zeilen und Chips bewerten aber weiter die ruhenden Ollama-Modelle.
Vorschlag: `ModuleRow` mit `effectiveModuleModel` (bzw. `viaLocalServer`) versorgen und ruhende Zeilen klar kennzeichnen; `EmailSettingsTab`, `OverduePanel`, `TransportCapture` und `InboxPanel` auf `effectiveModuleModel` bzw. klaren Hinweis bei lokalem Server angleichen; Einstellungstext um die fehlenden Ausnahmen ergänzen.

### F10 — Serverweg-Reste bei Telemetrie-Modul, Fehlertexten, Bild-Vorprüfung und Renderer-`model`-Pflicht
Schwere: niedrig
Stelle: `app/src/main/index.ts:4883, 4997, 5048, 5499-5517, 5594-5611, 5802, 5848, 7162`, `app/src/main/llm/chatClient.ts:573-587, 621`
Status: [BEHOBEN] _(Runde 2: E-Mail-Assistent zählt als `mail-summary`, leeres Fenster-Modell blockiert nur noch bei Ollama, `chatRoute` läuft in `ollama-chat` vor `prepareChatImageRequest`, und die Fehlertexte nennen den Servernamen.)_
**Was passiert:**
1. **Falsches Telemetrie-Modul im E-Mail-Assistenten:** `ollama-chat` (`index.ts:5603`) ruft auf dem Serverweg `streamPetrolWebModel` auf; dort wird (`:5848`) hart `module: 'chat'` protokolliert statt `chatMode === 'email' ? 'mail-summary' : 'chat'` (anders als auf dem Cloud-Weg `:5578` und Ollama-Weg `:5683`).
2. **Renderer-`model`-Pflicht vor `activeServerRoute`:** `brain-consolidate-day` (`index.ts:4883`), `project-status-crystallize` (`:4997`) und `project-status-generate-synonyms` (`:5048`) brechen bei leerem Renderer-`model` ab („Modell fehlt — bitte in den Einstellungen ein Ollama-Modell wählen“), bevor `activeServerRoute` die gespeicherten Einstellungen liest (kleine Verletzung von Eigenschaft 1).
3. **Bild-Vorprüfung fragt Ollama vor `activeServerRoute`:** In `ollama-chat` läuft `prepareChatImageRequest` (`:5499-5517`) mit `ollamaModel: model` ohne `lmstudio: true` **vor** `activeServerRoute` (`:5594`). Bei einer Bild-Anfrage mit gewähltem lokalen Server wird zuerst Ollama (`/api/show`) gefragt, bevor `:5596` Bilder für den lokalen Server ablehnt.
4. **Hardcodiertes „LM Studio“ in Fehlertexten:** `friendlyLmStudioError` (`chatClient.ts:573-587`, aufgerufen aus `lmStudioTarget:621`), `streamPetrolWebModel` (`index.ts:5802`) und `lmstudioGenerateHandler` (`index.ts:7162`) nennen bei HTTP-Fehlern (404/500) weiterhin fest „LM Studio“ (inkl. „In LM Studio unter Developer laden“), obwohl `lmstudioServerName` in `chatClient.ts:738` bereits eingeführt wurde.
**Wie nachstellen:** (1) E-Mail-Assistent über `llama.cpp` nutzen und in der Leistungsmessung prüfen → Lauf landet unter `chat` statt `mail-summary`. (2) `project-status-crystallize` per IPC mit `model: ""` aufrufen, während `llama.cpp` + Modell in `ui-settings.json` gesetzt sind → bricht mit „Ollama-Modell wählen“ ab. (4) Bei `llama.cpp` HTTP 404 provozieren → Fehlertext nennt „LM Studio“.
Vorschlag: `telemetryModule` und Servername an `streamPetrolWebModel`, `lmstudioGenerateHandler` und `lmStudioTarget` durchreichen; die leere `model`-Vorabprüfung in die Ollama-Zweige hinter `activeServerRoute` schieben; `activeServerRoute` in `ollama-chat` vor `prepareChatImageRequest` prüfen (sofern `!cloud?.model`).

### G01 — `serverComplete` entfernt `<think>...</think>`-Blöcke nicht: Mit `lmstudioExtraTokens` (2000) und `lmstudioNoThink: false` landen Denkblöcke in Notizen und verfälschen Parser
Schwere: mittel
Stelle: `app/src/main/llm/localRuntime.ts:72-76, 117-126`, `app/src/main/brain/dailyConsolidation.ts:347`, `app/src/main/projectStatus/crystallizer.ts:875`, `app/src/main/projectStatus/synonymGenerator.ts:193-197`, `app/src/main/workflows/ipc.ts:258`, `app/src/main/index.ts:794, 4812-4846, 5220-5259, 11882-11906`
Status: [OFFEN]
**Was passiert:** Mit Runde 2 tragen LM Studio (`lmstudioNoThink: false`, `lmstudioExtraTokens: 2000`) und PolyStrata (`lmstudioNoThink: true`, `lmstudioExtraTokens: 2000`) alle umgestellten Funktionen, und die Token-Reserve ist genau dafür da, dass Reasoning-Modelle vor der eigentlichen Antwort nachdenken können. `quizLlmComplete` (`index.ts:9593`), `quiz-generate-questions` (`index.ts:9719`) und `parseLooseJsonObject` (`shared/looseJson.ts:63`, für Mail-Analyse und Termin aus Mail) entfernen `<think>...</think>`. `serverComplete` (`localRuntime.ts:122-125`) gibt `res.text` dagegen unverändert zurück. Gibt ein Thinking-Modell auf LM Studio (oder ein Modell auf PolyStrata/llama.cpp, das `enable_thinking: false` ignoriert) `<think>...</think>` im `content` aus, schlägt das bei allen übrigen Aufrufern durch:
- Gehirn (`dailyConsolidation.ts:347`), Projekt-Status (`crystallizer.ts:875`), Workflows (`workflows/ipc.ts:258`) und Plugin-`llmGenerate` (`index.ts:794`) schreiben den kompletten `<think>...</think>`-Block ungefiltert in Markdown-Notizen bzw. Mail-Entwürfe (`stripCodeFences` erkennt Fences hinter `</think>` nicht).
- `ollama-rerank-pair` (`index.ts:5238-5258`): `JSON.parse(content)` scheitert an `<think>...`, und der Regex-Fallback (`/\b([01]\.\d+|0|1)\b/`) greift die erste `0` oder `1` im Denkblock statt des JSON-Scores dahinter.
- `tasks-suggest-tags` (`index.ts:4836`), `zettel-suggest-meta` (`index.ts:11886-11903`) und `synonymGenerator.ts` (`:117-126`) matchen `[...]` / `{...}` bzw. den Emoji-Fallback aus dem Denkblock statt aus der Antwort dahinter.
**Wie nachstellen:** In `localRuntime.test.ts` (oder gegen LM Studio mit einem Reasoning-Modell, das `<think>...</think>` im `content` liefert) `chat` mit `{ text: '<think>Relevanz ist nicht 1, eher 0.15</think>\n{"relevance": 0.15}', backend: 'lmstudio' }` antworten lassen → `serverComplete` liefert den `<think>`-Block unverändert zurück; `ollama-rerank-pair` wertet im Fallback Score `1` statt `0.15`, `dailyConsolidation` schreibt `<think>...</think>` in die Tagesnotiz.
Vorschlag: In `serverComplete` (`localRuntime.ts:123`) das vorhandene `stripStrayThink` (`app/src/shared/webChat.ts:636`) vor dem Leere-Check anwenden (dann wirft eine reine `<think>`-Antwort zudem sauber als „leere Antwort“).

### G02 — `lmstudioGenerateHandler` übernimmt `SERVER_ABILITIES` (`polystrata` `noThink` und `extraTokens`) nicht
Schwere: niedrig
Stelle: `app/src/main/index.ts:4617-4621, 7114, 7172-7176`
Status: [OFFEN]
**Was passiert:** `localRuntime.ts:72-76` gibt PolyStrata `noThink: true` + `extraTokens: 2000` und LM Studio `extraTokens: 2000` mit, weil denkende Modelle (z. B. Inkling 2 Mini mit ~540 Denk-Token) knappe Ausgabegrenzen sonst aufbrauchen. `ollama-generate` (`index.ts:4617-4621`) delegiert aber an `lmstudioGenerateHandler`, und dort wird (`:7175`) `chat_template_kwargs: { enable_thinking: false }` nur für `actionServer?.kind === 'llamacpp'` gesetzt und keine Token-Reserve auf `max_tokens` aufgeschlagen. Bei `action: 'summarize'` (`max_tokens: 500`, `:7174`) über PolyStrata oder LM Studio ist das Limit kleiner als die Denkphase, und bei leerem `message.content` liefert `lmstudioGenerateHandler:7188` ohne Fehler `success: true, result: ''`.
**Wie nachstellen:** Laufzeit auf PolyStrata oder LM Studio mit einem Thinking-Modell setzen und `ollama-generate` (oder Editor-KI-Aktion) mit `action: 'summarize'` ausführen → `POST /v1/chat/completions` geht ohne `chat_template_kwargs` und mit `max_tokens: 500` hinaus.
Vorschlag: `lmstudioGenerateHandler` auf die zentralen Server-Fähigkeiten aus `localRuntime.ts` umstellen (oder `genRoute.chatOptions` übernehmen).

**Runde-2-Kurzbilanz (agy):** F01–F10 sind unter den neuen Nutzerentscheidungen alle geschlossen. Keine umgestellte Funktion weicht mehr still auf Ollama aus oder sendet an eine andere Adresse als `127.0.0.1` (alle lokalen Aufrufe mit `redirect: 'error'`); `presetRoute` (alle 4 Aufrufer), `RunContext.server` (Start und Fortsetzung) sowie `lmstudioExtraTokens`/`lmstudioJsonMode` (Cloud- und Ollama-Wege unverändert) sind sauber verdrahtet. Offen bleiben nur die beiden neuen Befunde G01 (mittel) und G02 (niedrig).

## Claude-Antwort

**Runde 1 (12.12.2026).** Nach den Befunden hat der Nutzer zwei Dinge neu entschieden, die den Bauplan ändern:

- **PolyStrata und LM Studio müssen alles tragen, auch das Gehirn** (drei Medienzentren steigen mit PolyStrata unter Windows ein). Die Stufe `verified-local` ist zurückgenommen: `activeServerRoute(what)` hat keinen `need`-Parameter mehr und ruft `verifyLlamaCppLocal` nicht.
- **„KI nur auf diesem Rechner“: 127.0.0.1 genügt**, wie es Chat und Agent schon handhaben.

„Lokal“ heißt auf diesem Weg jetzt: Adresse fest `http://127.0.0.1:<Port>` aus den gespeicherten Einstellungen, Weiterleitung ist ein Fehler. Kein weitergehender Nachweis. Eigenschaften 3, 4 und 8 aus der Aufgabe gelten in dieser neuen Form.

| Befund | Entscheidung | Was geändert wurde |
|---|---|---|
| F01 | umgesetzt | `configureLocalRuntime` bekommt den strengen Leser (`readUISettingsOrThrow`, derselbe wie der Guard). Lesefehler → `LocalRuntimeError`, nichts wird gesendet. Test ergänzt. |
| F02 | umgesetzt | Route wird in `petrol-conv-flashcards` einmal entschieden und als `presetRoute` durch `generateFlashcards` → `quizLlmComplete` gereicht; `null` = Ollama mit dem vorher über `resolveLocalModel` geprüften Modell. Protokollzeile nennt das Servermodell. |
| F03 | umgesetzt | Neue Option `lmstudioJsonMode`; `response_format` geht nur an Server, die es annehmen (`SERVER_ABILITIES`): llama.cpp (gemessen), PolyStrata (aus dessen Quelltext, `/health` meldet `json_object`), LM Studio nicht. Nicht an einem echten LM Studio nachgestellt. |
| F04 | Teil 4 umgesetzt, Teile 1–3 bleiben | KI-Aktionen stellen bei llama.cpp das Nachdenken ab. Die Direktwege (`lmstudio-generate`, `lmstudio-chat`, Petrol-Websuche) waren schon vor dem Umbau so; mit der neuen Entscheidung zu „nur lokal“ (127.0.0.1 genügt) entfällt der Kern des Einwands. Offen bleibt: sie nehmen Port und Modell aus dem Fenster. Nicht Teil dieses Umbaus. |
| F05 | umgesetzt | `setHardLockGuard` prüft bei gewähltem Server dessen Modell (`selectedServerRuntime`); unlesbare Einstellungen sperren. |
| F06 | umgesetzt | `RunContext.server` (`runServerNow`) entscheidet die Laufzeit einmal je Lauf bzw. Fortsetzung; `resolveModel`, Sperre, Protokoll und `ollamaGenerate` nutzen dasselbe Ergebnis. Server gewählt, aber nicht nutzbar → Schritt scheitert mit der Server-Meldung, nicht an einer ruhenden Vorgabe. |
| F07 | nur Text | Telegram ist eingefroren und bleibt bei Ollama; der Einstellungstext nennt es jetzt als Ausnahme. |
| F08 | Teil 3 umgesetzt, Teile 1–2 entfallen | `isLmStudioReachable` mit `redirect: 'error'`. Die erneute Prüfung je Mail bzw. vor einer Wiederholung gibt es nicht mehr, weil auf diesem Weg nichts mehr geprüft wird, das sich im Lauf ändern könnte (Adresse fest 127.0.0.1). |
| F09 | umgesetzt | Modulzeilen bewerten bei gewähltem Server dessen Modell, Auswahl gesperrt, Tab-Hinweis aus (`dormant`). Einstellungen → E-Mail nennt das ruhende Analyse-Modell. `OverduePanel`, `TransportCapture`, `InboxPanel` rechnen mit `effectiveModuleModel`. Einstellungstext nennt Bilderzeugung und Telegram; der Satz zum Gehirn-Nachweis ist entfallen. |
| F10 | umgesetzt | E-Mail-Assistent zählt als `mail-summary`; Modellpflicht aus dem Fenster nur noch bei Ollama; Laufzeit wird in `ollama-chat` vor der Bildprüfung entschieden; Fehlertexte nennen den Servernamen (`friendlyLmStudioError`, `streamPetrolWebModel`, `lmstudioGenerateHandler`). |

**Zusätzlich, nicht aus den Befunden:** Token-Reserve (2000) auf jede Ausgabegrenze bei PolyStrata und LM Studio (`lmstudioExtraTokens`), weil das Abstellen des Nachdenkens dort nicht gemessen ist; PolyStrata bekommt den Abschalter trotzdem mit (aus dessen Quelltext gelesen, Stand `POLYSTRATA_TAG`).

**Geprüft:** Typprüfung, 5368 Tests, Build. **Nicht geprüft:** am laufenden Programm nach diesen Änderungen; echtes PolyStrata, echtes LM Studio, Windows.

**Runde 2 (12.12.2026), vom Nutzer freigegeben („deine Empfehlung“):**

| Befund | Entscheidung | Was geändert wurde |
|---|---|---|
| G01 | umgesetzt | `serverComplete` läuft durch `stripStrayThink` (`shared/webChat.ts`); eine Antwort nur aus Denktext gilt als leer und wirft. Test ergänzt (Fall aus dem Befund). |
| G02 | teilweise | `lmstudioGenerateHandler`: Token-Reserve für PolyStrata und LM Studio auf `max_tokens`, Denktext wird entfernt, ein leeres Ergebnis ist jetzt ein Fehler statt `success: true, result: ''`. Den Abschalter bekommt dort weiter nur llama.cpp — für PolyStrata erst nach einer Messung unter Windows (der Weg läuft dort heute). |

Geprüft: Typprüfung, Tests, Build. Nicht am laufenden Programm.

## Status

⏸ Runde 2 bearbeitet. Wartet auf die Abnahme durch den Nutzer; nicht committet.
