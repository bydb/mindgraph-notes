# Notiz-Agent: Ausgabegrenze bei Cloud-Läufen

## Aufgabe

Nachträgliche Prüfung von drei Commits auf `master` (07.12.2026, bereits gepusht):

- `44ad5f57` Abbruch an der Ausgabegrenze nennt den wahren Grund und rät zum Aufteilen
- `5f2103af` Ausgabegrenze je Cloud-Antwort nach Modellkatalog statt fest 8192
- `75560d02` Ausgabegrenze aus dem Katalog gilt auch für LLMBase

Gesucht sind Löcher, nicht Bestätigung: Fälle, in denen die neue Regel einen Lauf verschlechtert,
teurer macht als nötig, eine falsche Meldung zeigt oder still etwas anderes tut als behauptet.

### Runde 4 (08.12.2026) — Streaming, Kostengrenze, Stillstandsgrenze

Nachträgliche Prüfung von fünf Commits auf `master` (bereits gepusht). Seit ihnen läuft JEDER
Cloud-Lauf des Notiz-Agenten über den neuen Weg; gemessen ist nur `deepseek-v4.1-flash` mit einem
Auftrag. Neue Findings ab **F17** im Abschnitt „Codex-Findings“ anhängen.

- `c8bf4c38` Kostengrenze je Cloud-Lauf — `app/src/shared/agentCostLimit.ts`, Prüfung in
  `app/src/main/noteAgent/loop.ts` (Suche `costLimitReached`), Wert aus `app/src/main/noteAgent/ipc.ts`
  (`noteAgentCostLimitUsd`), Karte `app/src/renderer/components/Settings/AgentCostLimitCard.tsx`
- `d5f08a7b` Cloud-Werkzeugaufrufe gestreamt — `app/src/main/llm/chatClient.ts`
  (`readToolCallStream`, `chatWithToolsViaOpenAiCompatible`), Fortschrittszeile in `loop.ts`
  (`onStreamProgress`), Tests `app/src/main/llm/chatClient.toolStream.test.ts`
- `6bf63b81` Protokollfehler im Strom gilt als Abriss — `TRANSIENT_NET_ERROR` in `chatClient.ts`
- `bc461190` Stillstandsgrenze — `STREAM_IDLE_LIMIT_MS`, `StreamStalledError`, `readOrStall`
- (`72d794c6` Denkbudget nur als Kontext; war nicht Gegenstand einer Prüfrunde)

Gesucht sind Löcher, nicht Bestätigung. Besonders:
1. Setzt `readToolCallStream` wirklich denselben Körper zusammen wie `stream: false` — bei anderen
   Anbietern/Modellen als DeepSeek (fehlender `index`, Aufruf-Kennung erst spät, Argumente als Objekt
   statt Text, `finish_reason` nur im letzten Stück, Verbrauch fehlt trotz `stream_options`,
   Anbieter lehnt `stream_options` ab)?
2. Was passiert mit Kostenbilanz, Kostengrenze und `isCloudOutputCut`, wenn im Strom KEIN Verbrauch kommt?
3. Wiederholung nach Abriss/Stillstand: Doppelkosten, Restzeit-Rechnung, Zusammenspiel mit der
   Wiederholung in `chatFetch`, Verhalten bei Nutzer-Abbruch und bei Zeitüberschreitung (trifft die
   Meldung in `ipc.ts` noch zu, wenn der Fehler jetzt beim Lesen statt beim `fetch` entsteht?).
4. Stillstandsgrenze: kann sie einen gesunden Aufruf treffen (lange Denkphase ohne Lebenszeichen,
   Wartezeit vor dem ersten Byte, Zeitgeber-Leck, `reader.cancel()` während eines offenen `read()`)?
5. Kostengrenze: Umgehungen und falsche Anhalte-Fälle (Hilfsaufrufe wie Verdichtung und
   `folder_digest` zählen sie mit?, Aufrufe ohne Preis, Fortsetzung, Webrecherche-Läufe, Verhalten
   bei schon fertigen Ergebnissen — das Antwortfeld ist gesperrt, solange ein Ergebnis offen ist).
6. Betrifft der neue Weg andere Aufrufer von `chatWithTools` (Telegram-Agent, Petrol-Chat,
   Workflows), die nicht mitgetestet wurden?

## Kontext/Anker

**Auslöser.** Lauf `run-4e4109975cca0862` (07.12.2026, `google/gemini-4-neon` über OpenRouter):
Auftrag „Lehrgang in einer Datei, vom Einfachen zum Schweren, mit Aufgaben und Grafiken“. Zwei
Aufrufe endeten bei exakt 8192 Ausgabe-Token, der Lauf brach ohne Ergebnis ab (0,46 USD). Die
Meldung riet zu einem „Modell mit längerer Ausgabe“, obwohl die App die Grenze setzt, und der
Begriffsnetz-Hinweis nannte „Modell hat das Zeichenwerkzeug nicht erfolgreich aufgerufen“.

**Was geändert wurde (Anker gegen den echten Code):**

1. Ausgabegrenze nach Katalog — `app/src/shared/contextBudget.ts:42` (`CLOUD_OUTPUT_CAP_MAX = 32_768`)
   und `:50` (`chooseCloudOutputCap`): Katalogwert des Modells, höchstens 32 768, höchstens ein
   Viertel des Fensters, nie unter dem bisherigen Wert; ohne Katalogfenster bleibt es bei 8192.
2. Einsatzstelle — `app/src/main/noteAgent/loop.ts:520`: überschreibt `chatOptions.maxTokens` nur
   bei Cloud und `contextWindow.source === 'catalog'`. Untergrenze weiter aus
   `app/src/main/noteAgent/ipc.ts:578` (`maxTokens: 8_192`).
3. Katalogwert — `app/src/main/llm/cloudPricing.ts:63` (`top_provider.max_completion_tokens`,
   Rückfall `max_output_length`), `:102` (`getModelMaxOutput`), `app/src/main/llm/chatClient.ts:1176`
   (`catalogMaxOutputTokens`).
4. Zeitgrenze eines Cloud-Aufrufs 20 statt 10 Minuten — `app/src/main/noteAgent/loop.ts:280`.
5. Meldungen — `app/src/main/noteAgent/outputCut.ts:36` (`cutToolCallMessage`, Aufteil-Rat nur für
   `SPLITTABLE_TOOLS`, `:33`), `:53` (`cutTextMessage`), `:73` (`repeatedCutMessage`, Cloud-Fassung
   mit `cloudCap`). Aufrufe in `loop.ts:752`, `:758`, `:761`.
6. Formathinweise — `app/src/main/noteAgent/loop.ts:404` (`endedByOutputCut`), gesetzt in `:746`,
   gelesen in `pptxHint` und `mindmapHint` direkt darunter.
7. Tests — `app/src/main/noteAgent/loopOutputCut.test.ts`, `app/src/shared/contextBudget.test.ts`,
   `app/src/main/noteAgent/loopImageView.test.ts`.

**Messung, auf die sich die Änderung stützt.**

- Telemetrie des Nutzers, Cloud-Läufe des Notiz-Agenten seit 02.09.2026: 141 Läufe, 1278 Aufrufe;
  17 Läufe mit mindestens einem abgeschnittenen Aufruf, davon 4 fehlgeschlagen; in 12 von 22
  abgeschnittenen Aufrufen 3000 bis 8192 Token allein für Denkschritte.
- Gegenprobe am selben Auftrag, selbe zwei Unterlagen, abgeschotteter Test-Vault:

| Grenze | Modell | Lauf | Ausgang | Dauer | Kosten |
|---|---|---|---|---|---|
| 8192 | gemini-4-neon | Original | gescheitert | 330 s | 0,46 USD |
| 8192 | gemini-4-neon | Vorlauf (noch ohne Aufteil-Rat bei Textabbruch) | gescheitert | 191 s | 0,43 USD |
| 8192 | gemini-4-neon | A1 | gescheitert | 197 s | 0,44 USD |
| 32 768 | gemini-4-neon | B1 | fertig, HTML + Begriffsnetz | 247 s | 0,51 USD |
| 32 768 | gemini-4-neon | B2 | fertig, zwei HTML-Teile, kein Begriffsnetz | 573 s | 1,14 USD |
| 32 768 | gemini-4-neon | B3 | fertig, HTML + Begriffsnetz | 260 s | 0,57 USD |
| 32 768 | deepseek-v4.1-flash | D1 | fertig, HTML + Begriffsnetz | 322 s | 0,04 USD |

  In B2 und D1 stieß je ein Aufruf auch an die neue Grenze (32 000 Token, davon 15 752 bzw. 18 202
  Denkschritte). Ein weiterer B-Versuch brach mit `ERR_CONNECTION_RESET` ab, bevor geschrieben wurde.

**Bekannte Schwächen der Messung (bitte mitprüfen, nicht nur zur Kenntnis nehmen):**

- Die Arme sind nicht sauber gepaart: drei Fehlschläge bei 8192 stammen aus drei leicht
  verschiedenen Ständen der Meldungen; die Projektregel verlangt eine Variable, gepaarte Seeds,
  mindestens drei Wiederholungen.
- Nur ein Auftrag, zwei Modelle. Kein Lauf über LLMBase, keiner mit Websuche, keiner mit Fortsetzung.
- Ob der Aufteil-Rat hilft, ist nur an B2 (ein Lauf) belegt.

**Fragen an den Prüfer.**

- Trifft `chooseCloudOutputCap` Fälle, in denen ein Lauf schlechter wird als vorher (kleines
  Fenster, Modell mit kleiner Ausgabe, Anbieter lehnt `max_tokens` über seinem Wert ab)?
- Budget: `createContextBudget` reserviert `maxTokens` als Ausgabe-Reserve. Verschiebt die höhere
  Reserve Verdichtung, Lesesperren oder den Überlauf-Wächter spürbar?
- Folgelauf/Fortsetzung, verspäteter Katalog (`upgradeContextWindow`), Web-Lauf, Petrol-Chat und
  andere Verbraucher von `maxTokens`: gilt überall noch, was die Kommentare behaupten?
- Zeitgrenze 20 Minuten ohne Streaming: neue Risiken (hängender Aufruf, Kosten, Abbrechen)?
- Meldungen: Ist eine der neuen Aussagen in einem Fall falsch (z. B. `cloudCap` bei LLMBase,
  `endedByOutputCut` bei fertigem Teilergebnis, Aufteil-Rat bei Werkzeugen mit Ein-Datei-Vertrag)?
- Kostenrisiko: Reicht die Obergrenze 32 768, oder fehlt eine Bremse für Denkschritte?

## Codex-Findings

### F01 — Abbruch- und Teilergebnis-Meldungen enthalten seit der modellabhängigen Grenze falsche Aussagen
Schwere: hoch
Stelle: app/src/main/noteAgent/outputCut.ts:73
Status: [OFFEN]
Commit `44ad5f57` formulierte `repeatedCutMessage` unter der Annahme einer festen 8.192-Grenze für alle Cloud-Modelle (`app/src/main/noteAgent/outputCut.ts:25-26,73-81`): „Bei Cloud-Modellen begrenzt die App jede einzelne Antwort auf … Token; die Denkschritte des Modells zählen mit. Ein anderes Cloud-Modell ändert daran nichts.“ Commit `5f2103af` machte `maxTokens` unmittelbar danach modell- und katalogabhängig (`app/src/main/noteAgent/loop.ts:519-521`), ließ Meldung und Kommentar jedoch unverändert. Die Aussage ist dadurch in vier realen Fällen falsch:
1. Bei einem Modell mit kleinerem Katalogwert (z. B. 16.384), kleinerem Fenster (z. B. 64k → 12.000) oder `source === 'assumed'` (8.192) hebt ein anderes Cloud-Modell die Grenze sehr wohl bis auf 32.000 Token an.
2. Bei einem stark denkenden Modell (12 von 22 Telemetriefällen; B2 mit 15.752 und D1 mit 18.202 Denk-Token) widerspricht der Satz sich selbst: ein Modell ohne oder mit sparsameren Denkschritten ändert das Ergebnis auch bei identischem `cloudCap`.
3. `app/src/main/noteAgent/loop.ts:752` übergibt blind `chatOptions.maxTokens`, ohne `result.usage?.completionTokens` zu prüfen. Schneidet der Anbieter unterhalb von `cloudCap` ab (etwa bei `catalogMaxOutput = 4.096`, das von `chooseCloudOutputCap` auf 8.192 hochgezogen wird, oder bei einem ZDR-Endpunkt mit engerem Limit als `top_provider`), schiebt die App die Schuld fälschlich auf ihre eigene Obergrenze.
4. Bei verspätetem Katalog (siehe F03) bleibt `cloudCap` bei 8.192 — schon ein zweiter Lauf mit demselben Modell bei warmem Cache bekäme 32.000.

Auch `CUT_AFTER_RESULT_NOTE` (`app/src/main/noteAgent/outputCut.ts:65-67`) passt in drei Fällen nicht: Im Cloud-Lauf nennt sie weiter das Modell statt App-Grenze/Denkschritten; beim ersten Cut in der letzten Iteration (`outputCuts === 1 && iteration >= maxIterations`, `app/src/main/noteAgent/loop.ts:742`) behauptet sie fälschlich „wiederholt“; und wenn das Modell dem neuen Aufteil-Rat folgte (`Teil 1` geschrieben, `Teil 2` zweimal abgeschnitten → `resultDone === true`), behauptet sie „Die bisher erzeugten Ergebnisse sind vollständig“, obwohl nur ein Teilstück vorliegt. Zudem überdeckt `endedByOutputCut` (`app/src/main/noteAgent/loop.ts:410-411,436-437`) im `pptxHint` den Zweig `run.results.size > 0`: schrieb der Agent statt `.pptx` ein anderes Format und brach erst beim Schlusstext ab, meldet der Hinweis fälschlich, der Lauf habe vor der Präsentation an der Ausgabegrenze geendet.

Vorschlag: `repeatedCutMessage` nach Ursache differenzieren (App-Deckel von 32.000 wirklich erreicht vs. Modell-/Katalogwert niedriger vs. `completionTokens < cloudCap`), den Satz „Ein anderes Cloud-Modell ändert daran nichts“ durch eine ehrliche Aussage zu Denk-Token und Modellgrenze ersetzen, `CUT_AFTER_RESULT_NOTE` bei `outputCuts === 1` und Cloud-Lauf anpassen sowie den veralteten Kommentar `app/src/main/noteAgent/outputCut.ts:25-26` korrigieren.

### F02 — `chooseCloudOutputCap` verletzt eigene Invariante bei kleinen Modellen und macht `CLOUD_OUTPUT_CAP_MAX` unerreichbar
Schwere: mittel
Stelle: app/src/shared/contextBudget.ts:50
Status: [OFFEN]
`chooseCloudOutputCap` weist zwei konkrete Abweichungen zwischen Code, Doku und Realität auf:
1. **Widerspruch bei kleinen Katalogwerten und ZDR-Abweichung:** Der Doc-Kommentar verspricht „Nie unter `fallback` …, nie über dem Katalogwert des Modells“ (`app/src/shared/contextBudget.ts:45-46`). Die Formel `Math.max(fallback, Math.floor(Math.min(catalogMaxOutput, CLOUD_OUTPUT_CAP_MAX, window.tokens / 4)))` (`app/src/shared/contextBudget.ts:57`) gewinnt jedoch immer mit `fallback`: bei `catalogMaxOutput = 4.096` liefert sie `8.192` (`app/src/shared/contextBudget.test.ts:207-209`) und sendet damit bewusst mehr als den bekannten Katalogwert. Zusätzlich liest `app/src/main/llm/cloudPricing.ts:63` für OpenRouter `top_provider.max_completion_tokens`, während der Agent jeden OpenRouter-Aufruf mit `provider: { zdr: true }` versieht (`app/src/main/noteAgent/ipc.ts:579`, `app/src/main/llm/chatClient.ts:597`). Der ZDR-Endpunkt muss nicht dem `top_provider` entsprechen; mit nun bis zu 32.000 statt 8.192 angeforderten Token steigt das Risiko, dass ein strengerer ZDR-Endpunkt mit HTTP 400 ablehnt oder still tiefer kappt (was dann F01 Punkt 3 auslöst).
2. **Toter Deckel `32_768`:** `resolveContextWindow` deckelt jedes Katalogfenster auf `CATALOG_WINDOW_MAX = 128_000` (`app/src/shared/contextBudget.ts:107,133`). Dadurch ist `Math.floor(window.tokens / 4)` im echten Lauf für jedes `source === 'catalog'`-Fenster höchstens `32_000` — `CLOUD_OUTPUT_CAP_MAX = 32_768` (`app/src/shared/contextBudget.ts:42`) ist im Produktivbetrieb mathematisch unerreichbar. Der Unit-Test kaschiert das mit einem unmöglichen Fenster `catalog(400_000)` (`app/src/shared/contextBudget.test.ts:196`); entsprechend trafen B2 und D1 real 32.000 Token (`app/src/shared/contextBudget.ts:38`, `docs/codex-collab/agent-ausgabegrenze.md:59`), während Tabelle und Kommentar 32.768 nennen.

