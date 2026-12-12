# Bedientest 12.12.2026: offene Änderungen prüfen, Bedienprobleme beheben

Prüfer in dieser Aufgabe: **agy**. Der Abschnitt heißt aus Protokollgründen weiter „Codex-Findings“.

## Aufgabe

Zwei Teile. Beide adversarial prüfen: nicht bestätigen, sondern Löcher suchen. **Kein Code-Edit,
kein Commit, kein Push.** Befunde nur in diese Datei, Abschnitt „Codex-Findings“.

### Teil A — uncommittete Änderungen im Arbeitsbaum prüfen

Stand: `91d45b99` (1.4.28) plus uncommittete Änderungen (`git diff`).

1. **llama.cpp-Weg gilt als „lokal“, wenn er nachgewiesen ist.** Bisher galt der `lmstudio`-Weg
   nie als lokal (Regel aus einer früheren Prüfung, Kopf von `shared/agentRoute.ts`). Neu: lokal,
   wenn Loopback-Adresse, `/props` in llama.cpp-Form ohne Weiterleitung und die genannte GGUF-Datei
   als Datei ab 50 MB auf der Platte liegt. Das ändert eine Datenschutz-Aussage der App — hier am
   schärfsten prüfen: Kann etwas als lokal eingestuft werden, das nicht lokal rechnet? Wird die
   Adresse geprüft, an die der Aufruf wirklich geht? Schaltet `kind: 'local'` mit
   `provider: 'lmstudio'` irgendwo etwas frei, das nur für Ollama gedacht war (Bilder, Vault-Wege,
   Mail-Notizen)? Zeitfenster zwischen Prüfung und Aufruf?
2. **Geschwindigkeitsmessung für llama.cpp** aus dem Feld `timings` (Körper und letzter Chunk).
   Stimmen die Zahlen, auch bei Zwischenspeicher-Treffern, Abbruch, Fehlerantwort, mehreren
   Chunks einer KI-Aktion? Doppelte Einträge? Folgen für Kosten- und Zeitbilanz
   (`summarizeRunCalls`, Messgeschichte), weil jetzt Läufe mit Backend `lmstudio` in der Ablage
   stehen?
3. **Meldung nach der Ein-Klick-Einrichtung**, wenn ein Cloud-Anbieter Standardweg ist.
4. **Ergebnisbereich im Agent-Tab**: Höhenbegrenzung aufgehoben, Ergebniskarte rückt ins Bild.
   Nebenwirkungen in der Macher-Leiste des Editors (dieselbe Komponente)?
5. **Embedding-Auswahl**: `bge-m3` gegen `bge-m3:latest`.
6. **Skill „Cheat-Sheet“**: Abstand unter Kacheln, Platzhalter nur in der Fußzeile; dazu die schon
   veröffentlichte Ergänzung vergessener fester Blöcke (`addMissingSkillBlocks`).

### Teil B — Bedienprobleme aus dem Test, noch nicht behoben

Ein Bedientest aus Sicht eines Mitarbeiters ohne Technikhintergrund (Test-Instanz, Testprofil,
1440 × 900) ergab die folgende Liste. Für jeden Punkt: Stelle im Code suchen, sagen, ob der Befund
stimmt, und einen **kleinen, konkreten** Behebungsvorschlag machen (Datei, was genau). Punkte, die
du für falsch oder für einen größeren Umbau hältst, ausdrücklich so kennzeichnen. Weitere
Bedienhürden, die dir im Code auffallen, als eigene Befunde anhängen.

- B1 **Suche in den Einstellungen** findet Alltagsbegriffe nicht: „Websuche“, „Internet“,
  „Kontextfenster“, „Datenschutz“, „Hausdesign“, „Logo“, „Passwort“, „Drucken“, „Kalender“,
  „Backup“, „Update“, „Speicher“; „Kontext“ führt nur zu den Backlinks.
- B2 **„KI & Modelle“ ist eine Seite von rund 8500 px** (Modelle, Vault-Index, Chat-Verlauf,
  Cloud-Anbieter, Kontextfenster, Speicherbild, Webrecherche, Shell-Schutz, Rechner-Steuerung).
- B3 **Der erste Auftrag startet nicht**, weil kein Zielordner gewählt ist; Hinweis klein, keine
  Voreinstellung.
- B4 **Fachsprache** in der Oberfläche: „Vault“, „Embedding (Projekt-RAG)“, „GGUF“, „E-Mails sind
  untrusted Input“, „Staging“ (kommt auch im Abschlusstext des Modells), Werkzeugnamen
  (`vault_search`, `list_target_folder`, `write_note`), „Runde 3 von 20“,
  „Kontext: 9.434 / 32.768 Token“.
- B5 **Skills und Hausdesign versteckt**: Die Beispiele im Auftragsfeld nennen sechs Aufgaben, aber
  keinen der mitgelieferten Skills (Cheat-Sheet, Präsentation, Elternbrief …); Hausdesign steht
  unter „Skills“.
- B6 **Statuskarte oben in „KI & Modelle“** bricht auf sechs kurze Zeilen um (vier Laufzeit-Knöpfe
  nehmen den Platz).
- B7 **Modell-Chips**: Emojis (Vorgabe des Nutzers: keine Emojis in der Oberfläche) und ein
  verstümmelter Satz („Apple-Silicon-optimiert (MLX) —  = nutzt Apples …“).
- B8 **„Modell löschen“** steht direkt neben der Modellauswahl.
- B9 **Uneinheitlich**: „Brain“ in der Kopfleiste, „Gehirn“/„Lokales Gehirn“ in den Einstellungen;
  Anrede mal „du“, mal „Sie“.
- B10 **Webrecherche**: Die Modulbeschreibung nennt SearXNG und Linkup, die Einstellung empfiehlt
  Tavily.
- B11 **Webantworten im Chat**: Fragezeichen hinter Sätzen und Überschriften, Zeilen wie
  „Wortvergleich zwischen Satz und Seite — kein Faktencheck“, „Prüfung: 19 Sätze · …“. Wirkt auf
  Laien wie ein Fehler. (Die Prüfung selbst ist gewollt, es geht um die Darstellung.)
- B12 **Vault-Features gegen Module**: „E-Mail“ steht unter Einstellungen → Vault als inaktiv
  („0 von 5 aktiv“), unter Module als aktiv mit eingerichtetem Konto.
- B13 **Agent-Karte nach der Ein-Klick-Einrichtung**: Hinweis „Große Modelle über Ollama oder
  LM Studio können einige Minuten brauchen“ nennt llama.cpp nicht.

## Kontext/Anker

Regeln, die gelten: `CLAUDE.md`, `.claude/rules/local-servers.md` (dort der neue Abschnitt zur
Einstufung), `.claude/rules/note-agent.md`, `.claude/rules/note-agent-outputs.md`,
`.claude/rules/settings-ui.md`, `.claude/rules/petrol-chat.md`.

Teil A:
- `app/src/shared/agentRoute.ts:51` — neuer Parameter `localServer.llamaCppVerified`, Zweig darunter
- `app/src/shared/localServer.ts:54` — `parseLlamaCppIdentity` (Formprüfung der `/props`-Antwort)
- `app/src/main/llm/localServerProps.ts:39` — `verifyLlamaCppLocal` (Loopback, `/props`, Datei)
- `app/src/main/noteAgent/ipc.ts:74` — `classifyAgentRoute`, `:131` Adresse aus den Einstellungen,
  `:571` Adresse des Laufs
- `app/src/main/index.ts:5907` — Einstufung im Petrol-Weblauf
- Verbraucher von `kind === 'local'`: `app/src/main/noteAgent/describeImage.ts:78` und `:210`,
  `app/src/main/petrolChats/vaultTurn.ts:288`, `app/src/renderer/components/Agent/AgentView.tsx`
  (Zeilen um 720, 1137, 1245), `app/src/renderer/components/Agent/PetrolChat.tsx:393`
- `app/src/shared/llmTelemetry.ts:196` — `fromLocalServerResponse`, `:127` `promptTokensPerSecond`
- `app/src/main/llm/chatClient.ts:637` — Erfassung in `recordCloudCall` für den lokalen Server
- `app/src/main/index.ts:5761`, `:7094`, `:7264` — Erfassung in Petrol-Websuche, KI-Aktion, Chat
- `app/src/renderer/components/Settings/LocalSetupCard.tsx:26` und `:116`
- `app/src/renderer/components/Agent/AgentRunPanel.tsx:253`, `app/src/renderer/styles/index.css:22454`
- `app/src/renderer/components/Settings/Settings.tsx:1751`
- `app/resources/starter-skills/cheat-sheet/SKILL.md:111` und `:217`,
  `app/src/main/noteAgent/skillBlocks.ts:90`

Teil B (Einstiege, Rest selbst suchen):
- Einstellungen: `app/src/renderer/components/Settings/Settings.tsx`, Bausteine `SettingsUI`,
  Suchindex der Einstellungen (in `Settings/` suchen)
- Agent-Tab: `app/src/renderer/components/Agent/AgentView.tsx`, `AgentRunPanel.tsx`,
  Texte in `app/src/renderer/utils/i18n/agentCard.ts`
- Webantworten: `app/src/renderer/components/Agent/PetrolWebAnswer.tsx`,
  `app/src/renderer/utils/i18n/petrolChat.ts`
- Module/Vault: `Settings/` (Modulkarten), `stores/vaultSettingsStore.ts`

Messung am Fenster (Test-Instanz, 12.12.2026): Einstufung zeigt „Auf diesem Rechner über
llama.cpp“ / „Lokal · qwen4-35b-a3b“; Fußzeile 49 Tok/s (Chat) und 44–45 Tok/s (Agent);
Ergebnisknöpfe nach dem Lauf im Bild; Vorschau 540 px; Embedding „bge-m3:latest“. Typprüfung, Tests
(5346) und Build grün. Unter Windows und mit LM Studio/PolyStrata ist nichts davon gelaufen.

## Codex-Findings

**Teil A — Uncommittete Änderungen**

