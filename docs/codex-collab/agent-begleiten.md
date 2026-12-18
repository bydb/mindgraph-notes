# Notiz-Agent begleiten: Dazwischenreden, „Erst abstimmen“, ein Ergebnis je Format

Stand: 18.12.2026, alles uncommittet im Arbeitsbaum (`git status`, `git diff`).

## Aufgabe

Prüfe die Änderungen vom 18.12.2026 am Notiz-Agenten adversarial: nicht bestätigen, sondern Löcher
suchen. Kein Code-Edit, kein Commit, kein Push. Befunde ausschließlich in den Abschnitt
„Codex-Findings“ dieser Datei, im Format aus `docs/codex-collab/README.md`
(`### Fxx — Titel`, `Schwere:`, `datei:zeile`, `Status: [OFFEN]`), jeder mit Beleg gegen den echten Code.

Anlass (Nutzer): Wer erst das fertige Ergebnis sieht, sitzt an der Nacharbeit so lange, als hätte er
es selbst gebaut. Er will den Agenten während des Entstehens steuern.

Gebaut wurde:

1. **Antwortfeld nach dem Lauf**: mehrzeilig, aufklappbar, eigene Überschrift bei Rückfrage.
2. **Dazwischenreden**: Während des Laufs gibt der Nutzer einen Hinweis mit; der Loop stellt ihn vor dem
   nächsten Modellaufruf als Nutzernachricht zu.
3. **Antworten sperrt nicht mehr bei offenen Karten**: offene Karten wandern als `earlier` in den
   Folgelauf mit und bleiben über den alten Lauf adressierbar.
4. **Nur lateinische Schrift**: Prompt-Regel im Agenten und im Petrol-Chat.
5. **Schalter „Erst abstimmen“**: erster Durchgang ohne Schreibwerkzeuge, endet mit Entwurf und Fragen;
   gebaut wird im Folgelauf.
6. **Ein Ergebnis je Format erzwungen**: eine neue Fassung ersetzt die vorige, höchstens zweimal.
7. **Halbe Folien abgewiesen**: Folie ohne Titel, Karten-Layout ohne Karten.
8. **Arbeitsschritte eingeklappt**: während des Laufs nur der jüngste Schritt, per Klick alle.

Worauf es ankommt:

- **Grenzen im Main, nicht im Prompt.** Kann ein übernommener oder fehlerhafter Renderer über
  `note-agent-interject` oder `planFirst` etwas erreichen, was er vorher nicht konnte? Hält der Wegfall
  der Schreibwerkzeuge bei „Erst abstimmen“ wirklich (auch MCP-Werkzeuge, Shell, Rechner-Steuerung,
  spät geladene Werkzeuge über `applyLateCatalog`, Hilfswerkzeuge)?
- **Ohne Schalter und ohne Hinweis darf kein Lauf anders sein** (`loopRulesOptIn.test.ts`). Die
  Prüfsummen wurden wegen der Schriftregel bewusst neu erhoben; ist sonst etwas hineingerutscht?
- **Hinweise als Nutzernachricht**: Reihenfolge im Verlauf (Werkzeugaufruf ↔ Werkzeugergebnis darf nicht
  getrennt werden), Verdichten, Kontextbudget, Folgelauf, Web-Lauf, Kostengrenze, Abbruch.
- **Mitgenommene Karten**: falscher Lauf beim Übernehmen/Verwerfen, verwaiste Karten nach Evakuierung
  (höchstens 8 Läufe je Fenster), doppelte Karten, Sperre für neue Aufträge.
- **Ersetzen**: Geht ein Ergebnis verloren, das der Nutzer behalten sollte (zwei gewollte Dateien
  gleichen Formats, Web-Lauf, `shell_stage_file`, Sammelnotiz, HTML mit Bildern, Excalidraw/Edumap als
  `json`)? Wettlauf zwischen Löschen der Zwischendatei und Vorschau/Übernehmen? Stimmt die Zählung?
- **Folienprüfung**: Weist sie Folien ab, die bisher zu Recht gingen (Vorlagen ohne Titel-Layouts,
  Quellenfolie, Abschluss-/Abschnittsfolien, Bildfolien, fremde Vorlagen)?
- **Ehrlichkeit der Oberfläche**: Behauptet eine Meldung mehr, als der Code hält?

## Kontext/Anker

Regeldatei mit der Beschreibung: `.claude/rules/note-agent.md`, Abschnitt „Dazwischenreden und
Antwortfeld (seit 18.12.2026)“.

Dazwischenreden
- `app/src/shared/agentInterjection.ts` (ganz, neu) — Grenzen und Texte
- `app/src/main/noteAgent/loop.ts:802` `deliverInterjections`; Aufrufe `:817` (Rundenanfang) und `:991`
  (Modell wollte ohne Werkzeug enden)
- `app/src/main/noteAgent/ipc.ts:1074` Handler `note-agent-interject`
- `app/src/main/noteAgent/runRegistry.ts` Felder `interjections`, `planFirst`, `replacedKinds`
- `app/src/renderer/stores/noteAgentStore.ts:542` `interjectRun`; Abhaken am Schritt `nutzer`
- Tests: `app/src/shared/agentInterjection.test.ts`, `app/src/main/noteAgent/loopInterjection.test.ts`

Offene Karten im Folgelauf
- `app/src/renderer/stores/noteAgentStore.ts:381` (`patchResult`), `:538` (`earlier` setzen), `:718`
  (Evakuierung), Helfer `ownerOf`
- `app/src/renderer/components/Agent/AgentRunPanel.tsx` (Karten = `run.results` + `run.earlier`)
- `app/src/renderer/components/Agent/AgentView.tsx` (`resultsPending`)

Erst abstimmen
- `app/src/shared/agentPlanFirst.ts` (ganz, neu) — Promptblock, `isBlockedWhilePlanning`
- `app/src/main/noteAgent/loop.ts:416` (Werkzeugfilter), `:811` (Protokollschritt), `:861`
  (`planAnswerOnly`, letzte Runde ohne Werkzeuge), Ausnahmen bei Rückfrage-Abwehr und Formathinweisen
- `app/src/main/noteAgent/ipc.ts:802` (`run.planFirst` nur ohne Fortsetzung und ohne Web)
- `app/src/renderer/components/Agent/AgentView.tsx` (Häkchen `agent-card-plan-first`)
- Test: `app/src/main/noteAgent/loopPlanFirst.test.ts`

Ein Ergebnis je Format
- `app/src/main/noteAgent/skills.ts:396` `MAX_REPLACEMENTS`, `:409` in `registerStagedResult`
- Test: `app/src/main/noteAgent/loopReplaceResult.test.ts`

Halbe Folien
- `app/src/shared/pptxTemplate.ts:2107`
- Test: `app/src/shared/pptxTemplate.test.ts`, Block „halbe Folien (18.12.2026)“

Schriftregel
- `app/src/main/noteAgent/loop.ts:278`, `app/src/main/llm/petrolChatPrompt.ts:19`,
  `app/src/main/llm/petrolWebPrompt.ts:77`
- `app/src/main/noteAgent/loopRulesOptIn.test.ts` (Prüfsummen neu erhoben)

Eingeklappte Schritte
- `app/src/renderer/components/Agent/AgentRunPanel.tsx:193`, `:346`

Belegt bisher: `npm run typecheck` und `npm run test` grün (5479 Tests). Am Bildschirm gesehen
(Dev-App, lokales Modell): Dazwischenreden, „Erst abstimmen“ mit Folgelauf, eine Karte statt vierzehn
nach dem Ersetzen. Nicht am Bildschirm gesehen: mitgenommene Karten nach dem Folgelauf, die
Folienprüfung im echten Lauf, die eingeklappten Schritte.

## Codex-Findings

### F01 — „Erst abstimmen“ sperrt externe MCP-Werkzeuge (auch schreibende/auslösende) nicht aus
Schwere: hoch
Stelle: `app/src/main/noteAgent/loop.ts:405-427`, `app/src/main/mcp/agentTools.ts:162-164`, `app/src/main/mcp/agentTools.ts:232`, `app/src/shared/agentPlanFirst.ts:29-31`, `app/src/renderer/components/Agent/AgentView.tsx:958-961`
Status: [OFFEN]
Der Filter für „Erst abstimmen“ in `loop.ts:417-422` schlägt jedes erlaubte Werkzeug nur in `registry.get(name)` nach (`loop.ts:419`). Externe MCP-Werkzeuge und `mcp_collect` liegen aber nicht in `registry`, sondern in `mcpTools` (`loop.ts:405`). Dadurch ist `tool` für jedes MCP-Werkzeug `undefined`, `allowed.delete(name)` greift nie, und selbst wenn `lookupTool(name)` genutzt würde, setzt `makeTool` (`mcp/agentTools.ts:232`) pauschal `isWrite: false`. Zusätzlich hängt `loop.ts:426` alle `[...mcpTools.values()]` ungefiltert an `tools` an (ohne Prüfung gegen `allowed`). In `AgentView.tsx:958-961` ist „Erst abstimmen“ bei gewählten MCP-Servern (`mcpOn`) ausdrücklich aktivierbar (`webOn && !mcpOn` ist dann `false`). Das Modell kann im Abstimmungs-Durchgang also schreibende oder auslösende MCP-Werkzeuge aufrufen (z. B. Einträge in externen Diensten anlegen/ändern — ohne Server-Annotation sogar ohne Rückfrage), obwohl `.claude/rules/note-agent.md` und der Protokollschritt `abstimmung` (`loop.ts:811`) zusichern, dass die App alle ändernden Werkzeuge im Main sperrt.
Vorschlag: In `loop.ts:417-427` auch `mcpTools` gegen `planFirst` prüfen — mindestens alle Werkzeuge mit `confirmEachCall` (`run.mcp.targets.get(name)?.confirmEachCall`) aus `allowed` entfernen (oder bei unbekannter Schreibwirkung fremder Werkzeuge `planFirst` + MCP im Main ganz sperren bzw. nur reine Lese-Profile zulassen) und `loop.ts:426` über `.filter(t => allowed.has(t.name))` filtern.