Vorschlag: `CLOUD_OUTPUT_CAP_MAX` an das erreichbare Viertel von `CATALOG_WINDOW_MAX` angleichen (32.000) oder `CATALOG_WINDOW_MAX` konsistent halten und Tests gegen `resolveContextWindow` fahren. Bei `catalogMaxOutput < fallback` den Katalogwert respektieren (ggf. mit sinnvoller Untergrenze), statt ihn wissentlich zu überschreiten, und für ZDR-Endpunkte eine saubere Fehler-/Clamp-Behandlung einplanen.

### F03 — Verspäteter Katalog (`applyLateCatalog`) lässt `maxTokens` den ganzen Lauf bei 8.192 stehen
Schwere: mittel
Stelle: app/src/main/noteAgent/loop.ts:646
Status: [OFFEN]
Kommt der Modellkatalog beim Start nicht innerhalb von `CATALOG_WAIT_MS = 3_000` ms an (`app/src/main/noteAgent/loop.ts:49,496-498`), startet der Lauf mit `contextWindow.source === 'assumed'`. Die Anhebung der Ausgabegrenze in `app/src/main/noteAgent/loop.ts:519-521` wird daher übersprungen, `chatOptions.maxTokens` bleibt `8_192`. Liefert der im Hintergrund weiterlaufende Abruf (`app/src/main/noteAgent/loop.ts:503-505`) den Katalog Sekunden später nach, stehen sowohl `contextByModel` als auch `maxOutputByModel` aus demselben `refresh()` im Cache (`app/src/main/llm/cloudPricing.ts:58-66`). `applyLateCatalog` (`app/src/main/noteAgent/loop.ts:646-658`) hebt dann zwar `budget.window` (bis 128.000) und `maxIterations` (auf 30) an und protokolliert „Kontextgröße laut Anbieterkatalog nachgeliefert“, ruft aber `chooseCloudOutputCap` nie auf und belässt `chatOptions.maxTokens` sowie `budget.outputReserve` (`app/src/main/noteAgent/loop.ts:649`) für den gesamten restlichen Lauf bei `8_192`.
Randfall nebenan: `catalogMaxOutputTokens` (`app/src/main/llm/chatClient.ts:1176-1183`) akzeptiert im Gegensatz zu `catalogContextLength` (`app/src/main/llm/chatClient.ts:1145-1170`) weder `timeoutMs` noch `signal`; läuft die 6-Stunden-TTL genau zwischen `loop.ts:496` und `:520` ab (oder wird die Funktion später anderswo aufgerufen), blockiert sie bis zu 10 s unabbrechbar.

Vorschlag: In `applyLateCatalog` die Ausgabegrenze aus dem bereits gefüllten Cache (synchroner Cache-Zugriff oder mit `catalogMaxOutputTokens` plus Timeout/Signal) nachziehen, `chatOptions.maxTokens` aktualisieren und den neuen Wert als `wantedOutputReserve` an `upgradeContextWindow` übergeben.

### F04 — 25 %-Ausgabe-Reserve verengt Lesebudget spürbar, und `compaction.ts` erbt ungekappt 32.000 Token / 20 Minuten
Schwere: hoch
Stelle: app/src/main/noteAgent/loop.ts:523
Status: [OFFEN]
`createContextBudget(contextWindow.tokens, chatOptions.maxTokens ?? ASSUMED_OUTPUT_RESERVE)` (`app/src/main/noteAgent/loop.ts:523`) reserviert das volle `maxTokens` dauerhaft als `budget.outputReserve`. Bei `CATALOG_WINDOW_MAX = 128_000` steigt die Reserve von `8_192` (6,4 %) auf `32_000` (25 %):
- **Verdichtung und Balken „eng“:** `compactIfTight` greift bei `remainingForInput(budget) < Math.floor(budget.window * TOOL_RESULT_SHARE)` (`app/src/main/noteAgent/loop.ts:627`, `TOOL_RESULT_SHARE = 0.25` in `app/src/shared/contextBudget.ts:61`), also ab `used > 0,75 * window - outputReserve`. Die Schwelle fällt von **87.808 Token (68,6 %)** auf **64.000 Token (50,0 %)** — ein Verlust von 23.808 Token (−27 % Eingabeplatz), ab dem zusätzlich `maxToolResultTokens` (`app/src/shared/contextBudget.ts:229-231`) jedes Werkzeugergebnis schrumpft und `contextGauge` (`app/src/shared/contextBudget.ts:303`) auf „eng“ springt.
- **Lesesperre und Balken „voll“:** `isReadLocked` (`app/src/shared/contextBudget.ts:224-226`) greift ab `used >= window - outputReserve`, fällt also von **119.808 Token (93,6 %)** auf **96.000 Token (75,0 %)** (−20 %). Besonders stark trifft das **Web-Läufe**, weil dort Verdichtung abgeschaltet ist (`app/src/main/noteAgent/loop.ts:626`: `if (... || run.web ...)`).
- **Überlauf-Wächter und Endpunkt-Fenster:** `hasRoomForNextCall` (`app/src/shared/contextBudget.ts:234-236`) nutzt `MIN_OUTPUT_RESERVE = 2_048` und `looksTruncated` (`app/src/shared/contextGuard.ts:61-77`) prüft `promptTokens`, bleiben also rechnerisch unberührt. Hat ein OpenRouter-Endpunkt jedoch real ein kleineres Fenster als der Katalog (Grund für `CATALOG_WINDOW_SHARE = 0.75`, `app/src/shared/contextBudget.ts:96-99`) und prüft serverseitig `prompt_tokens + max_tokens <= context_length`, schlägt HTTP 400 nun 23.808 Token früher zu.
- **Ungekappte Nebenaufrufe:** `compaction.ts` übernimmt `chatOptions` unverändert (`app/src/main/noteAgent/compaction.ts:235`, aufgerufen aus `loop.ts:560` und `:629`). Obwohl Verdichtung höchstens ~120 Wörter je Eintrag verlangt (`app/src/main/noteAgent/compaction.ts:96`) und jede Zusammenfassung hart bei 900 Zeichen kappt (`app/src/main/noteAgent/compaction.ts:168`), erhält jeder Verdichtungs- und Fortsetzungs-Refresh-Aufruf nun `max_tokens: 32_000` und `timeoutMs: 20 Minuten` (bis zu `MAX_COMPACTIONS = 10`, `app/src/main/noteAgent/loop.ts:41`) — anders als `folderDigest.ts:266` (`maxTokens: 2048`) und `memorySuggestion.ts:47` (`maxTokens: 200, timeoutMs: 60_000`). Auch `folderDigest.ts:264-270` überschreibt `timeoutMs` nicht und erbt damit 20 Minuten je Einzelpaket; `ollamaThink: false` (`app/src/main/noteAgent/folderDigest.ts:269`) wirkt bei Cloud nicht (`app/src/main/llm/chatClient.ts:896-905`).

Vorschlag: Für `compaction.ts` eigenes `maxTokens` (z. B. 4.096) und kürzeres `timeoutMs` setzen, ebenso eigenes `timeoutMs` in `folderDigest.ts`. Für den Hauptloop prüfen, ob `outputReserve` vom harten `max_tokens` entkoppelt (oder im Web-/Lese-Kontext flacher gedeckelt) werden sollte, und die verschobenen Verdichtungs-/Lesesperr-Schwellen am Kontext-Harness messen.

### F05 — 20-Minuten-Timeout ohne Streaming plus automatischer Retry riskiert 40-Minuten-Hänger und unsichtbare Doppelkosten
Schwere: hoch
Stelle: app/src/main/noteAgent/loop.ts:280
Status: [OFFEN]
`agentRequestTimeoutMs` erhöht die Zeitgrenze für Cloud-Aufrufe pauschal auf 20 Minuten (`app/src/main/noteAgent/loop.ts:280-282`), während `chatWithToolsViaOpenAiCompatible` weiterhin hart mit `stream: false` sendet (`app/src/main/llm/chatClient.ts:900`) — anders als Petrol-Chat (`streamCloudChat`, `app/src/main/llm/chatClient.ts:1031,1084`), wo SSE-Keepalives (`: OPENROUTER PROCESSING`) die Verbindung offenhalten und Fortschritt sichtbar machen. Daraus folgen drei konkrete Risiken:
1. **Verbindungsabbrüche auf stillen TCP-Leitungen:** Bei `stream: false` fließen 5 bis 10+ Minuten lang null Bytes über die Verbindung, bis der gesamte 32.000-Token-Block fertig ist. Proxys, NAT-Gateways, CDNs und Loadbalancer trennen solche stillen Verbindungen mit `ERR_CONNECTION_RESET` — exakt das trat schon in 1 von 4 B-Versuchen der eigenen Messung auf (`docs/codex-collab/agent-ausgabegrenze.md:60`).
2. **Bis zu 40 Minuten Blockade je Runde und unsichtbare Doppelabrechnung:** `chatFetch` stuft `ERR_CONNECTION_RESET` als wiederholbar ein (`app/src/main/llm/chatClient.ts:222-223`) und startet nach 1,5 s automatisch einen zweiten Versuch mit **frischem** 20-Minuten-Timeout (`app/src/main/llm/chatClient.ts:280,296-323`). Bricht Versuch 1 nach Minuten serverseitiger Generierung ab, rechnet der Cloud-Anbieter Versuch 1 ab, ohne dass MindGraph je eine `usage`-Antwort erhält (fehlt komplett in Telemetrie und `RunCost`), und zahlt mit Versuch 2 bis zu 32.000 Ausgabe-Token ein zweites Mal. Gleichzeitig kann ein einzelner Loop-Schritt bis zu 40 Minuten ohne jede Fortschrittsanzeige hängen, während `acquireStayAwake` (`app/src/main/noteAgent/ipc.ts:757`) den Rechner wachhält.
3. **Abbruch-Kostenrisiko:** Klickt der Nutzer mangels Rückmeldung nach mehreren Minuten auf „Abbrechen“, beendet `run.abort.signal` nur den lokalen Socket; ohne Streaming generieren viele Cloud-Endpunkte bis `max_tokens` weiter — bei nun 4× höherem Worst-Case-Output (32.000 statt 8.192 Token), ebenfalls unsichtbar in der Kostenbilanz.

Nebenbefund: Der Kommentar zu `timeoutMs` in `app/src/main/llm/chatClient.ts:112` nennt noch veraltet „600s“.

Vorschlag: Für Cloud-Tool-Aufrufe auf Streaming (`stream: true` mit Tool-Call-Delta-Assembly) umstellen, damit Keepalives, Fortschrittsanzeige und echtes Abbrechen funktionieren. Solange `stream: false` bleibt, den automatischen Retry bei `ERR_CONNECTION_RESET` nach langer Laufzeit (z. B. > 30 s seit Request-Start) nicht blind für 32k-Cloud-Aufrufe feuern oder mit einem Gesamt-Zeitbudget begrenzen.

### F06 — Aufteil-Rat in `cutTextMessage` ignoriert Ein-Datei-Verträge und widerspricht dem Systemprompt
Schwere: mittel
Stelle: app/src/main/noteAgent/outputCut.ts:53
Status: [OFFEN]
Der neue Rat „verteile den Inhalt auf mehrere Dateien im selben Format (Teil 1, Teil 2 …)“ widerspricht bestehenden Verträgen an drei Stellen:
1. **Ungefiltert im „Normalfall“ ohne Tool-Call:** Laut Kommentar in `app/src/main/noteAgent/outputCut.ts:31` soll der Rat „nur bei Textwerkzeugen“ gelten, und laut `:50-51` ist das Abschneiden ohne erkannten Werkzeugaufruf „der Normalfall“. Trotzdem prüft `cutTextMessage` (`app/src/main/noteAgent/outputCut.ts:53-62`, Aufruf `app/src/main/noteAgent/loop.ts:761`) ausschließlich `allowSplit: !run.web` — weder `SPLITTABLE_TOOLS` noch `run.expectedPptxSkill` oder `run.expectedMindmapSkill`. Ein an der Grenze abgebrochener Aufruf für `write_pptx`, `write_excalidraw`, `write_xlsx`, `fill_docx_form`, `write_edumap` oder `write_note_list` erhält damit die Anweisung, auf mehrere Dateien aufzuteilen.
2. **Vorlagen-Vertrag bei `write_docx`:** `write_docx` steht in `SPLITTABLE_TOOLS` (`app/src/main/noteAgent/outputCut.ts:33`), unterstützt aber Briefkopf-/Dokumentvorlagen (`template` + `fields`, `app/src/main/noteAgent/skills.ts:1396,1431`), die logisch ein Einzeldokument sind — Aufteilen erzeugt mehrere getrennte Briefköpfe.
3. **Direkter Widerspruch zum Systemprompt:** `buildSystemPrompt` verlangt pauschal „Höchstens ZWEI Dateien und jedes Format nur EINMAL“ (`app/src/main/noteAgent/loop.ts:254`; ähnlich `write_html` in `app/src/main/noteAgent/skills.ts:1600`: „keine Aufteilung auf mehrere Aufrufe“). Der eigene Messlauf B2 (`docs/codex-collab/agent-ausgabegrenze.md:55`) zeigt das Risiko konkret: Nach dem Aufteilen in zwei HTML-Teile erzeugte das Modell kein Begriffsnetz mehr — konsistent mit der Obergrenze von zwei Dateien im Systemprompt.

Vorschlag: In `cutTextMessage` klar eingrenzen („nur bei Fließtext-Formaten wie Notiz, HTML oder Word ohne Vorlage — nie bei Zeichnungen, Präsentationen, Tabellen oder Formularen“) bzw. bei gesetztem `expectedPptxSkill`/`expectedMindmapSkill` (wenn kein Textformat verlangt ist) `allowSplit` nicht aktivieren; und im Aufteil-Satz die Regel „jedes Format nur einmal / höchstens zwei Dateien“ für den Ausnahmefall ausdrücklich aufheben, damit ein zweites verlangtes Format (wie das Begriffsnetz) nicht verdrängt wird.

### F07 — Abbruch nach Teilergebnis mit abgeschnittenem Tool-Call erzeugt kaputtes Fortsetzungs-Protokoll
Schwere: hoch
Stelle: app/src/main/noteAgent/loop.ts:747
Status: [OFFEN]
Wird im `outputCut`-Zweig das Abbruchkriterium erreicht (`outputCuts >= MAX_OUTPUT_CUTS || iteration >= maxIterations`, `app/src/main/noteAgent/loop.ts:742`) und liegt bereits mindestens ein Ergebnis vor (`resultDone === true`, `:745`), speichert `:748` direkt `run.transcript = messages.slice()` und beendet den Lauf regulär mit `CUT_AFTER_RESULT_NOTE`. Zuvor hat `:730` jedoch bereits `result.assistantMessage` an `messages` angehängt — inklusive etwaiger `tool_calls` des abgeschnittenen Aufrufs. Die passenden `role: 'tool'`-Antworten aus `:755-759` werden in diesem Zweig nie angehängt.
Da der Lauf über `finishRun(run, 'done')` (`app/src/main/noteAgent/ipc.ts:857`) als erfolgreich endet, legt `app/src/main/noteAgent/runRegistry.ts:339-345` dieses unvollständige Protokoll als fortsetzbar ab. Folgt der Nutzer der Empfehlung in `CUT_AFTER_RESULT_NOTE` („Bitte bei Bedarf gezielt nachfordern“) per „Antworten und weitermachen“ — was durch das neue Aufteilen (`Teil 1` fertig, `Teil 2` abgeschnitten) häufiger auftritt —, hängt `app/src/main/noteAgent/loop.ts:462-467` eine `user`-Nachricht direkt hinter eine `assistant`-Nachricht mit unbeantworteten `tool_calls`. `openrouterMessageToWire` (`app/src/main/llm/chatClient.ts:866-876`) sendet diese `tool_calls` mit; OpenRouter und LLMBase lehnen den Folgelauf daraufhin mit HTTP 400 ab (genau das Problem, vor dem der Kommentar in `app/src/main/noteAgent/loop.ts:756` warnt).