### F01 — `verifyLlamaCppLocal` stuft nicht-lokales Rechnen als „lokal“ ein (RPC, Redirects auf Inferenz, Netzwerkstack, fehlende Modellbindung)
Schwere: kritisch
ADR-Stelle: app/src/main/llm/localServerProps.ts:34-53, app/src/main/llm/chatClient.ts:315, app/src/main/index.ts:5730, app/src/main/index.ts:7068, app/src/main/index.ts:7212, app/src/main/noteAgent/ipc.ts:75-84
Status: [OFFEN]
Die Datenschutz-Aussage „Auf diesem Rechner über llama.cpp“ (`kind: 'local'`) lässt sich über vier reale Lücken umgehen, sodass Inhalte den Rechner verlassen können, obwohl die App „lokal“ versichert:
1. **Sachlich falsche Annahme zu `llama-server`:** `app/src/main/llm/localServerProps.ts:34-35` behauptet, `llama-server` habe keinen Betrieb, der Arbeit an andere Rechner weiterreicht. Tatsächlich unterstützt `llama-server` den verteilten RPC-Modus (`--rpc host:port`), bei dem eine lokal liegende GGUF-Datei geladen wird (`/props` meldet den lokalen `model_path`, `fs.promises.stat` bestätigt `>= 50 MB`), während Tensoren und Aktivierungen über das Netz an entfernte RPC-Worker gehen. Außerdem folgt `fs.promises.stat` (`localServerProps.ts:48`) Symlinks und prüft weder Netzlaufwerke (SMB/NFS/SSHFS) noch, ob der lauschende Prozess diese Datei überhaupt offen hat — ein SSH-Tunnel (`ssh -L`) zu einem entfernten `llama-server` mit gleichem Dateipfad oder gemeinsamem Netzlaufwerk besteht die Prüfung ebenfalls.
2. **Redirect-Bruch zwischen Prüfung und Aufruf:** `verifyLlamaCppLocal` setzt auf `GET /props` explizit `redirect: 'manual'` (`localServerProps.ts:44`), aber **keiner** der tatsächlichen Inferenz-Aufrufe auf `/v1/chat/completions` setzt `redirect: 'manual'` (`chatClient.ts:315`, `main/index.ts:5730`, `main/index.ts:7068`, `main/index.ts:7212`). Antwortet ein Dienst auf Loopback lokal auf `/props` (200), leitet aber `POST /v1/chat/completions` mit HTTP 307/308 an einen fremden Server weiter, folgen `fetch`/`net.fetch` dem Redirect samt vollem POST-Body.
3. **Unterschiedliche Netzwerk-Stacks:** `verifyLlamaCppLocal` nutzt Node-`fetch` (undici, ignoriert OS-/PAC-Proxys), während `chatFetch` (`chatClient.ts:315`) und `lmstudio-generate` (`main/index.ts:7068`) Electrons `net.fetch` (Chromium-Stack inkl. System-Proxy/PAC) nutzen. Außerdem lässt `localServerProps.ts:43` neben `127.0.0.1` auch `localhost` zu (DNS/`/etc/hosts`-abhängig), obwohl `getLMStudioUrl` (`main/index.ts:4027`) bewusst nur `127.0.0.1` erzeugt.
4. **Modellname ungeprüft:** `classifyAgentRoute` (`noteAgent/ipc.ts:75-84`) ignoriert `model` im `lmstudio`-Zweig komplett. `verifyLlamaCppLocal` prüft nicht, ob das angefragte Modell zum `/props`-Modell bzw. `/v1/models` passt (relevant bei Router-/Multi-Modell-Servern auf demselben Port).

Vorschlag: Auf allen lokalen `/v1/chat/completions`-Aufrufen (`chatClient.ts:315` bei `backend === 'lmstudio'`, `main/index.ts:5730,7068,7212`) `redirect: 'manual'` setzen (Redirect = Fehler). In `localServerProps.ts:43` nur literales `127.0.0.1`/`[::1]` ohne Userinfo/Pfad zulassen, `lstat` statt `stat` verwenden, das angefragte Modell gegen `/props`/`/v1/models` abgleichen und die Grenzen (kein Nachweis gegen `--rpc` oder lokalen Proxy/Tunnel) ehrlich dokumentieren — ggf. im Text „über llama.cpp (127.0.0.1)“ statt einer absoluten Lokalitätsgarantie oder zusätzlich nur für von MindGraph gestartete Prozesse ohne `--rpc` verifizieren.

### F02 — Preflight prüft anderen Port als der Lauf, `routeKey` ignoriert `lmStudioPort`, und UI beschriftet `llama.cpp` teils als „LM Studio (lokal)“
Schwere: hoch
ADR-Stelle: app/src/main/noteAgent/ipc.ts:339-344, app/src/renderer/components/Agent/PetrolChat.tsx:368-395, app/src/renderer/components/Agent/AgentView.tsx:259-275, app/src/renderer/components/Agent/AgentView.tsx:1202-1206, app/src/renderer/components/Onboarding/steps/AgentFocusHint.tsx:24-44
Status: [OFFEN]
Zwei konkrete Brüche zwischen geprüfter und genutzter Route sowie ein Anzeige-Widerspruch:
1. **Geprüfte Adresse != genutzte Adresse im Preflight:** `note-agent-route-preflight` (`noteAgent/ipc.ts:339-344`) nimmt keinen `lmStudioPort` entgegen und ruft `classifyAgentRoute(backend, model)` ohne drittes Argument auf (`ipc.ts:344`). Dadurch wird immer `localServerUrl()` aus `ui-settings.json` geprüft (`ipc.ts:131`), nicht der Port aus dem Renderer-Store (`ollama.lmStudioPort`), der beim eigentlichen Lauf (`params.lmStudioPort`) genutzt wird. Gleichzeitig fehlt `ollama.lmStudioPort` im `routeKey` von `PetrolChat.tsx:368`, `AgentView.tsx:259` und `AgentFocusHint.tsx:24`. Da `PetrolChat.tsx:372-386` (anders als `AgentView.tsx:278-279`) nicht einmal auf `mindgraph:settingsClosed` oder `focus` neu prüft, zeigt der Chat nach einem Portwechsel (z. B. von Port 8080 `llama.cpp` auf Port 1234 LM Studio) dauerhaft ein veraltetes „Auf diesem Rechner …“ (`kind: 'local'`), während die Anfragen bereits an den anderen Port gehen.
2. **Anzeige „Auf diesem Rechner über LM Studio“ möglich:** Läuft auf dem eingestellten Port ein `llama-server`, während `ollama.localServer` in den Einstellungen noch auf `'lmstudio'` (oder `'polystrata'`) steht, liefert `classifyAgentRoute` `{ kind: 'local', provider: 'lmstudio', providerLabel: 'llama.cpp' }`. `PetrolChat.tsx:389,393` ignoriert jedoch `currentRoute.providerLabel` und verwendet `runtime = localRuntimeName(ollama.backend, ollama.localServer)` → zeigt **„Auf diesem Rechner über LM Studio“** an. Derselbe Fehler steckt in `AgentView.tsx:1205` im Datenfluss-Aufklapper („Welche Daten wohin gehen“), der `localServerName(ollama.localServer)` statt `route.providerLabel` einsetzt — im direkten Widerspruch zur eigenen Zeile `AgentView.tsx:1138` darüber.
3. **Prüfung aller Verbraucher von `kind === 'local'` (Kernfrage Teil A.1):** Geprüft gegen den Code — `kind: 'local'` mit `provider: 'lmstudio'` schaltet **keine** Ollama-exklusiven Wege frei:
   - Bilder ansehen: `describeImage.ts:78,210` prüfen explizit `route.provider !== 'ollama'` (und `backend !== 'ollama'`).
   - Ollama-Kontextfenster: `noteAgent/ipc.ts:581` prüft `chatOptions.backend === 'ollama' && route.kind === 'local'`; `AgentView.tsx:720` ergänzt `summaryRoute.provider === 'ollama'`, `:1245` prüft `ollama.backend !== 'lm-studio'`.
   - `note-agent-context-info` / `note-agent-memory-picture`: `noteAgent/ipc.ts:373,387` rufen hart `'ollama'` auf.
   - Vault-Chat / Mail-Notizen-Übersicht / Lernkarten aus Notizen: `vaultTurn.ts:167-168` lehnt `input.backend === 'lm-studio'` vor `:288` ab; `main/index.ts:9951,9960,9965` lehnen `r.backend === 'lm-studio'` ab.
   - Einzige neue Aktivierung außer der UI-Entwarnung (`AgentView.tsx:696`): `AgentFocusHint.tsx:41` zeigt bei `< 16 GB RAM` jetzt auch für verifiziertes `llama.cpp` den RAM-Hinweis (fachlich stimmig, aber Kommentar `:12` ist veraltet).

Vorschlag: `lmStudioPort` als Parameter an `note-agent-route-preflight` übergeben (`ipc.ts:339-344`, dort via `getLMStudioUrl(params.lmStudioPort)` weiterreichen), `ollama.lmStudioPort` in alle `routeKey`-Strings aufnehmen (`PetrolChat.tsx:368`, `AgentView.tsx:259`, `AgentFocusHint.tsx:24`), `PetrolChat` bei `mindgraph:settingsClosed`/`focus` neu prüfen lassen, und bei `kind === 'local'` überall `route.providerLabel` statt `localRuntimeName`/`localServerName` anzeigen (`PetrolChat.tsx:393`, `AgentView.tsx:1205`).

### F03 — TOCTOU-Fenster zwischen Prüfung und Inferenz, keine Laufzeitprüfung in `lmstudio-chat`, unnötiger `/props`-Aufruf in `runPetrolRoute`
Schwere: mittel
ADR-Stelle: app/src/main/noteAgent/ipc.ts:568-572, app/src/main/index.ts:5907, app/src/main/index.ts:6346-6355, app/src/main/index.ts:7127-7289
Status: [OFFEN]
1. Im Notiz-Agenten (`noteAgent/ipc.ts:568-572`) wird `verifyLlamaCppLocal` einmal vor Laufstart aufgerufen; über einen mehrminütigen Lauf mit bis zu 20 Runden erfolgt keine Nachprüfung (im Gegensatz zu `beforeEachSend` bzw. `resolveLocalModel(..., { fresh: true })`). Im Petrol-Weblauf (`main/index.ts:5907`) liegt zwischen Einstufung und `streamPetrolWebModel` (`:5730`) die gesamte Websuche inkl. Seitenabrufen (oft 10–60 s).
2. Im direkten Chat (`lmstudio-chat`, `main/index.ts:7127-7289`) prüft der Main die Route überhaupt nicht; die UI-Anzeige stützt sich ausschließlich auf das (zudem potentiell veraltete, siehe F02) Preflight.
3. In `runPetrolRoute` (`main/index.ts:6346`) wird `classifyAgentRoute(backend, i.cloud?.model ?? i.model)` ohne `lmstudioUrl` aufgerufen, obwohl `i.lmStudioPort` vorliegt (`:6352`) und `route` auf Zeile `:6347` nur für `backend === 'ollama'` ausgewertet wird. Für `lmstudio` löst das sinnlos ein `GET /props` + `fs.stat` (bis 1,5 s Verzögerung) gegen den Einstellungs-Port aus.

Vorschlag: In `runPetrolRoute` (`main/index.ts:6346`) `classifyAgentRoute` nur bei `backend === 'ollama'` rufen. Für `llama.cpp`-Läufe vor dem eigentlichen Senden (zumindest nach der Webrecherche in `runPetrolWeb` und in `chatClient` über `beforeEachSend` bei als `local` eingestuften Agent-Läufen) kurz gegenprüfen oder bei Wechsel abbrechen bzw. Provenienz herabstufen.