### F02 — „Erst abstimmen“ autorisiert Shell und Rechner-Steuerung samt Dialog, Banner und Prompt, obwohl beide gesperrt sind
Schwere: mittel
Stelle: `app/src/main/noteAgent/ipc.ts:802`, `app/src/main/noteAgent/ipc.ts:832-904`, `app/src/main/noteAgent/loop.ts:161-188`, `app/src/main/noteAgent/loop.ts:236-245`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:320-321`, `app/src/renderer/stores/noteAgentStore.ts:498`, `app/src/renderer/stores/noteAgentStore.ts:537`
Status: [OFFEN]
`ipc.ts:802` setzt `run.planFirst = true`, aber `ipc.ts:832-904` führt trotzdem `authorizeShell` und `authorizeComputer` aus: Es erscheinen native Systemdialoge („Shell-Befehle … erlauben?“ / „Programme … ansprechen?“), Verzeichnisse (`shell-work`, `outbox`) und `mailScriptPath` werden angelegt, `run.shell`/`run.computer` werden gesetzt und die Schritte `shell_access`/`computer_access` („für diesen Lauf erlaubt“) gemeldet. `AgentRunPanel.tsx:320-321` zeigt während des Abstimmungs-Durchgangs die Warnbanner `aiBar.shell.runHint`/`aiBar.computer.runHint`, und `buildSystemPrompt` (`loop.ts:161-188, 236-245`) gibt `shellBlock`, `computerBlock` und `imageBlock` ans Modell weiter — obwohl `loop.ts:417-422` alle diese Werkzeuge aus `allowed` streicht. Das widerspricht dem `PLAN_FIRST_PROMPT_BLOCK` und provoziert abgelehnte Werkzeugaufrufe. Zudem behält `sc.lastStart` (`noteAgentStore.ts:498, 537`) `shellAccess`/`computerAccess`, sodass im Folgelauf dieselben nativen Dialoge ein zweites Mal erscheinen; lehnt der Nutzer den nutzlosen Dialog im ersten Durchgang ab, scheitert der ganze Abstimmungslauf.
Vorschlag: Bei `run.planFirst === true` in `ipc.ts:832, 866` `authorizeShell` und `authorizeComputer` auslassen (erst im Folgelauf beim Bauen freigeben), `AgentRunPanel` diese Banner im Abstimmungs-Durchgang nicht zeigen lassen und `shellBlock`, `computerBlock` sowie `imageBlock` in `buildSystemPrompt` bei `planFirst` weglassen.

### F03 — „Erst abstimmen“: Folgelauf verliert `sources`, `htmlSourceStyles`, `expectedPptxSkill`, `expectedMindmapSkill` und `skillsUsed` aus Runde 1
Schwere: hoch
Stelle: `app/src/main/noteAgent/runRegistry.ts:354-372`, `app/src/main/noteAgent/runRegistry.ts:409-418`, `app/src/main/noteAgent/loop.ts:437`, `app/src/main/noteAgent/loop.ts:460`, `app/src/main/noteAgent/loop.ts:487`, `app/src/main/noteAgent/loop.ts:510`, `app/src/main/noteAgent/skills.ts:421`, `app/src/main/noteAgent/skills.ts:500`, `app/src/main/noteAgent/skills.ts:954-960`, `app/src/main/noteAgent/skills.ts:1760`
Status: [OFFEN]
Im neuen Hauptablauf von „Erst abstimmen“ liest Runde 1 alle Unterlagen, Notizen und Skills; Runde 2 (Folgelauf) bekommt in `loop.ts:510` die Anweisung „Alles, was du oben schon gelesen hast, gilt weiter — lies es nicht erneut“ und soll direkt bauen. `finishRun` (`runRegistry.ts:355-372`) und `inheritContinuation` (`runRegistry.ts:409-418`) übernehmen aber weder `sources` noch `htmlSourceStyles`, `expectedPptxSkill`, `expectedMindmapSkill` oder `skillsUsed`. Folgen im regulären Abstimmungs-Folgelauf:
1. Alle in Runde 1 gelesenen Quellen (Notizen, Anhänge, Ordner, OCR-/Bildbefunde) fehlen auf der Ergebniskarte (`skills.ts:421`).
2. Bei einer angehängten HTML-Seite geht `run.htmlSourceStyles` (`skills.ts:500`) verloren, sodass `write_html` (`skills.ts:1760`) einen vom Modell weggelassenen `<style>`-Block nicht mehr wiederherstellen kann.
3. Runde 1 unterdrückt `pptxHint`/`mindmapHint` wegen `planFirst` (`loop.ts:487`); weil Runde 2 `use_skill` nicht erneut aufruft und `expectedPptxSkill`/`expectedMindmapSkill` nicht erbt, feuert der deterministische Formathinweis in Runde 2 nicht mehr, wenn das Modell das falsche Format schreibt.
4. `skillsUsed` bleibt in Runde 2 leer, sodass das Tätigkeitsprotokoll (`ipc.ts:1060`) und `SkillReferencePrompt` (`ipc.ts:1055`) den genutzten Skill verlieren.
Vorschlag: `sources`, `htmlSourceStyles`, `skillsUsed` sowie (zumindest nach einem `planFirst`-Durchgang) `expectedPptxSkill` und `expectedMindmapSkill` in `RunContinuation` sichern und in `inheritContinuation` übernehmen.

### F04 — Dazwischenreden erzeugt auf mehreren Pfaden zwei `user`-Nachrichten in Folge (Bruch der Chat-Template-Invariante)
Schwere: hoch
Stelle: `app/src/main/noteAgent/loop.ts:500-505`, `app/src/main/noteAgent/loop.ts:802-809`, `app/src/main/noteAgent/loop.ts:817`, `app/src/main/noteAgent/loop.ts:860-875`, `app/src/main/noteAgent/loop.ts:979`, `app/src/main/noteAgent/loop.ts:991-1056`
Status: [OFFEN]
`loop.ts:500-505` hält ausdrücklich fest, dass zwei aufeinanderfolgende `user`-Nachrichten von strengen Chat-Vorlagen (z. B. llama.cpp, Mistral, Gemma, Anthropic über OpenRouter) abgelehnt werden (agy F16/F24). `deliverInterjections` (`loop.ts:802-809`) hängt jedoch bedingungslos eine neue `{ role: 'user', ... }`-Nachricht an, ohne `messages.at(-1)?.role` zu prüfen:
1. **Vor Runde 1:** Zwischen `startRun` (`run.status = 'running'`) und `loop.ts:817` liegen teils minutenlange `await`-Phasen (`authorizeShell`/`authorizeComputer` in `ipc.ts:832-904`, `probeImageView` in `loop.ts:340`, `catalogContextLength` in `loop.ts:540`, `refreshCompacted` in `loop.ts:629-662`). Gibt der Nutzer dort einen Hinweis mit, endet `messages` bereits auf `user` (`loop.ts:510, 512`), und `loop.ts:817` hängt direkt eine zweite `user`-Nachricht an.
2. **Schluss-/Kontext-Schubs in derselben Runde:** `loop.ts:817` hängt eine `user`-Nachricht an; in derselben Iteration hängen `loop.ts:862` (`PLAN_FIRST_LAST_TURN`), `loop.ts:867`, `loop.ts:870` oder `loop.ts:873` unmittelbar eine weitere `user`-Nachricht an.
3. **Nach `outputCut` ohne Tool-Call oder Nachfass-Schubs:** `loop.ts:979`, `:997`, `:1017`, `:1030`, `:1042`, `:1052` (sowie `:991` selbst, falls während `await stopAtCostLimit()` in `:815` ein weiterer Hinweis eingeht oder `:862/:870/:873` greift) beenden die Iteration mit einer `user`-Nachricht und `continue` — am Anfang der nächsten Iteration hängt `loop.ts:817` eine zweite `user`-Nachricht direkt dahinter.
Vorschlag: Einen Helfer (z. B. `pushOrMergeUserMessage`) nutzen, der Text per `\n\n` an die letzte Nachricht anhängt, wenn `messages.at(-1)?.role === 'user'` ist, und dabei nur die hinzugekommenen Zeichen ins Kontextbudget bucht.

### F05 — Dazwischenreden meldet „angekommen“ VOR Verdichtung, Kostengrenze und Kontextprüfung — Hinweise gehen still verloren
Schwere: hoch
Stelle: `app/src/main/noteAgent/loop.ts:505`, `app/src/main/noteAgent/loop.ts:802-809`, `app/src/main/noteAgent/loop.ts:815-852`, `app/src/main/noteAgent/loop.ts:991`, `app/src/renderer/stores/noteAgentStore.ts:665-670`
Status: [OFFEN]
`deliverInterjections()` (`loop.ts:805-807`) entfernt die Hinweise aus `run.interjections`, meldet sofort für jeden Hinweis `onStep(..., 'nutzer', ...)` (was `noteAgentStore.ts:665-670` als `delivered: true` abhakt) und bucht sie ins Kontextbudget — aber **vor** `compactIfTight(false)` (`loop.ts:826`), dem Kostenstopp danach (`loop.ts:828-829`) und `hasRoomForNextCall(budget)` (`loop.ts:831-852`). Analog liefert `loop.ts:991` direkt aus und macht `continue`, bevor am Kopf der nächsten Runde `stopAtCostLimit()` (`loop.ts:815-816`) oder `!hasRoomForNextCall(budget)` prüft.
Folgen:
1. Greift danach `stopAtCostLimit()` (`loop.ts:816` oder `:829`) oder `!hasRoomForNextCall(budget)` (`loop.ts:831-851`), findet **kein Modellaufruf** mehr statt. Die Oberfläche zeigt trotzdem „Dein Hinweis ist angekommen“ und legt ihn **nicht** in `missedNotes` / das Antwortfeld.
2. Schlimmer beim Kostenstopp mit anschließender Fortsetzung: `stopAtCostLimit()` ruft `saveTranscript()` (`loop.ts:736`) auf, während der nie gesehene Hinweis als letzte `user`-Nachricht im Verlauf steht. Beim Fortsetzen wirft `loop.ts:505` (`while (... role === 'user') priorMessages.pop()`) genau diese Nachricht stillschweigend weg — der Hinweis ist spurlos verschwunden.
3. Bis zu 5 Hinweise à 4 000 Zeichen (~5 000–6 000 Token) werden vor `hasRoomForNextCall(budget)` aufgeschlagen und können einen Lauf bei knappem Platz in den Abbruch (`loop.ts:851`) drücken, obwohl er ohne die Hinweise noch abgeschlossen hätte.
Vorschlag: Bei `loop.ts:991` nur prüfen, ob wartende Hinweise vorliegen (`(run.interjections?.length ?? 0) > 0 && !hasResult()`), und erst nach `stopAtCostLimit()`, `compactIfTight(false)` und `hasRoomForNextCall(budget)` — unmittelbar vor `chatWithTools` — ausliefern (und nur, wenn der Hinweis ins Restbudget passt; sonst in `run.interjections` lassen, damit er im Antwortfeld landet).

### F06 — Dazwischenreden: IPC-Wettlauf zwischen `interjectRun` und `onNoteAgentProgress` lässt zugestellte Hinweise als „nicht angekommen“ hängen
Schwere: hoch
Stelle: `app/src/renderer/stores/noteAgentStore.ts:542-552`, `app/src/renderer/stores/noteAgentStore.ts:662-672`, `app/src/main/noteAgent/ipc.ts:1074-1084`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:223-231`
Status: [OFFEN]
In `noteAgentStore.ts:548-550` wird ein Hinweis erst **nach** `await window.electronAPI.noteAgentInterject(runId, clean)` in `run.interjections` (mit `delivered: false`) eingetragen. Im Main legt `ipc.ts:1082` den Text aber sofort in `run.interjections`. Ruft der Loop (`loop.ts:817` oder `:991`) `deliverInterjections()` auf und sendet `note-agent-progress` (`skill: 'nutzer'`), bevor die `invoke`-Antwort im Renderer Zeile 550 ausführt, läuft `onNoteAgentProgress` (`noteAgentStore.ts:665`) ins Leere: `(run.interjections ?? []).findIndex(i => !i.delivered)` ist `-1`, das Abhaken geht verloren. Direkt danach fügt Zeile 550 den längst zugestellten Hinweis mit `delivered: false` ein. Er bleibt dann dauerhaft als „Wartet auf den nächsten Arbeitsschritt“ stehen (obwohl im Protokoll schon „Dein Hinweis ist angekommen“ steht), wird am Laufende als `missedNotes` gemeldet („kam nicht mehr beim Agenten an“) und fälschlich ins Antwortfeld vorgefüllt (`AgentRunPanel.tsx:223-231, 395-400`).
Vorschlag: Den Hinweis optimistisch vor dem `invoke` mit eindeutiger Kennung eintragen (und bei Ablehnung entfernen) oder noch robuster: im `note-agent-done`-Event die tatsächlich noch in `run.interjections` verbliebenen Texte vom Main autoritativ mitliefern, statt `missedNotes` über Zähler-Synchronität im Renderer zu erraten.