Vorschlag: Vor dem Speichern von `run.transcript` in `app/src/main/noteAgent/loop.ts:748` die abgeschnittene letzte `assistantMessage` aus dem Transkript weglassen (oder für alle ihre `tool_calls` die `cutToolCallMessage`-Tool-Antworten anhängen), und den Fortsetzungsfall nach `CUT_AFTER_RESULT_NOTE` mit `tool_calls` im Unit-Test absichern.

### F08 — Keine Denk-Bremse und keine Lauf-Kostenbremse trotz 4× höherer Ausgabegrenze
Schwere: mittel
Stelle: app/src/main/llm/chatClient.ts:896
Status: [OFFEN]
`chatWithToolsViaOpenAiCompatible` (`app/src/main/llm/chatClient.ts:896-905`) sendet keinerlei Steuerung für Denkschritte (`reasoning` / `reasoning_effort` / `reasoning.max_tokens`), obwohl die eigene Telemetrie (12 von 22 Cuts mit 3.000–8.192 Denk-Token) und die neue Gegenprobe genau dieses Problem belegen: Nach Anhebung auf 32.000 Token wuchsen die Denkschritte direkt mit — B2 verbrauchte **15.752** Denk-Token und lief trotzdem in 32.000 (1,14 USD, 2,5× Grundkosten, ohne Begriffsnetz), D1 verbrauchte **18.202** Denk-Token und lief ebenfalls in 32.000 (`app/src/shared/contextBudget.ts:35-38`, `docs/codex-collab/agent-ausgabegrenze.md:55,59`).
Die Deckelung auf 32.000 Token gilt zudem nur **je Einzelaufruf**: `outputCuts` wird nach jeder nicht abgeschnittenen Runde auf 0 zurückgesetzt (`app/src/main/noteAgent/loop.ts:767`), bei Katalogfenster laufen bis zu `MAX_ITERATIONS_LARGE_WINDOW = 30` Runden (`app/src/main/noteAgent/loop.ts:46`), dazu bis zu `MAX_COMPACTIONS = 10` ungekappte Verdichtungsaufrufe (`app/src/main/noteAgent/loop.ts:41`, F04). Bei teuren Reasoning-Modellen (z. B. 15–75 USD / 1 Mio. Ausgabe-Token) kosten schon zwei fehlgeschlagene 32k-Cuts rund 1–5 USD ohne Ergebnis; im Laufprotokoll (`app/src/main/noteAgent/loop.ts:536-540`) wird die von 8.192 auf 32.000 angehobene Ausgabegrenze nicht einmal angezeigt.

Vorschlag: Die wirksame Ausgabegrenze im Laufprotokoll sichtbar machen (`loop.ts:537`), für Nebenaufrufe (Verdichtung, `folder_digest`) Reasoning gezielt begrenzen/abschalten (sofern vom Provider unterstützt, z. B. OpenRouter `reasoning`), und für Reasoning-Modelle bzw. Cloud-Läufe eine Lauf-Kosten-/Token-Warnung oder ein konfigurierbares Denk-Budget prüfen.

### F09 — Messgrundlage belegt die Aussagen im Code nicht, und zentrale Pfade sind ungetestet
Schwere: mittel
Stelle: app/src/shared/contextBudget.ts:32
Status: [OFFEN]
Die im Code (`app/src/shared/contextBudget.ts:32-38`) und in den Commit-Nachrichten (`5f2103af`, `75560d02`) gezogenen Schlüsse gehen deutlich über das hinaus, was die Messung in `docs/codex-collab/agent-ausgabegrenze.md:49-68` hergibt:
1. **Vermischte Variablen im 8.192-Arm:** „Original“ und „Vorlauf“ liefen ohne den neuen Aufteil-Rat bei Textabbruch (`docs/codex-collab/agent-ausgabegrenze.md:51-53`). Nur ein einziger Lauf (`A1`) prüfte `8.192` mit dem aktuellen Prompt-Stand; die Behauptung „mit 8 192 scheiterten 3 von 3 Läufen“ (`app/src/shared/contextBudget.ts:32-33`) fasst drei verschiedene Softwarestände als einen Arm zusammen.
2. **Schöngerechneter B-Arm (Survivorship-Bias und Teilausfall):** `app/src/shared/contextBudget.ts:33-34` behauptet „mit 32 768 lieferten 3 von 3 ein vollständiges Ergebnis“. Das widerspricht der eigenen Tabelle: (a) tatsächlich galten 32.000, nicht 32.768 Token (F02); (b) B2 lieferte „zwei HTML-Teile, kein Begriffsnetz“ (`docs/codex-collab/agent-ausgabegrenze.md:55`) — also weder vollständig noch in einer Datei, bei 1,14 USD und 573 s; (c) ein vierter B-Lauf brach vor dem Schreiben mit `ERR_CONNECTION_RESET` ab (`docs/codex-collab/agent-ausgabegrenze.md:60`) und fehlt in „3 von 3“.
3. **Ungeprüfte Produktivpfade und Testlücken:** Commit `75560d02` schaltete die Katalog-Ausgabegrenze für LLMBase nur nach Katalog-Inspektion frei — es gab keinen einzigen Live-Lauf über LLMBase, keinen Web-Lauf, keine Fortsetzung und keinen Lauf unter Kontextdruck (wo F04 wirkt; `docs/codex-collab/agent-ausgabegrenze.md:67`). Auf Unit-Test-Ebene fehlen Tests für das Auslesen von `top_provider.max_completion_tokens` / `max_output_length` (`app/src/main/llm/cloudPricing.ts:63-64,102-110`), für `catalogMaxOutputTokens` (`app/src/main/llm/chatClient.ts:1176-1183`) und für die Verdrahtung im Loop (`app/src/main/noteAgent/loop.ts:519-521` — in `app/src/main/noteAgent/loopOutputCut.test.ts:152` fehlt `openrouterModel`, sodass `contextWindow.source` immer `'assumed'` bleibt).

Vorschlag: Kommentar in `app/src/shared/contextBudget.ts:32-38` ehrlich an die tatsächlichen Ergebnisse anpassen (B2 unvollständig, 1× `ERR_CONNECTION_RESET`, wirksame Grenze 32.000, nur A1 mit Aufteil-Rat). Nach Behebung von F01–F07 eine sauber gepaarte Nachmessung (identischer Code-Stand für 8.192 vs. neue Grenze, inkl. LLMBase, Web-Lauf und Kontextdruck) sowie fehlende Unit-Tests für `cloudPricing.ts`, `catalogMaxOutputTokens` und `loop.ts:519-521,646-658` nachziehen.

### F10 — `budgetOutputReserve` verbraucht den Endpunkt-Puffer doppelt und riskiert HTTP 400 bei vollem Kontext (zu F04)
Schwere: hoch
Stelle: app/src/shared/contextBudget.ts:78
Status: [OFFEN]
`budgetOutputReserve` deckelt `budget.outputReserve` auf `8_192` (`app/src/shared/contextBudget.ts:78-80`), während `app/src/main/noteAgent/loop.ts:726` weiterhin statisch das volle `chatOptions.maxTokens` (bis `32_000`) sendet, ohne es an den verbleibenden Platz im Budget anzupassen.
Die Begründung in `app/src/shared/contextBudget.ts:74-76` („Die Differenz deckt der Abschlag des Katalogfensters (`CATALOG_WINDOW_SHARE`): das echte Fenster ist mindestens ein Drittel größer als das gerechnete“) widerspricht `app/src/shared/contextBudget.ts:126-131` direkt darunter: `CATALOG_WINDOW_SHARE = 0.75` existiert ausdrücklich als Sicherheitsabschlag dafür, dass reale OpenRouter-/ZDR-Endpunkte kleiner sein können als der Katalogwert. Derselbe Puffer wird nun zweimal verplant:
- Katalog `200.000` → `budget.window = 128.000`, `max_tokens = 32.000`, `outputReserve = 8.192`. Hat der reale Endpunkt `128.000` Token, bleibt das Lesen bis `119.808` Token offen (`isReadLocked`, `app/src/shared/contextBudget.ts:254-256`) und `hasRoomForNextCall` (`:264-266`) lässt bis `125.952` Token senden. Der Request fordert dann `prompt + max_tokens` von `147.000` bis `157.952 > 128.000` an.
- Analog bei Katalog `131.072` (`budget.window = 98.304`, `max_tokens = 24.576`) gegen einen `100.000`-Endpunkt: bei `88.000` Prompt-Token sendet die App `88.000 + 24.576 = 112.576 > 100.000` → HTTP 400 bei jedem Anbieter, der `prompt_tokens + max_tokens <= context_length` prüft (vor dem 07.12. passte `88.000 + 8.192 = 96.192` noch hinein, und mit `outputReserve = 24.576` hätte `isReadLocked` bei `73.728` gestoppt).
- Zudem ist der Kommentar an `ASSUMED_OUTPUT_RESERVE` (`app/src/shared/contextBudget.ts:19-20`: „Bei Cloud-Läufen ist das das gesetzte `max_tokens`“) durch `budgetOutputReserve` veraltet und nun falsch.

Vorschlag: `max_tokens` je Aufruf in `loop.ts:726` dynamisch kappen, sobald `usedTokens(budget) + chatOptions.maxTokens` über `budget.window` (oder einen konservativen Anteil) hinausläuft — mindestens auf `Math.max(MIN_OUTPUT_RESERVE, budget.window - usedTokens(budget))` (oder erst ab einem Schwellwert drosseln), und den veralteten Kommentar in `app/src/shared/contextBudget.ts:19-20` korrigieren.

### F11 — `applyLateCatalog` aktualisiert `budget.outputReserve` vor `chatOptions.maxTokens` (zu F03)
Schwere: mittel
Stelle: app/src/main/noteAgent/loop.ts:662
Status: [OFFEN]
In `applyLateCatalog` (`app/src/main/noteAgent/loop.ts:659-675`) steht `upgradeContextWindow(budget, contextWindow, chatOptions.backend, lateCatalog, budgetOutputReserve(chatOptions.maxTokens))` (`:662`) **vor** der Aktualisierung von `chatOptions.maxTokens = chooseCloudOutputCap(lateMaxOutput, upgraded, chatOptions.maxTokens)` (`:667`).
Liefert der verspätete Katalog ein Modell mit kleinerer Ausgabegrenze als `8_192` (z. B. `lateMaxOutput = 4_096`), übernimmt `upgradeContextWindow` noch den alten Wert `budgetOutputReserve(8_192) = 8_192` für `budget.outputReserve`, obwohl `chatOptions.maxTokens` fünf Zeilen später auf `4_096` gesenkt wird. Das weicht vom regulären Startpfad (`app/src/main/noteAgent/loop.ts:529,532`) ab. Der neue Test in `app/src/main/noteAgent/loopOutputCut.test.ts:275-282` prüft nur `943_718` und nie `budget.outputReserve`, sodass der Fehler unentdeckt blieb.

Vorschlag: Zuerst das neue `ContextWindow` über `resolveContextWindow` prüfen (oder `budget.outputReserve` nach `:667` per `budgetOutputReserve(chatOptions.maxTokens)` nachführen) und im Test den Fall `lateMaxOutput = 4_096` samt `onContext`-Snapshot prüfen.

### F12 — `chooseCloudOutputCap` greift bei Fenstern ≤ 43.690 Token nicht, erlaubt `max_tokens: 1` und hat eine `??`-Lücke im Katalog-Parser (zu F02)
Schwere: mittel
Stelle: app/src/shared/contextBudget.ts:59
Status: [OFFEN]
Die Korrektur zu F02 lässt drei konkrete Löcher offen bzw. führt eines neu ein:
1. **Kleine Fenster umgehen die Katalog-Ausgabegrenze weiter:** `app/src/shared/contextBudget.ts:52-53` behauptet „Nie über dem Katalogwert — auch nicht, wenn er unter `fallback` liegt“. `resolveContextWindow` (`app/src/shared/contextBudget.ts:163-166`) liefert jedoch für jedes Cloud-Modell mit `catalogTokens <= 43_690` (`Math.floor(43_690 * 0.75) = 32_767 <= 32_768`) immer `source: 'assumed'`. Dadurch greift weder `app/src/main/noteAgent/loop.ts:528` (`contextWindow.source === 'catalog'`) noch `chooseCloudOutputCap` (`:64`) noch `applyLateCatalog` (`loop.ts:664`, weil `upgradeContextWindow` `null` liefert). Gerade 8k-/16k-/32k-Modelle mit `max_completion_tokens: 4_096` senden daher weiterhin `max_tokens: 8_192`.
2. **Keine brauchbare Untergrenze gegen fehlerhafte Katalogwerte:** Durch `Math.max(1, ...)` (`app/src/shared/contextBudget.ts:66`) wird jeder positive Kleinstwert aus kaputten Katalogdaten (z. B. `1`, `16`, `0.5`) unverändert als `max_tokens: 1` (und `budgetOutputReserve: 1`) übernommen und macht jeden Aufruf sofort unbrauchbar, statt offensichtlich unplausible Werte (z. B. `< 256` oder `< 512`) wie fehlende Angaben zu behandeln.
3. **`??`-Rückfall in `cloudPricing.ts` greift nicht bei `0`/negativ/String:** `app/src/main/llm/cloudPricing.ts:63-64` schreibt `const maxOut = m.top_provider?.max_completion_tokens ?? m.max_output_length`. Enthält `top_provider.max_completion_tokens` den Wert `0`, eine negative Zahl oder einen String statt `null`/`undefined`, fällt `??` nicht auf ein gültiges `max_output_length` zurück; das Modell landet ohne Ausgabegrenze im Cache. Nebenbefund in `app/src/main/noteAgent/folderDigest.ts:266`: dort wird `maxTokens: DIGEST_OUTPUT_TOKENS` (`2_048`) hart gesetzt, ohne `Math.min(chatOptions.maxTokens ?? DIGEST_OUTPUT_TOKENS, DIGEST_OUTPUT_TOKENS)` wie in `app/src/main/noteAgent/compaction.ts:238`.

Vorschlag: (1) Für Cloud-Modelle mit bekanntem `catalogMaxOutput < fallback` den Katalogwert auch bei `source === 'assumed'` nach unten anwenden (oder in `chooseCloudOutputCap` die Deckelung nach unten vom `source`-Check trennen). (2) Plausibilitätsgrenze für `catalogMaxOutput` (z. B. `>= 256`, sonst `fallback`) einführen. (3) In `cloudPricing.ts:63` nur gültige positive Zahlen für `max_completion_tokens` akzeptieren, bevor auf `max_output_length` zurückgefallen wird, und in `folderDigest.ts:266` gegen `chatOptions.maxTokens` kappen.

### F13 — Abgeschnittener Text ohne Tool-Call landet nach Teilergebnis unmarkiert im Fortsetzungs-Verlauf (zu F07)
Schwere: mittel
Stelle: app/src/main/noteAgent/loop.ts:764
Status: [OFFEN]
Der Fix in `app/src/main/noteAgent/loop.ts:767-769` behebt den HTTP-400-Protokollfehler für `result.toolCalls.length > 0`. Im laut `app/src/main/noteAgent/outputCut.ts:58` häufigeren Fall **ohne** erkannten Werkzeugaufruf (`result.toolCalls.length === 0`) bei `resultDone === true` bleibt das Transkript jedoch schief: `app/src/main/noteAgent/loop.ts:747` hängt die abgeschnittene `result.assistantMessage` (halber Text oder abgebrochenes JSON-Fragment) an `messages` an, `:767` tut nichts, `:770` speichert `run.transcript` mit diesem Fragment als letzter Nachricht, während der Nutzer in `:771` ausschließlich `cutAfterResultNote(outputCuts)` sieht — das abgeschnittene Fragment wurde ihm nie angezeigt. In der Fortsetzung (`app/src/main/noteAgent/loop.ts:466`: „Antwort auf deine letzte Nachricht: …“) erhält das Modell die Nutzernachricht direkt als Antwort auf ein abgeschnittenes Fragment, ohne Hinweis darauf, dass diese Antwort abgebrochen und verworfen wurde.