### F04 — Telemetrie bucht jeden `lmstudio`-Aufruf mit `timings` ungeprüft als „lokal/kostenlos“; Doppelzählung im Stream und Messlücken
Schwere: hoch
ADR-Stelle: app/src/shared/llmTelemetry.ts:127-134, app/src/shared/llmTelemetry.ts:196-226, app/src/shared/llmTelemetry.ts:457-473, app/src/shared/measurementHistory.ts:160-214, app/src/main/index.ts:5750-5778, app/src/main/index.ts:7092-7095, app/src/main/index.ts:7248-7273
Status: [OFFEN]
Mehrere Mängel in der neuen `timings`-Erfassung und deren Nachwirkung in Kosten- und Zeitbilanz:
1. **Ungeprüftes „lokal“ in Leistungsfenster, Messgeschichte und Export:** `fromLocalServerResponse` (`llmTelemetry.ts:215`) schreibt pauschal `backend: 'lmstudio'`, ohne dass `verifyLlamaCppLocal` bestanden wurde. Sowohl `summarizeCost` (`llmTelemetry.ts:463-464`, `formatCostCell` `:520` → `'lokal'`, Markdown-Legende `:551`: „auf diesem Rechner gelaufen, kostet nichts“) als auch `summarizeRunCalls` (`:352-361`) und `measurementHistory.ts:160,192,205` stufen jedes `backend !== 'openrouter' && backend !== 'llmbase'` bedingungslos als lokalen, kostenlosen Lauf ein. Jeder OpenAI-kompatible Dienst auf dem Port (z. B. ein entfernter Proxy oder künftiges LM Studio mit `timings`) taucht so als „lokal“ in Bilanz und Export auf.
2. **Kein Schutz vor doppelten Einträgen im Stream & verworfener Rest-Buffer:** In `streamPetrolWebModel` (`main/index.ts:5761-5762`) und `lmstudio-chat` (`main/index.ts:7264-7265`) wird `recordLlmRun(run)` bei **jedem** SSE-Chunk mit `timings` aufgerufen (kein `recorded`-Flag). Liefert ein Server/Proxy `timings` mehr als einmal (z. B. Zwischenstand + Abschluss), entstehen doppelte Einträge im Ringpuffer und im JSONL-Logbuch, was Laufzahl und `computeMs` verfälscht. Zudem wird nach `if (done) break` der Rest in `buffer` in beiden Schleifen nicht verarbeitet (anders als `readToolCallStream` in `chatClient.ts:1067`) — fehlt am letzten `timings`-Chunk ein abschließendes `\n`, geht die Messung verloren.
3. **`firstTokenMs` misst bei Denkmodellen (Qwen 4) falsch:** In `main/index.ts:5754-5756` und `:7256-7258` wird `firstTokenMs` nur auf `delta.content` gesetzt, nicht auf `delta.reasoning_content`. Da `predicted_n`/`predicted_ms` den Denk-Anteil mitzählen, misst „1. Wort“ bei aktivem Denken die komplette Denkzeit statt des ersten Tokens.
4. **Rechenfehler-Kante in `promptTokensPerSecond` & fehlende Zählung bei `predicted_n === 0`:** `fromLocalServerResponse` (`llmTelemetry.ts:209,224`) kombiniert `usage.prompt_tokens` mit `timings.cache_n` und überlässt `promptTokensPerSecond` (`:131`) die Differenz `promptTokens - cachedTokens`, obwohl llama.cpp `timings.prompt_n` direkt liefert. Fehlt `cache_n` oder gilt `cache_n > usage.prompt_tokens` (dann wird `cachedTokens` auf `:224` weggelassen), rechnet `promptTokensPerSecond` mit sämtlichen `prompt_tokens` statt `prompt_n` — die Lesegeschwindigkeit ist dann um ein Vielfaches zu hoch. Außerdem liefert `fromLocalServerResponse` bei `predicted_n === 0` oder `predicted_ms === 0` (`:205`) `null` und lässt den Aufruf komplett unter den Tisch fallen: In `summarizeRunCalls` (`RunCallTotals`) fehlen dann `calls` und `promptTokens` (anders als bei Ollama).
5. **Mehrere Chunks einer KI-Aktion (`lmstudio-generate`, `main/index.ts:7062-7102`):** Jeder Chunk erzeugt wie bei Ollama (`:4706`) einen eigenen Lauf ohne `runId`; das ist konsistent zu Ollama, zählt aber bei langen Übersetzungen eine Aktion als mehrere Läufe in der Einsatz-Statistik. Bei Abbruch oder HTTP-Fehler wird nichts erfasst; bei `bodyError` in `chatClient.ts:695-699,1252-1256` wird `timings` nicht übergeben (für Fehlerantworten mit 200-Status entsteht also kein Eintrag).

Vorschlag: In beiden Stream-Schleifen (`main/index.ts:5751,7248`) nur die letzten `timings` genau einmal nach Schleifenende (inkl. `buffer`-Rest) aufzeichnen und `delta.reasoning_content` für `firstTokenMs` berücksichtigen (oder klar trennen). In `fromLocalServerResponse` `promptTokens` konsistent zu `read + cached` ableiten (oder `cached = promptTokens - read` ableiten, wenn `read` bekannt ist), damit `promptTokensPerSecond` immer exakt `prompt_n / prompt_ms` rechnet. Und in `LlmRunMetrics`/Kostenbilanz prüfen, ob `lmstudio` nur nach bestandener Prüfung als „lokal“ ausgewiesen werden darf (oder getrennt als „lokaler Server“).

### F05 — `LocalSetupCard` zeigt Cloud-Warnung auch bei unwirksamem `defaultCloudProvider`, Absturzrisiko bei unbekanntem Wert, falscher Modellname bei fremdem Server
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/LocalSetupCard.tsx:26, app/src/renderer/components/Settings/LocalSetupCard.tsx:116-121
Status: [OFFEN]
1. **Warnung auch wenn Cloud gar nicht gewinnt:** `LocalSetupCard.tsx:26` prüft nur `s.ollama.defaultCloudProvider ?? null`. Laut `defaultCloudRoute` (`app/src/shared/llmBackend.ts:202,235-243`) startet ein Chat oder Auftrag aber **nicht** über den Cloud-Anbieter, wenn `ollama.localOnly === true` aktiv ist oder der Anbieter ausgeschaltet/ohne API-Key/ohne Feature-Opt-in (`notes-chat` / `note-agent`) ist. In all diesen Fällen behauptet die Karte nach dem Verbinden fälschlich „Neue Chats und Aufträge starten trotzdem mit {provider}“. Ist nur eines der beiden Features freigegeben, stimmt „Chats und Aufträge“ ebenfalls nicht.
2. **Absturzrisiko:** `CLOUD_PROVIDER_META[cloudDefault].label` (`LocalSetupCard.tsx:119`) hat keinen Guard — ein beschädigter oder veralteter Wert in `ui-settings.json` wirft beim Rendern der Einstellungsseite einen `TypeError`.
3. **Modellname bei fremdem Server:** Klickt der Nutzer bei einem anderen Modell auf Port 8080 auf „Als Standard verwenden“, ist `justConnected` wahr, `usingIt` falsch — die Meldung nennt dennoch `rec.model` (das empfohlene Modell) statt des tatsächlich verbundenen `ollama.selectedModel`.

Vorschlag: `cloudDefault` nur als wirksam werten, wenn `!ollama.localOnly` und `cloudRoutesForFeature('notes-chat', ollama)` oder `cloudRoutesForFeature('note-agent', ollama)` den Anbieter tatsächlich enthalten; Zugriff über `CLOUD_PROVIDER_META[cloudDefault]?.label` absichern; im Text `ollama.selectedModel || rec.model` anzeigen.

### F06 — `AgentRunPanel`: keine Nebenwirkung in der Macher-Leiste, aber erneutes Scrollen bei jedem Tab-Wechsel
Schwere: niedrig
ADR-Stelle: app/src/renderer/components/Agent/AgentRunPanel.tsx:253-260, app/src/renderer/styles/index.css:22454-22456
Status: [OFFEN]
Die CSS-Regeln `.agent-view .ai-bar-agent` (`index.css:22454-22456`) und die Abfrage `root.closest('.agent-view')` (`AgentRunPanel.tsx:257`) greifen sauber **nur** im Agent-Tab — die Macher-Leiste im Editor (`AiActionBar.tsx:453`) liegt nicht unter `.agent-view` und bleibt unberührt. Ein kleiner Schönheitsfehler bleibt im `useEffect` (`AgentRunPanel.tsx:255-260`): Da `AgentView` beim Tab-Wechsel neu eingehängt wird, startet ein bereits abgeschlossener Lauf (`phase === 'review'`) direkt mit `inReview === true` und springt bei jedem Zurückkehren in den Tab automatisch nach unten zur Karte (und bei langem `finalText` ggf. an dessen Anfang vorbei).

Vorschlag: Per `prevPhaseRef` nur beim Übergang `'running' -> 'review'` (oder einmal je `run.runId`) scrollen, nicht bei jedem Mount im Zustand `review`.

### F07 — Embedding-Auswahl (`bge-m3:latest`) gelöst für Ollama, verschwindet aber samt Vault-Index bei `llama.cpp` komplett
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1745-1770, app/src/renderer/components/Settings/Settings.tsx:1852-1863
Status: [OFFEN]
Der neue `:latest`-Abgleich (`Settings.tsx:1751-1752`) löst das konkrete Problem `bge-m3` gegen `bge-m3:latest` sauber. Beim Prüfen des Umfelds fällt aber ein direkter Bruch zur neuen `llama.cpp`-Einrichtung auf:
- Sowohl die Embedding-Auswahl (`Settings.tsx:1745`: `{!isLm && connected && projectRagOn && ...}`) als auch die komplette **Vault-Index**-Karte (`Settings.tsx:1852`: `{!isLm && projectRagOn && ...}`) sind hart hinter `!isLm` versteckt.
- Nach der empfohlenen Ein-Klick-Einrichtung von `llama.cpp` (`ollama.backend = 'lm-studio'`) sind beide Einstellungen weg — obwohl Einbettungen laut `embeddingsOverOllama` (`app/src/shared/localServer.ts:99-102`) und `localSetup.llamacpp.stays` weiter über Ollama laufen. Zudem bleibt `ai-embedding` und `ai-vault-index` im Suchindex (`Settings.tsx:1088,1092`): Wer nach „Embedding“ oder „Vault-Index“ sucht, landet bei aktivem `llama.cpp` auf einem nicht existierenden Anker.

Vorschlag: Die Embedding-Auswahl an `embeddingsOverOllama(ollama.backend, ollama.localServer) && ollamaStatus === 'connected'` binden (statt `!isLm && connected`), und die Vault-Index-Karte bei `isLm` zumindest als Hinweis mit Status/Verweis statt spurlosem Verschwinden anzeigen (oder `ai-embedding`/`ai-vault-index` entsprechend im Suchindex konsistent halten).