### F07 — Dazwischenreden nach `generate_image` (oder erstem von zwei Ergebnissen) still blockiert; Oberfläche verspricht weiter Zustellung bzw. Antwortfeld im Web-Lauf
Schwere: mittel
Stelle: `app/src/main/noteAgent/loop.ts:243`, `app/src/main/noteAgent/loop.ts:690`, `app/src/main/noteAgent/loop.ts:799-809`, `app/src/main/noteAgent/ipc.ts:1074-1084`, `app/src/main/noteAgent/compaction.ts:104`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:215`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:365-391`
Status: [OFFEN]
1. `deliverInterjections` (`loop.ts:804`) stoppt die Zustellung, sobald `hasResult()` wahr ist (`loop.ts:690`: außerhalb von Web-Läufen schon ab `run.results.size > 0`). Für Läufe mit Bild-Generierung verlangt `loop.ts:243` jedoch ausdrücklich: „ERST alle Bilder mit generate_image erzeugen, DANN das Ergebnis schreiben“. Sobald das erste Bild erzeugt ist (noch bevor eine einzige Zeile Notiz oder HTML geschrieben wurde), blockiert `hasResult()` alle weiteren Hinweise für den gesamten Rest des Laufs — ebenso nach Datei 1 von 2 (z. B. Tabelle vor Begleitnotiz) oder obwohl `registerStagedResult` jetzt zwei Ersetzungen zulässt.
2. Gleichzeitig nimmt `ipc.ts:1074-1083` weiter bis zu 5 Hinweise mit `{ success: true }` an, und `AgentRunPanel.tsx:365-391` zeigt weiter das Eingabefeld samt „Kommt vor dem nächsten Arbeitsschritt beim Agenten an“ und „Wartet auf den nächsten Arbeitsschritt“, obwohl im Main kein einziger Hinweis mehr zugestellt wird.
3. Scheitert `note-agent-interject` mit `not-running` (oder `error`), zeigt `AgentRunPanel.tsx:215` pauschal `aiBar.agent.noteNotRunning` („Der Lauf ist gerade zu Ende gegangen – schreib den Hinweis als Antwort“), auch in Web-Läufen oder bei abgebrochenen/gescheiterten Läufen, in denen es kein Antwortfeld gibt (`canContinue` ist `false` in `AgentRunPanel.tsx:186`).
4. Zudem verdichtet `compactReadResults` (`compaction.ts:104`, aufgerufen in `loop.ts:758`) nur anhand des ursprünglichen `run.instruction` — ein zugestellter Hinweis wie „Nimm nur die Notizen aus 2026“ fließt nicht in die Verdichtung ein und kann durch das Zusammenfassen verloren gehen.
Vorschlag: Bilder (`png`/`jpg`) in `deliverInterjections` nicht als fertiges Endergebnis werten (oder Zustellung solange erlauben, wie Schreib-/Ersetzungsversuche noch offen sind); wenn der Lauf keine Hinweise mehr zustellen wird, das auch ehrlich in `ipc.ts` melden bzw. das Feld im Panel schließen; bei `noteNotRunning` nach `canContinue` unterscheiden; zugestellte Hinweise in die Verdichtungs-Anweisung mitgeben.

### F08 — Mitgenommene Karten (`run.earlier`): Evakuierung im Main wird bei `continueRun` deterministisch wiederbelebt → dauerhafte Karte mit „Unbekannter Lauf“ und gesperrter Auftragskarte
Schwere: hoch
Stelle: `app/src/renderer/stores/noteAgentStore.ts:526-540`, `app/src/renderer/stores/noteAgentStore.ts:570-572`, `app/src/renderer/stores/noteAgentStore.ts:621-624`, `app/src/renderer/stores/noteAgentStore.ts:705-724`, `app/src/main/noteAgent/ipc.ts:816-819`, `app/src/main/noteAgent/runRegistry.ts:220-227`, `app/src/renderer/components/Agent/AgentView.tsx:564`
Status: [OFFEN]
`continueRun` (`noteAgentStore.ts:533-538`) legt `carried` **vor** `await get().startRun(...)` in einer lokalen Konstante an und schreibt sie erst **nach** `startRun` in `run.earlier` (`noteAgentStore.ts:538`). Überschreitet der neue Lauf die Retention-Grenze (`MAX_RETAINED_FINISHED_RUNS_PER_SENDER = 8` in `runRegistry.ts:202`), löscht der Main den ältesten Lauf aus `runsById` (`runRegistry.ts:224`), löscht seinen Staging-Ordner (`ipc.ts:817`) und sendet `note-agent-run-evicted` (`ipc.ts:818`) **vor** dem Rückgabewert von `note-agent-run` (`ipc.ts:1037`).
Dadurch läuft `onNoteAgentRunEvicted` (`noteAgentStore.ts:705-724`) im Renderer **vor** `noteAgentStore.ts:538`: Entweder entfernt es den Lauf noch aus dem alten `sc.run.earlier` (danach überschreibt Zeile 538 ihn mit dem veralteten lokalen `carried`), oder `startRun` hat bereits `EMPTY_AGENT_RUN` mit `earlier: undefined` gesetzt (Zeile 507), sodass Zeile 717 wirkungslos `{}` zurückgibt — und Zeile 538 die bereits evakuierte Karte danach wieder einsetzt.
Derselbe Stale-Snapshot-Fehler tritt auf, wenn der Nutzer während `await startRun` (z. B. während `prepareMcpForRun` oder eines Bestätigungsdialogs) eine offene Karte übernimmt oder verwirft: Zeile 538 stellt sie als `pending` wieder her.
Folge: Die tote Karte bleibt als `pending` in `run.earlier`. Jeder Klick auf Übernehmen/Verwerfen scheitert mit „Unbekannter Lauf“ bzw. „Ergebnis nicht (mehr) verfügbar“ und belässt `state: 'pending'` (`noteAgentStore.ts:571, 623`). Da `AgentView.tsx:564` `resultsPending` über `[...run.results, ...(run.earlier ?? [])]` prüft, bleibt ein neuer Auftrag im Tab dauerhaft gesperrt, bis der Nutzer das Panel komplett schließt. Zusätzlich löscht der `earlier`-Zweig in `noteAgentStore.ts:718` den verwaisten Schlüssel `s.runScope[p.runId]` nicht (anders als Zeile 720-721).
Vorschlag: `earlier` atomar in `startRun` (aus dem aktuellen Zustand, nicht einem Snapshot vor `await`, und gefiltert gegen evakuierte `runId`s) übernehmen oder die Liste der evakuierten `runId`s in der `note-agent-run`-Antwort bzw. einem Store-Set abgleichen; in `noteAgentStore.ts:718` `runScope[p.runId]` mitlöschen und bei Evakuierung/`Unbekannter Lauf` die Karte aus `pending` lösen.

