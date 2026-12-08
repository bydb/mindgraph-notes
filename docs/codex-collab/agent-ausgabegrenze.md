# Notiz-Agent: Ausgabegrenze bei Cloud-Läufen

## Aufgabe

Nachträgliche Prüfung von drei Commits auf `master` (07.12.2026, bereits gepusht):

- `44ad5f57` Abbruch an der Ausgabegrenze nennt den wahren Grund und rät zum Aufteilen
- `5f2103af` Ausgabegrenze je Cloud-Antwort nach Modellkatalog statt fest 8192
- `75560d02` Ausgabegrenze aus dem Katalog gilt auch für LLMBase

Gesucht sind Löcher, nicht Bestätigung: Fälle, in denen die neue Regel einen Lauf verschlechtert,
teurer macht als nötig, eine falsche Meldung zeigt oder still etwas anderes tut als behauptet.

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