### F08 — Skill „Cheat-Sheet“ und `addMissingSkillBlocks`: Zweitblock-Falle, Platzierungsfehler und zu grobe `<style>`-Sperre
Schwere: mittel
ADR-Stelle: app/src/main/noteAgent/skillBlocks.ts:58-110, app/resources/starter-skills/cheat-sheet/SKILL.md:111, app/resources/starter-skills/cheat-sheet/SKILL.md:184, app/resources/starter-skills/cheat-sheet/SKILL.md:217
Status: [OFFEN]
Im Skill „Cheat-Sheet“ selbst sind CSS-Abstand (`SKILL.md:111`), SHA-256-Hash (`skill-versions.json:51` stimmt mit `SKILL.md` und `docs/skills/src/cheat-sheet.md` überein) und Katalog (`docs/skills/index.json:165`) konsistent. Ein kleiner textlicher Widerspruch bleibt zwischen `SKILL.md:184` (Code-Feld nennt „Platzhalter in eckigen Klammern“) und `:217` („Platzhalter in eckigen Klammern stehen nur in der Fußzeile, nie im Fließtext“ — für Fließtext eindeutig, im Code-Feld etwas missverständlich).
In `addMissingSkillBlocks` (`app/src/main/noteAgent/skillBlocks.ts:58-110`) stecken jedoch drei echte Schwächen gegen den realen Bestand (`veranstaltungsjournal/SKILL.md:68,138`):
1. **Zweitblock `journal-broschuere` wird nie ergänzt:** `classesDefinedIn` (`skillBlocks.ts:58-62`) matcht blind `/\.([a-zA-Z][\w-]*)/g` (inkl. JS-Property-Zugriffe wie `.body`, `.forEach`, `.length`). In `journal-broschuere` kommt von den definierten CSS-Klassen (`.werkzeug`, `.bogen`, `.an`, `.leer`, `.seite`) nur `.seite` im Modell-HTML vor (`shared = 1 < MIN_SHARED_CLASSES (3)`). Vergisst das Modell `[[skill-block:journal-broschuere]]`, ergänzt `addMissingSkillBlocks` den Block nie.
2. **Falsche Einfügeposition bei gemischten Blöcken:** `skillBlocks.ts:105` schiebt jeden Block, der mit `<style` beginnt, in `head` (vor das HTML). `journal-broschuere` (`veranstaltungsjournal/SKILL.md:132,139`) beginnt mit `<style>`, enthält aber Werkzeugleiste + `<script>` und soll laut Skill „als Letztes in body_html“ stehen. Auch `cheatsheet` funktioniert am Anfang nur, weil sein Skript auf `DOMContentLoaded` wartet.
3. **Zu grobe `<style>`-Abbruchbedingung:** `skillBlocks.ts:95` bricht ab, sobald `original` irgendwo `<style` enthält. Schreibt ein Modell eine einzelne Hilfsregel (z. B. `<style>.blatt{--f:#123456}</style>`) und vergisst `[[skill-block:cheatsheet]]`, bleibt die komplette Seite ungestaltet.

Vorschlag: `classesDefinedIn` auf `<style>`-Inhalte beschränken; `<style>`-Prüfung nicht pauschal auf das ganze `original` anwenden, sondern je Block prüfen, ob dessen Kernklassen im `<style>` des Originals bereits definiert sind; für Blöcke mit `<script>` oder expliziter Position (z. B. `journal-broschuere`) die Einfügeposition (`tail`) nicht allein am führenden `<style>` festmachen.

---

**Teil B — Bedienprobleme aus dem Bedientest (B1–B13 + Zusatzfunde)**

### F09 — B1: Suche in den Einstellungen findet Alltagsbegriffe nicht
Schwere: hoch
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1043-1122, app/src/renderer/components/Settings/SettingsSearch.tsx:31-42
Status: [OFFEN]
**Stimmt vollständig (mit Präzisierung zu „Kalender“ und „Backup“).** Alle genannten Begriffe liefern im aktuellen `searchIndex` (`Settings.tsx:1050-1112`) keine passenden Treffer:
- „Websuche“ / „Internet“: `ai-webresearch` (`:1095`) hat nur `webrecherche tavily linkup suche web research agent` (kein `websuche`/`internet`) und verschwindet bei abgeschaltetem Modul ganz (`:1118`).
- „Kontextfenster“ / „Kontext“: `AgentContextCard` (`Settings.tsx:1892`, Anker `ai-agent-context`) hat gar keinen Index-Eintrag; „Kontext“ trifft daher nur `editor-backlinks` (`:1082`, `kontextspalte`).
- „Datenschutz“: `LocalOnlySection` (`:1884`, `ai-local-only`) und `AgentCloudConsentCard` (`:1888`) fehlen im Index komplett.
- „Hausdesign“ / „Logo“: `BrandSection` (`SkillsSection.tsx:186`) fehlt im Index komplett; `tab-skills` (`:1059`) enthält nur `skills fähigkeiten agent`.
- „Passwort“: `tab-credentials` (`:1070`) hat nur den Plural `passwörter` (mit Umlaut `ö`), sodass der Substring `passwort` nicht trifft (`SettingsSearch.tsx:38`).
- „Drucken“: fehlt (nächster Treffer wäre `editor-header-actions` `:1083`).
- „Update“: `GeneralSettingsTab.tsx:215` (`updateCheck`) fehlt im Index.
- „Speicher“: `MemoryPictureCard` (`:1894`, `ai-memory-picture`) und `AgentMemoryCard` (`:1895`) fehlen im Index.
- **Präzisierung:** Für „Kalender“ und „Backup“ existiert derzeit keine eigene Einstellungsseite (Sync ist Synchronisation, kein Backup — ein blinder Treffer `backup → sync` wäre irreführend; bei „Kalender“ gibt es nur E-Mail-Terminvorschläge und Rechner-Steuerung).

Vorschlag (klein, direkt umsetzbar): In `Settings.tsx:1050-1112` fehlende Index-Einträge (`ai-local-only`, `ai-agent-context`, `ai-memory-picture`, `ai-agent-memory`, `skills-brand` mit Anker in `BrandSection.tsx`, `general-update` mit Anker in `GeneralSettingsTab.tsx`) und Alltags-Synonyme (`websuche internet`, `passwort passwörter`, `datenschutz privacy lokal`, `hausdesign logo farbe briefkopf`, `drucken export pdf`, `speicher ram arbeitsspeicher`) ergänzen; zudem `ai-webresearch` (wie `ai-mcp`) auch bei ausgeschaltetem Modul auffindbar machen (Sprung zu `module-web-research`).

### F10 — B2: „KI & Modelle“ ist eine stark überladene Einzelseite (~8500 px)
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1613-1975
Status: [OFFEN]
**Stimmt.** Der Zweig `activeTab === 'ai'` (`Settings.tsx:1613-1975`) stapelt elf eigenständige Themenblöcke untereinander auf einer Seite: Status-Hero, `LocalSetupCard`, (Windows: `PolystrataSetupCard`), Modelle/Embedding/Matrix/Download, Vault-Index, Chat-Verlauf, Cloud-Anbieter (`LocalOnly`, `ImageGen`, `OpenRouter`, `LLMBase`, `AgentCloudConsent`), Agent-Einstellungen (`AgentContext`, `AgentCostLimit`, `MemoryPicture`, `AgentMemory`), Webrecherche inkl. Abrufstatistik, Shell-Schutz, Rechner-Steuerung, MCP und Smart Connections.

Vorschlag (**größerer Umbau** — ausdrücklich so gekennzeichnet): Für einen kleinen Sofortschritt lassen sich die Experten-Abschnitte unterhalb von „Modelle“ (`AgentContextCard`, `MemoryPictureCard`, `AgentShellSection`, `ComputerControlSection`, `McpSection`, `Smart Connections`) standardmäßig eingeklappt (`<Details>` mit Kurzstatus-Zeile) oder über eine schmale Sprungleiste oben auf der KI-Seite anspringbar machen. Eine echte Aufteilung in Unterseiten („Modelle & Einrichtung“, „Cloud & Datenschutz“, „Agent & Werkzeuge“) ist ein **größerer Umbau** (Navigation, `Tab`-Typ, alle `openSettingsAt('ai', …)`-Sprünge und Suchindex).

### F11 — B3: Der erste Auftrag startet nicht ohne Zielordner; Hinweis klein, keine Voreinstellung
Schwere: hoch
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:495, app/src/renderer/components/Agent/AgentView.tsx:743-758, app/src/renderer/components/Agent/AgentView.tsx:922-978
Status: [OFFEN]
**Stimmt — mit wichtigem Hinweis auf eine bestehende Schutzregel.** `hasTarget` (`AgentView.tsx:495`) ist initial leer. Der Startknopf (`:941-943`) zeigt trotzdem dauerhaft „Auftrag losschicken“; beim Klick passiert scheinbar nichts, und erst danach erscheint darunter der kleine Fehlertext `Zielordner wählen` (`:945`), während der eigentliche Knopf `Ordner wählen` unterhalb der Karte in der gedämpften Fußzeile liegt (`:955-977`).
Zu beachten: Der Kommentar in `AgentView.tsx:922-923` dokumentiert eine bewusste Entscheidung aus einer früheren Prüfung (`Codex F11`), keinen stillen Ordner als Ablage vorzubelegen, damit Nutzer Ablageordner nicht mit Datenquelle verwechseln.

Vorschlag (klein, wahrt `Codex F11`): In `tryStart` (`AgentView.tsx:743-745`), wenn genau `hasTarget` die einzige fehlende Vorbedingung ist, automatisch `openTargetPicker()` aufrufen und `targetWrapRef.current?.scrollIntoView({ block: 'nearest' })` ausführen (oder den Startknopf direkt mit `buttonLabel` „Zielordner wählen“ beschriften und beim Klick den Picker öffnen). Optional den zuletzt genutzten Zielordner je Vault merken, aber klar sichtbar über der Startleiste anzeigen.

### F12 — B4: Fachsprache in Oberfläche, Fortschrittsprotokoll und Abschlusstext
Schwere: mittel
ADR-Stelle: app/src/renderer/utils/translations.ts:131, app/src/renderer/utils/translations.ts:884, app/src/renderer/utils/translations.ts:2461, app/src/renderer/utils/i18n/settingsPages.ts:197, app/src/renderer/components/Agent/AgentRunPanel.tsx:127, app/src/renderer/components/Agent/AgentRunPanel.tsx:150, app/src/renderer/components/Agent/AgentRunPanel.tsx:293, app/src/main/noteAgent/loop.ts:235, app/src/main/noteAgent/loop.ts:267, app/src/main/noteAgent/skills.ts:1391
Status: [OFFEN]
**Stimmt an allen genannten Stellen:**
- „Embedding (Projekt-RAG)“: `translations.ts:131` (gerendert in `Settings.tsx:1755`).
- „GGUF“: `translations.ts:884` (`mlxHint`).
- „E-Mails sind untrusted Input“: `translations.ts:2461` (`settings.email.warning`) und `settingsPages.ts:197` (`settings.email.subtitle`).
- „Staging“ im Abschlusstext des Modells: `main/noteAgent/loop.ts:235,267` und Tool-Beschreibungen in `main/noteAgent/skills.ts:1391,1482,1589,1664,2297,2360` geben dem Modell das Wort „Staging“ vor, das es dann an den Nutzer weitergibt.
- Rohe Werkzeugnamen (`vault_search`, `list_target_folder`, `write_note`): `AgentRunPanel.tsx:293` übersetzt nur `computerStepLabel(...)` und fällt für alle regulären Agent-Werkzeuge auf den internen Bezeichner `s.skill` zurück.
- „Runde 3 von 20“ und „Kontext: 9.434 / 32.768 Token“: `AgentRunPanel.tsx:150` und `:127` (technische Zahlen prominent über dem Protokoll).
- „Vault“: durchzieht die gesamte App (Einstellungen, Agent-Karte, Dialoge).