### F09 — Mitgenommene Karten: Prüfzeit-Timer alter Läufe läuft während des Folgelaufs weiter; `openCards` und `loop.ts:845` inkonsistent
Schwere: mittel
Stelle: `app/src/renderer/stores/noteAgentStore.ts:526-540`, `app/src/renderer/stores/noteAgentStore.ts:563`, `app/src/renderer/stores/noteAgentStore.ts:617`, `app/src/renderer/stores/noteAgentStore.ts:682`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:187`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:424`, `app/src/main/noteAgent/loop.ts:845`
Status: [OFFEN]
1. Beim Abschluss von Lauf 1 startet `noteAgentStore.ts:682` `startReviewTimer('run-1')`. Startet der Nutzer über `continueRun` (`noteAgentStore.ts:526-540`) einen Folgelauf mit offener Karte, bleiben die alten Karten während des gesamten Folgelaufs unsichtbar (`AgentRunPanel.tsx:392` rendert sie nur in `phase === 'review'`), aber `reviewTimers.get('run-1')` läuft ununterbrochen weiter. Wird die Karte nach einem zehnminütigen lokalen Folgelauf übernommen oder verworfen (`noteAgentStore.ts:563, 617`), bucht `takeReviewMs('run-1')` die gesamte Vordergrund-Laufzeit des Folgelaufs fälschlich als Prüfzeit (`reviewMs`) von Lauf 1.
2. `AgentRunPanel.tsx:187` prüft `const openCards = run.results.some(r => r.state === 'pending')` ohne `run.earlier`. Liefert ein Folgelauf nur Text (0 neue Karten), während `earlier` noch offene Karten trägt, fehlt in Zeile 424 der Hinweis `aiBar.agent.replyKeepsCards`.
3. `loop.ts:845` sagt bei vollem Kontext nach einem geschriebenen Ergebnis noch „übernimm oder verwirf zuerst das Vorhandene und antworte dann mit dem, was noch fehlt“, obwohl Antworten genau das nicht mehr verlangt.
Vorschlag: In `continueRun` laufende `reviewTimers` der mitgenommenen `fromRunId`s anhalten (Stand per `keepMeasured` sichern) und erst bei `onNoteAgentDone` wieder aufnehmen; `openCards` in `AgentRunPanel.tsx:187` über `[...run.results, ...earlier]` berechnen; Text in `loop.ts:845` anpassen.

### F10 — „Ein Ergebnis je Format“ bricht das gewollte Aufteilen an der Ausgabegrenze (`outputCut.ts`) und löscht Sammelnotizen (`write_note_list`) sowie `shell_stage_file`-Dateien
Schwere: hoch
Stelle: `app/src/main/noteAgent/skills.ts:409-439`, `app/src/main/noteAgent/skills.ts:1365-1367`, `app/src/main/noteAgent/skills.ts:2449`, `app/src/main/noteAgent/outputCut.ts:38-44`, `app/src/main/noteAgent/shellTools.ts:79`, `.claude/rules/note-agent.md:48`
Status: [OFFEN]
`registerStagedResult` (`skills.ts:409-439`) ersetzt pauschal alle offenen Ergebnisse mit demselben `kind` (außer `png`/`jpg`). Das führt an drei Stellen zu direktem Datenverlust bzw. Widerspruch zur eigenen App-Logik:
1. **Widerspruch zu `outputCut.ts` (`SPLIT_ADVICE`):** Nach einer an der Ausgabegrenze abgeschnittenen Antwort weist `outputCut.ts:40-44` (`loop.ts:976, 979` mit `allowSplit: !run.web`) das Modell ausdrücklich an, große Fließtext-Aufträge (`write_note`, `write_html`, `write_docx`) auf mehrere Dateien gleichen Formats aufzuteilen (`Teil 1`, `Teil 2` …): „Für diese Teile gilt die Regel ‚höchstens zwei Dateien, jedes Format nur einmal‘ nicht“. Folgt das Modell dieser Anweisung, löscht `registerStagedResult` bei `Teil 2.html` bzw. `Teil 2.md` die fertige `Teil 1`-Datei samt Karte (und lehnt ab `Teil 4` ganz ab). Ebenso gehen bei Aufträgen mit ausdrücklich zwei Dateien gleichen Formats (z. B. zwei Notizen oder Mindmap + Vier-Felder-Matrix als zwei `.excalidraw`-Dateien) frühere Ergebnisse verloren.
2. **Sammelnotiz (`write_note_list`) vs. `write_note`:** `write_note_list` sperrt bei vorhandener `md`-Datei hart (`skills.ts:1365-1367`), kann eine fehlerhafte Sammelnotiz also nicht ersetzen. Umgekehrt ruft `write_note` (`skills.ts:2449`) `registerStagedResult` ohne Schutz auf — schreibt das Modell nach `write_note_list` noch eine Begleitnotiz per `write_note`, wird die deterministisch erzeugte Sammelnotiz stillschweigend gelöscht und ersetzt.
3. **`shell_stage_file` nicht wirklich ausgenommen:** Laut `.claude/rules/note-agent.md:48` sind über die Shell übergebene Dateien ausgenommen. `shellStageFileTool` (`shellTools.ts:79`) umgeht zwar `registerStagedResult`, aber `skills.ts:410` filtert pauschal über **alle** `ctx.run.results.values()` nach `r.kind === kind`. Ruft das Modell nach `shell_stage_file` (z. B. 2–3 `.md`- oder `.xlsx`-Dateien aus einem Skript) einmal `write_note` oder `write_xlsx` auf, löscht `skills.ts:427-430` alle gleichformatigen Shell-Ergebnisse samt Zwischendateien — und zählt alle gelöschten zusammen nur als `+1` in `replacedKinds`.
Vorschlag: `outputCut`-Split-Modus am Lauf merken und für Fließtext-Teile vom Ersetzen ausnehmen (oder unterschiedliche Dateinamen nach Split zulassen); `shell_stage_file`-Einträge (z. B. über ein Flag am `AgentResultEntry`) von der Ersetzung durch `registerStagedResult` ausschließen; `write_note_list` und `write_note` symmetrisch behandeln (zumindest darf `write_note` eine `write_note_list`-Sammelnotiz nicht still löschen).

### F11 — `write_docx` ohne Vorlage umgeht `registerStagedResult`, und Abbruch beim Ersetzen mit gleichem Dateinamen zerstört die fertige Vorversion
Schwere: mittel
Stelle: `app/src/main/noteAgent/skills.ts:415-430`, `app/src/main/noteAgent/skills.ts:1576`, `app/src/main/noteAgent/skills.ts:1582-1603`, `app/src/main/noteAgent/staging.ts:54-63`, `app/src/main/noteAgent/ipc.ts:1022`
Status: [OFFEN]
1. **Umgehung bei `write_docx` ohne Vorlage:** Während `write_docx` mit Vorlage (`skills.ts:1576`) und `fill_docx_form` (`skills.ts:1676`) durch `registerStagedResult` laufen, ruft `write_docx` ohne Vorlage (`skills.ts:1583-1603`) `writeStagingFile` und `registerResult` direkt auf. Damit greift weder das Ersetzen noch `MAX_REPLACEMENTS = 2` (unbegrenzt viele `.docx`-Karten bleiben möglich; bei gleichem Dateinamen überschreibt der zweite Aufruf die Staging-Datei des ersten auf Platte, während beide Karten auf denselben Pfad zeigen).
2. **Zerstörung der Vorversion bei Abbruch während des Ersetzens:** `registerStagedResult` (`skills.ts:415`) schreibt die neue Fassung über `writeStagingFile(ctx.run, fileName, data)` (`staging.ts:57-61`) direkt auf `<stagingDir>/<fileName>` (`fs.rename(tmp, target)`). Schreibt das Modell eine Korrektur unter **demselben Dateinamen** (Normalfall, vgl. `loopReplaceResult.test.ts:72`) und bricht der Lauf zwischen Zeile 415 und 416 ab (`registerResult` liefert `null`), löscht `skills.ts:424` (`await fs.rm(stagingPath, { force: true })`) genau die Staging-Datei, auf die die zuvor fertige, noch in `ctx.run.results` stehende Vorversion `previous[0]` zeigt. Beim Abbruch meldet `ipc.ts:1022` `previous[0]` noch als Ergebniskarte — Vorschau und Übernahme scheitern dann mit `ENOENT`.
Vorschlag: `write_docx` ohne Vorlage über `markdownToDocxBuffer` + `registerStagedResult` führen (analog Zeile 1569/1576) und in `registerStagedResult` je Ergebnis einen eindeutigen Staging-Dateinamen verwenden (wie `shellStageFileTool` in `shellTools.ts:78`), statt `fileName` direkt zu überschreiben.

### F12 — PPTX-Folienprüfung weist bisher gültige reine Bildfolien ab und widerspricht der eigenen Layout-Automatik (`bestItemLayout`)
Schwere: mittel
Stelle: `app/src/shared/pptxTemplate.ts:1360-1370`, `app/src/shared/pptxTemplate.ts:1404-1412`, `app/src/shared/pptxTemplate.ts:2098-2116`, `app/src/shared/pptxTemplate.test.ts:611-647`
Status: [OFFEN]
1. **Reine Bildfolien (und Folien ohne Titel) auf Layouts mit Titel-Platzhalter:** `pptxTemplate.ts:2110-2113` verlangt auf jedem Layout mit `title`- oder `ctrTitle`-Platzhalter zwingend einen `title`. In `MindGraph-Hausstil.pptx` (`pptxTemplate.test.ts:611-647`) hat jedoch **jedes** der 35 Layouts einen Titel-Platzhalter (kein `blank`-Layout), ebenso in der Standard-Testvorlage (`pptxTemplate.test.ts:111-134`). Eine bisher gültige reine Bildfolie `{ image: 'foto.png' }` (für die `resolveLayout` in `pptxTemplate.ts:1412` selbst ein `picture`/`content`-Layout wählt und `pptxTemplate.ts:2098-2104` ausdrücklich textlose Bildplatzierung unterstützt) oder eine Abschluss-/Trennfolie ohne Titel wird jetzt hart abgewiesen.
2. **Widerspruch zur Layout-Automatik (`bestItemLayout`):** Bei einer Folie mit `{ title: 'Fazit', takeaway: 'Ein Satz.' }` (ohne `layout` und ohne `items`) ruft `resolveLayout` (`pptxTemplate.ts:1404-1406`) `bestItemLayout` (`pptxTemplate.ts:1360-1370`) auf. Zeile 1366 lässt bei `nItems === 0` und fehlendem `body` auch Layouts mit `itemSlots(l).length > 0` zu. Hat eine (fremde oder angepasste) Vorlage nur Karten-Layouts mit Kernaussage (und kein `Text mit Kernaussage`), wählt die Automatik dieses Karten-Layout selbst — und `pptxTemplate.ts:2114-2116` weist die Folie anschließend wegen fehlender `items` zurück.
Vorschlag: In `bestItemLayout` (`pptxTemplate.ts:1366`) bei `nItems === 0` `itemSlots(l).length === 0` verlangen, damit die Automatik nie ein Karten-Layout ohne Karten wählt; die Titelpflicht in `pptxTemplate.ts:2111` für reine Bildfolien (`Boolean(s.image) && !texts.some(Boolean) && !items.length && !s.subtitle && !takeaway`) prüfen bzw. ausnehmen.