Vorschlag: Im Zweig `resultDone` bei `result.toolCalls.length === 0` die abgeschnittene letzte `assistantMessage` aus `run.transcript` entfernen (oder durch eine kurze Hinweis-Nachricht im Verlauf ersetzen), statt das dem Nutzer verborgene Fragment als letzte Assistenten-Nachricht stehenzulassen.

### F14 — Kleinere Inkonsistenzen in Meldungen und Laufprotokoll (`mindmapHint`, `repeatedCutMessage(1)`, `cloudCapNote`) (zu F01/F08)
Schwere: niedrig
Stelle: app/src/main/noteAgent/loop.ts:439
Status: [OFFEN]
Drei verbliebene Unstimmigkeiten in Texten und Protokoll:
1. `pptxHint` (`app/src/main/noteAgent/loop.ts:410-414`) unterscheidet bei `endedByOutputCut` jetzt sauber, ob schon ein anderes Format geschrieben wurde (`run.results.size > 0`). `mindmapHint` (`app/src/main/noteAgent/loop.ts:439-440`) bekam dieselbe Unterscheidung nicht und behauptet auch dann „bevor die Zeichnung entstanden ist“, wenn der Agent statt einer Mindmap ein anderes Format schrieb und erst danach im Schlusstext abschnitt.
2. `cutAfterResultNote(1)` (`app/src/main/noteAgent/outputCut.ts:77`) vermeidet „1-mal“; `repeatedCutMessage(1, ...)` (`app/src/main/noteAgent/outputCut.ts:89,96`, erreichbar über `iteration >= maxIterations` in `app/src/main/noteAgent/loop.ts:759`) gibt bei einem einzelnen Abbruch in der letzten Runde weiterhin „1-mal abgeschnitten“ bzw. „hat 1-mal die Grenze … erreicht“ aus.
3. Der Kommentar in `app/src/main/noteAgent/loop.ts:545` verlangt „Die geltende Ausgabegrenze gehört ins Laufprotokoll“, doch `app/src/main/noteAgent/loop.ts:552` (`contextWindow.source === 'assumed'`) hängt `cloudCapNote()` anders als `:550` und `:673` nicht an. Ein Cloud-Lauf auf Annahmefenster nennt seine 8.192-Grenze damit nicht im Protokoll.

Vorschlag: `mindmapHint` analog zu `pptxHint` verzweigen, in `repeatedCutMessage` den Singular (`cuts === 1`) sauber formulieren und `cloudCapNote()` auch an `app/src/main/noteAgent/loop.ts:552` anhängen.

### F15 — Lücken und Seiteneffekte in den neuen Tests (zu F04/F09)
Schwere: mittel
Stelle: app/src/main/noteAgent/loopOutputCut.test.ts:10
Status: [OFFEN]
Die neuen Tests prüfen wichtige Pfade, haben aber vier konkrete Mängel:
1. **Echter Netzabruf im Unit-Test:** `app/src/main/noteAgent/loopOutputCut.test.ts:10-19` mockt `chatWithTools`, `catalogContextLength` und `catalogMaxOutputTokens`, aber **nicht** `warmPricingCache`. Weil `cloudOptions` ab `:249` `openrouterModel` und `openrouterApiKey` setzt, löst `app/src/main/noteAgent/loop.ts:633` bei jedem Test dieses Blocks im Hintergrund einen echten `fetch` gegen `https://openrouter.ai/api/v1/models?metadata=true` aus (Fehler werden in `app/src/main/llm/cloudPricing.ts:136` still verschluckt).
2. **Kein Reset der Katalog-Mocks:** `beforeEach` (`app/src/main/noteAgent/loopOutputCut.test.ts:64-70`) ruft nur `mockChat.mockReset()` auf, nicht `mockCatalogWindow` / `mockCatalogMaxOut`. Eine nicht verbrauchte `mockResolvedValueOnce`-Vorgabe nach einem Testabbruch wandert in den nächsten Test.
3. **Neue Hilfsaufruf-Grenzen komplett ungetestet:** Weder `app/src/main/noteAgent/compaction.ts:237-240` noch `app/src/main/noteAgent/folderDigest.ts:267` (`CLOUD_SIDE_CALL_MAX_TOKENS`, `CLOUD_SIDE_CALL_TIMEOUT_MS`) haben einen Unit-Test (in `Claude-Antwort` zu F04 eingeräumt).
4. **Fehlende Randfälle in den neuen Suites:** `app/src/main/llm/cloudPricing.maxOutput.test.ts:10-14` testet nie `top_provider.max_completion_tokens: 0` (oder `-5`) gemeinsam mit gültigem `max_output_length` (F12 Punkt 3); `app/src/main/noteAgent/loopOutputCut.test.ts:223-234` prüft nur den In-Memory-Verlauf nach F07, nicht das Durchlaufen einer echten Fortsetzung oder den werkzeuglosen Cut (F13).

Vorschlag: `warmPricingCache: vi.fn()` im Mock von `loopOutputCut.test.ts` ergänzen, `mockCatalogWindow`/`mockCatalogMaxOut` in `beforeEach` zurücksetzen (mit Re-Bind der Standardimplementierung), Unit-Tests für `compaction.ts` und `folderDigest.ts` bei Cloud-Backends ergänzen sowie `cloudPricing.maxOutput.test.ts` und den Fortsetzungs-/Spätkatalog-Test um die genannten Randfälle erweitern.

### F16 — `messages.pop()` nach werkzeuglosem Abbruch hinterlässt zwei `user`-Nachrichten in Folge und Geister-Token im Fortsetzungs-Budget (zu F13)
Schwere: mittel
Stelle: app/src/main/noteAgent/loop.ts:784
Status: [OFFEN]
Die Identitätsprüfung `messages[messages.length - 1] === result.assistantMessage` (`app/src/main/noteAgent/loop.ts:784`) verhindert zwar, dass die falsche Nachricht entfernt wird, das bloße `messages.pop()` baut aber im Standardfall zweier werkzeugloser Abbrüche nach Teilergebnis (`outputCuts === 2`, `resultDone === true`, `result.toolCalls.length === 0`) zwei Folgefehler ein:
1. **Doppelte `user`-Nachricht in der Fortsetzung (HTTP 400 bei strengen Templates):** Nach dem ersten werkzeuglosen Cut hängt `app/src/main/noteAgent/loop.ts:799` `{ role: 'user', content: cutTextMessage(…) }` an; nach dem zweiten entfernt `:784` die abgebrochene `assistant`-Antwort. Damit endet `run.transcript` auf `role: 'user'` — was der neue Test `app/src/main/noteAgent/loopOutputCut.test.ts:249-250` sogar ausdrücklich festschreibt (`expect(transcript.at(-1)!.role).toBe('user')`). Bei „Antworten und weitermachen“ hängt `app/src/main/noteAgent/loop.ts:462-467` direkt eine zweite `user`-Nachricht dahinter; weder `openrouterMessageToWire` (`app/src/main/llm/chatClient.ts:858-878`) noch `ollamaMessageToWire` (`app/src/main/llm/chatClient.ts:709-725`) führen aufeinanderfolgende `user`-Nachrichten zusammen. Anbieter und Chat-Templates mit striktem `user`/`assistant`-Wechsel (u. a. Mistral, Gemma, vLLM-/DeepSeek-Endpunkte hinter OpenRouter/LLMBase, LM Studio) lehnen das mit HTTP 400 ab.
2. **Geister-Token in `run.transcriptTokens`:** `app/src/main/noteAgent/loop.ts:760` bucht die geschätzten Token der abgeschnittenen `result.assistantMessage` vor `messages.pop()` (`:784`) ins Budget; `:785` speichert `run.transcriptTokens = usedTokens(budget)` inklusive der Token dieser bereits entfernten Nachricht. Bei knappem Kontext übernimmt der Folgelauf diesen überhöhten Stand in `budget.tokensSinceReport` (`app/src/main/noteAgent/loop.ts:542`) und kann vor dem ersten Aufruf an `hasRoomForNextCall(budget)` (`app/src/main/noteAgent/loop.ts:692`) scheitern — wegen einer Nachricht, die gar nicht mehr im Verlauf steht.

Vorschlag: Im Zweig `resultDone && result.toolCalls.length === 0` nicht auf einer `user`-Nachricht enden — entweder die abgeschnittene letzte `assistant`-Nachricht durch einen kurzen, neutralen `assistant`-Platzhalter ersetzen (z. B. `[Antwort an der Ausgabegrenze abgebrochen; bisherige Dateien liegen vor.]`) oder auch die vorangehende `cutTextMessage`-`user`-Nachricht samt erstem abgebrochenem Bruchstück bereinigen, sodass `run.transcript` auf `assistant` oder `tool` endet. Zugleich `addToBudget` (`loop.ts:760`) erst buchen, wenn die Nachricht im Verlauf bleibt (bzw. vor `:785` korrigieren), und einen Fortsetzungs-Durchlauf über `runNoteAgentLoop` im Test abdecken.

### F17 — `readToolCallStream` zerstört Werkzeugaufrufe ohne `index`, verdirbt Objekt-Argumente (`NaN` im Fortschritt) und verliert `reasoning_content` bei leerem `reasoning`
Schwere: hoch
Stelle: app/src/main/llm/chatClient.ts:990
Status: [OFFEN]
`readToolCallStream` (`app/src/main/llm/chatClient.ts:988-996`) setzt voraus, dass jeder Anbieter Werkzeugaufrufe exakt wie DeepSeek stückelt, und korrumpiert legitime Antworten anderer Anbieter/Modelle:
1. **Fehlender `index` verschmilzt mehrere Aufrufe zu einem kaputten:** `const index = typeof tc.index === 'number' ? tc.index : Math.max(0, calls.length - 1)` (`app/src/main/llm/chatClient.ts:991`) liefert ab dem zweiten Aufruf ohne `index` (in demselben oder in aufeinanderfolgenden Chunks, z. B. Gateways, die fertige `tool_calls` mit eigener `tc.id`, aber ohne `index` liefern) immer `0` statt eines neuen Slots. Dadurch überschreibt der zweite Aufruf `slot.id` (`:993`), klebt `slot.name += tc.function.name` zusammen (`"note_readnote_read"`, `:994`) und hängt `slot.args += tc.function.arguments` an (`'{"a":1}{"b":2}'`, `:995`), was bei `JSON.parse` (`:1136-1140`) still zu `{}` zerfällt; der erste Aufruf geht komplett verloren.
2. **Argumente als Objekt erzeugen `"[object Object]"` und `NaN`:** Liefert ein Anbieter `tc.function.arguments` als JSON-Objekt statt als String (vgl. den Ollama-Pfad `app/src/main/llm/chatClient.ts:818`), macht `slot.args += tc.function.arguments` daraus `"[object Object]"` (alle Argumente verloren) und `received += tc.function.arguments.length` addiert `undefined` → `received` wird dauerhaft `NaN` (Fortschrittszeile in `app/src/main/noteAgent/loop.ts:782`: „bisher rund NaN Zeichen empfangen“).
3. **Leeres `reasoning` verdeckt `reasoning_content`:** `const think = delta.reasoning ?? delta.reasoning_content` (`app/src/main/llm/chatClient.ts:988`) nutzt `??` statt Wahrheitsprüfung — schickt ein Anbieter `reasoning: ""` neben gefülltem `reasoning_content`, wird der gesamte Denktext verworfen.

Vorschlag: Ohne `tc.index` einen neuen Slot (`calls.length`) anlegen, sobald eine neue `tc.id` (oder ein neuer `tc.function.name` bei bereits gefülltem Slot) ankommt; `tc.index` mit `Number.isInteger(tc.index) && tc.index >= 0` prüfen; Objekt-Argumente per `JSON.stringify` serialisieren und nur Strings auf `received` addieren; in `:988` `delta.reasoning || delta.reasoning_content` verwenden.

### F18 — Vorzeitiges Strom-Ende ohne `[DONE]` und `finish_reason` gilt als vollständige Antwort statt als Abriss
Schwere: hoch
Stelle: app/src/main/llm/chatClient.ts:999
Status: [OFFEN]
Bricht ein Anbieter oder Proxy einen HTTP-200-SSE-Strom mit regulärem Verbindungsende (`done: true`, TCP-FIN statt RST) mitten in der Antwort ab — ohne `data: [DONE]`, ohne `finish_reason` und ohne `usage` —, verlässt `readToolCallStream` die Schleife normal (`app/src/main/llm/chatClient.ts:1001`) und liefert `{ choices: [{ finish_reason: undefined, message: { content, reasoning, tool_calls } }], usage: undefined }` zurück (`:1017-1028`).
Es wird kein Fehler geworfen und keine Wiederholung ausgelöst (`app/src/main/llm/chatClient.ts:1080-1108`). `isCloudOutputCut(undefined, undefined, opts.maxTokens)` liefert `false` (`app/src/main/llm/chatClient.ts:1166`, `app/src/shared/contextBudget.ts:127-131`). Ein mitten im JSON abgebrochener Werkzeugaufruf zerfällt bei `JSON.parse` (`app/src/main/llm/chatClient.ts:1136-1140`) zu `arguments: {}` und wird im Agent-Loop mit leeren Argumenten ausgeführt (genau der Fehlermodus, gegen den `outputCut.ts` gebaut wurde), oder halbfertiger Text wird als reguläre Antwort gewertet. Selbst ein leerer 0-Chunk-Strom nach HTTP 200 liefert eine leere Choice statt eines Fehlers.

Vorschlag: In `readToolCallStream` verfolgen, ob `[DONE]` oder ein `finish_reason` (bzw. ein Fehler-Event) empfangen wurde; endet der Strom ohne beides (insbesondere bei `chunks === 0` oder bei unvollständigem JSON in `calls`), einen wiederholbaren Strom-Abrissfehler werfen statt eine Teilantwort als abgeschlossen durchzureichen.

### F19 — Doppelte Retry-Schicht (`chatFetch` + Stream-Retry) bricht „genau eine Wiederholung“ und den 20-Minuten-Deckel; Stillstand wird als lokaler Netzausfall gemeldet
Schwere: hoch
Stelle: app/src/main/llm/chatClient.ts:1051
Status: [OFFEN]
Commit `d5f08a7b` behauptet „genau eine Wiederholung, aber nur in der Restzeit des Aufrufs … Damit entfällt der 40-Minuten-Fall“. Der Code hält das nicht ein:
1. **Bis zu vier bezahlte Versuche und weiterhin bis zu 40 Minuten:** `send(timeoutMs)` (`app/src/main/llm/chatClient.ts:1051-1073`) ruft `chatFetch` (`:302-335`) auf, das bereits eine eigene Wiederholung mit **frischem** `deadline.timeoutMs` fährt (`:308,326`). Die äußere Wiederholung in `chatWithToolsViaOpenAiCompatible` (`:1080-1108`) ruft bei einem Stromabriss erneut `send(remaining)` — also abermals `chatFetch` — auf. Ein transienter Fehler vor den Kopfzeilen (Versuch 1 → `chatFetch`-Retry Versuch 2, ggf. mit frischen 20 Minuten = bis zu 40 Minuten vor dem ersten Byte und ohne `onStreamProgress({ retry: true })`), gefolgt von einem Stromabriss (Versuch 3) und einem erneuten Header-Fehler (`chatFetch`-Retry Versuch 4 mit einem zweiten `remaining`-Fenster), erlaubt bis zu **vier** bezahlte Versuche und überschreitet `totalMs` deutlich.
2. **Stillstand wird fälschlich als lokaler Netzabbruch gemeldet:** `broken` fasst `StreamStalledError` und `isTransientNetworkError` zusammen (`app/src/main/llm/chatClient.ts:1090`). Endet ein Aufruf nach zwei Stillständen oder bei `< 30 s` Restzeit (z. B. Petrol-Chat mit `timeoutMs: 120_000` == `STREAM_IDLE_LIMIT_MS` in `app/src/main/index.ts:6032`), wirft `:1093-1097,1106` die Meldung „Die Netzwerkverbindung wurde während der Antwort unterbrochen (z. B. Ruhezustand, WLAN- oder VPN-Wechsel)“ und `:1101` / `app/src/main/noteAgent/loop.ts:776` protokolliert „Verbindung zum Anbieter unterbrochen“ — obwohl die App selbst den Strom wegen 120 s Anbieter-Stillstand getrennt hat.