Vorschlag:
- **Sofort klein lösbar:** (1) `translations.ts:131` → „Suchmodell für ähnliche Notizen“, `translations.ts:2461` & `settingsPages.ts:197` → „E-Mails kommen von außen und können versteckte Anweisungen enthalten — lokale KI empfohlen“, `translations.ts:884` ohne „GGUF-/llama.cpp-Variante“; (2) in `loop.ts:235,267` und `skills.ts` „Staging“ durch „Entwurfsbereich“ / „zur Prüfung“ ersetzen; (3) in `AgentRunPanel.tsx:293` eine kleine Mapping-Tabelle `toolStepLabel(s.skill)` ergänzen (`vault_search` → „Notizen durchsucht“, `list_target_folder` → „Zielordner geprüft“, `write_note` → „Notiz erstellt“, `write_html` → „Seite erstellt“ usw.); (4) Token-Zahlen und „Runde X von Y“ in `ContextMeter` (`AgentRunPanel.tsx:127-157`) ruhiger darstellen („Speicherplatz: 29 % belegt“, exakte Token-Zahl in den Tooltip/Details).
- **Größerer Umbau:** Durchgängiges Ersetzen von „Vault“ durch „Notizbuch“/„Ordner“ über alle Übersetzungen, Doku und Dialoge ist ein **größerer Umbau** (und sollte vorher als Begriffsentscheidung fallen).

### F13 — B5: Skills und Hausdesign versteckt
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:66-73, app/src/renderer/utils/i18n/agentCard.ts:52-75, app/src/renderer/components/Settings/SkillsSection.tsx:186, app/src/renderer/components/Settings/Settings.tsx:1485-1530
Status: [OFFEN]
**Stimmt.**
1. Die sechs Beispiele in `AgentView.tsx:66-73` / `agentCard.ts:52-75` zeigen Tabellen zusammenführen, Angebote vergleichen, Projekte zusammenfassen, Arbeitsblatt, Lücken finden, Mindmap — aber **keinen** der druckfertigen Alltags-Skills wie Cheat-Sheet, Präsentation oder Elternbrief (und der Agent-Tab zeigt im Eingabebereich auch nicht, welche Skills aktiv sind).
2. `BrandSection` (Hausdesign mit Logo und Farben) hängt ausschließlich in `SkillsSection.tsx:186` unter Einstellungen → „Skills“, ohne eigenen Navigationseintrag und ohne Suchindex-Eintrag (siehe F09).

Vorschlag (klein):
1. In `AgentView.tsx:66-73` / `agentCard.ts:52-75` ein bis zwei Beispiele gegen alltagsnahe Skill-Beispiele (z. B. Cheat-Sheet oder Elternbrief/Präsentation) tauschen bzw. ergänzen und/oder die im Vault aktiven Skills als kompakte Vorschläge unter „Beispiele“ verlinken.
2. Kurzfristig: Tab-Titel in `Settings.tsx` zu „Skills & Hausdesign“ ergänzen und „Hausdesign / Logo“ in den Suchindex aufnehmen (F09). Ein eigener Tab „Hausdesign“ unter *Grundlagen* wäre ein kleiner bis mittlerer Umbau (`settingsTypes.ts`, `Settings.tsx`, `BrandSection.tsx` ohne `skills`-Prop entkoppeln).

### F14 — B6: Statuskarte oben in „KI & Modelle“ bricht auf sechs kurze Zeilen um
Schwere: niedrig
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1649-1683, app/src/renderer/components/Settings/SettingsUI.css:469-513
Status: [OFFEN]
**Stimmt.** `.sui-hero` (`SettingsUI.css:469-477`) ist eine einzeilige Flexbox ohne Umbruch (`flex-wrap` fehlt), während `.sui-hero-actions` (`SettingsUI.css:513`) `flex-shrink: 0` setzt. Im KI-Tab enthält `actions` (`Settings.tsx:1659-1682`) ein 4-fach-`<Segmented>` („Ollama | LM Studio | PolyStrata | llama.cpp“), den Button „Aktualisieren“ und den Master-Toggle. Bei 1440 px Fensterbreite (minus Settings-Sidebar und Padding) bleibt für `.sui-hero-body` (`flex: 1; min-width: 0`) nur ein schmaler Streifen, sodass Titel und Meta-Zeile (`localhost:8080 · 1 Modell · Standard: qwen4-35b-a3b`) auf viele kurze Zeilen umbrechen.

Vorschlag (klein): In `SettingsUI.css:469` für `.sui-hero` `flex-wrap: wrap` zulassen und `.sui-hero-body` eine sinnvolle `min-width: 240px` geben (oder im KI-Tab in `Settings.tsx:1661` das Laufzeit-`<Segmented>` als eigene Zeile in die oberste Karte bzw. als zweite Zeile unter den Hero-Kopf verschieben).

### F15 — B7: Modell-Chips enthalten Emojis und einen verstümmelten MLX-Satz
Schwere: mittel
ADR-Stelle: app/src/shared/modelCompatibility.ts:1212-1217, app/src/renderer/components/Settings/ModelCompatibilitySection.tsx:108, app/src/renderer/components/Settings/ModelCompatibilitySection.tsx:309, app/src/renderer/components/Settings/ModelCompatibilitySection.tsx:323, app/src/renderer/components/Shared/ActiveModelBadge.tsx:71-72, app/src/renderer/utils/translations.ts:883-884
Status: [OFFEN]
**Stimmt vollständig.**
1. **Verstümmelter Satz:** `ModelCompatibilitySection.tsx:309` rendert:
   `<AppleLogo size={13} /> {t('settings.integrations.ollama.mlxBadge')} — <AppleLogo size={12} /> {t('settings.integrations.ollama.mlxHint')}`.
   Weil `mlxHint` (`translations.ts:884`) mit `= nutzt Apples MLX-Framework…` beginnt (ursprünglich als Legende für das Symbol gedacht), steht im UI doppelt ein Apple-Icon und direkt nach dem Gedankenstrich „— [Icon] = nutzt Apples …“ (als reiner Text: `Apple-Silicon-optimiert (MLX) —  = nutzt Apples …`). Genau dasselbe Muster steht auf Zeile `:323` für `humanFavoriteHint` (`StarIcon` + `= …`)!
2. **Emojis in der Oberfläche:** `modelMarkers()` (`shared/modelCompatibility.ts:1212-1217`) liefert wörtlich `'🍎'` und `'⭐'` (benutzt in `Settings.tsx:1800,1805`, `ModelCompatibilitySection.tsx:108`, `AIStep.tsx:255,279,286`), und `ActiveModelBadge.tsx:71-72` schreibt `'🍎'` und `'⭐'` in den Tooltip; außerdem nutzt `ModelCompatibilitySection.tsx` in `VERDICT_ICON` (`:108`) farbige Emoji-Kreise.

Vorschlag (klein):
1. In `ModelCompatibilitySection.tsx:309,323` das zweite Icon entfernen und in `translations.ts:884` (sowie `humanFavoriteHint` und den `en`-Pendants) das führende `= ` streichen (oder als sauberen Satz ohne `= ` formulieren).
2. In `shared/modelCompatibility.ts:1212-1217` und `ActiveModelBadge.tsx:71-72` die Emojis durch Klartext-Kürzel (`[MLX]`, `[Empfehlung]`) oder die bereits vorhandenen SVG-Komponenten (`ModelMarkers.tsx`) ersetzen.

### F16 — B8: „Modell löschen“ steht direkt neben der Modellauswahl
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1720-1737, app/src/renderer/components/Settings/Settings.tsx:1220-1235
Status: [OFFEN]
**Stimmt.** In `Settings.tsx:1721-1736` steht der Link-Button `Modell löschen` direkt rechts neben dem Standardmodell-Dropdown in derselben Flex-Zeile. Es gibt zwar einen Browser-`confirm(...)`-Dialog (`Settings.tsx:1222`), dennoch steht eine destruktive Aktion (löscht mehrgigabytegroße Ollama-Gewichte von der Platte) unmittelbar neben einem häufig genutzten Auswahlfeld.

Vorschlag (klein): Den Button `Modell löschen` aus der Standardmodell-Zeile (`Settings.tsx:1732-1736`) entfernen und stattdessen in den eingeklappten Bereich „Modell herunterladen / verwalten“ (`Settings.tsx:1786`) oder ans Ende einer eigenen Verwaltungszeile mit klarer Danger-Markierung verschieben.

### F17 — B9: Uneinheitliche Benennung („Brain“ vs. „Gehirn“/„Lokales Gehirn“) und Anrede („du“ vs. „Sie“)
Schwere: niedrig
ADR-Stelle: app/src/renderer/App.tsx:1373, app/src/renderer/App.tsx:1787, app/src/renderer/utils/translations.ts:3171-3172, app/src/renderer/utils/i18n/localSetup.ts:19, app/src/renderer/utils/i18n/localSetup.ts:24, app/src/renderer/utils/i18n/agentCard.ts:8, app/src/renderer/utils/i18n/settingsPages.ts:10
Status: [OFFEN]
**Stimmt.**
1. **Brain / Gehirn:** Die Kopfleiste rendert hart codiert `title="Brain" label="Brain"` (`App.tsx:1373`, sowie `:1787`), während die Einstellungen denselben Bereich als „Gehirn“ (`translations.ts:3171`) bzw. „Lokales Gehirn“ (`:3172`) und das Dashboard als „Gehirn“ (`:1583`) bezeichnen.
2. **du / Sie:** Die älteren Einstellungs- und Agent-Texte duzen durchgängig (`agentCard.ts:8,92,127,166,168`, `settingsPages.ts:10,126,141,226,234,249,265`), während neuere Texte wie `localSetup.ts:19,24` („können Sie dabei schließen“, „Sie können ihn als Standard verwenden“) siezen.

Vorschlag:
- **Sofort klein lösbar:** In `App.tsx:1373,1787` auf die bestehende Übersetzung `t('settings.tab.brain')` („Gehirn“ / „Brain“ je nach Sprache) umstellen, und in `localSetup.ts:19,24` die zwei „Sie“-Stellen an die übrige App-Anrede („du“) angleichen (oder umgekehrt, sobald eine Linie festgelegt ist).
- **Größerer Umbau**, falls die gesamte App auf „Sie“ umgestellt werden soll (betrifft hunderte Strings in `translations.ts` und `utils/i18n/*`).

### F18 — B10: Webrecherche — Modulbeschreibung nennt SearXNG und Linkup, Einstellung empfiehlt Tavily
Schwere: niedrig
ADR-Stelle: app/src/renderer/stores/uiStore.ts:663, app/src/renderer/components/Settings/WebResearchSection.tsx:21, app/src/renderer/components/Settings/WebResearchSection.tsx:176, app/src/renderer/utils/i18n/cloudSetup.ts:61
Status: [OFFEN]
**Stimmt.** In `uiStore.ts:663` lautet die Modulbeschreibung für `web-research`: *„… eigene Suchmaschine (SearXNG) oder EU-Anbieter (Linkup)“* — Tavily wird gar nicht erwähnt. In `WebResearchSection.tsx:21,176` (und im Web-Setup `cloudSetup.ts:61`) steht dagegen Tavily an erster Stelle als empfohlener Anbieter.

Vorschlag (klein): Die Beschreibung in `app/src/renderer/stores/uiStore.ts:663` anpassen, z. B.: „Websuche für Chat und Notiz-Agent mit Quellen — opt-in über Tavily (empfohlen), EU-Anbieter (Linkup) oder eigene Suchmaschine (SearXNG)“.