### F13 — Lokaler React-Zustand im `AgentRunPanel` (`noteText`, `noteError`, `replyLarge`) bleibt beim Laufwechsel stehen; fehlende Doppelklick-Sperre
Schwere: niedrig
Stelle: `app/src/renderer/components/Agent/AgentRunPanel.tsx:191-196`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:207-216`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:232-236`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:251-258`
Status: [OFFEN]
1. Der Reset-Effekt in `AgentRunPanel.tsx:252-258` leert bei einem neuen Lauf nur `rememberText`/`rememberFeedback`, aber weder `noteText` noch `noteError` noch `replyLarge`. Ein in Lauf 1 angefangener Hinweis oder Fehlertext (`noteTooLong`/`noteNotRunning`) taucht beim Start von Lauf 2 unverändert im Eingabefeld wieder auf; nach einem `planFirst`-Lauf bleibt `replyLarge` auch für alle nachfolgenden regulären Läufe groß aufgeklappt.
2. Weder `submitNote` (`AgentRunPanel.tsx:211-216`) noch `submitReply` (`AgentRunPanel.tsx:232-236`) sperren während des laufenden `await` gegen doppeltes Enter/Doppelklick — beim Dazwischenreden wird derselbe Hinweis zweimal gesendet, bei `submitReply` löst ein zweiter Klick während `prepareMcpForRun` einen zweiten `note-agent-run`-Aufruf aus, der als Fehler (`attachError`) zurückkommt.
Vorschlag: `noteText`, `noteError` und `replyLarge` bei Wechsel von `run.runId` zurücksetzen und `sendingNote`/`sendingReply`-Sperren ergänzen.

### F14 — Schriftregel im Agent-Systemprompt geht über CJK hinaus („ausschließlich in lateinischer Schrift“)
Schwere: niedrig
Stelle: `app/src/main/noteAgent/loop.ts:278`, `app/src/main/llm/petrolChatPrompt.ts:19`, `app/src/main/llm/petrolWebPrompt.ts:77`
Status: [OFFEN]
Während `petrolChatPrompt.ts:19` und `petrolWebPrompt.ts:77` gezielt nur „Keine chinesischen, japanischen oder koreanischen Schriftzeichen“ verbieten, fordert `loop.ts:278` für jeden regulären Agent-Lauf zusätzlich pauschal: „Schreibe ausschließlich in lateinischer Schrift.“ Im Notiz-Agenten gibt es ausdrücklich wissenschaftliche HTML-Seiten mit Formeln und Fachnotizen (`write_html`, `loop.ts:268`), in denen griechische Formelzeichen (α, β, Δ, π, μ, Ω) regulär vorkommen — wörtlich befolgt verbietet der erste Satz auch diese (und weicht ohne Grund von der präziseren Formulierung im Petrol-Chat ab).
Vorschlag: In `loop.ts:278` den einleitenden Satz „Schreibe ausschließlich in lateinischer Schrift.“ streichen und bei der klaren CJK-Formulierung aus `petrolChatPrompt.ts:19` (plus „weder in deiner Antwort noch in einer erzeugten Datei“) bleiben.

### Nachprüfung Runde 2 (F01–F14)

- Nachprüfung F01: behoben — `app/src/main/noteAgent/loop.ts:425-433`, `app/src/main/noteAgent/loopPlanFirst.test.ts:96-108`, `.claude/rules/note-agent.md:47` (Abweichung tragfähig: `confirmEachCall`-Werkzeuge inkl. Namensregel und Server-Annotationen sind im Main gesperrt; ohne Rückfrage freigegebene Lese-Werkzeuge bleiben nutzbar, Restgrenze ehrlich benannt).
- Nachprüfung F02: behoben — `app/src/main/noteAgent/ipc.ts:803`, `app/src/main/noteAgent/ipc.ts:835`, `app/src/main/noteAgent/ipc.ts:869`, `app/src/renderer/stores/noteAgentStore.ts:521`, `app/src/renderer/stores/noteAgentStore.ts:540-541`.
- Nachprüfung F03: teilweise — `app/src/main/noteAgent/runRegistry.ts:380-384`, `app/src/main/noteAgent/runRegistry.ts:438-442` übernehmen alle fünf Felder, vererben `expectedPptxSkill`/`expectedMindmapSkill` aber auch nach einem bereits erzeugten Ergebnis in reguläre Folgeläufe (Regression auf Codex F01, siehe F17).
- Nachprüfung F04: behoben — `app/src/main/noteAgent/loop.ts:827-833`, `app/src/main/noteAgent/loop.ts:927`, `app/src/main/noteAgent/loopInterjection.test.ts:87-95`.
- Nachprüfung F05: teilweise — `app/src/main/noteAgent/loop.ts:818-824`, `app/src/main/noteAgent/loop.ts:902-906`, `app/src/main/noteAgent/loop.ts:927`, `app/src/main/noteAgent/loop.ts:1020`: Zustellung liegt nach Kostengrenze/Verdichten/Platzprüfung, erzeugt aber Endlosschleife bis `maxIterations` bei nicht passendem Hinweis (Test `loopInterjection.test.ts:118-125` trifft wegen `numCtx`-Anhebung den falschen Zweig, siehe F15) und läuft hinter `sentChars`/`callCap` (siehe F16).
- Nachprüfung F06: behoben — `app/src/renderer/stores/noteAgentStore.ts:581-588`, `app/src/renderer/stores/noteAgentStore.ts:702-706` (Abweichung tragfähig: optimistischer Eintrag mit eigener `id` vor dem `invoke` + Entfernen bei Ablehnung schließt den IPC-Wettlauf bei serieller Eingabe über `sendingNote`).
- Nachprüfung F07: teilweise — `app/src/main/noteAgent/runRegistry.ts:451-456`, `app/src/main/noteAgent/ipc.ts:1085`, `app/src/main/noteAgent/loop.ts:759-761`, `app/src/main/noteAgent/loop.ts:822`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:220`: Bilder zählen nicht mehr, `too-late`, Verdichtungs-Einbezug und ehrliches `noteNotRunning` sind umgesetzt; `loop.ts:822` übergibt aber `resultExists: run.results.size > 0` auch bei bloßem Bild, und `interjectionsClosed` schließt nach `Teil 1` (`splitAllowed`) bzw. `shell_stage_file` vorzeitig (siehe F18).
- Nachprüfung F08: behoben — `app/src/renderer/stores/noteAgentStore.ts:361`, `app/src/renderer/stores/noteAgentStore.ts:526-529`, `app/src/renderer/stores/noteAgentStore.ts:550`, `app/src/renderer/stores/noteAgentStore.ts:745`, `app/src/renderer/stores/noteAgentStore.ts:759-762` (Abweichung vertretbar: atomares Bilden in `startRun` aus aktuellem State + `evictedRunIds` + `runScope`-Bereinigung behebt den Evakuierungs- und Stale-Snapshot-Fehler; Store-Tests dazu fehlen weiter).
- Nachprüfung F09: teilweise — `app/src/renderer/stores/noteAgentStore.ts:344-358`, `app/src/renderer/stores/noteAgentStore.ts:565-568`, `app/src/renderer/stores/noteAgentStore.ts:720-721`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:189`, `app/src/main/noteAgent/loop.ts:869`: Pausieren/Fortsetzen, `openCards` und `loop.ts:869` umgesetzt; `onNoteAgentDone` (`noteAgentStore.ts:720-721`) prüft vor `resumeReviewTimer` aber nicht `scope.run.runId === p.runId` (siehe F20).
- Nachprüfung F10: teilweise — `app/src/main/noteAgent/skills.ts:414-415`, `app/src/main/noteAgent/skills.ts:1398`, `app/src/main/noteAgent/loop.ts:1001`, `app/src/main/noteAgent/loop.ts:1006`: Shell-Übergaben und Sammelnotizen bleiben geschützt (Abweichung zu zwei gewollten Dateien ohne `outputCut` ist im Rahmen der Grundregel tragfähig); `run.splitAllowed` wird aber zu breit gesetzt und nicht-ersetzbare Ergebnisse gleichen Namens kollidieren auf Platte (siehe F19).
- Nachprüfung F11: teilweise — `app/src/main/noteAgent/skills.ts:431`, `app/src/main/noteAgent/skills.ts:1592-1603`: Word ohne Vorlage läuft sauber über `registerStagedResult`; die Abweichung gegen eindeutige Staging-Namen ist gegen den echten Code unzutreffend begründet und lässt Dateikollisionen und `ENOENT` bei nicht-ersetzbaren Dateien gleichen Namens offen (siehe F19).
- Nachprüfung F12: behoben — `app/src/shared/pptxTemplate.ts:1367`, `app/src/shared/pptxTemplate.ts:2113-2116`, `app/src/shared/pptxTemplate.test.ts:994-1006` (Abweichung zu titellosen Abschluss-/Trennfolien tragfähig).
- Nachprüfung F13: teilweise — `app/src/renderer/components/Agent/AgentRunPanel.tsx:196`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:212-229`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:245-252`: Sendesperren und Laufwechsel-Resets wirken, aber die Effekt-Reihenfolge (`196` vor `224-229`) klappt `replyLarge` bei Tab-Wechsel/Remount nach „Erst abstimmen“ wieder zu (siehe F20).
- Nachprüfung F14: behoben — `app/src/main/noteAgent/loop.ts:278`, `app/src/main/noteAgent/loopRulesOptIn.test.ts:29-33`, `app/src/main/noteAgent/loopRulesOptIn.test.ts:68`, `app/src/main/noteAgent/loopRulesOptIn.test.ts:107`, `app/src/main/noteAgent/loopRulesOptIn.test.ts:125`, `app/src/main/noteAgent/loopRulesOptIn.test.ts:139`.

### F15 — Endlosschleife bis `maxIterations` (und doppelte `assistant`-Nachrichten), wenn ein Hinweis nicht in `maxToolResultTokens` passt
Schwere: hoch
Stelle: `app/src/main/noteAgent/loop.ts:535`, `app/src/main/noteAgent/loop.ts:818-824`, `app/src/main/noteAgent/loop.ts:927-928`, `app/src/main/noteAgent/loop.ts:1016-1020`, `app/src/shared/contextBudget.ts:327-329`, `app/src/main/noteAgent/loopInterjection.test.ts:118-125`
Status: [OFFEN]
`deliverInterjections()` (`loop.ts:823`) lehnt die Zustellung ab (`return false`, `run.interjections` bleibt gefüllt), sobald `estimateTokens(content) > maxToolResultTokens(budget)` gilt. Das tritt nicht nur bei sehr großen Hinweisen ein, sondern bei **jedem** noch so kurzen Hinweis, sobald `isReadLocked(budget)` gilt (`maxToolResultTokens` liefert dann `0`, `contextBudget.ts:328`). Endet das Modell daraufhin ohne Werkzeug (`loop.ts:1016`), prüft `loop.ts:1020` `if (iteration < maxIterations && interjectionsWaiting()) continue`. `interjectionsWaiting()` (`loop.ts:818`) prüft aber nur `(run.interjections?.length ?? 0) > 0 && !interjectionsClosed(run)` — **nicht**, ob der Hinweis ins Budget passt. Es liefert daher `true` und springt in die nächste Runde. Dort scheitert `deliverInterjections()` (`loop.ts:927`) erneut (das Budget ist durch die `assistant`-Nachricht weiter geschrumpft), `chatWithTools` wird mit einer auf `role: 'assistant'` endenden Konversation aufgerufen (HTTP 400 bei strengen Vorlagen oder erneute `assistant`-Antwort), und der Loop dreht bis `maxIterations` (bis zu 20/30 bezahlte Cloud-Aufrufe) durch.
Der neue Test `loopInterjection.test.ts:118-125` hat das nicht bemerkt, weil `loop.ts:535` `numCtx: 8192` per `Math.max(..., runDefaultNumCtx)` auf `32768` anhebt (`maxToolResultTokens = 8192`) — die 20 000 Zeichen (~5 000 Token) passten hinein, sodass das `if/else` in Zeile 123–124 den `else`-Zweig („alle 5 zugestellt“) statt des Ablehnungszweigs prüfte.
Vorschlag: `interjectionsWaiting()` dieselbe Platzprüfung wie `deliverInterjections()` ausführen lassen (gemeinsamer Helfer, der prüft, ob `estimateTokens(content) <= maxToolResultTokens(budget)`). Test `loopInterjection.test.ts:118-125` ohne `if/else` schreiben und über `promptTokens` nahe dem Fenster deterministisch erzwingen, dass der Hinweis liegenbleibt UND `mockChat` genau einmal läuft.

### F16 — `deliverInterjections()` läuft NACH `sentChars` und `callCap` → zu hohe Cloud-Ausgabegrenze und geschwächter Überlauf-Wächter
Schwere: mittel
Stelle: `app/src/main/noteAgent/loop.ts:902-906`, `app/src/main/noteAgent/loop.ts:927-928`, `app/src/main/noteAgent/loop.ts:943`, `app/src/shared/contextBudget.ts:97-100`
Status: [OFFEN]
`sentChars` (`loop.ts:902`) und `callCap = outputCapForCall(budget, chatOptions.maxTokens)` (`loop.ts:904-906`) werden **vor** `deliverInterjections()` (`loop.ts:927`) berechnet. Danach hängt `deliverInterjections()` bis zu `maxToolResultTokens(budget)` (bis zu 25 % des Fensters) an `messages` und `budget` an. Auf Cloud-Backends mit hohem `runCap` (bis 32 000 Token bei 8 192 Reserve) kann `usedTokens(budget) + callCap` damit über `budget.window` steigen — genau der Überlauf, den `outputCapForCall` (`contextBudget.ts:90-100`, agy F10) verhindern soll. Gleichzeitig fehlen `sentChars` für `looksTruncated` (`loop.ts:943`) bis zu 20 000 Zeichen des zugestellten Hinweises.
Vorschlag: `deliverInterjections()` unmittelbar vor `const sentChars = ...` (`loop.ts:902`) aufrufen.

### F17 — `expectedPptxSkill` / `expectedMindmapSkill` werden auch nach bereits erzeugter Datei vererbt → falscher Fehlerhinweis im Folgelauf (Regression Codex F01)
Schwere: mittel
Stelle: `app/src/main/noteAgent/runRegistry.ts:383-384`, `app/src/main/noteAgent/runRegistry.ts:441-442`, `app/src/main/noteAgent/loop.ts:442-483`
Status: [OFFEN]
`finishRun` (`runRegistry.ts:383-384`) und `inheritContinuation` (`runRegistry.ts:441-442`) vererben `expectedPptxSkill` und `expectedMindmapSkill` bei jedem Folgelauf bedingungslos. Hat ein regulärer Lauf 1 die PowerPoint-Datei bzw. Excalidraw-Zeichnung bereits erfolgreich erzeugt, und der Nutzer bittet im Folgelauf um eine reine Text-Antwort oder eine zusätzliche Begleitnotiz (`.md`), feuert am Ende von Lauf 2 `pptxHint()` (`loop.ts:443-455`) bzw. `mindmapHint()` (`loop.ts:466-482`) fälschlich mit „Der Skill ‚…‘ verlangt eine PowerPoint-Datei/Zeichnung, es ist aber keine entstanden“ — genau die Falschmeldung, vor der `loop.ts:461-464` (Codex F01) schützt.
Vorschlag: `expectedPptxSkill` in `finishRun` (`runRegistry.ts:383`) nur sichern, wenn Lauf 1 keine `.pptx` erzeugt hat (bzw. bei `run.planFirst`), und `expectedMindmapSkill` (`runRegistry.ts:384`) nur ohne erzeugte `.excalidraw` (bzw. bei `run.planFirst`).

### F18 — `resultExists` und `interjectionsClosed` stimmen bei Bildern, `splitAllowed` und `shell_stage_file` nicht zusammen
Schwere: mittel
Stelle: `app/src/main/noteAgent/loop.ts:822`, `app/src/main/noteAgent/runRegistry.ts:451-456`, `app/src/shared/agentInterjection.ts:29-34`, `app/src/main/noteAgent/skills.ts:414`, `app/src/main/noteAgent/shellTools.ts:79`, `app/src/shared/types.ts:1041`
Status: [OFFEN]
1. `deliverInterjections` (`loop.ts:822`) übergibt `{ resultExists: run.results.size > 0 }`. Steht bisher nur ein `generate_image`-Bild im Staging (sowohl im normalen Lauf als auch im Web-Lauf vor `run.web.wrote`), ist `interjectionsClosed(run)` `false`, aber `resultExists` `true`. `interjectionMessage` (`agentInterjection.ts:33`) weist das Modell dann an: *„Es gibt schon ein Ergebnis: Betrifft der Hinweis diese Datei, schreibe sie EINMAL vollständig neu (die neue Fassung ersetzt die vorige). Betrifft er sie nicht, ändere nichts und sage das in der Abschlussantwort.“* — ein Bild wird aber nicht ersetzt, und das eigentliche Dokument wurde noch gar nicht geschrieben.
2. `interjectionsClosed` (`runRegistry.ts:455`) schließt bei `fixed.every(r => !r.replaceable || ...)`. Weil `skills.ts:414` bei `run.splitAllowed` `replaceable: false` setzt und `shell_stage_file` (`shellTools.ts:79`) kein `replaceable` setzt, weist `note-agent-interject` nach `Teil 1.html` (bevor `Teil 2` geschrieben ist) oder nach der ersten von bis zu 10 Shell-Dateien jeden weiteren Hinweis sofort mit `too-late` ab.
3. Nebensache: In `app/src/shared/types.ts:1041` fehlt `'too-late'` im Rückgabe-Typ `code` von `noteAgentInterject`.
Vorschlag: `resultExists` in `loop.ts:822` nur setzen, wenn mindestens ein ersetzbares Ergebnis mit verbleibendem Budget vorliegt (`[...run.results.values()].some(r => r.replaceable && (run.replacedKinds?.get(r.kind) ?? 0) < MAX_REPLACEMENTS)`). In `interjectionsClosed` bei `run.splitAllowed` (und Shell-Läufen) nicht schon nach der ersten nicht-ersetzbaren Teildatei schließen; `'too-late'` in `types.ts:1041` ergänzen.

### F19 — `run.splitAllowed` greift bei jedem `outputCut` zu breit; gemeinsame Staging-Namen verursachen Dateikollisionen und `ENOENT` (F11-Abweichung widerlegt)
Schwere: hoch
Stelle: `app/src/main/noteAgent/loop.ts:998-1009`, `app/src/main/noteAgent/skills.ts:356-393`, `app/src/main/noteAgent/skills.ts:397`, `app/src/main/noteAgent/skills.ts:414-433`, `app/src/main/noteAgent/skills.ts:2255-2261`, `app/src/main/noteAgent/staging.ts:57-61`, `app/src/main/noteAgent/ipc.ts:1111`, `app/src/main/noteAgent/ipc.ts:1137`, `app/src/main/noteAgent/ipc.ts:1176-1192`, `app/src/main/noteAgent/ipc.ts:1260`
Status: [OFFEN]
1. **Ungezieltes `run.splitAllowed`:** `loop.ts:1001` setzt `run.splitAllowed = true` bei **jedem** abgeschnittenen Werkzeugaufruf (auch `write_pptx`, `fill_docx_form` oder `write_docx` mit Vorlage), obwohl `outputCut.ts:38, 43` Aufteilen nur für Fließtext ohne Vorlage erlaubt und bei anderen Werkzeugen gar keinen `SPLIT_ADVICE` sendet. Zudem nimmt `skills.ts:414` (`SPLIT_KINDS.has(kind)`) pauschal alle `'docx'` aus — auch Vorlagen-`.docx` und `fill_docx_form`.
2. **Dateikollision und `ENOENT` bei nicht-ersetzbaren Ergebnissen gleichen Namens:** Ist `replaceable === false` (bei `splitAllowed`, nach `write_note_list` mit `keep: true`, oder bei zwei `generate_image`-Dateien gleichen Namens), bleibt `previous` leer (`skills.ts:415`). Schreibt das Modell denselben `fileName` noch einmal (z. B. korrigiertes `Teil 1.md` oder `write_note` mit gleichem Namen wie die Sammelnotiz), überschreibt `writeStagingFile(ctx.run, fileName, data)` (`staging.ts:57-61`) dieselbe Datei auf Platte:
   - Beide Karten stehen in `ctx.run.results` mit demselben `stagingPath`; beim Übernehmen oder Verwerfen von Karte 1 löscht `ipc.ts:1137` bzw. `:1260` die einzige Datei, und Karte 2 scheitert mit `ENOENT`.
   - Bei Abbruch prüft `skills.ts:431` nur `!previous.some(...)` (`previous` ist leer!) und löscht die Datei der bestehenden Karte sofort.
3. **F11-Abweichung gegen den Code widerlegt:** Die Begründung gegen eindeutige Staging-Namen („HTML-Vorschau und Bildverweise hängen am Dateinamen im Zwischenordner“) trifft im Code nicht zu: `note-agent-preview-result` (`ipc.ts:1176-1192`) liest nur Rohtext in `<pre>`, `repairImageEmbeds`/`repairImageSrcAttributes` (`skills.ts:356-393`) und `write_pptx` (`skills.ts:2255-2261`) matchen über `r.suggestedName`, `accept` (`ipc.ts:1111`) und `computerControl.ts:352` nutzen `entry.suggestedName`, und `shellStageFileTool` (`shellTools.ts:78`) verwendet bereits eindeutige Namen (`shell-<hex><ext>`).
Vorschlag: `run.splitAllowed` nur setzen, wenn `result.toolCalls.length === 0` oder ein `SPLITTABLE_TOOLS`-Aufruf (bei `write_docx` ohne `template`) abgeschnitten wurde; `write_docx` mit Vorlage und `fill_docx_form` über `opts` vom Split ausnehmen (und bei `splitAllowed` eine Obergrenze setzen bzw. gleichen Dateinamen weiter ersetzen); in `registerStagedResult` eindeutige Staging-Namen vergeben (wie `shellTools.ts:78`), womit sowohl die Kollision als auch F11 sauber gelöst sind.

### F20 — `AgentRunPanel`: Effekt-Reihenfolge klappt `replyLarge` nach Tab-Wechsel zu; `onNoteAgentDone` ruft `resumeReviewTimer` ohne Lauf-Abgleich auf
Schwere: niedrig
Stelle: `app/src/renderer/components/Agent/AgentRunPanel.tsx:195-196`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:224-229`, `app/src/renderer/stores/noteAgentStore.ts:720-721`
Status: [OFFEN]
1. In `AgentRunPanel.tsx` steht `useEffect(() => { if (awaitsPlanAnswer) setReplyLarge(true) }, [awaitsPlanAnswer])` (Zeile 196) **vor** dem Reset-Effekt `useEffect(() => { ... setReplyLarge(false) ... }, [run.runId])` (Zeile 224–229). Beim Tab-Wechsel und Rückkehr (Unmount + Remount mit unverändertem `awaitsPlanAnswer === true`) laufen beide Effekte beim Mount in Deklarationsreihenfolge — Zeile 227 überschreibt `setReplyLarge(true)` auf `false`, das Feld klappt zusammen.
2. In `noteAgentStore.ts:720-721` ruft `onNoteAgentDone` `resumeReviewTimer(id)` für `scopes[doneScope]?.run.earlier` auf, ohne wie `patchRun` (`noteAgentStore.ts:284`) zu prüfen, ob `scopes[doneScope]?.run.runId === p.runId` gilt. Ein verspätetes `done`-Event eines verworfenen Laufs würde die Uhren eines anderen Laufs doppelt fortsetzen.
Vorschlag: In `AgentRunPanel.tsx:227` `setReplyLarge(awaitsPlanAnswer)` setzen (oder die Effekte tauschen) und in `noteAgentStore.ts:720-721` `if (scope?.run.runId === p.runId)` prüfen.