Vorschlag: Für den gestreamten Cloud-Pfad eine einzige Retry-Klammer über Verbindungsaufbau + Strom mit einem gemeinsamen Gesamt-Zeitbudget (`startedAt + totalMs`) fahren (statt `chatFetch`-Retry plus Stream-Retry zu schachteln) und für `StreamStalledError` eine eigene, ehrliche Meldung („Anbieter hat seit 120 s keine Daten mehr gesendet“) ausgeben.

### F20 — `readOrStall` lässt offenes `reader.read()` ohne Fehlerfänger zurück (`unhandledRejection`-Risiko)
Schwere: mittel
Stelle: app/src/main/llm/chatClient.ts:937
Status: [OFFEN]
`readOrStall` (`app/src/main/llm/chatClient.ts:937-950`) startet `Promise.race([reader.read(), stalled])` (`:943`), ohne dem `reader.read()`-Promise einen `.catch`-Fänger anzuhängen. Gewinnt `stalled` das Rennen (`StreamStalledError`), ist `Promise.race` sofort abgelehnt, während das noch laufende `reader.read()` weiter existiert und `void reader.cancel().catch(() => {})` (`:945`) asynchron nachläuft. Bricht der darunterliegende Stream zeitgleich ab (Socket-Fehler, `AbortSignal.timeout` oder Nutzer-Abbruch) oder lehnt der Browser-/Chromium-Reader das offene `read()` beim `cancel()` ab, bleibt diese Ablehnung unbehandelt und löst ein `unhandledRejection` im Main-Prozess aus.
Nebenbefund: Die Wartepause `await new Promise(resolve => setTimeout(resolve, CHAT_RETRY_DELAY_MS))` (`app/src/main/llm/chatClient.ts:1098`) reagiert nicht auf `opts.signal` (Abbruch verzögert sich um 1,5 s), und `remaining` (`:1092`) wird vor dieser Pause berechnet.

Vorschlag: `const readPromise = reader.read(); readPromise.catch(() => {})` vor `Promise.race([readPromise, stalled])` anhängen, `CHAT_RETRY_DELAY_MS` abbrechbar gegen `opts.signal` machen und `remaining` nach der Pause neu berechnen.

### F21 — `stream_options: { include_usage: true }` ohne Rückfall betrifft alle `chatWithTools`-Aufrufer, und fehlendes `usage` hebelt drei Schutzmechanismen still aus
Schwere: hoch
Stelle: app/src/main/llm/chatClient.ts:1062
Status: [OFFEN]
`chatWithToolsViaOpenAiCompatible` (`app/src/main/llm/chatClient.ts:1048,1062`) sendet `stream: true` und `stream_options: { include_usage: true }` pauschal für **jeden** OpenRouter- und LLMBase-Aufruf — im direkten Widerspruch zum eigenen Hinweis in `streamCloudChat` in derselben Datei (`app/src/main/llm/chatClient.ts:1218-1220`: „`stream_options` ist nicht bei jedem Anbieter erlaubt“).
1. **Kein Rückfall bei Ablehnung und ungetestete Mit-Betroffene:** Lehnt ein Endpunkt hinter OpenRouter oder LLMBase `stream_options` mit HTTP 400 ab, scheitert der Aufruf hart ohne Rückfall. Da die Umstellung zentral in `chatWithToolsViaOpenAiCompatible` sitzt, laufen ohne eigene Tests oder Live-Prüfung auch **Telegram-Agent** (`app/src/main/telegram/agent/loop.ts:138`, eingefrorenes Modul), **Petrol-Chat Web-Loop** (`app/src/main/index.ts:6032`, wo `timeoutMs: 120_000` exakt `STREAM_IDLE_LIMIT_MS` entspricht und jeder Stillstand `remaining <= 0` hinterlässt) sowie `compaction.ts:240` und `folderDigest.ts:302,375` über den neuen Strom-Pfad.
2. **Stiller Ausfall dreier Sicherungen bei fehlendem `usage`:** Liefert ein Endpunkt im Strom trotz `stream_options` keinen `usage`-Block, fallen drei Sicherungen ohne Warnung aus: (a) `knownRunCostUsd` bleibt `0` → `costLimitReached` greift nie (`app/src/shared/agentCostLimit.ts:31-37`, `app/src/main/noteAgent/loop.ts:706-718`); (b) `isCloudOutputCut` verliert den Token-Abgleich `completion_tokens >= requestedMax` (`app/src/main/llm/chatClient.ts:1166`, `app/src/shared/contextBudget.ts:127-131`); (c) `looksTruncated` (`app/src/shared/contextGuard.ts:63`, `app/src/main/noteAgent/loop.ts:792`) und `recordServerPromptTokens` (`app/src/main/noteAgent/loop.ts:802`) bleiben blind bzw. unkalibriert.

Vorschlag: Bei HTTP 400 wegen `stream_options` gezielt ohne `stream_options` wiederholen (oder `stream_options` nur für geprüfte Anbieter/Modelle senden), im Agent-Loop bei gesetzter Kostengrenze sichtbar warnen, wenn ein Cloud-Aufruf keinen Verbrauch gemeldet hat, und Petrol-Chat-Web-Loop sowie Telegram-Agent zumindest per Test gegen den neuen Strom-Pfad absichern.

### F22 — Kostengrenze rät im Web-Lauf zu unmöglicher Fortsetzung und nennt bei offenen Karten die Eingabesperre nicht
Schwere: hoch
Stelle: app/src/main/noteAgent/loop.ts:712
Status: [OFFEN]
`costLimitMessage` (`app/src/shared/agentCostLimit.ts:42-50`) verspricht in jedem Fall: „Mit ‚Antworten und weitermachen‘ (zum Beispiel ‚mach weiter‘) setzt du ihn fort; die Grenze gilt dann neu.“
`app/src/main/noteAgent/loop.ts:712-717` verwendet genau diesen Text auch für **Webrecherche-Läufe** — sowohl wenn noch nichts geschrieben wurde (`if (run.web && !run.web.wrote) throw failWithHint(text)`, `:714`) als auch nach geschriebenem Ergebnis (`:717`). Web-Läufe lassen sich jedoch überhaupt nicht fortsetzen: `app/src/main/noteAgent/runRegistry.ts:339` speichert bei `run.web` keinen Fortsetzungsstand, `app/src/main/noteAgent/ipc.ts:425` lehnt Fortsetzungen mit Webrecherche ab, `app/src/renderer/components/Agent/AgentRunPanel.tsx:178` blendet das Antwortfeld bei `run.webResearch` aus (und nach `throw` in `:714` gilt ohnehin `outcome === 'error'`, womit `canContinue` ebenfalls `false` ist).
Zusätzlich ist bei normalen Läufen mit fertigem Teilergebnis (`run.results.size > 0`) das Antwortfeld in `app/src/renderer/components/Agent/AgentRunPanel.tsx:179-181` gesperrt, solange offene Ergebniskarten (`openCards`) nicht übernommen oder verworfen wurden — anders als die Kontext-voll-Meldung (`app/src/main/noteAgent/loop.ts:739`) nennt `costLimitMessage` diesen nötigen Zwischenschritt nicht.

Vorschlag: `costLimitMessage` um ein Flag `{ continuable: boolean; hasResults: boolean }` ergänzen: im Web-Lauf nicht zur Fortsetzung raten (sondern ggf. zum Neustart oder höherem Limit), und bei `hasResults && continuable` wie in `loop.ts:739` darauf hinweisen, offene Ergebnisse zuerst zu übernehmen oder zu verwerfen.

### F23 — Kostengrenze wird in fünf Pfaden umgangen (Fortsetzungs-Refresh, Verdichtung, `folder_digest`, Merksatz-Aufruf nach Halt, Katalog-Retry bei LLMBase)
Schwere: hoch
Stelle: app/src/main/noteAgent/loop.ts:706
Status: [OFFEN]
Die Kostenprüfung greift an fünf konkreten Stellen im Code nicht oder zu spät:
1. **`iteration > 1` überspringt Vorab-Kosten in Fortsetzungen:** `refreshCompacted` (`app/src/main/noteAgent/loop.ts:586-618`) führt vor Runde 1 beliebig viele bezahlte Cloud-Aufrufe aus und legt sie in `pendingUsages` → `callUsages` (`:611,648`) ab. Weil `:706` `if (params.costLimitUsd && iteration > 1)` prüft, startet Runde 1 selbst dann noch, wenn `refreshCompacted` die Kostengrenze bereits überschritten hat.
2. **Verdichtung nach dem Kosten-Check:** `compactIfTight(false)` (`app/src/main/noteAgent/loop.ts:724`) läuft **nach** der Kostenprüfung (`:706-719`), und `compactIfTight(true)` (`:935`) läuft mitten in der Werkzeugschleife — beides ohne Prüfung gegen `costLimitUsd`, sodass der folgende Hauptaufruf trotz überschrittener Grenze noch abgesetzt wird.
3. **`folder_digest` ohne Kostendeckel:** Ein einziger `folder_digest`-Aufruf darf bis zu `MAX_DIGEST_TOTAL_CALLS = 50` bezahlte Cloud-Aufrufe absetzen (`app/src/main/noteAgent/folderDigest.ts:27,285-393`), bevor die äußere Schleife jemals wieder `:706` erreicht. Das ist kein „einzelner teurer Aufruf“, sondern kann eine 0,50- oder 2-USD-Grenze um ein Vielfaches sprengen.
4. **Bezahlter Cloud-Aufruf NACH dem Halt an der Kostengrenze:** Weil `loop.ts:717` den an der Kostengrenze angehaltenen Lauf regulär zurückgibt, setzt `app/src/main/noteAgent/ipc.ts:866` `status = 'done'` und stößt in `:902-903` bei `memoryEnabled && run.results.size > 0` direkt `suggestAgentMemory(run, chatOptions)` als weiteren bezahlten Cloud-Aufruf an.
5. **Unabbrechbare 10-s-Katalog-Wiederholung pro Runde bei LLMBase:** `loop.ts:707` ruft in jeder Runde `await costOfCalls(callUsages, chatOptions)` auf. Da LLMBase kein `reportedCostUsd` liefert (`app/src/main/llm/chatClient.ts:1414-1417`), löst `getModelPricing` bei leerem/fehlgeschlagenem Preiskatalog in **jeder** Iteration einen neuen unabbrechbaren 10-Sekunden-`fetch` aus (`app/src/main/llm/cloudPricing.ts:46,128-141`).

Vorschlag: (1) In `loop.ts:706` `callUsages.length > 0` statt `iteration > 1` prüfen und nach `compactIfTight(false)` erneut prüfen. (2) Einen Kosten-Stopp-Callback an `folderDigest` und `compaction` durchreichen. (3) `NoteAgentLoopResult` um ein Flag `stoppedAtCostLimit?: boolean` ergänzen und `suggestAgentMemory` (`ipc.ts:902`) dann überspringen. (4) In `costOfCalls` bzw. `cloudPricing` fehlgeschlagene Katalogabrufe kurz negativ cachen oder in `loop.ts:707` nur den vorhandenen Cache lesen.

### F24 — Halt an der Kostengrenze nach einem internen `user`-Schubs speichert ein kaputtes Fortsetzungs-Transkript (zwei `user`-Nachrichten in Folge)
Schwere: mittel
Stelle: app/src/main/noteAgent/loop.ts:715
Status: [OFFEN]
Der Kommentar in `app/src/main/noteAgent/loop.ts:704-705` behauptet für den Halt an der Kostengrenze: „Hier ist der Verlauf vollständig (jeder Werkzeugaufruf beantwortet), also fortsetzbar.“ Das stimmt nicht, wenn die vorangegangene Iteration über `continue` nach einer synthetischen `user`-Nachricht geendet hat — das passiert in vier realen Pfaden: erster werkzeugloser `outputCut` (`app/src/main/noteAgent/loop.ts:853`), Leerlauf-Schubs (`:887-891`), Lese-Abdeckungs-Schubs (`:900-904`) und Rückfrage-Schubs (`:911-915`).
Hält die nächste Iteration dann in `:708-717` an der Kostengrenze an, endet `run.transcript = messages.slice()` (`:715`) auf genau dieser `user`-Nachricht. Beim Fortsetzen hängt `app/src/main/noteAgent/loop.ts:476-480` die Nutzerantwort als zweite `user`-Nachricht direkt dahinter — derselbe Rollenwechsel-Fehler (HTTP 400 bei strengen Templates), der für den `outputCut`-Abbruch erst in F16 (`loop.ts:830-832`) behoben wurde.

Vorschlag: Vor dem Speichern von `run.transcript` in `app/src/main/noteAgent/loop.ts:715` prüfen, ob `messages.at(-1)?.role === 'user'` ist, und die angehängte interne Schubs-Nachricht vor dem Ablegen des Transkripts verwerfen (bzw. bei der Fortsetzung nur anhängen, wenn der Verlauf auf `assistant` oder `tool` endet).

### F25 — `readToolCallStream`: neue Slot-Regel ohne `index` zerreißt späte Kennungen und gestückelte Funktionsnamen (zu F17)
Schwere: mittel
Stelle: app/src/main/llm/chatClient.ts:1020
Status: [OFFEN]
Die neue Regel `const startsNew = !last || (tc.id ? tc.id !== last.id : !!tc.function?.name && !!last.name)` (`app/src/main/llm/chatClient.ts:1020`) reißt bei Anbietern ohne `tc.index` zwei gültige Stückelungen auseinander:
1. **Späte Aufruf-Kennung:** Liefert Chunk 1 `{ function: { name: 'write_note', arguments: '{"t":' } }` (`last.id === undefined`) und Chunk 2 `{ id: 'call_1', function: { arguments: '"A"}' } }`, ergibt `tc.id !== last.id` (`'call_1' !== undefined`) `true`. Es entsteht ein zweiter Slot `calls[1]` ohne `name`; `calls[0]` bleibt ungültiges JSON (zerfällt zu `{}`), und `calls[1]` wird bei `.filter(tc => tc.function?.name)` (`app/src/main/llm/chatClient.ts:1219`) verworfen.
2. **Gestückelter Funktionsname ohne `index`:** Liefert Chunk 1 `{ id: 'call_1', function: { name: 'write' } }` und Chunk 2 (wie bei OpenAI-Deltas ohne erneute `id`) `{ function: { name: '_note', arguments: '{}' } }`, greift der `:`-Zweig `!!tc.function?.name && !!last.name` → `true` und spaltet einen einzelnen Werkzeugaufruf in zwei ungültige (`'write'` und `'_note'`).

Vorschlag: `tc.id` nur dann als neuen Aufruf werten, wenn `last.id` bereits gesetzt ist (`!!last.id && tc.id !== last.id`), und bei fehlender `id` einen neuen Namen nur dann als neuen Aufruf beginnen, wenn der vorherige Slot bereits Argumente trägt (`!!last.args`).