### F19 — B11: Webantworten im Chat — Fragezeichen hinter Überschriften/Sätzen und technische Prüfzeilen
Schwere: mittel
ADR-Stelle: app/src/renderer/utils/webAnswerMarkdown.ts:62, app/src/renderer/utils/webAnswerMarkdown.ts:83, app/src/renderer/utils/webAnswerMarkdown.ts:103, app/src/renderer/components/Agent/PetrolWebAnswer.tsx:142-167, app/src/renderer/components/Agent/PetrolWebAnswer.tsx:229, app/src/renderer/components/Agent/PetrolChat.tsx:1025-1033, app/src/renderer/stores/uiStore.ts:1243
Status: [OFFEN]
**Stimmt teilweise (wichtige Präzisierung zum Standardzustand):**
- In neuen Profilen ist `petrolWebCheckMarks` bereits standardmäßig **`false`** (`uiStore.ts:1243`). Ist der Schalter aus, erscheinen weder die Inline-`?`-Marken noch `WebMarkLegend` noch die Zeile „Prüfung: 19 Sätze · …“ (`PetrolChat.tsx:1025-1031`). Im Testprofil war der Schalter offenbar aktiviert.
- **Trotzdem bestehen zwei echte Probleme im Code:**
  1. **Bei aktivem `petrolWebCheckMarks`:** `sentenceFlags` (`webAnswerMarkdown.ts:103`) vergibt für jede Überschrift (`s.status === 'unchecked'`) das Flag `'heading'`, das in `NOT_INLINE` (`:83`) **nicht** ausgefiltert wird und über `markKind` (`:92`) auf `'other'` → `?` (`MARK_GLYPHS`, `:62`) landet. Hinter jeder Überschrift steht daher ein `?`, was wie ein Programmfehler aussieht. Und `WebCheck` (`PetrolWebAnswer.tsx:162-167`) zeigt die Statistikzeile „Prüfung: 19 Sätze · …“ offen unter jeder Antwort statt im Quellen-Aufklapper.
  2. **Auch bei ausgeschaltetem `petrolWebCheckMarks`:** `PetrolWebAnswer.tsx:229` rendert `petrolChat.webDisclaimer` („Wortvergleich zwischen Satz und Seite — kein Faktencheck.“) immer am Ende der Quellenliste.

Vorschlag (klein, Prüfung selbst bleibt unangetastet):
1. `'heading'` in `webAnswerMarkdown.ts:83` in `NOT_INLINE` aufnehmen (Überschriften bleiben in „Prüfung je Satz“ sichtbar, tragen aber kein `?` im Fließtext).
2. Für `MARK_GLYPHS.other` (`webAnswerMarkdown.ts:62`) statt des fehlerartig wirkenden `?` ein dezenteres Symbol (z. B. `·` oder `ⓘ`) nutzen und `WebCheck` (`PetrolChat.tsx:1029-1030`) in `<WebSourcesFold>` verschieben oder kompakter benennen („Quellenabgleich: 19 Sätze geprüft“).
3. Den Wortlaut von `petrolChat.webDisclaimer` (`i18n/petrolChat.ts:432`) alltagstauglicher formulieren (z. B. „Automatischer Abgleich mit den abgerufenen Seiten — ersetzt keine fachliche Prüfung.“).

### F20 — B12: Vault-Features gegen Module — E-Mail unter Vault „0 von 5 aktiv“, unter Module „aktiv“
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/VaultSettingsTab.tsx:19-34, app/src/renderer/components/Settings/VaultSettingsTab.tsx:63-89, app/src/renderer/stores/vaultSettingsStore.ts:4-10, app/src/renderer/components/Settings/Settings.tsx:536, app/src/renderer/App.tsx:523
Status: [OFFEN]
**Stimmt.** Zwei unverbundene Ebenen ohne erkennbare Erklärung:
- Unter Einstellungen → Module (`Settings.tsx:536`) zählt nur `email.enabled` (global) und `email.accounts.length > 0` → Anzeige „aktiv · 1 Konto“.
- Unter Einstellungen → Vault (`VaultSettingsTab.tsx:30,34`) zählt `features.filter(f => f.globallyConfigured && vaultFeatures[f.key]).length`. Weil `DEFAULT_FEATURES.email` (`vaultSettingsStore.ts:6`) für jeden neuen Vault `false` ist und `EmailSettingsTab.tsx` weder beim Anlegen eines Kontos den Schalter für den aktuellen Vault anbietet noch darauf hinweist, steht dort „0 von 5 aktiv“ mit ausgeschaltetem E-Mail-Schalter — und `App.tsx:523` überspringt Setup und Auto-Fetch stillschweigend.

Vorschlag (klein):
1. In `EmailSettingsTab.tsx` (beim Einrichten/Anzeigen von Konten) eine sichtbare Zeile/Hinweis ergänzen, wenn `!vaultFeatures.email`: „E-Mail ist für diesen Vault noch ausgeschaltet“ samt Direkt-Knopf „Für diesen Vault einschalten“ (`setFeatureActive('email', true)`).
2. In `VaultSettingsTab.tsx:63,71-76` klarer kennzeichnen, dass ein global eingerichtetes Feature hier nur noch pro Vault zugeschaltet wird (z. B. „Global eingerichtet — für diesen Vault aus“), statt nur „0 von 5 aktiv“ ohne Kontext.

### F21 — B13: Hinweis auf der Agent-Karte nennt `llama.cpp` nicht
Schwere: niedrig
ADR-Stelle: app/src/renderer/utils/i18n/agentCard.ts:168, app/src/renderer/utils/i18n/agentCard.ts:346, app/src/renderer/utils/i18n/agentCard.ts:104, app/src/renderer/utils/i18n/agentCard.ts:285
Status: [OFFEN]
**Stimmt.** `agentCard.duration` (`agentCard.ts:168`, englisch `:346`) lautet wörtlich: *„Große Modelle über Ollama oder LM Studio können einige Minuten brauchen. …“* — `llama.cpp` (und PolyStrata) fehlen. Dasselbe gilt übrigens für `agentCard.noLocalModel` (`agentCard.ts:104`, englisch `:285`), das ebenfalls nur „Ollama bzw. LM Studio“ nennt statt `{runtime}` zu nutzen (obwohl `AgentView.tsx:1154` `{ runtime: runtimeLabel }` bereits übergibt!).

Vorschlag (klein): `agentCard.duration` neutral formulieren („Große Modelle auf diesem Rechner können einige Minuten brauchen. …“ — dann stimmt es für Ollama, LM Studio, PolyStrata und llama.cpp) und in `agentCard.noLocalModel` (`agentCard.ts:104,285`) den bereits übergebenen Platzhalter `{runtime}` verwenden.

### F22 — Zusatzfund: Veraltete Pfadangaben „Einstellungen → Integrationen“ in Fehlermeldungen und Tooltips
Schwere: niedrig
ADR-Stelle: app/src/main/noteAgent/ipc.ts:644, app/src/renderer/components/Shared/ActiveModelBadge.tsx:49, app/src/renderer/components/Shared/ActiveModelBadge.tsx:80
Status: [OFFEN]
Beim Prüfen von Teil B fielen zwei veraltete Navigationspfade auf, die Nutzer in den falschen Tab schicken:
1. `app/src/main/noteAgent/ipc.ts:644` meldet bei fehlendem Webrecherche-Key *„(Einstellungen → Integrationen → Webrecherche)“*, obwohl Webrecherche im Tab „KI & Modelle“ liegt (vier Zeilen darüber auf `:640` steht es bereits richtig).
2. `app/src/renderer/components/Shared/ActiveModelBadge.tsx:49,80` nennt im Tooltip *„Einstellungen → Integrationen“*, obwohl der Klick auf Zeile `:87` längst `{ tab: 'ai' }` („KI & Modelle“) öffnet.

Vorschlag (klein): Beide Stellen auf „Einstellungen → KI & Modelle“ korrigieren.

**Runde 2 — Nachprüfung**

### F23 — Neues Beispiel `ex8` nennt falschen Skill-Namen („Präsentation nach Vorlage“ statt „PowerPoint nach Vorlage“), und `ex7`/`ex8` fordern Anhang bei `need: 'none'`
Schwere: hoch
ADR-Stelle: app/src/renderer/utils/i18n/agentCard.ts:70-76, app/src/renderer/utils/i18n/agentCard.ts:262-268, app/src/renderer/components/Agent/AgentView.tsx:90-91, app/resources/starter-skills/praesentation-nach-vorlage/SKILL.md:2, app/src/main/noteAgent/skills.ts:917-922
Status: [OFFEN]
Bei der Umsetzung von F13 hat sich in `agentCard.ex8` ein neuer Fehler eingeschlichen:
1. Sowohl im Deutschen (`agentCard.ts:74`) als auch im Englischen (`agentCard.ts:265`, dort zusätzlich unübersetzt deutsch) weist der Beispieltext das Modell an: *„Nutze den Skill ‚Präsentation nach Vorlage‘ …“*. Der mitgelieferte Skill in `app/resources/starter-skills/praesentation-nach-vorlage/SKILL.md:2` heißt jedoch **`PowerPoint nach Vorlage`** (Ordner `praesentation-nach-vorlage`). Weil `use_skill` (`skills.ts:917-922`) nur exakt gegen `s.name` oder `s.folderName` vergleicht, schlägt `use_skill({ name: 'Präsentation nach Vorlage' })` im ersten Versuch zwingend fehl (`Skill "Präsentation nach Vorlage" nicht gefunden`).
2. Beide neuen Beispiele (`ex7`, `ex8`) sind in `AgentView.tsx:90-91` mit `need: 'none'` eingetragen, obwohl die Texte ausdrücklich eine angehängte Unterlage verlangen (`ex7`: „Grundlage ist die angehängte Unterlage oder Notiz … Nimm nur, was in der Unterlage steht“). Startet ein Nutzer direkt nach dem Klick auf das Beispiel ohne Anhang, läuft der Auftrag ins Leere.

Vorschlag: In `agentCard.ts:74,265` den exakten Namen `PowerPoint nach Vorlage` einsetzen (im Englischen ggf. mit Verweis auf den Skill-Namen). Bei `ex7`/`ex8` entweder eine eigene Anhangs-Prüfung (`need: 'any'` — mindestens eine Datei oder Notiz) vorsehen oder den Text so formulieren, dass der Agent bei fehlendem Anhang eine passende Notiz aus dem Vault sucht.

### F24 — Tote Suchtreffer in der Einstellungs-Suche bei abgeschalteten Modulen (`ai-agentshell`, `ai-agentcomputer`, `project-rag`)
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1107-1110, app/src/renderer/components/Settings/Settings.tsx:1131-1139, app/src/renderer/components/Settings/Settings.tsx:1940-1945
Status: [OFFEN]
Im Fix zu F09 wurden `ai-agentshell` (`:1107`) und `ai-agentcomputer` (`:1108`) in `searchIndex` aufgenommen, im Filter `:1131-1138` aber nicht an `agentShellModuleOn` bzw. `agentComputerModuleOn` gebunden (anders als `ai-webresearch`/`modules-webresearch`). Da beide Module standardmäßig ausgeschaltet sind, existieren die Karten `<Card anchor="ai-agentshell">` und `<Card anchor="ai-agentcomputer">` (`:1940-1945`) im DOM gar nicht: Wer nach „Shell“, „Rechner-Steuerung“ oder „Kalender“ (Keyword auf `:1108`) sucht, landet im KI-Tab auf keinem Ziel. Dasselbe gilt auf `:1135` für `ai-embedding`, `ai-vault-index` und `ai-vault-followup`, die nur nach `searchEmbedOllama`, nicht aber nach `projectRagOn` gefiltert werden. Zudem fehlt bei `general-update` (`:1110`) ein `anchor` (die Zeile in `GeneralSettingsTab.tsx:215` wird daher nicht angesprungen/hervorgehoben).