### Nachprüfung Runde 3 (F15–F20)

- Nachprüfung Runde 3 F15: behoben — `app/src/main/noteAgent/loop.ts:820-832`, `app/src/main/noteAgent/loop.ts:1030`, `app/src/main/noteAgent/loopInterjection.test.ts:118-131` (`deliverableInterjection` ist gemeinsame Prüfung für `interjectionsWaiting` und `deliverInterjections`; der Test ohne `if/else` erzwingt `maxToolResultTokens === 0`, endet sauber nach einem Aufruf und ließe die alte Fassung sicher fehlschlagen — Nebenbemerkung: mit `promptTokens: 32700` wäre ohne Fix bereits `hasRoomForNextCall` bei `loop.ts:864` statt des zweiten `mockChat`-Wurfs ausgelöst worden, ~`30000` würde die reine `isReadLocked`-Zone direkt am zweiten Aufruf treffen).
- Nachprüfung Runde 3 F16: behoben — `app/src/main/noteAgent/loop.ts:912-917` (`deliverInterjections()` steht vor `sentChars` und `callCap = outputCapForCall(budget, chatOptions.maxTokens)`).
- Nachprüfung Runde 3 F17: behoben — `app/src/main/noteAgent/runRegistry.ts:358`, `app/src/main/noteAgent/runRegistry.ts:386-387`, `app/src/main/noteAgent/loopReplaceResult.test.ts:132-145` (`hasKind('pptx')` / `hasKind('excalidraw')` in `finishRun`, synchron zu `loop.ts:444` und `:468`; Test prüft beide Richtungen).
- Nachprüfung Runde 3 F18: behoben — `app/src/main/noteAgent/loop.ts:824`, `app/src/main/noteAgent/runRegistry.ts:454-463`, `app/src/shared/types.ts:1041`, `app/src/main/noteAgent/loopInterjection.test.ts:133-149` (`resultExists` nur bei ersetzbarem Ergebnis mit Restbudget, `interjectionsClosed` offen bei `splitAllowed` und ohne Shell-Dateien, `'too-late'` im Rückgabetyp; beide neuen Tests prüfen echt).
- Nachprüfung Runde 3 F19: behoben — `app/src/main/noteAgent/outputCut.ts:47-49`, `app/src/main/noteAgent/loop.ts:1011`, `app/src/main/noteAgent/loop.ts:1016`, `app/src/main/noteAgent/skills.ts:415`, `app/src/main/noteAgent/skills.ts:424`, `app/src/main/noteAgent/skills.ts:434`, `app/src/main/noteAgent/skills.ts:439`, `app/src/main/noteAgent/skills.ts:1586`, `app/src/main/noteAgent/skills.ts:1606`, `app/src/main/noteAgent/skills.ts:1679`, `app/src/main/noteAgent/loopReplaceResult.test.ts:63-65`, `app/src/main/noteAgent/loopReplaceResult.test.ts:119-130`. Alle Leser der Zwischendatei gegen `res-<hex><ext>` geprüft — kein Bruch gefunden: Vorschau (`ipc.ts:1183-1198`, `AgentRunPanel.tsx:497`) liest `entry.stagingPath` direkt als Rohtext in `<pre>`; Übernehmen/Verwerfen (`ipc.ts:1102, 1111, 1117, 1121, 1137, 1259-1260`) nutzen `entry.stagingPath` als Quelle und `entry.suggestedName` als Zielnamen; Bildverweise (`skills.ts:356-394`) und `write_pptx`-Bilder (`skills.ts:2258-2268`) matchen über `r.suggestedName` und öffnen `staged.stagingPath`; Rechner-Steuerung (`computerControl.ts:273-288, 324-327, 352`) sucht über `r.suggestedName` und kopiert `result.stagingPath` unter `result.suggestedName` in die Outbox; HTML mit Bildern ist in `isOpenable` gesperrt (`computerControl.ts:420-421`), Vorschau rendert `<pre>`, und im Zielordner landen Seite und Bild beide unter `entry.suggestedName`.
- Nachprüfung Runde 3 F20: behoben — `app/src/renderer/components/Agent/AgentRunPanel.tsx:196`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:224-230`, `app/src/renderer/stores/noteAgentStore.ts:344-360`, `app/src/renderer/stores/noteAgentStore.ts:567-570`, `app/src/renderer/stores/noteAgentStore.ts:722-725` (`setReplyLarge(awaitsPlanAnswer)` im Reset-Effekt; `pausedReviews`-Wächter in `pauseReviewTimer`/`resumeReviewTimer` und Lauf-Abgleich `doneRun?.runId === p.runId` in `onNoteAgentDone`; kleines, unauffälliges Detail: `onNoteAgentRunEvicted` löscht `reviewTimers` ohne `pausedReviews.delete(p.runId)` — mangels wiederverwendeter `runId` funktional folgenlos).

Keine neuen Befunde (F21+ entfällt). Geprüfte Unit-Tests: 8 Dateien, 76 Tests grün (`loopInterjection.test.ts`, `loopReplaceResult.test.ts`, `loopPlanFirst.test.ts`, `loopRulesOptIn.test.ts`, `imageEmbeds.test.ts`, `skillBlocks.test.ts`, `agentInterjection.test.ts`, `noteAgentStore.test.ts`).

## Claude-Antwort

Runde 1, 18.12.2026. Alle vierzehn Befunde am Code nachgeprüft: sie tragen. Der Nutzer hat alle zur
Umsetzung freigegeben. Belege: `npm run typecheck` und `npm run test` grün (5489 Tests).

### F01 — [ADRESSIERT]
Beim Abstimmen fallen externe Werkzeuge mit `confirmEachCall` aus `mcpTools` und `allowed`; die
Werkzeugliste fürs Modell wird gegen `allowed` gefiltert (`loop.ts`, Block nach `const planFirst`).
Bewusst NICHT alle externen Werkzeuge gesperrt: was der Nutzer ohne Rückfrage freigegeben hat, bleibt —
sonst könnte der Entwurf keine Daten aus dem Dienst lesen. Ob so ein Werkzeug beim Dienst etwas ändert,
weiß die App nicht; das steht jetzt so in der Regeldatei statt „alles Ändernde ist gesperrt“.
Test: `loopPlanFirst.test.ts` („externe Werkzeuge …“).

### F02 — [ADRESSIERT]
`ipc.ts`: bei `run.planFirst` weder `authorizeShell` noch `authorizeComputer`, `run.imageGen = false`
(damit entfallen Dialoge, Ordner, Schritte und die drei Promptblöcke). Der Store führt `shellAccess`/
`computerAccess` des Laufs dann als aus, die Banner erscheinen nicht. Gefragt wird im Folgelauf.
Nicht am Bildschirm geprüft.

### F03 — [ADRESSIERT]
`RunContinuation` trägt `sources`, `htmlSourceStyles`, `skillsUsed`, `expectedPptxSkill`,
`expectedMindmapSkill`; `inheritContinuation` übernimmt sie. Gilt für jeden Folgelauf, nicht nur nach
„Erst abstimmen“. Test: `loopReplaceResult.test.ts` („der Folgelauf erbt …“).

### F04 — [ADRESSIERT]
`deliverInterjections` hängt an eine schon letzte Nutzernachricht an (Budget nur für das Hinzugekommene).
Zugestellt wird nur noch an EINER Stelle, unmittelbar vor `chatWithTools` — danach folgt immer die
Modellantwort, es kann also kein Schubs mehr dahinter landen. Test: `loopInterjection.test.ts`.
Nicht angefasst: Stellen, an denen die App selbst zwei Schubse hintereinander setzt (unabhängig vom
Dazwischenreden, schon vorher so).

### F05 — [ADRESSIERT]
Zustellung nach Kostengrenze, Verdichten und Platzprüfung. Im Endzweig wird nur noch geprüft, ob etwas
wartet (`interjectionsWaiting`), zugestellt wird in der nächsten Runde vor dem Aufruf. Ein Hinweis, der
größer ist als ein Leseergebnis sein darf (`maxToolResultTokens`), bleibt liegen und landet im Antwortfeld.

### F06 — [ADRESSIERT]
Der Store trägt den Hinweis mit Kennung VOR dem Senden ein und entfernt ihn bei Ablehnung.
Den zweiten Vorschlag (Main liefert die Reste mit `note-agent-done`) nicht umgesetzt: mit dem
Eintrag vor dem Senden gibt es den Wettlauf nicht mehr.

### F07 — [ADRESSIERT]
`interjectionsClosed` (`runRegistry.ts`), eine Funktion für Loop und Handler: Bilder zählen nicht; zu ist
der Lauf erst, wenn ein Ergebnis steht, das sich nicht mehr ersetzen lässt (Web: nach dem Ergebnis).
Steht ein ersetzbares Ergebnis, nennt die Nachricht das Neuschreiben. Der Handler antwortet sonst
`too-late`, die Oberfläche zeigt dafür einen eigenen Text. `noteNotRunning` verspricht kein Antwortfeld
mehr. Zugestellte Hinweise stehen in der Anweisung fürs Verdichten.
Offen: Das Feld „Mitgeben“ bleibt sichtbar, bis ein Hinweis abgewiesen wird — der Renderer weiß vorher
nicht, dass der Lauf zu ist.

### F08 — [ADRESSIERT]
Mitgenommene Karten entstehen in `startRun` im selben Zustandswechsel wie der neue Lauf, aus dem Zustand
von dann, ohne weggeräumte Läufe (`evictedRunIds`). Das Wegräum-Ereignis löscht auch `runScope` des
früheren Laufs. Nicht umgesetzt: Karte bei „Unbekannter Lauf“ aus `pending` lösen — mit der Korrektur
sollte der Fall nicht mehr entstehen; ohne Test.

### F09 — [ADRESSIERT]
Prüfzeit ruht während des Folgelaufs und läuft bei dessen Ende weiter; `openCards` zählt `earlier` mit;
der Text bei vollem Kontext verlangt kein Übernehmen/Verwerfen mehr. Uhren ohne Test.

### F10 — [ADRESSIERT]
Ersetzt wird nur, was `replaceable` trägt: nicht Shell-Übergaben, nicht die Sammelnotiz (`keep`), nicht
Fließtext nach erlaubtem Aufteilen (`run.splitAllowed`, gesetzt, wenn die App die Aufteil-Meldung
schickt). Offen: zwei vom Nutzer gewollte Dateien gleichen Formats ohne Abschneiden (z. B. zwei
Zeichnungen) ersetzen sich weiter — das entspricht der Grundregel „jedes Format nur einmal“.
Tests: `loopReplaceResult.test.ts`.

### F11 — [ADRESSIERT]
Word ohne Vorlage rendert in eine eigene Zwischendatei und läuft dann über `registerStagedResult`.
Beim Abbruch während des Ersetzens unter gleichem Namen bleibt die Datei liegen (sie gehört der Karte
der Vorfassung; ihr Inhalt ist dann die neuere Fassung). Eindeutige Zwischennamen nicht umgesetzt:
HTML-Vorschau und Bildverweise hängen am Dateinamen im Zwischenordner.

### F12 — [ADRESSIERT]
Reine Bildfolien dürfen ohne Titel bleiben; `bestItemLayout` wählt ohne Karten kein Karten-Layout.
Abschluss- oder Trennfolien ganz ohne Titel bleiben abgewiesen — dafür fehlt ein Anlass, und genau
diese Lücke erzeugte die halbe Folie. Test in `pptxTemplate.test.ts`.

### F13 — [ADRESSIERT]
Hinweistext, Fehlertext, Feldgröße und Aufklappzustand der Schritte werden beim Laufwechsel
zurückgesetzt; Senden und Antworten sind gegen Doppelauslösung gesperrt.

### F14 — [ADRESSIERT]
Wortlaut wie im Petrol-Chat (nur CJK). Prüfsummen neu erhoben; Gegenprobe: mit dem alten Wortlaut
dieser einen Zeile stimmten alle vier alten Prüfsummen — sonst ist nichts in den Prompt gerutscht.

### Runde 2 — F15 bis F20 (18.12.2026, vom Nutzer freigegeben)

Alle sechs am Code nachgelesen: sie tragen. Belege: `npm run typecheck`, `npm run test` (5493 Tests), `npm run build` grün.

### F15 — [ADRESSIERT]
`deliverableInterjection()` in `loop.ts` ist die eine Prüfung für „wartet etwas?“ und „zustellen“; was nicht
in den Platz passt, wartet nicht mehr und landet nach dem Lauf im Antwortfeld. Test ohne `if/else`:
der Server meldet 32 700 belegte Token, der Hinweis kommt während des Aufrufs — erwartet genau EIN
Aufruf (ein zweiter wirft), Hinweis bleibt liegen, kein Schritt „angekommen“.

### F16 — [ADRESSIERT]
`deliverInterjections()` steht jetzt vor `sentChars` und `callCap`.

### F17 — [ADRESSIERT]
`finishRun` sichert `expectedPptxSkill`/`expectedMindmapSkill` nur, solange keine `.pptx` bzw.
`.excalidraw` entstanden ist. Test mit Gegenprobe (ohne Datei wandert die Erwartung mit).

### F18 — [ADRESSIERT]
`resultExists` nur bei einem Ergebnis, das sich noch ersetzen lässt. `interjectionsClosed`: nach
erlaubtem Aufteilen nie zu; Shell-Übergaben (ohne `replaceable`) zählen nicht. `'too-late'` im Typ.
Bleibt so: nach einer Sammelnotiz (`keep`) ist der Lauf für Hinweise zu, auch wenn noch eine Tabelle folgt.

### F19 — [ADRESSIERT]
Mein Einwand gegen eindeutige Zwischennamen war falsch (nachgelesen: nichts hängt am Namen der
Zwischendatei). `registerStagedResult` schreibt jetzt nach `res-<hex><ext>`; die Sonderfälle aus F11
entfallen. `run.splitAllowed` nur, wenn die Aufteil-Meldung wirklich ging (`splitAdviceApplies` bzw.
abgeschnittener Text). Word nach Vorlage und Formular bleiben ersetzbar (`noSplit`). Offen: Ein
abgeschnittener `write_docx`-Aufruf MIT Vorlage schaltet das Aufteilen für Notiz/HTML frei — die
Argumente sind abgeschnitten, die Vorlage ist dort nicht erkennbar. Keine Obergrenze für Teile.

### F20 — [ADRESSIERT]
`setReplyLarge(awaitsPlanAnswer)` im Reset-Effekt; `resumeReviewTimer` nur für den Lauf, der im Bereich
gilt, und nur für wirklich angehaltene Uhren (`pausedReviews`). Ohne Test.

## Status

**Stand 18.12.2026, nachts.** Runde 1 (F01–F14) und Runde 2 (F15–F20) umgesetzt. Runde 3 (agy, nur
F15–F20): alle sechs „behoben“, keine neuen Befunde; seine zwei Randbemerkungen eingearbeitet
(Testwert 30 000 statt 32 700, `pausedReviews` beim Wegräumen leeren). Alles uncommittet.
`npm run typecheck`, `npm run test`, `npm run build` grün.

Danach, NICHT von agy geprüft: formatierte Anzeige der Abschlussantwort (`AgentAnswerText.tsx`,
`shared/agentAnswerSections.ts` mit Test) — Nutzerwunsch, der Entwurf stand als Rohtext mit Sternchen da.

Am Bildschirm gesehen (Dev-App, lokales qwen4): „Erst abstimmen“ mit Entwurf und zwei Fragen, ein
mitten im Lauf mitgegebener Hinweis kam an und stand im Entwurf, Arbeitsschritte eingeklappt während
und nach dem Lauf, Bau-Durchgang nach der Antwort „passt“ mit EINER Präsentationskarte in 3 Runden,
Abschlusstext formatiert. NICHT gesehen: die zwei Flächen „Entwurf“/„Fragen an dich“ (das Fenster lud
neu, den zweiten Lauf bediente der Nutzer selbst), mitgenommene Karten nach einem Folgelauf, die
Folienprüfung beim Abweisen, „zu spät“-Meldung.

Offen: Die Protokollzeile heißt „Präsentation geschrieben“, auch wenn der Aufruf danach scheitert.
Tor 2: Ergebnis liegt beim Nutzer; kein Commit ohne seinen Auftrag.