### F26 — Kostengrenze: drei verbliebene Umgehungen (`compactIfTight(true)`, fehlgeschlagene Verdichtung, `calls > 0` in `folder_digest` und `refreshCompacted`) (zu F23)
Schwere: hoch
Stelle: app/src/main/noteAgent/loop.ts:688
Status: [OFFEN]
Die Abweichung zu F23 Punkt 2 („Für `compactIfTight(true)` trägt der Befund nicht: der nächste Hauptaufruf liegt hinter der Prüfung am Rundenanfang“) hält am Code nicht stand, und die Korrektur zu F23 lässt drei weitere Umgehungen offen:
1. **`compactIfTight(true)` macht selbst bezahlte Cloud-Aufrufe innerhalb derselben Runde:** `app/src/main/noteAgent/loop.ts:961` ruft `compactIfTight(true)` in `for (const call of result.toolCalls)` vor **jedem** `BUDGETED_READ_TOOLS`-Aufruf auf. `compactIfTight` (`:688-694`) prüft `overCostLimit` nie vor `compactReadResults` (`app/src/main/noteAgent/compaction.ts:240`). Reißt der Hauptaufruf (oder die erste Zwischen-Verdichtung) bei mehreren parallelen Leseaufrufen die Kostengrenze, feuert dieselbe Runde trotzdem bis zu `MAX_COMPACTIONS = 10` (`:41`) bezahlte Cloud-Verdichtungen ab, bevor die nächste Runde `:734` erreicht.
2. **Fehlgeschlagene `compactIfTight(false)` überspringt die Nachprüfung:** Führt `compactReadResults` einen bezahlten Cloud-Aufruf aus, der `outcome.count === 0` liefert (abgeschnitten oder < 40 % Verkleinerung), bucht `app/src/main/noteAgent/loop.ts:693` den Verbrauch, gibt aber in `:697` **`false`** zurück. Damit überspringt `if (await compactIfTight(false))` (`:741`) den zweiten `stopAtCostLimit()`-Aufruf (`:742`), und der Hauptaufruf (`:804`) läuft trotz überschrittener Kostengrenze los.
3. **`calls > 0` in `folder_digest` und ungeprüfte Batches in `refreshCompacted`:** `app/src/main/noteAgent/folderDigest.ts:301` fragt `overCostLimit` erst ab `calls > 0`. Hat der Hauptaufruf (oder ein vorangegangener `folder_digest`-Aufruf derselben Runde) die Kostengrenze bereits überschritten, läuft das erste Paket jedes `folder_digest`-Aufrufs dennoch bezahlt durch (`app/src/main/noteAgent/folderDigest.test.ts:126` prüft genau das weg). Ebenso führt `refreshCompacted` (`app/src/main/noteAgent/loop.ts:600`, `app/src/main/noteAgent/compaction.ts:310-355`) alle Pakete einer Fortsetzung ohne Kostenprüfung zwischen den Batches aus.

Vorschlag: In `compactIfTight` vor `compactReadResults` gegen `ctx.overCostLimit` prüfen; nach `await compactIfTight(false)` in `loop.ts:741` unabhängig vom Rückgabewert `stopAtCostLimit()` aufrufen (sobald `callUsages.length` gewachsen ist); in `folderDigest.ts:301` das `calls > 0 &&` streichen und `overCostLimit` auch an `refreshCompacted` durchreichen.

### F27 — Petrol-Chat-Webschleife (`timeoutMs: 120_000`) kollidiert mit `STREAM_IDLE_LIMIT_MS = 120_000`; `warnedNoUsage` schweigt bei fehlendem Katalogpreis (zu F21)
Schwere: mittel
Stelle: app/src/main/index.ts:6032
Status: [OFFEN]
Die Begründung der Abweichung zu F21 („Beide rufen dieselbe Funktion; die Tests in `chatClient.toolStream.test.ts` decken den Weg ab, nicht die Aufrufer“) deckt genau eine Aufrufer-Konfiguration nicht ab:
1. **Petrol-Chat-Webschleife kann nach Stillstand nie wiederholen:** `app/src/main/index.ts:6032` ruft `chatWithTools` für die Cloud-Webrecherche mit `timeoutMs: 120_000` auf — exakt gleich `STREAM_IDLE_LIMIT_MS = 120_000` (`app/src/main/llm/chatClient.ts:903`). Tritt dort ein Stillstand ein, schlägt `StreamStalledError` nach 120 s (im Rennen mit `AbortSignal.timeout(120_000)`), `chatClient.ts:1175` wartet zuerst noch 1,5 s vergeblich, und `:1186-1187` errechnet `retryMs <= -1_500 < 30_000` (`STREAM_RETRY_MIN_REMAINING_MS`, `:1075`): eine Wiederholung ist rechnerisch ausgeschlossen. `app/src/main/llm/chatClient.toolStream.test.ts` prüft Stillstand und Abriss-Retry nur mit `timeoutMs: 600_000` und `1_200_000` (`:169,185,195,265,320`).
2. **Stille Kostenblindheit bei LLMBase ohne Katalogpreis:** `app/src/main/noteAgent/loop.ts:809-812` warnt nur bei `!result.usage`. Auf LLMBase (kein `reportedCostUsd`) meldet der Strom zwar `usage`, doch bei ausgefallenem oder lückenhaftem Preiskatalog (einschließlich der 60-s-Pause aus `app/src/main/llm/cloudPricing.ts:158-159`) rechnet `costOfCalls` dennoch `0 USD` (`unpricedCalls > 0`), ohne dass der Nutzer eine Warnung zur blinden Kostengrenze sieht.

Vorschlag: Stillstandsgrenze in `readToolCallStream` optional/auf einen Bruchteil von `timeoutMs` begrenzen (oder für Petrol-Chat gezielt konfigurieren), die Restzeit-Prüfung (`retryMs < STREAM_RETRY_MIN_REMAINING_MS`) bei `!suspended` vor der 1,5-s-Pause ausführen, und `warnedNoUsage` um den Fall `costSoFar.unpricedCalls > 0` erweitern.

### F28 — Fortsetzung nach Cut 1 + Kostengrenze legt abgeschnittenes Assistenten-Fragment ohne Hinweis frei (zu F24)
Schwere: niedrig
Stelle: app/src/main/noteAgent/loop.ts:483
Status: [OFFEN]
Endet Runde 1 mit einem ersten werkzeuglosen `outputCut` (`app/src/main/noteAgent/loop.ts:879` hängt `user(cutTextMessage)` hinter das abgeschnittene `assistant`-Fragment) und überschreitet dieser Aufruf zugleich `costLimitUsd`, hält Runde 2 in `stopAtCostLimit()` (`:734`) an und speichert `[…, assistant('<abgeschnittenes Bruchstück>'), user(cutTextMessage)]`.
Bei der Fortsetzung entfernt `while (priorMessages.length > 1 && priorMessages[priorMessages.length - 1].role === 'user') priorMessages.pop()` (`app/src/main/noteAgent/loop.ts:483`) die `cutTextMessage`-Nachricht. Direkt vor `{ role: 'user', content: 'Antwort auf deine letzte Nachricht: …' }` (`:488`) steht dann das unvollständige, dem Nutzer nie angezeigte Assistenten-Fragment ohne Hinweis und ohne `CUT_FRAGMENT_PLACEHOLDER` (anders als beim F16-Fix in `:834-836`).

Vorschlag: Im `stopAtCostLimit()`-Zweig bei `outputCuts > 0` und werkzeuglosem Abbruch das vorangehende abgeschnittene Fragment wie in `loop.ts:836` durch `CUT_FRAGMENT_PLACEHOLDER` ersetzen (oder beim Entfernen einer `cutTextMessage`-Nachricht in `:483` markieren).

### F29 — `cutFragment` und Geister-Token bleiben beim Kontext-voll-Ausstieg erhalten (zu F28)
Schwere: mittel
Stelle: app/src/main/noteAgent/loop.ts:775
Status: [OFFEN]
Das Ersetzen von `cutFragment` samt Abzug der `ghostTokens` aus `run.transcriptTokens` geschieht nur in `stopAtCostLimit()` (`app/src/main/noteAgent/loop.ts:686-691`) und beim Ausstieg nach wiederholtem `outputCut` (`:882-888`), nicht aber beim Kontext-voll-Ausstieg mit vorhandenem Ergebnis (`:767-786`):
1. Liegt schon ein Ergebnis vor (`run.results.size > 0`) und schneidet eine anschließende werkzeuglose Antwort ab (`outputCuts === 1 < MAX_OUTPUT_CUTS`), bucht `addToBudget` (`:855`) den vollen abgeschnittenen Text (bis zu `callCap`, also bis zu 32 000 Token — genau so viel, dass `usedTokens(budget)` das Fenster füllt), `:902-903` hängen `user(cutTextMessage)` an und merken `cutFragment = result.assistantMessage`.
2. In der nächsten Runde läuft `stopAtCostLimit()` durch (`null`, z. B. ohne Kostengrenze oder darunter); kann `compactIfTight(false)` (`:762`) nicht genug Platz schaffen, greift `!hasRoomForNextCall(budget)` (`:767`) und speichert in `:775` `run.transcript = messages.slice(); run.transcriptTokens = usedTokens(budget)` — **ohne** `cutFragment` durch `CUT_FRAGMENT_PLACEHOLDER` zu ersetzen und **ohne** `ghostTokens` abzuziehen.
3. Klickt der Nutzer auf die in `:781` angebotene Fortsetzung, entfernt `:483` die angehängte `cutTextMessage`-Nachricht und legt das rohe, dem Nutzer nie gezeigte Bruchstück als letzte Assistenten-Nachricht frei (wie F28). Zudem erbt der Folgelauf in `:565` (`budget.tokensSinceReport = priorTokens`) alle Geister-Token des Bruchstücks und bricht bei `:767` direkt wieder mit „Der Arbeitsspeicher des Modells ist voll“ ab, obwohl das Ersetzen von `cutFragment` den Platz frei gemacht hätte.

Vorschlag: Das Speichern von `run.transcript` / `run.transcriptTokens` inklusive `cutFragment`-Ersetzung und `ghostTokens`-Abzug in eine gemeinsame Hilfsfunktion ziehen und auch in `loop.ts:775` nutzen.

### F30 — Übersprungene Zwischen-Verdichtung an der Kostengrenze lehnt Leseaufrufe fälschlich als „Kontext fast voll“ ab (zu F26)
Schwere: niedrig
Stelle: app/src/main/noteAgent/loop.ts:709
Status: [OFFEN]
Der Lauf fährt sich durch `if (await ctx.overCostLimit?.()) return false` in `compactIfTight(true)` (`app/src/main/noteAgent/loop.ts:709`, aufgerufen in `:985`) zwar **nicht** fest — in der nächsten Runde hält `stopAtCostLimit()` (`:753`) regulär an, und in der Fortsetzung verdichtet `compactIfTight(false)` (`:762`) mit frischem Kostenbudget vor `hasRoomForNextCall`.
Trotzdem verfälscht der Abbruch die Rückmeldung derselben Runde und den gespeicherten Verlauf für die Fortsetzung: Überschreitet der Hauptaufruf die Kostengrenze und liefert mehrere Leseaufrufe in einem Rutsch (`[read_1, read_2, …]`), füllt `read_1` den Kontext bis `isReadLocked(budget)`, `compactIfTight(true)` überspringt das Verdichten wegen `overCostLimit`, und `:992-996` (bzw. `:1043-1046` bei `size > limit`) lehnen die übrigen Leseaufrufe mit `Fehler: Kontext fast voll — es ist nur noch Platz für das Ergebnis. Lies nichts mehr nach, sondern schreibe JETZT das Ergebnis aus dem, was du schon gelesen hast …` ab. Diese Meldung steht erst irreführend im Laufprotokoll (`:994`) direkt vor „Kostengrenze erreicht“ und landet dann dauerhaft als `tool`-Antwort in `run.transcript` (`:691`). In der Fortsetzung (`:488`) sieht das Modell trotz freigewordenem Kontext weiterhin die Anweisung „Lies nichts mehr nach, schreibe JETZT das Ergebnis“ für die gar nicht gelesenen Quellen.

Vorschlag: Lehnt `loop.ts:992` (oder `:1043`) einen Leseaufruf ab, nachdem `compactIfTight(true)` wegen `overCostLimit` unterblieb, eine Kostengrenze-Meldung statt „Kontext fast voll — lies nichts mehr nach“ ins Protokoll und als `tool`-Antwort schreiben (analog zu `folderDigest.ts:303-304`).

## Claude-Antwort

Runde 1 (08.12.2026). Alle neun Befunde am Code gegengeprüft; keiner abgelehnt. Umgesetzt nach
Freigabe des Nutzers: F01–F04, F06, F07, F09 (Kommentar und Tests). Nicht committet.

### F01 — [ADRESSIERT]
Trägt. Die Cloud-Meldung stammte aus dem Commit mit fester Grenze und wurde beim zweiten nicht
angepasst. Jetzt: „Die App fordert bei diesem Modell höchstens N Token je Antwort an; der Anbieter
kann früher abschneiden, und die Denkschritte des Modells zählen mit“, der Satz „Ein anderes
Cloud-Modell ändert daran nichts“ ist gestrichen, ein sparsamer denkendes Modell wird als Ausweg
genannt (`outputCut.ts`, `repeatedCutMessage`). `CUT_AFTER_RESULT_NOTE` ist `cutAfterResultNote(cuts)`:
„vollständig“ gilt je Datei, „N-mal“ nur ab zwei Abbrüchen, ein fehlender weiterer Teil wird genannt.
`pptxHint` unterscheidet bei Abbruch, ob schon ein anderes Format vorlag. Kommentar korrigiert.
Offen aus Punkt 3: Die Meldung prüft nicht gegen die gemeldeten Ausgabe-Token; sie behauptet
deshalb nur noch eine Obergrenze.

### F02 — [ADRESSIERT]
Trägt in beiden Punkten. `CLOUD_OUTPUT_CAP_MAX = 32_000` (ein Viertel von `CATALOG_WINDOW_MAX`).
`chooseCloudOutputCap` überschreitet den Katalogwert nie mehr, auch nicht unter 8192. Tests fahren
über `resolveContextWindow` statt über ein unmögliches Fenster.
Offen: ZDR-Endpunkt mit engerer Grenze als `top_provider` — nicht lösbar ohne Endpunktdaten,
als offener Punkt im Kommentar vermerkt.

### F03 — [ADRESSIERT]
Trägt. Der späte Abruf holt die Ausgabegrenze mit, `applyLateCatalog` setzt `chatOptions.maxTokens`
zusammen mit dem Fenster; der Protokollschritt nennt den Wert. Test „zieht die Ausgabegrenze nach“.
Nicht umgesetzt: Zeitgrenze/Abbruchsignal für `catalogMaxOutputTokens` (Randfall TTL-Ablauf
zwischen zwei Zeilen) — [DISKUSSION], bei Bedarf nachziehen.

### F04 — [ADRESSIERT]
Trägt, Schwellen nachgerechnet (87 808 → 64 000, 119 808 → 96 000). Die Budget-Reserve ist von
`max_tokens` entkoppelt (`budgetOutputReserve`, höchstens 8192 wie vor der Änderung); Begründung
über den Abschlag des Katalogfensters im Kommentar. Verdichtung bekommt bei Cloud höchstens 8192
Token und 10 Minuten, `folder_digest` 10 Minuten (`CLOUD_SIDE_CALL_*`). Lokal unverändert.
Offen: Nicht am Kontext-Harness gemessen; kein Test für die Grenzen der Hilfsaufrufe selbst.
Zu prüfen bleibt der Fall, dass ein Endpunkt `prompt + max_tokens <= context_length` gegen ein
kleineres Fenster als der Katalog prüft — dort schlägt der Anbieter jetzt früher zu als vor dem 07.12.

### F05 — [ADRESSIERT] (08.12.2026, Umsetzung siehe „F05 umgesetzt“ unten)
Trägt als Risiko; die Mechanik (einmalige Wiederholung mit frischem Zeitfenster bei
`ERR_CONNECTION_RESET`) steht in `chatClient.ts`. Im eigenen abgebrochenen Lauf (1240 s) fand sich
die Protokollzeile der Wiederholung nicht — Punkt 2 ist dort unbelegt. Umstellung auf Streaming
ist ein eigener Umbau mit eigener Messung; vom Nutzer nicht für diese Runde freigegeben.

### F06 — [ADRESSIERT]
Trägt; `loop.ts` verlangt „Höchstens ZWEI Dateien und jedes Format nur EINMAL“. Der Rat steht jetzt
einmal (`SPLIT_ADVICE`), gilt ausdrücklich nur für Fließtext („nie für Zeichnungen, Präsentationen,
Tabellen, Formulare oder Dokumente nach Vorlage“), hebt die Zwei-Dateien-Regel für die Teile auf
und verlangt weitere Ergebnisse trotzdem. Bei abgeschnittenem Text ohne erkannten Aufruf ist das
Werkzeug unbekannt, deshalb steht die Einschränkung im Wortlaut statt in einer Abfrage.
Offen: Ob das Modell danach das Begriffsnetz wieder liefert, ist ungemessen.