Vorschlag: `ai-agentshell` und `ai-agentcomputer` wie `ai-webresearch` gegen `agentShellModuleOn`/`agentComputerModuleOn` gaten (bei ausgeschaltetem Modul Sprung zum Modul-Tab); auf `:1135` zusätzlich `&& projectRagOn` prüfen; in `GeneralSettingsTab.tsx:215` `anchor="general-update"` setzen und in `Settings.tsx:1110` eintragen.

### F25 — Widerspruch bei `llama.cpp`: Vault-Index-Karte samt Petrol-Chat-Folgefragen-Schalter sichtbar, während `localSetup.llamacpp.stays` und `vaultTurn.ts` dem widersprechen
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1883-1891, app/src/renderer/utils/i18n/localSetup.ts:30, app/src/renderer/utils/i18n/localSetup.ts:70, app/src/main/petrolChats/vaultTurn.ts:167-168
Status: [OFFEN]
Der Fix zu F07 zeigt die Suchmodell-Auswahl (`Settings.tsx:1767`, `checkOllamaConnection` läuft in `:1160` auch bei `isLm` — verifiziert) und die Vault-Index-Karte (`:1883`) nun auch bei `llama.cpp` an. Dadurch entsteht auf derselben Seite ein direkter Widerspruch:
1. Oben in `LocalSetupCard` sagt `localSetup.llamacpp.stays` (`localSetup.ts:30`, en `:70`) weiterhin wörtlich: *„Der Schalter ‚Notizen‘ im Chat und der Vault-Index brauchen lokal Ollama als gewählte Laufzeit.“* — direkt darunter lässt sich der Vault-Index nun aber unter `llama.cpp` einschalten und aufbauen (was für `vault_search` im Agenten tatsächlich über Ollama funktioniert).
2. In derselben Vault-Index-Karte (`Settings.tsx:1887-1889`) steht der Schalter `petrolChat.vaultFollowUpLabel` („Folgefragen zu Notizen eigenständig machen“), der ausschließlich für „Notizen“ im Petrol-Chat wirkt — und genau dieser Weg lehnt `llama.cpp` (`backend === 'lm-studio'`) in `vaultTurn.ts:167-168` weiterhin ab.

Vorschlag: `localSetup.llamacpp.stays` (`localSetup.ts:30,70`) präzisieren (Vault-Index und Einbettungen laufen weiter über Ollama; nur der Schalter „Notizen“ im Chat braucht lokal Ollama oder eine freigegebene Cloud) und den Schalter `petrolVaultFollowUp` bei `isLm` kurz mit Hinweis versehen oder ausblenden.

### F26 — Zwei Restlücken in als `[ADRESSIERT]` gemeldeten Sicherheits-/Routen-Fixes (`lmstudio-embeddings` ohne `redirect: 'error'`, `NotesChat` ohne Fokus-Re-Check und mit defektem `{runtime}`)
Schwere: mittel
ADR-Stelle: app/src/main/index.ts:7316-7324, app/src/renderer/components/NotesChat/NotesChat.tsx:130-147, app/src/renderer/components/NotesChat/NotesChat.tsx:1240
Status: [OFFEN]
1. **F01-Reststelle (`lmstudio-embeddings`):** In `main/index.ts:7316` sendet `ipcMain.handle('lmstudio-embeddings', …)` Notiztext per `POST` an `${getLMStudioUrl(port)}/v1/embeddings` — hier fehlt `redirect: 'error'` weiterhin (ebenso bei den reinen Metadaten-Abfragen `:6972,6985,7366` und `localServerProps.ts:16`).
2. **F02-Reststellen (`NotesChat.tsx`):** `NotesChat.tsx:130-147` nimmt zwar jetzt `lmStudioPort` in `routeKey` und `noteAgentRoutePreflight` auf, hört aber (anders als `PetrolChat.tsx:372-380` und `AgentView.tsx:278-279`) nicht auf `focus` / `mindgraph:settingsClosed`, sodass ein Serverwechsel auf demselben Port im offenen Notiz-Chat unbemerkt bleibt. Zudem ruft `NotesChat.tsx:1240` `t('agentCard.routeLmStudio')` ohne `{ runtime }` auf — im UI erscheint bei `unverified` wörtlich `Über {runtime} auf diesem Rechner …`.

Vorschlag: In `main/index.ts:7316` `redirect: 'error'` ergänzen; in `NotesChat.tsx:132-147` den `focus`/`mindgraph:settingsClosed`-Refresh analog zu `PetrolChat.tsx` nachziehen und auf `:1240` `{ runtime: localServerName(llmSettings.localServer) }` übergeben.

### F27 — Unvollständiger Fix bei F22 (`ActiveModelBadge.tsx:49`), Rest-Emoji bei F15 (`ModelRamWarning.tsx:34`) und fehlende interne Schrittnamen in `agentStepLabels.ts`
Schwere: niedrig
ADR-Stelle: app/src/renderer/components/Shared/ActiveModelBadge.tsx:49, app/src/renderer/components/Shared/ModelRamWarning.tsx:34, app/src/shared/agentStepLabels.ts:8-43, app/src/main/noteAgent/loop.ts:847-901, app/src/main/noteAgent/skills.ts:424, app/src/main/noteAgent/skills.ts:624
Status: [OFFEN]
Drei kleine Nacharbeiten aus Runde 1:
1. **F22 unvollständig:** `ActiveModelBadge.tsx:80` und `noteAgent/ipc.ts:644` wurden korrigiert, aber `ActiveModelBadge.tsx:49` sagt weiterhin `'Modul-Override (Einstellungen → Integrationen)'` statt `KI & Modelle`.
2. **F15 Rest-Emoji:** `ModelRamWarning.tsx:34` (gerendert direkt unter dem Standardmodell in `Settings.tsx:1752`) enthält weiterhin das Emoji `⚠️`.
3. **F12 `agentStepLabels.ts`:** Alle 31 registrierten Werkzeuge sind sauber abgedeckt, aber die vier internen `onStep`-Schlüssel `'modell'` (`loop.ts:847,852,858`), `'ausgabe'` (`loop.ts:901`), `'texterkennung'` (`skills.ts:424`) und `'bild'` (`skills.ts:624`) fehlen in `LABELS` und erscheinen kleingeschrieben bzw. auf Englisch unübersetzt.

Vorschlag: `ActiveModelBadge.tsx:49` auf `Einstellungen → KI & Modelle` ändern, `⚠️` in `ModelRamWarning.tsx:34` entfernen (oder durch `!` ersetzen) und die vier fehlenden Schlüssel (`modell`, `ausgabe`, `texterkennung`, `bild`) in `shared/agentStepLabels.ts` (de + en) ergänzen.

### F28 — Sammelbefund Runde 2: Bestätigte Fixes, Prüfung der Detailpunkte und Bewertung der Ablehnungen
Schwere: niedrig
ADR-Stelle: app/src/main/llm/chatClient.ts:198-217, app/src/main/index.ts:5730-5782, app/src/shared/localServer.ts:54-78, app/src/shared/llmTelemetry.ts:196-232, app/src/main/noteAgent/skillBlocks.ts:58-121, app/src/main/noteAgent/loop.ts:267-268, app/src/main/noteAgent/loopRulesOptIn.test.ts:58-131
Status: [OFFEN]
**Sauber behoben (bestätigt):** `F05` (`LocalSetupCard`, Zustand-Selektor gibt Primitiv zurück — kein Render-Loop), `F06` (`AgentRunPanel` `sawRunning`-Übergang), `F11` (`tryStart` + `openTargetPicker` ohne Click-Outside-Konflikt), `F14` (`.sui-hero` `flex-wrap`), `F16` (`Modell löschen` im Verwaltungs-Aufklapper), `F18` (Webrecherche-Modulbeschreibung), `F20` (`EmailSettingsTab`-Hinweis samt Direktknopf), `F21` (`agentCard.duration` & `noLocalModel`).

**Prüfung der explizit angefragten Detailpunkte:**
- **`redirect: 'error'` (`chatClient.ts:198-217`, `main/index.ts:5731,7078,7223`):** Electron 42 `net.fetch` (`app/package.json:146`, `electron.d.ts:10171`) setzt WHATWG-Fetch um (`redirect: 'error'` wirft bei 3xx, `TRANSIENT_NET_ERROR` greift nicht → kein Retry). Dass `isLoopbackUrl` auch lokales Ollama (`localhost:11434`) erfasst, ist unschädlich und datenschutzseitig sinnvoll (Ollama leitet `/api/chat` und `/api/generate` nicht um); Cloud-URLs bleiben unberührt.
- **`llamaCppServesModel` (`shared/localServer.ts:73-78`):** Trifft `--alias`, `-hf` und `-m`-Dateinamen/Pfade korrekt. Zwei unkritische Fail-Closed-Kanten (stufen dann auf `unverified` zurück): Windows-Pfadtrenner`/`Groß-Kleinschreibung (`C:/…` vs. `C:\…`) sowie sehr alte `llama-server`-Builds ohne `model_alias` in `/props` bei gesetztem `--alias`/`-hf`.
- **Geänderte Strom-Schleifen (`main/index.ts:5747-5781`, `:7245-7278`):** Einmalige Erfassung über `lastTimings` nach dem Ende funktioniert; `buffer += done ? '\n' : …` wertet auch einen Rest ohne abschließendes `\n` sauber aus (verbessert nebenbei auch den Ollama-Zweig, ohne ihn doppelt zu zählen).
- **Neue Rechnung in `fromLocalServerResponse` (`shared/llmTelemetry.ts:206-232`):** Algebraisch konsistent (`promptTokens - cachedTokens === prompt_n`, `promptTokensPerSecond` rechnet immer mit `prompt_n`); nur der alte Kommentar auf `:228` ist leicht veraltet.
- **`addMissingSkillBlocks` (`skillBlocks.ts:58-121`):** `<style>`-Beschränkung und `copied >= MIN_SHARED_CLASSES` beheben die Hilfsregel-Falle sauber. Nebenwirkung zur Kenntnis: Ein reiner `<script>`/`<div>`-Block ganz ohne `<style>` hat nun `classesDefinedIn(block).size === 0` und wird nie ergänzt.
- **`loop.ts:267-268` und `loopRulesOptIn.test.ts`:** Nur die zwei Prompt-Zeilen zu „Staging“ geändert; in `loopRulesOptIn.test.ts` wurden genau die 4 betroffenen Systemprompt-/Verlaufs-Hashes neu erhoben, alle Werkzeug- und Ergebnis-Hashes blieben unverändert. Regelwerk-Opt-in unberührt.

**Bewertung der Ablehnungen und Teilantworten:**
- **`lstat` (F01):** Stichhaltig — der Hugging-Face-Cache speichert GGUF-Dateien als Symlinks auf `blobs/`; `lstat` würde die eigene Einrichtung brechen.
- **`firstTokenMs` (F04):** Stichhaltig — „1. Wort“ misst konsistent zu Ollama (`main/index.ts:5766`) das erste sichtbare Wort.
- **`F03` Punkte 1 & 2:** Für den Agent-Loop als dokumentierte Grenze vertretbar; im direkten `lmstudio-chat` bleibt festzuhalten, dass der Main dort gar nicht prüft (nur Renderer-Preflight, immerhin jetzt mit Fokus-/Einstellungs-Refresh).
- **`F08` Position/Zweitblock:** Als dokumentierte Grenze für das Best-Effort-Fangnetz vertretbar.
- **`F19` Überschriften-`?`:** Stichhaltig — `petrolWebCheckMarks` ist standardmäßig `false`, und `markKind(['heading']) === 'other'` ist eine bewusst getestete Vorfestlegung für Nutzer, die die strikte Quellenkritik ausdrücklich einschalten.

Vorschlag: `F23`–`F27` abarbeiten (alle klein und lokal begrenzt); danach ist der Stand rund.

## Claude-Antwort

Runde 1, 12.12.2026. Der Nutzer hat mit dem Prüfauftrag zugleich das Beheben beauftragt („behebt zusammen alle offenen Probleme“). Alle Befunde am Code nachgeprüft. Belege: Typprüfung, 5354 Tests, Build grün; Gegenprobe in der Test-Instanz (Testprofil, 1440 × 900, ein Lauf mit qwen4-35b-a3b über llama.cpp).

- **F01 [ADRESSIERT, Rest als Grenze dokumentiert]** Trägt. Umgesetzt: nur wörtlich `127.0.0.1`/`[::1]` ohne Benutzer, Pfad, Abfrage (`main/llm/localServerProps.ts`); `redirect: 'error'` bei der Prüfung und auf allen lokalen Aufrufen (`chatClient.ts` `chatFetch` für Loopback-Adressen, drei Stellen in `main/index.ts`); das angefragte Modell muss das laut `/props` geladene sein (`llamaCppServesModel`, getestet). **Nicht übernommen:** `lstat` — der Hugging-Face-Zwischenspeicher legt jedes Modell als Verknüpfung ab, die mitgelieferte Einrichtung fiele sonst durch. **Bleibt offen und steht so in `.claude/rules/local-servers.md`:** `--rpc`, Tunnel/Programm, das sich als llama.cpp ausgibt, Modelldatei auf Netzlaufwerk. Unterschiedliche Netzwerk-Stacks: Chromium umgeht Proxys für Loopback von sich aus; nicht geändert.
- **F02 [ADRESSIERT]** Trägt in allen drei Punkten. Vorabprüfung nimmt `lmStudioPort`; Port steht im Schlüssel (Agent-Tab, Chat, Notizen-Chat, Onboarding-Hinweis); der Chat prüft bei Fokus und nach dem Schließen der Einstellungen neu; Anzeige nennt bei geprüftem Weg `providerLabel`. Punkt 3 (kein Ollama-Weg wird freigeschaltet) deckt sich mit meiner Prüfung.
- **F03 [TEILWEISE]** Punkt 3 umgesetzt (`runPetrolRoute` stuft nur noch Ollama ein). Punkte 1 und 2 nicht: Mit fester Loopback-Adresse und ohne Weiterleitung bliebe als Lücke nur, dass während eines Laufs ein anderer Server denselben Port übernimmt. Eine Nachprüfung vor jedem Senden kostet je Runde einen Abruf; zurückgestellt, als Grenze dokumentiert.
- **F04 [TEILWEISE]** Umgesetzt: Zeiten werden je Strom einmal nach dem Ende erfasst, der Rest ohne Zeilenende wird ausgewertet (beide Ströme); Lesegeschwindigkeit rechnet immer mit `prompt_n`, fehlendes `cache_n` wird abgeleitet (Tests). **Abgelehnt:** `firstTokenMs` auf Denk-Token — „1. Wort“ meint das erste sichtbare Wort. `predicted_n === 0` bleibt ohne Eintrag (keine Messung). **Offen:** Bezeichnung „lokal“ in der Kostenbilanz für jeden `lmstudio`-Eintrag — gemeint ist „kein abgerechneter Aufruf“; eine Umbenennung ist eine eigene Entscheidung.
- **F05 [ADRESSIERT]** Warnung nur, wenn der Anbieter für Chat oder Auftrag wirklich freigegeben und „nur auf diesem Rechner“ aus ist; unbekannter Wert ergibt keine Warnung; genannt wird das verbundene Modell.
- **F06 [ADRESSIERT]** Sprung nur beim Übergang laufend → fertig.
- **F07 [ADRESSIERT]** Suchmodell-Auswahl und Vault-Index hängen an `embeddingsOverOllama`; Suchindex-Einträge entsprechend. Am Fenster bei llama.cpp gesehen.
- **F08 [TEILWEISE]** Klassen nur noch aus `<style>`; eine einzelne eigene Hilfsregel verhindert die Ergänzung nicht mehr, ein abgeschriebener Block (≥ 3 seiner Klassen selbst gestaltet) weiterhin (Tests angepasst). **Nicht geändert:** Einfügeposition (für `cheatsheet` am Anfang geprüft; für die Broschüre fehlt ein belegter Fall) und die Schwelle für den Zweitblock (bekannte, dokumentierte Grenze).
- **F09 [ADRESSIERT]** Elf neue Einträge und Alltagswörter; am Fenster: Websuche, Internet, Kontextfenster, Datenschutz, Hausdesign, Logo, Passwort, Drucken, Update, Speicher treffen. Kalender und Backup haben keine Einstellungsseite — kein Eintrag.
- **F10 [TEILWEISE]** Sprungleiste oben auf der Seite. Aufteilung in Unterseiten: offen, größerer Umbau.
- **F11 [ADRESSIERT]** Startknopf öffnet die Ordnerauswahl, wenn nur der Zielordner fehlt. Keine Vorbelegung (Codex F11 gewahrt).
- **F12 [TEILWEISE]** Umgesetzt: „Suchmodell für ähnliche Notizen“, E-Mail-Hinweis ohne „untrusted Input“, MLX-Satz ohne „GGUF“, Klartext für Protokollschritte (`shared/agentStepLabels.ts`, interner Name als Tooltip), „Platz zum Lesen: 29 % belegt“ mit Token-Zahl als Zusatz, Systemregel gegen „Staging“ im Abschlusstext (Prüfsummen in `loopRulesOptIn.test.ts` bewusst neu erhoben). Im einen Lauf danach stand „liegt zur Übernahme bereit“. **Offen:** „Vault“ (Begriffsentscheidung des Nutzers), „Runde n von 20“.
- **F13 [ADRESSIERT]** Zwei Beispiele nennen Skills beim Namen (Cheat-Sheet, Präsentation); Hausdesign über die Suche erreichbar. Eigener Reiter: offen.
- **F14 [ADRESSIERT]** Statuskarte bricht die Knöpfe in eine eigene Zeile um.
- **F15 [ADRESSIERT]** Marker als Text („MLX“, „★“), Verdict-Zeichen ✓ ! ✕ ?, doppelte Symbole und führendes „=“ entfernt.
- **F16 [ADRESSIERT]** „Modell löschen“ steht im Aufklapper „Modelle herunterladen oder löschen“.
- **F17 [OFFEN]** Trägt. Brain/Gehirn und du/Sie sind Entscheidungen des Nutzers; nichts geändert.
- **F18 [ADRESSIERT]** Modulbeschreibung nennt Tavily, Linkup, SearXNG.
- **F19 [TEILWEISE]** Hinweistext umformuliert, Aussage unverändert. **Nicht geändert:** „?“ hinter Überschriften — die Marken sind standardmäßig aus, und `markKind(['heading']) === 'other'` ist eine getestete Entscheidung einer früheren Prüfung.
- **F20 [ADRESSIERT]** E-Mail-Reiter zeigt „für diesen Vault ausgeschaltet“ mit Knopf zum Einschalten.
- **F21 [ADRESSIERT]** Beide Texte ohne Laufzeitnamen.
- **F22 [ADRESSIERT]** Beide Pfadangaben korrigiert.

**Runde 2, 12.12.2026** — alle fünf Nacharbeiten am Code bestätigt und behoben; Typprüfung, 5354 Tests, Build grün. Am Fenster nicht erneut geprüft.

- **F23 [ADRESSIERT]** Skillname „PowerPoint nach Vorlage“; beide Beispiele sagen jetzt, was ohne Anhang geschieht (Notizen im Vault suchen), Kachel „Unterlage oder Vault“.
- **F24 [ADRESSIERT]** Treffer für Shell, Rechner-Steuerung, Suchmodell, Vault-Index und Folgefragen nur, wenn die Karte existiert; „Update“ springt zur Zeile; „Kalender“ als Suchwort gestrichen.
- **F25 [ADRESSIERT]** Kartentext sagt: Vault-Index läuft weiter über Ollama, nur der Schalter „Notizen“ braucht Ollama als Laufzeit. Folgefragen-Schalter beim lokalen Server ausgeblendet.
- **F26 [ADRESSIERT]** `redirect: 'error'` auch bei `lmstudio-embeddings`; Notizen-Chat prüft bei Fokus und nach den Einstellungen neu und füllt `{runtime}`. Die reinen Abfragen der Modellliste bleiben ohne (kein Inhalt im Aufruf).
- **F27 [ADRESSIERT]** Pfadangabe, Warnzeichen und vier interne Schrittnamen.
- **F28** Zur Kenntnis. Die genannte Nebenwirkung (Block ganz ohne `<style>` wird nie ergänzt) bleibt: ohne Stilregeln gibt es kein Merkmal, an dem die Zugehörigkeit zur Seite erkennbar wäre.

**Nutzerentscheidung 12.12.2026 zu F17 und F12:** „Gehirn“, „du“, „Vault“ bleibt. Umgesetzt: alle deutschen Oberflächentexte mit „Sie“-Anrede auf „du“ (vor allem externe Werkzeuge, Anmeldeseiten, Netzfreigaben, Workflows); „Brain“ in deutschen Oberflächentexten durch „Gehirn“ ersetzt, die Knöpfe in der Titelleiste folgen jetzt der Sprache. Unverändert: Ordnername `800 - 🧠 brain`, Notiztyp `brain-day`, Texte an das Modell (Prompts), der eingefrorene Telegram-Teil, Messnotizen der Kompatibilitäts-Matrix, die englische Oberfläche („Brain“), und die Anrede in erzeugten Mails (dort gilt weiter „Sie“).

Nicht geprüft: Windows, LM Studio und PolyStrata am Fenster; englische Oberfläche; Verhalten bei einer echten Weiterleitung (nur per Code belegt); der neue Systemprompt-Satz über mehr als einen Lauf.

## Status

Runde 1: 22 Befunde von agy, beantwortet und umgesetzt (12.12.2026). Uncommittet, Abnahme durch den Nutzer offen. Runde 2: Nachprüfung durch agy, sechs Befunde (F23–F28), fünf Nacharbeiten behoben.