### F07 — [ADRESSIERT]
Trägt. Der Zweig bestand schon vor den drei Commits, wird durch das Aufteilen aber wahrscheinlicher.
Vor dem Speichern des Verlaufs bekommt jeder abgeschnittene Aufruf seine Werkzeugantwort. Test
„speichert nach Teilergebnis einen fortsetzbaren Verlauf“. Nicht gegen einen echten Anbieter
mit „Antworten und weitermachen“ geprüft.

### F08 — [OFFEN]
Trägt. Umgesetzt ist nur die Anzeige: Der Protokollschritt zum Kontext nennt „Antwort bis N Token“.
Bremse für Denkschritte und Kostenbremse je Lauf sind eigene Aufgaben mit Messung; nicht freigegeben.

### F09 — [ADRESSIERT]
Trägt. Der Kommentar in `contextBudget.ts` beschreibt die Messung jetzt als Anhaltspunkt: drei
Stände im 8192-Arm, drei von vier Läufen mit höherer Grenze am Ziel, einer davon ohne Begriffsnetz,
wirksame Grenze 32 000, was nicht gemessen ist. Neue Tests: `cloudPricing.maxOutput.test.ts`,
Verdrahtung im Loop mit Katalogwerten, später Katalog. Die Commit-Texte sind gepusht und bleiben.
Offen: die gepaarte Nachmessung (gleicher Stand für beide Grenzen, LLMBase, Web-Lauf, Lesedruck).


### Runde 2 (08.12.2026) — F10 bis F15, nach Freigabe umgesetzt

### F10 — [ADRESSIERT]
Trägt; meine Begründung in F04 hat den Katalogabschlag doppelt verplant. `outputCapForCall`
(`shared/contextBudget.ts`) kürzt `max_tokens` je Aufruf auf den freien Platz im gerechneten Fenster,
nie unter die Budget-Reserve (Stand vor dem 07.12.), nie über die Grenze des Laufs. Aufrufstelle in
`loop.ts`; die Abbruchmeldung nennt den Wert des Aufrufs. Kommentare an `ASSUMED_OUTPUT_RESERVE` und
`budgetOutputReserve` berichtigt. Tests: `outputCapForCall`, Loop-Test „unter Lesedruck“.
Offen: Zwischen Lesesperre und vollem Fenster bleibt `Lesestoff + Reserve` knapp über dem Fenster
möglich — wie vor dem 07.12., nicht neu. Nicht gegen einen echten Anbieter gemessen.

### F11 — [ADRESSIERT]
Trägt. `applyLateCatalog` setzt erst die Grenze, dann die Reserve (`budget.outputReserve`), auch
wenn das Fenster nicht wächst. Test mit spätem Katalog und 4 096.

### F12 — [ADRESSIERT]
Trägt in allen Punkten. (1) Die kleinere Katalog-Grenze gilt auch bei angenommenem Fenster, am Start
und beim späten Katalog; angehoben wird weiter nur mit Katalogfenster. (2) Katalogwerte unter 256
gelten als fehlende Angabe (`MIN_PLAUSIBLE_CATALOG_OUTPUT`). (3) `cloudPricing.ts` nimmt den ersten
brauchbaren Wert statt `??`. Nebenbefund: `folder_digest` kappt gegen die Grenze des Laufs.

### F13 — [ADRESSIERT]
Trägt. Nach Teilergebnis wird ein abgeschnittenes Textbruchstück ohne Werkzeugaufruf nicht in den
gespeicherten Verlauf übernommen. Test „lässt ein abgeschnittenes Textbruchstück nicht …“.
Offen: keine echte Fortsetzung gegen einen Anbieter gefahren.

### F14 — [ADRESSIERT]
Alle drei: `mindmapHint` verzweigt wie `pptxHint`; kein „1-mal“ mehr (`times`); die Grenze steht
auch im Protokollschritt bei unbekanntem Fenster.

### F15 — [ADRESSIERT]
(1) `warmPricingCache` und beide Katalogabrufe sind im Test stillgelegt — kein Netzabruf mehr.
(2) Katalog-Mocks werden je Test zurückgesetzt. (3) Tests für die Grenzen der Hilfsaufrufe in
`compaction.test.ts` und `folderDigest.test.ts` (Cloud und lokal). (4) Randfälle 0/Text mit gültigem
`max_output_length`, werkzeugloser Abbruch. Offen: Durchlauf einer echten Fortsetzung.

### F16 — [ADRESSIERT]
Trägt; mein `messages.pop()` aus F13 ließ den Verlauf auf einer `user`-Nachricht enden. Das Bruchstück
wird jetzt durch einen kurzen `assistant`-Platzhalter ersetzt (`CUT_FRAGMENT_PLACEHOLDER`), die schon
gebuchten Token des Bruchstücks werden aus `run.transcriptTokens` herausgerechnet. Test fährt eine
Fortsetzung über `runNoteAgentLoop` und prüft den Rollenwechsel. Ohne Vorlage beim Nutzer umgesetzt,
weil es ein Fehler in der freigegebenen F13-Korrektur war.

### Gepaarte Nachmessung (08.12.2026, Stand nach F01–F16, uncommittet)

Derselbe Auftrag wie am 07.12., deepseek-v4.1-flash über OpenRouter, gleicher Code, im Wechsel
neue Grenze (32 000) und alte (8 192, über einen vorübergehenden Schalter, wieder entfernt);
je Lauf frisch gestartete App im Testprofil. Dazu ein Lauf über LLMBase.

| Lauf | Grenze | Ergebnis | Dauer | Kosten | Aufrufe an der Grenze |
|---|---|---|---|---|---|
| N1 | 32 000 | 1 HTML (62 KB) + Notiz | 451 s | 0,079 USD | 2 (15 463 / 19 227 Denk-Token) |
| N2 | 32 000 | 2 HTML-Teile + Zeichnung | 266 s | 0,047 USD | 1 (31 984 Denk-Token) |
| N3 | 32 000 | 1 HTML (56 KB) + Notiz | 147 s | 0,020 USD | 0 |
| O1 | 8 192 | 3 HTML-Teile + Zeichnung | 116 s | 0,019 USD | 1 (nur Denkschritte) |
| O2 | 8 192 | 2 HTML-Teile + Zeichnung | 158 s | 0,026 USD | 1 (nur Denkschritte) |
| O3 | 8 192 | 4 HTML-Teile | 309 s | 0,039 USD | 6 |
| L1 (LLMBase) | 32 000 | 1 HTML (62 KB) + Notiz | 222 s | 0,068 USD | 0 (18 781 Token Ausgabe) |

Befund: Mit diesem Modell kommen BEIDE Arme ans Ziel (je 3 von 3). Den Unterschied macht hier der
Rat zum Aufteilen, nicht die höhere Grenze; die höhere Grenze liefert eine Datei statt mehrerer
Teile, kostet im Mittel mehr und lässt Denkschritte bis 32 000 Token zu (N2) — das stützt F08.
Die Aussage „8 192 scheitert“ gilt für gemini-4-neon am 07.12. vor dem Aufteil-Rat, nicht allgemein.
Kleine Stichprobe, ein Modell; Inhalt der Dateien nicht bewertet. Nicht gemessen: Lesedruck, Web-Lauf,
Fortsetzung gegen einen Anbieter.

Neu beobachtet (nicht behoben, N1 und O3): Der Anbieter meldet einen an der Grenze abgeschnittenen
`write_html`-Aufruf teils NICHT als abgeschnitten. Der Aufruf wird dann mit unvollständigen Angaben
ausgeführt („Parameter "body_html" fehlt“), zählt nicht als Abbruch, bekommt keinen Rat zum Aufteilen,
und die Abbruchbremse greift nicht (O3: sechs Aufrufe mit genau 8 192 Token in Folge). Naheliegend:
eine Antwort auch dann als abgeschnitten werten, wenn die gemeldeten Ausgabe-Token die angeforderte
Grenze erreichen.

### Messung zu F08: Denkschritte bremsen (08.12.2026)

Derselbe Auftrag, deepseek-v4.1-flash über OpenRouter, Grenze 32 000, Stand 175973c6 plus ein
vorübergehender Schalter, der `reasoning` in den Aufruf schreibt (wieder entfernt). Vergleich: N1–N3
von oben (ohne Steuerung). Denk-Token = die des Schreibaufrufs.

| Variante | Läufe am Ziel | Aufrufe an der Grenze | Denk-Token | Dauer | Kosten |
|---|---|---|---|---|---|
| ohne Steuerung (N1–N3) | 3/3 | 3 in 2 Läufen | 11 268 – 31 984 | 147 – 451 s | 0,020 – 0,079 USD |
| `reasoning.max_tokens: 8000` | 3/3 | 0 | 2 335 / 2 347 / 6 997 | 83 – 111 s | 0,015 – 0,022 USD |
| `reasoning.effort: "low"` | 3/3 | 0 | 9 613 / 7 011 / 10 775 | 120 – 138 s | 0,020 – 0,026 USD |

Beide Varianten wirken; das feste Budget bremst stärker und wird eingehalten. HTML-Größe 47–50 KB
gegen 56–62 KB ohne Steuerung; Inhalt nicht bewertet. Ein Modell, je drei Läufe. Nicht gemessen:
gemini-4-neon (Denken laut Katalog Pflicht, nur Stufen), LLMBase (Katalog nennt nur `reasoning_effort`
mit high/max — dort gibt es nichts zu bremsen). Der Katalog von OpenRouter nennt je Modell, ob es
`reasoning` annimmt (`supported_parameters`) und welche Stufen.

### F08 Teil 1 umgesetzt: Denkbudget (08.12.2026, uncommittet)

Nach Freigabe des Nutzers, ohne Gemini-Läufe. OpenRouter-Läufe des Notiz-Agenten schicken
`reasoning.max_tokens` = ein Viertel der Antwortgrenze des Aufrufs (`reasoningBudgetForCall`), nur wenn
der Katalog für das Modell `reasoning` in `supported_parameters` nennt (`catalogReasoningParam`); unter
1 024 nichts. Verdichten und Ordner-Auszug: 1 024. LLMBase bekommt nichts. Der Wert steht im
Protokollschritt („Antwort bis 32.000 Token, davon Denkschritte bis 8.000“) und wird mit dem späten
Katalog nachgezogen.

Zwei echte Läufe mit der eingebauten Fassung (deepseek-v4.1-flash): 111 s / 0,025 USD / 8 932
Denk-Token und 93 s / 0,022 USD / 4 973 Denk-Token, kein Aufruf an der Grenze. Das Budget ist bei
diesem Modell ein Richtwert, keine harte Grenze (8 932 bei 8 000).

Offen: gemini-4-neon und andere Modelle ungemessen; Inhalt nicht bewertet; Modelle, die den Parameter
trotz Katalogkennzeichen ablehnen, würden den Aufruf scheitern lassen (kein Rückfall). F08 Teil 2
(Kostenbremse je Lauf) nicht begonnen.

### F08 Teil 2 umgesetzt: Kostengrenze je Cloud-Lauf (08.12.2026, uncommittet)

Nutzerentscheidung: Voreinstellung 2 USD, einstellbar und abschaltbar. Verhalten nach meiner
Empfehlung (die Frage dazu blieb unbeantwortet): anhalten, fortsetzbar. `shared/agentCostLimit.ts`
(getestet); der Main liest `noteAgentCostLimitUsd` beim Laufstart selbst aus den Einstellungen und
gibt die Grenze an den Loop. Geprüft wird vor jedem Modellaufruf am bisher Verbrauchten (gemeldet
plus gerechnet). Der Lauf endet mit Betrag, Grenze und Geschriebenem, der Verlauf bleibt für
„Antworten und weitermachen“ erhalten; die Fortsetzung zählt neu. Web-Lauf ohne geschriebenes
Ergebnis: Fehler wie beim Runden-Limit. Karte unter Einstellungen → KI (Aus / 0,50 / 1 / 2 / 5 / 10 USD).

Echter Lauf mit Grenze 0,01 USD (deepseek-v4.1-flash): hält nach vier Aufrufen bei 0,02 USD an,
Protokollschritt „Kostengrenze erreicht“, Hinweistext und Knopf „Antworten und weitermachen“
vorhanden; Karte in den Einstellungen am Bildschirm geprüft.

Grenzen: Ein einzelner teurer Aufruf kann die Grenze überschreiten (Prüfung davor, nicht währenddessen).
Aufrufe ohne Kostenangabe zählen nicht. Verdichten und Ordner-Auszug zählen mit, werden aber nicht
mittendrin unterbrochen. Das Fortsetzen nach dem Anhalten ist nur im Test gefahren, nicht am Bildschirm.

### Runde 4 (08.12.2026) — F17 bis F24, nach Freigabe umgesetzt

### F17 — [ADRESSIERT]
Trägt am Code; in keinem Lauf beobachtet (DeepSeek stückelt wie OpenAI). `readToolCallStream`: ohne
`index` beginnt mit neuer Kennung — oder neuem Namen, wenn der letzte Aufruf schon einen hat — ein
neuer Aufruf; Argumente als Objekt werden serialisiert; `reasoning || reasoning_content`.

### F18 — [ADRESSIERT]
Trägt. Ein Strom ohne Abschlussgrund und ohne `[DONE]` wirft `StreamIncompleteError` und wird wie ein
Abriss einmal wiederholt. `[DONE]` allein genügt als Abschluss.

### F19 — [ADRESSIERT]
Trägt; die Zusage „genau eine Wiederholung“ im Commit `d5f08a7b` stimmte nicht. Gestreamte Aufrufe
nutzen `chatFetch` jetzt ohne dessen eigene Wiederholung (`noRetry`); EINE Klammer über Aufbau und
Strom, höchstens zwei Versuche. Stillstand und vorzeitiges Ende haben eigene Meldungen, der Schritt
im Lauf nennt den Stillstand beim Namen.
Abweichung vom Vorschlag „ein gemeinsames Gesamt-Zeitbudget“: Nach `ERR_NETWORK_IO_SUSPENDED` bekommt
die Wiederholung ein frisches Zeitfenster. Nach einem Ruhezustand ist die Restzeit längst negativ —
genau für diesen Fall gibt es die Wiederholung (`chatClient.retry.test.ts`, „abgelaufenes Timeout“).
Die erste Fassung vom 08.12. hatte das für Abrisse im Strom übersehen.

### F20 — [ADRESSIERT]
Trägt. `read()` bekommt einen Fänger; die Pause vor der Wiederholung endet sofort beim Abbrechen;
die Restzeit wird nach der Pause berechnet.

### F21 — [ADRESSIERT, teilweise]
Trägt als Risiko; in keinem Lauf beobachtet (OpenRouter und LLMBase nehmen `stream_options` an und
liefern den Verbrauch). Lehnt ein Endpunkt `stream_options` mit HTTP 400 ab, sendet die App einmal
ohne und merkt es sich für das Modell (App-Sitzung). Meldet ein Cloud-Aufruf keinen Verbrauch und ist
eine Kostengrenze gesetzt, steht das einmal je Lauf als Schritt im Protokoll.
Nicht umgesetzt: eigene Tests für Telegram-Agent und Petrol-Websuche. Beide rufen dieselbe Funktion;
die Tests in `chatClient.toolStream.test.ts` decken den Weg ab, nicht die Aufrufer.

### F22 — [ADRESSIERT]
Trägt; der zweite Teil war am Bildschirm zu sehen. `costLimitMessage` verspricht im Web-Lauf kein
Weitermachen und nennt bei fertigem Ergebnis den Zwischenschritt (übernehmen oder verwerfen).

### F23 — [ADRESSIERT]
1. Geprüft wird, sobald bezahlte Aufrufe vorliegen, auch vor Runde 1 (`stopAtCostLimit`).
2. Nach `compactIfTight(false)` wird erneut geprüft. Für `compactIfTight(true)` trägt der Befund
   nicht: der nächste Hauptaufruf liegt hinter der Prüfung am Rundenanfang.
3. `folder_digest` fragt vor jedem weiteren Aufruf (`overCostLimit`), bricht ab und meldet die
   ausgelassenen Pakete in der Abdeckung.
4. Kein Merksatz-Aufruf nach einem Halt (`stoppedAtCostLimit`).
5. Ein gescheiterter Katalogabruf wird 60 s nicht wiederholt.
Bleibt: der einzelne Aufruf, mit dem die Grenze überschritten wird, läuft durch — geprüft wird vorher.

### F24 — [ADRESSIERT]
Trägt. Beim Fortsetzen entfallen `user`-Nachrichten am Ende des gespeicherten Verlaufs (interner
Schubs); die Antwort des Nutzers folgt direkt auf `assistant` oder `tool`.

### Folgerunde zu Runde 4 (08.12.2026) — F25 bis F28, nach Freigabe umgesetzt

### F25 — [ADRESSIERT]
Trägt; die Korrektur zu F17 hatte das Loch selbst gerissen. Ohne `index` beginnt ein neuer Aufruf nur
bei ANDERER Kennung als der schon bekannten oder — ganz ohne Kennung — bei einem Namen, nachdem der
letzte Aufruf schon Argumente hat. Späte Kennung und Name in zwei Stücken bleiben ein Aufruf (Tests).
Rest: zwei Aufrufe ohne Kennung, ohne `index` und mit leeren Argumenten verschmelzen weiterhin.

### F26 — [ADRESSIERT]
Trägt in allen drei Punkten; Claudes Abweichung zu F23 Punkt 2 war falsch (das Verdichten mitten in
der Runde ist selbst ein bezahlter Aufruf). `compactIfTight` fragt vor dem Verdichten nach der Grenze;
nach `compactIfTight(false)` wird geprüft, sobald Aufrufe dazukamen, auch wenn nichts verdichtet
wurde; `folder_digest` fragt schon vor dem ersten Paket; `refreshCompacted` lässt an der Grenze die
alten Kurzfassungen stehen.
Nur die Ordner-Auswertung hat dafür Tests; die Verdichtungswege sind am Code geprüft, nicht getestet.

### F27 — [ADRESSIERT]
1. Die Stillstandsgrenze ist höchstens ein Drittel der Zeitgrenze des Aufrufs (Petrol-Websuche:
   40 s statt 120 s); reicht die Restzeit nicht, kommt die Meldung ohne die 1,5-s-Pause.
2. Kennt die App für mindestens einen Aufruf keinen Preis, steht das einmal je Lauf im Protokoll.
   Ohne Test (die Loop-Tests melden die Kosten immer mit).

### F28 — [ADRESSIERT]
Trägt. Hält der Lauf direkt nach einer werkzeuglos abgeschnittenen Antwort an, wird das Bruchstück
im gespeicherten Verlauf durch `CUT_FRAGMENT_PLACEHOLDER` ersetzt und nicht mitgezählt (wie F16).

### Letzte Runde zu Runde 4 (08.12.2026) — F29 und F30, vom Nutzer vorab freigegeben

### F29 — [ADRESSIERT]
Trägt. Das Ablegen des Verlaufs samt Ersetzen des Bruchstücks und Abzug seiner Token liegt jetzt in
EINER Funktion (`saveTranscript`), genutzt beim Halt an der Kostengrenze, beim Kontext-voll-Ausstieg
mit Ergebnis und am Rundenlimit. Kein eigener Test für den Kontext-voll-Weg; der Test zu F28 deckt
dieselbe Funktion über den Kostenhalt.

### F30 — [ADRESSIERT]
Trägt (niedrig). Unterblieb das Verdichten in dieser Runde wegen der Kostengrenze, sagt die
Ablehnung eines Leseaufrufs das und verbietet das Nachlesen nicht; sie zählt nicht als abgelehnter
Leseversuch. Ohne Test.

**Abschluss der Prüfschleife zu Runde 4:** drei Durchgänge, 8 → 4 → 2 Befunde, zuletzt mittel und
niedrig, beide in selten erreichten Ausstiegen. Keine weitere Runde geplant.

## Status

- 08.12.2026 — Code am 07.12. gebaut, gemessen, committet und gepusht (Nutzerentscheidung). Prüfung
  durch agy nachträglich angefordert. Noch keine Befunde.
- 08.12.2026 — Runde 1: agy F01–F09. Von Claude am Code gegengeprüft: alle neun tragen (F05 Punkt 2 im eigenen Lauf nicht belegt, Mechanik im Code vorhanden; F07 bestand schon vor den Commits, wird durch den Aufteil-Rat wahrscheinlicher). Dem Nutzer vorgelegt, nichts umgesetzt.
- 08.12.2026 — Nach Freigabe umgesetzt: F01–F04, F06, F07, F09; F05 und F08 offen (eigene Aufgaben). typecheck, 5028 Tests und build grün. Nicht committet, Nachmessung und Folgerunde stehen aus.
- 08.12.2026 — Runde 2: agy F10–F15 zu den Korrekturen. Gegengeprüft: alle sechs tragen (F10 ist eine echte Schwäche der F04-Korrektur, F15 Punkt 1 ein Netzabruf im Unit-Test). Dem Nutzer vorgelegt, nichts umgesetzt.
- 08.12.2026 — Runde 2 umgesetzt: F10–F15. typecheck, 5043 Tests und build grün. Nicht committet; Runde 3 und Nachmessung stehen aus.
- 08.12.2026 — Runde 3: agy F16 (Fehler in der F13-Korrektur), behoben. typecheck, 5043 Tests und build grün. Nicht committet; Nachmessung steht aus.
- 08.12.2026 — Gepaarte Nachmessung mit deepseek (6 Läufe OpenRouter, 1 LLMBase, rund 0,30 USD) eingetragen. Messschalter entfernt. Neuer Befund: unerkannter Abbruch bei Werkzeugaufrufen. Nicht committet.
- 08.12.2026 — Unerkannter Abbruch behoben (`isCloudOutputCut`: ausgeschöpfte Ausgabe-Token gelten als abgeschnitten), nur per Test geprüft, nicht im echten Lauf. typecheck, 5046 Tests, build grün. Vom Nutzer zum Commit freigegeben. Offen: F05, F08, Lesedruck-Messung.
- 08.12.2026 — F08: Messung zur Denk-Bremse eingetragen (6 Läufe, rund 0,13 USD). Messschalter entfernt, nichts umgesetzt.
- 08.12.2026 — F08 Teil 1 (Denkbudget) umgesetzt und in zwei echten Läufen bestätigt. typecheck, 5054 Tests, build grün. Nicht committet.
- 08.12.2026 — F08 Teil 2 (Kostengrenze) umgesetzt, im echten Lauf und am Bildschirm geprüft. typecheck, 5062 Tests, build grün. Nicht committet.
- 08.12.2026 — F05 umgesetzt (Streaming für Cloud-Werkzeugaufrufe), zwei echte Läufe, typecheck, 5076 Tests, build grün. Nicht committet.
- 08.12.2026 — Runde 4: agy F17–F24 zu Streaming, Kostengrenze, Stillstandsgrenze. Grenze gehalten. Von Claude an den Ankern gegengeprüft: alle acht tragen (F17 und F21 beschreiben Fälle anderer Anbieter, die in keinem Lauf beobachtet sind; F23 Punkt 5 nur an `ensureCatalog` nachvollzogen). Dem Nutzer vorgelegt, nichts umgesetzt.
- 08.12.2026 — Nach Freigabe F17–F24 umgesetzt. typecheck, 5097 Tests, build grün. Nicht committet; Folgerunde steht aus. Kontrollläufe mit dem umgebauten Code: OpenRouter 115 s, 5 Aufrufe, 1 Ergebnis; LLMBase 82 s, 8 Aufrufe, 1 Ergebnis — kein Aufruf als unvollständig gewertet, keine Wiederholung, Verbrauch vollständig.
- 08.12.2026 — Folgerunde zu Runde 4: agy F25–F28. Grenze gehalten. Von Claude gegengeprüft: alle vier tragen; F26 Punkt 1 widerlegt Claudes Abweichung zu F23 Punkt 2 (das Verdichten mitten in der Runde ist selbst bezahlt). Dem Nutzer vorgelegt, nichts umgesetzt.
- 08.12.2026 — Nach Freigabe F25–F28 umgesetzt. typecheck, 5101 Tests, build grün. Nicht committet. Kontrollläufe: OpenRouter 82 s, 4 Aufrufe, 1 Ergebnis; LLMBase 75 s, 13 Aufrufe, 2 Ergebnisse — keine Wiederholung, Verbrauch vollständig.
- 08.12.2026 — Letzte Runde: agy F29, F30. Grenze gehalten, beide tragen, nach Vorab-Freigabe umgesetzt. typecheck, 5101 Tests, build grün. Kein echter Lauf für diese beiden Ausstiege. Prüfschleife zu Runde 4 geschlossen.

## F05 umgesetzt — Cloud-Werkzeugaufrufe kommen gestreamt (08.12.2026)

**Was sich ändert** (`main/llm/chatClient.ts`, `main/noteAgent/loop.ts`):
- OpenRouter und LLMBase bekommen `stream: true` samt `stream_options.include_usage`. `readToolCallStream`
  setzt Text, Denktext, Werkzeugaufrufe (je `index`, Argumente als Textfetzen), Abschlussgrund und
  Verbrauch zu demselben Körper zusammen, den `stream: false` lieferte; alles dahinter ist unverändert.
- LM Studio bleibt beim einteiligen Körper. Ein Anbieter, der trotz Anforderung JSON schickt, wird gelesen.
- Fehler-Ereignis mitten im Strom: verständliche Meldung, der gemeldete Verbrauch wird noch erfasst.
- Abriss mitten im Strom: weiter genau eine Wiederholung, aber nur in der Restzeit des Aufrufs (unter
  30 s Rest gar nicht) statt mit frischen 20 Minuten, nie nach Nutzer-Abbruch, und als Schritt im Lauf
  sichtbar („der abgebrochene Versuch kann berechnet worden sein“). Damit entfällt der 40-Minuten-Fall.
- Fortschritt: während einer langen Antwort einmal je Minute „Antwort läuft — bisher rund N Zeichen“.

**Echte Läufe** (gleicher Auftrag wie die Messreihe, deepseek-v4.1-flash):

| Weg | Dauer | Ergebnis | längster Aufruf | Verbrauch im Strom | Fortschrittszeile |
|---|---|---|---|---|---|
| OpenRouter | 133 s | 2 Dateien | 101 s, 24 224 Ausgabe-Token | ja, samt Kosten (0,022 USD) | ja |
| LLMBase | 87 s | 1 Datei | 75 s, 22 209 Ausgabe-Token | ja, samt Kosten (0,073 USD) | ja |

**Nicht belegt:** dass der Anbieter nach „Abbrechen“ wirklich aufhört zu schreiben (von außen nicht
messbar); der Abriss mitten im Strom und die Wiederholung (nur Tests); andere Modelle als DeepSeek —
ein Modell, dessen Anbieter Werkzeugaufrufe im Strom anders stückelt, ist nicht gemessen. Eine
Zeitgrenze für „kein Byte seit N Sekunden“ gibt es bewusst noch nicht: wie oft LLMBase Lebenszeichen
schickt, ist nicht gemessen.


### Nachtest am Bildschirm (08.12.2026, abends)

- **Fehler gefunden und behoben:** Ein Lauf über OpenRouter starb im dritten Aufruf nach rund 190 s mit
  `net::ERR_QUIC_PROTOCOL_ERROR`. Der Fehler stand nicht in der Liste der Verbindungsabbrüche: keine
  Wiederholung, roher Fehlertext beim Nutzer, Lauf verloren. Jetzt zählen Protokollfehler der
  langlebigen Verbindung (`ERR_QUIC_PROTOCOL_ERROR`, `ERR_HTTP2_PROTOCOL_ERROR`, `ERR_HTTP2_PING_FAILED`,
  `ERR_INCOMPLETE_CHUNKED_ENCODING`) als Abriss; dazu eine Protokollzeile mit der Dauer bis zum Abbruch.
  Nur per Test belegt — der Fehler trat in den drei folgenden Läufen nicht wieder auf. Warum der Aufruf
  190 s stand, ist ungeklärt (Verdacht: Strom ohne Bytes); eine Stillstandsgrenze fehlt weiterhin.
- **Kostengrenze, Weitermachen:** Grenze 0,01 USD, Lauf hielt nach fünf Aufrufen mit einem Ergebnis an.
  Das Antwortfeld ist gesperrt, solange das Ergebnis offen ist (Hinweis darunter); nach dem Übernehmen
  und der Antwort lief der Agent weiter und schrieb das Übungsheft.
- **Abbrechen im Strom:** mitten in der langen Antwort geklickt, Lauf nach 0,2 s beendet („Abgebrochen.“),
  keine Wiederholung im Protokoll.

### Stillstandsgrenze im Antwortstrom (08.12.2026)

Anlass: der ungeklärte 190-s-Stand vor dem `ERR_QUIC_PROTOCOL_ERROR`. Kommt im Strom 120 s lang kein
Byte (Lebenszeichen zählen mit), schließt die App den Strom und wiederholt den Aufruf einmal in der
Restzeit — wie bei einem Abriss. Jeder Aufruf schreibt Stückzahl und längste Pause ins Protokoll.

Messung der Pausen (deepseek-v4.1-flash, gleicher Auftrag):

| Weg | Aufrufe | längster Aufruf | längste Pause im Strom |
|---|---|---|---|
| OpenRouter | 5 | 91 s, 20 984 Ausgabe-Token (davon 5 379 Denken) | 0,7 s |
| LLMBase | 6 | 45 s, 12 799 Ausgabe-Token | 0,3 s |

Nicht belegt: ein echter Stillstand (nur Tests); andere Modelle; die Wartezeit VOR den Kopfzeilen
der Antwort deckt die Grenze nicht.

### Zweites Modell: Gemini über OpenRouter (08.12.2026, spät)

Gleicher Auftrag, `google/gemini-4-neon`, Kostengrenze 2 USD.

| Lauf | Ergebnis | großer Schreibaufruf | Kosten |
|---|---|---|---|
| G1 | fehlgeschlagen nach 236 s | rund 200 s nur Lebenszeichen, dann `504 The operation was aborted` | 0,12 USD |
| G2 | fehlgeschlagen nach 242 s | wie G1 | 0,12 USD |
| G3 (mit Mitschnitt des Stroms) | fehlgeschlagen nach 255 s | 555 Lebenszeichen, kein Datenstück, Fehler-Ereignis `code 504, error_type: timeout` | 0,10 USD |
| G4 (mit Rückfall im Code) | ok, 238 s, 2 Dateien | 194 s, 21 322 Ausgabe-Token, IM STROM geliefert | 0,58 USD |

**Befund:** Gemini gibt einen Werkzeugaufruf erst heraus, wenn er fertig ist; bis dahin kommen nur
Lebenszeichen. OpenRouter wartet im Strom rund 200 s auf das erste Datenstück. Kurze Aufrufe
(3–31 s) laufen im Strom, lange brechen ab. Ohne Strom gab es die Grenze nicht (565 s am
07.12.2026) — lange Gemini-Aufrufe waren also seit `d5f08a7b` kaputt. DeepSeek liefert über beide
Anbieter laufend (bis 1 650 Stücke je Aufruf) und ist nicht betroffen.

**Korrektur:** Meldet der Strom eine Zeitüberschreitung (`504` oder `error_type: timeout`), bevor
Inhalt kam, wiederholt die App den Aufruf einmal ohne Strom und lässt das Modell für die
App-Sitzung ohne Strom laufen (`STREAM_FIRST_BYTE_TIMEOUT`). Die Fortschrittszeile sagt bei 0
Zeichen „Das Modell arbeitet — bisher ist noch kein Inhalt angekommen“.

**Nicht belegt:** Der Rückfall selbst lief in keinem echten Lauf — in G4 wurde der Aufruf mit 194 s
knapp vor der Grenze fertig. Belegt ist er durch drei Tests. Offen: jeder erste lange Aufruf je
App-Sitzung verliert rund 200 s und kann berechnet werden; ob andere Modelle sich wie Gemini
verhalten, ist nicht gemessen.
