# Notizen-Chat: Fragen mit Zeitbezug („diese Woche“, „gestern“)

Prüfer dieser Runde: **agy**. Der Abschnitt heißt weiter „Codex-Findings“, weil
`scripts/pruefgrenze.sh` genau diese Überschrift erwartet.

## Aufgabe

Diesen **Plan** adversarial prüfen, bevor gebaut wird. Es gibt noch keinen Code dazu.

**Anlass (04.12.2026, echter Vault, Petrol-Chat mit Schalter „Notizen“,
`inkling-2-mini:26b-a5b-nvfp4`):** Die Frage lautete sinngemäß „Mit welchen Fortbildungen habe
ich mich in dieser Woche auseinandergesetzt, was habe ich geändert?“. Heute ist KW 49. Die Antwort
begann mit „In dieser Woche (2026-05-22) …“ und zitierte zwei Wochenberichte aus dem Mai
(`_STATUS-2026-W22`, `_STATUS-2026-W21 (2)`, jeweils Abschnitt „Diese Woche“). 2 von 8 Quellen
zitiert, Satzprüfung ohne Beanstandung, Dauer 1 min 43 s. Der Nutzer nennt das „den Klassiker“ —
es ist kein Einzelfall, sondern trifft jede Frage mit relativer Zeitangabe.

**Ursache (am Code geprüft, siehe Anker):**

1. Die Suche kennt keine Zeit. Beide Aufrufer geben `filters = undefined` an die Abfrage. Der
   Wortabgleich belohnt zusätzlich Abschnitte, deren Überschrift „Diese Woche“ heißt — das sind
   die alten Wochenberichte.
2. Der Auftrag an das Modell enthält kein heutiges Datum, und die Quellenköpfe nennen kein
   Notizdatum. Das Modell kann „diese Woche“ nicht auflösen und übernimmt das Datum der Quelle.
3. Die Satzprüfung vergleicht Wörter mit dem Auszug. Die Sätze stehen wirklich in den alten
   Quellen, also schlägt sie nicht an.

Der Zeitfilter selbst ist seit Phase 1 vorhanden (`VaultQueryFilters.dateFrom/dateTo`,
`matchesFilters`), nur nie angeschlossen.

> **Stand 04.12.2026, nach Runde 1 (F01–F12):** Der folgende Vorschlag ist **Rev. 1 und überholt**.
> Er bleibt stehen, weil die Befunde F01–F12 sich auf seine Schritte beziehen. Gültig ist
> **Rev. 2 im Abschnitt „Claude-Antwort“**; Runde 2 prüft nur Rev. 2.

### Vorschlag (Rev. 1, überholt)

**Schritt 1 — Zeitangabe erkennen, ohne Modell.** Neuer purer Helfer
`shared/rag/timeScope.ts`, getestet:

```ts
resolveTimeScope(question: string, now: Date, language: 'de' | 'en'):
  { from: number; to: number; label: string; matched: string } | null
```

- Erkannt werden nur feste, eindeutige Wendungen: heute, gestern, vorgestern, diese/letzte/vorige
  Woche, dieser/letzter Monat, dieses/letztes Jahr, „in den letzten N Tagen/Wochen“, „seit
  Montag“ (Wochentag), „KW 49“, ein Monatsname mit oder ohne Jahr, ein ausgeschriebenes Datum.
  Englische Entsprechungen ebenso.
- Woche = Montag 00:00 bis Sonntag 23:59:59 Ortszeit (ISO-Woche), wie `localDate` in
  `shared/noteKind.ts` in Ortszeit rechnet.
- Alles Mehrdeutige ergibt `null` und damit das heutige Verhalten: „neulich“, „aktuell“,
  „zuletzt“, „bald“, zwei Zeitangaben in einer Frage, Zeitangabe in Anführungszeichen (dann ist
  sie Suchtext, z. B. der Abschnittstitel „Diese Woche“).
- `label` ist der Klartext für Prompt und Anzeige („30.11.–06.12.2026“).

**Schritt 2 — Zeitraum als Vorfilter an die Suche.** `answerFromVault` bekommt `now` eingespielt
(testbar), ruft `resolveTimeScope` und reicht den Zeitraum an `deps.query` weiter; beide Aufrufer
geben ihn als `filters.dateFrom/dateTo` an `VaultRagManager.query`. Die erkannte Wendung wird für
Einbettung und Wortabgleich aus der Frage genommen (sonst zieht „Woche“ weiter die Abschnitte
„Diese Woche“ nach oben); das Modell bekommt die Frage unverändert.

**Schritt 3 — Welches Datum zählt.** Heute ist `dateValue` das Datum der Notiz: Frontmatter
(`date`/`created`) → Dateiname → mtime (`resolveNoteDate`). Eine Notiz von Oktober, die diese
Woche bearbeitet wurde, fiele damit heraus — und genau danach fragt „womit habe ich mich
beschäftigt“. Vorschlag: Bei gesetztem Zeitraum passt eine Datei, wenn **Notizdatum ODER
Änderungszeitpunkt** (`VaultFileMeta.mtime`, steht schon im Index) im Zeitraum liegt. In der
Quellenliste steht dann, warum sie passt („vom 02.12.“ bzw. „geändert am 02.12.“). Kein neues
Indexformat, kein Neuaufbau.

**Schritt 4 — Prompt.** `buildVaultPrompt` bekommt optional `{ today, scope }`:

- eine Zeile „Heute ist Freitag, 04.12.2026 (KW 49).“ — immer, auch ohne erkannten Zeitraum;
- bei Zeitraum zusätzlich „Die Frage meint 30.11.–06.12.2026. Alle Quellen unten stammen aus
  diesem Zeitraum oder wurden darin geändert.“;
- die Quellenköpfe tragen das Datum aus dem Index: `[3] Datei › Überschrift · 02.12.2026`
  (App-Metadatum, kein Notizinhalt);
- eine Regel: Zeitwörter in den Quellen („diese Woche“, „morgen“) beziehen sich auf das Datum der
  Quelle, nicht auf heute.

**Schritt 5 — Ausgänge und Anzeige.**

- Liegt im Zeitraum nichts über der Schwelle: neuer Ausgang ohne Modellaufruf, „In deinen Notizen
  vom 30.11.–06.12. habe ich dazu nichts gefunden.“ mit Knopf „Ohne Zeitraum suchen“. **Kein
  stilles Ausweichen auf ältere Notizen.**
- Über der Antwort steht der angewandte Zeitraum als Chip („Zeitraum: 30.11.–06.12.2026“), damit
  eine falsch verstandene Zeitangabe sofort auffällt; der Chip lässt sich abwählen (Frage läuft
  ohne Filter neu).
- Gilt für Petrol-Chat (Schalter „Notizen“) und Notiz-Chat (Modus „Vault“), weil beide den Kern
  teilen.

**Schritt 6 — Messen vor dem Einschalten.** `vault:eval` bekommt je Fall ein optionales
`"now": "2026-12-04"` und rechnet den Zeitraum wie die App. Neues Prüfset
`questions.time.json` (liegt im Vault, nicht im Repo): etwa 15 Zeitfragen mit erwarteter Datei,
5 Zeitfragen ohne passende Notiz (richtig = verweigert), 5 Fallen ohne Zeitbezug trotz Zeitwort
(„Was steht im Abschnitt ‚Diese Woche‘ des Statusberichts W22?“). Bedingung für das Einschalten:
das bestehende Tuning-Set (42 Fragen) ohne Rangänderung — dort greift der Filter bei keiner Frage,
oder die betroffenen Fragen werden einzeln begründet.

### Bewusst nicht Teil dieses Plans

- **„Was habe ich geändert?“ inhaltlich.** Der Index kennt den Stand, nicht den Unterschied. Das
  wissen nur die Brain-Tageszusammenfassungen (falls erzeugt, dann über Schritt 2 auffindbar) und
  die Backups unter `.mindgraph/backups/`. Die Antwort soll in diesem Fall sagen, welche Notizen
  im Zeitraum geändert wurden, und offen benennen, dass die Änderung selbst nicht in den Quellen
  steht.
- **Zeitangabe über das Modell auflösen** (Umschreibeschritt oder Werkzeugschleife). Feste Regeln
  sind hier prüfbar und kosten keinen Aufruf; die Werkzeugschleife bleibt die spätere Stufe, wenn
  Filter allgemein vom Modell gewählt werden sollen.
- Ordner- und Kategorie-Filter aus der Frage, Schwellen (`minScore`, `perFileCap`), Indexformat.

### Worauf es ankommt (bitte gezielt angreifen)

1. **Falsch erkannte Zeiträume.** Welche Fragen bekommen einen Filter, obwohl keiner gemeint
   ist? „Wochenplan“, „Digitalwoche“, „Was ist diese Woche in Amerika los“ als Titel einer
   Fortbildung, „Heute im Fokus“ (Brain-Überschrift), „letzter Stand“, „der letzte Monat vor den
   Ferien“. Reicht die Regel „Anführungszeichen = Suchtext“? Ist ein falscher Filter schlimmer
   als kein Filter, weil er richtige Notizen ausblendet — und macht der Chip das ausreichend
   sichtbar?
2. **mtime als Zeitbeleg.** CLAUDE.md nennt mtime ausdrücklich „kein Frischebeweis“
   (Sync-Lehre 09.06.2026): Ein Sync-Download, eine Rücksicherung, der Auto-Heal für Wikilinks
   oder ein Massen-Ersetzen setzen mtime, ohne dass der Nutzer sich mit der Notiz befasst hat.
   Der Index hält außerdem die mtime vom letzten Indexlauf, nicht die aktuelle. Ist „ODER mtime“
   damit eine Quelle für falsche Treffer („geändert am …“ für hundert synchronisierte Dateien)?
   Wäre es ehrlicher, mtime nur für Dateien ohne eigenes Datum zu nutzen (wie heute) und den
   Rest offen zu lassen?
3. **Notizdatum trifft die Frage nicht.** Ein Wochenbericht `_STATUS-2026-W49` hat weder
   Frontmatter-Datum noch Zettel-ID im Namen — sein `dateValue` ist mtime. Notizen mit `date:` in
   der Zukunft (Veranstaltungstermin) gelten als „diese Woche“, obwohl sie vor Monaten
   geschrieben wurden. Braucht `noteDateFromFileName` das Muster `JJJJ-Www`? Ist „Datum der
   Notiz“ überhaupt eindeutig genug (Erstelldatum vs. Termin)?
4. **Grenzen der Woche und Ortszeit.** Sommerzeitwechsel, Jahreswechsel (KW 1 beginnt im
   Dezember, KW 53), Sonntag 23:59, Frage um 00:05 Uhr, `now` im Main vs. Zeitzone des Vaults bei
   synchronisierten Geräten, Tagesdatum ohne Uhrzeit (`localDate(y, m, d)` = 00:00) an der
   inklusiven Obergrenze.
5. **Datum im Prompt.** Verleitet die Zeile „Heute ist …“ das Modell, bei Fragen ohne Zeitbezug
   Daten hineinzurechnen oder alte Quellen als veraltet abzutun? (Vergleich: die Websuche
   streicht ungefragte Tagesdaten aus Suchanfragen, `stripUnaskedDates` in der Petrol-Regel.)
   Ändert das Datum im Quellenkopf die Satzprüfung (`sourceTitles`, Wortdeckung) oder das
   Entschärfen der Köpfe (`sanitizeHeaderPart`, F23)?
6. **Folgefragen.** `vaultTurn.ts` schreibt Folgefragen um und sucht mit beiden Fassungen
   (`preferTypedQuestion`). Was gilt, wenn nur eine Fassung eine Zeitangabe hat, oder die
   Umschreibung „diese Woche“ durch ein Datum ersetzt? Bleibt die Probe „welche Fassung passt
   besser“ gültig, wenn die Fassungen verschieden gefiltert werden?
7. **Trennregel und Datenweg.** Zeitraum und heutiges Datum gehen an das Antwortmodell, auf dem
   Cloud-Weg also an den Anbieter. Muss das in die Datenliste der Freigabe `petrol-vault`?
   Entsteht über Chip, gespeicherten Wechsel oder „Erneut senden“ ein Weg, auf dem ein alter
   Zeitraum mit neuem `now` weiterläuft (Gespräch vom Vortag, „heute“)?
8. **Messplan.** Reichen 25 Fälle? Fehlt eine Gegenprobe, die zeigt, dass der Filter nicht nur
   die Maifehler abstellt, sondern die richtigen Dezember-Notizen findet (die es zu dieser Frage
   im Vault möglicherweise gar nicht gibt)?

**Kein Code-Edit, kein Commit, kein Push.** Findings nur in diese Datei, Abschnitt
„Codex-Findings“.

## Kontext/Anker

Stand: Commit `721a2a82` (1.4.21) plus uncommittete Änderungen im Arbeitsbaum.

| Stelle | Was dort steht |
|---|---|
| `app/src/main/rag/vaultAnswerCore.ts:50` | `answerFromVault`: Suche → Prompt → Modell → Satzprüfung; kennt weder Datum noch Filter |
| `app/src/main/rag/vaultPrompt.ts:31` | `sourceHeader`: `[n] Datei › Überschrift`, ohne Datum |
| `app/src/main/rag/vaultPrompt.ts:37` | `buildVaultPrompt`: Regeln und Quellen, kein heutiges Datum |
| `app/src/main/rag/ipc.ts:158` | Modus „Vault“ im Notiz-Chat: `query(vaultPath, q, undefined, …)` (Kernaufruf Zeile 157; Zeile nach F12 berichtigt) |
| `app/src/main/noteAgent/ipc.ts:664` | Agenten-Werkzeug `vault_search`: ebenfalls `filters = undefined`; bleibt in Rev. 2 unverändert |
| `app/src/shared/dayLog.ts:36` / `app/src/main/dayLog.ts:275` | Tagesprotokoll: `NoteSavedEvent` (Pfad, Zeitpunkt, `origin`), `readDayLog(vaultPath, range)` mit `since` und Lücken; Grundlage von Rev. 2 |
| `app/src/shared/rag/indexPolicy.ts:30` / `:34` | `INDEX_POLICY_VERSION = 2`; `isDerivedAiNote` schließt Brain-Tagesnotizen aus dem Index aus |
| `app/src/shared/rag/citations.ts:106` | `contentWords`: jedes Token mit Ziffer zählt als Inhaltswort |
| `app/src/main/petrolChats/vaultTurn.ts:122` | `preferTypedQuestion`: vergleicht `bestScore` beider Fassungen |
| `app/src/main/index.ts:6388` | Petrol-Chat „Notizen“: `mgr.query(vault, question, undefined, …)` |
| `app/src/main/petrolChats/vaultTurn.ts:186` | `search` des Notiz-Wechsels, Folgefragen-Probe ab Zeile 195, Kernaufruf Zeile 224 |
| `app/src/main/rag/vaultRagManager.ts:673` | `query(vaultPath, query, filters, opts)`: reicht `filters` an `queryVaultIndex` |
| `app/src/shared/rag/vaultIndex.ts:50` | `VaultFileMeta` mit `mtime`, `dateValue`, `dateSource` |
| `app/src/shared/rag/vaultIndex.ts:227` | `VaultQueryFilters` mit `dateFrom`/`dateTo` (Ortszeit-Millis, inklusiv) |
| `app/src/shared/rag/vaultIndex.ts:238` | `matchesFilters`: prüft nur `dateValue`; `null` fällt bei gesetztem Zeitraum heraus |
| `app/src/shared/noteKind.ts:186` | `resolveNoteDate`: Frontmatter → Dateiname → mtime; Namensmuster ab Zeile 149 |
| `app/src/main/rag/vaultIndexer.ts:502` | Datum wird beim Indexieren festgelegt (mtime vom Indexlauf) |
| `app/src/main/rag/vaultRetrieve.ts:160` / `:212` / `:371` | `rankCandidates` (Vorfilter), `selectHits`, `queryVaultIndex`; `VaultHit.dateValue` ab Zeile 25 |
| `app/src/shared/rag/lexical.ts` | Wortabgleich mit Füllwortliste; Zeitwörter stehen nicht darin |
| `app/scripts/vault-eval.ts:61` | `EvalCase` ohne `now` und ohne Filter |
| `.claude/rules/vault-rag.md`, `.claude/rules/petrol-chat.md` | geltende Regeln; „Schwellen nur nach Messung anfassen“ |
| `docs/codex-collab/petrol-chat-vault-wissen.md` | Plan und Befunde F01–F12 zum Schalter „Notizen“ |

Regeln, die der Plan einhalten muss: Einbettung der Frage bleibt lokal; Notizinhalt erreicht ein
Modell nur im Notiz-Wechsel; drei Ausgänge ohne Modellaufruf bleiben; keine Schwellenänderung
ohne Messung; Texte DE und EN in `translations.ts`.

## Codex-Findings

### F01 — Folgefragen-Probe in `vaultTurn.ts` umgeht Zeitfilter und verfälscht `preferTypedQuestion`
Schwere: kritisch
ADR-Stelle: Schritt 2, Punkt 6 (`app/src/main/petrolChats/vaultTurn.ts:198-227`, `app/src/main/petrolChats/vaultTurn.ts:122-130`, `app/src/shared/vaultFollowUp.ts:48-59`)
Status: [OFFEN]
Laut Schritt 2 soll `answerFromVault` `resolveTimeScope` aufrufen und Zeitraum sowie bereinigte Suchfrage an `deps.query` durchreichen. Im Petrol-Chat läuft die Folgefragen-Probe jedoch **vor** `answerFromVault`: `vaultTurn.ts:199-206` sucht bereits mit beiden Fassungen (`typed` und `rewritten`) über `search()` (Zeile 186-193, ohne Filter) und übergibt das Ergebnis in Zeile 226 als `query: async (q, s) => prepared ?? search(q, s)` an `answerFromVault`. Bei umgeschriebener Folgefrage ignoriert `prepared` sowohl den Zeitfilter als auch die bereinigte Frage aus `answerFromVault` vollständig — `answerFromVault` baut danach trotzdem Prompt („Alle Quellen stammen aus diesem Zeitraum…“) und Zeitraum-Chip auf ungefilterten Treffern.

Selbst wenn beide Suchläufe in `vaultTurn.ts:202-203` vorher `resolveTimeScope` anwenden, bricht `preferTypedQuestion` (`vaultTurn.ts:122-130`): Die Funktion vergleicht nur `typed.bestScore >= rewritten.bestScore` (Zeile 129). Erbt erst die umgeschriebene Frage den Zeitbezug aus der Vorfrage („Und was stand dort zu X?“ → „… diese Woche …“), durchsucht `typed` den gesamten ungefilterten Vault, während `rewritten` auf wenige Notizen der Woche begrenzt ist. Der größere Kandidatenpool gewinnt beim rohen Cosine-`bestScore` systematisch — die Folgefrage verliert still ihren Zeitfilter. Umgekehrt verschiebt `vaultFollowUpHistory` (`app/src/shared/vaultFollowUp.ts:48-59`) relative Zeitwörter über Tagesgrenzen hinweg, weil nur der Fragetext ohne Zeitstempel gespeichert/weitergereicht wird („heute“ aus einem Gespräch vom Vortag wird am nächsten Tag auf das neue `now` aufgelöst).

Vorschlag: Zeitauflösung vor der Folgefragen-Probe in einen gemeinsamen Vorbereitungshelfer ziehen, den `vaultTurn.ts` und `answerFromVault` teilen. `preferTypedQuestion` darf rohe `bestScore`-Werte nicht zwischen unterschiedlich gefilterten Pools vergleichen (etwa bei einseitigem Zeitfilter die gefilterte umgeschriebene Fassung nicht wegen eines ungefilterten Alt-Treffers verwerfen, oder den Vergleich auf demselben Filter fahren). Bei gespeicherten Gesprächen vom Vortag relative Zeitangaben aus der Vorfrage nicht blind mit dem heutigen `now` auflösen.

### F02 — „ODER mtime“ erzeugt falsche Treffer (Sync/Auto-Heal), übersieht frische Änderungen und löst `no-fresh-source (0)`-Sackgasse aus
Schwere: hoch
ADR-Stelle: Schritt 3, Punkt 2 (`app/src/main/sync/syncEngine.ts:1651-1658`, `app/src/main/rag/vaultIndexer.ts:490,502,576`, `app/src/main/rag/vaultRagManager.ts:471-492,624,699`, `app/src/main/rag/vaultRetrieve.ts:179,283-311,423`, `app/src/renderer/components/Agent/PetrolChat.tsx:934`)
Status: [OFFEN]
Schritt 3 will bei gesetztem Zeitraum jede Datei zulassen, deren `dateValue` ODER `VaultFileMeta.mtime` im Zeitraum liegt, und sie als „geändert am …“ kennzeichnen. Am echten Code scheitert das an drei Stellen:

1. **Falsche „geändert“-Belege durch Sync und Schreibpfade:** Beim Sync-Download schreibt `syncEngine.ts:1651-1658` Dateien per `fs.writeFile` neu und liest danach `mtimeOf(absPath)` ohne Übernahme der entfernten Änderungszeit. Auch Auto-Heal (`CLAUDE.md:161`), Rücksicherungen und Massen-Änderungen setzen `mtime` auf heute — genau deshalb hält `.claude/rules/vault-rag.md:20` fest: „mtime ist kein Frischebeweis“. Dutzende synchronisierte Altnotizen erschienen fälschlich als „geändert am 04.12.“.
2. **Frische Änderungen im Index unsichtbar:** `rankCandidates` (`vaultRetrieve.ts:179`) prüft `matchesFilters` gegen `meta.files[rel]` aus dem **Index**, nicht gegen die Platte. Der Watcher entprellt 30 s (`vaultRagManager.ts:471-492`) und pausiert bei Ollama-Vordergrundlast: Eine gerade bearbeitete Oktober-Notiz hat im Index noch die Oktober-`mtime` und wird in `rankCandidates` vor `verifyHits` aussortiert. Ändert sich nur `mtime` ohne Inhaltsänderung (Sync, Touch, reine CRLF-Änderung nach `canonicalizeMarkdown` in `vaultStore.ts:70-71`), übernehmen weder `vaultIndexer.ts:490,576` noch `reconcile` (`vaultRagManager.ts:624`, prüft nur `sourceHash`) jemals die neue `mtime`.
3. **Dauerhafte Sackgasse `no-fresh-source` mit „(0)“ geänderten Dateien:** Passt ein Treffer in `rankCandidates` über die Index-`mtime` (oder ein `dateSource === 'mtime'`), liegt aber auf der Platte wegen neuerer `mtime` (bei gleichem `sourceHash`) inzwischen außerhalb des Zeitraums, verwirft `verifyHits` (`vaultRetrieve.ts:308-311`) den Treffer, fügt ihn aber wegen `if (fresh.sourceHash !== fileMeta.sourceHash)` (Zeile 309) **nicht** zu `stale` hinzu. Bleiben keine Treffer übrig, liefert `queryVaultIndex` (`vaultRetrieve.ts:423`) `noFreshSource: true` mit `staleFiles: []`. `VaultRagManager.query` (`vaultRagManager.ts:699`) startet bei `staleFiles.length === 0` keinen Nachlauf, und `PetrolChat.tsx:934` meldet dauerhaft „geändert (0). Der Index zieht gleich nach…“.

Vorschlag: Auf „ODER mtime“ in `matchesFilters` verzichten und `mtime` wie bisher nur als Rückfall bei `dateSource === 'mtime'` nutzen (und dort ehrlich als „Dateidatum“ statt „geändert am“ ausgeben). Unabhängig davon `vaultRetrieve.ts:308-311,423` korrigieren, damit rein filterbedingtes Ausscheiden in `verifyHits` (ohne `staleFiles`) als `belowFloor` / `not-found` endet statt als `noFreshSource` mit 0 veralteten Dateien. Für echte Bearbeitungszeiten wäre das lokale `dayLog` (`app/src/main/dayLog.ts`) eine tragfähigere Grundlage als `mtime`.

### F03 — Streichen der Zeitangabe vor Einbettung und Wortabgleich sprengt allgemeine Zeitfragen am 0,50-Floor
Schwere: hoch
ADR-Stelle: Schritt 2 (`app/src/main/rag/vaultRetrieve.ts:82,151,392,398`, `app/src/shared/rag/lexical.ts:15-21,84-87`)
Status: [OFFEN]
Schritt 2 nimmt die erkannte Zeitwendung für Einbettung und Wortabgleich aus der Frage. Bei breiten Zeitfragen („Was war diese Woche?“, „Was habe ich heute gemacht?“, „Was stand gestern an?“, „KW 49“) bleibt nach dem Streichen ein leerer oder inhaltsleerer Rest („Was war ?“, „Was habe ich gemacht?“):
- Bei leerem Rest bricht `queryVaultIndex` (`vaultRetrieve.ts:392`) sofort mit `belowFloor: true` ab.
- Bei reinem Funktionswort-Rest streicht `lexicalQueryTokens` (`app/src/shared/rag/lexical.ts:15-21,84-87`) praktisch alle Wörter weg (`was`, `war`, `habe`, `ich`), und der Embedding-Vektor (`vaultRetrieve.ts:398`) eines generischen Restsatzes unterschreitet den harten Floor `DEFAULT_VAULT_MIN_SCORE = 0.5` (`vaultRetrieve.ts:82,151`). Die Suche verweigert mit „nichts gefunden“, obwohl im Zeitraum passende Notizen existieren.
- Auch bei gezielten Fragen wie „Was steht im Statusbericht KW 49?“ zerstört das Streichen von `KW 49` genau das Schlüsselwort, das im Dateinamen `_STATUS-2026-W49` und im Text die richtige Datei nach oben ziehen würde.

Vorschlag: Zeitwendung nur streichen, wenn mindestens ein bis zwei inhaltliche Nicht-Stoppwörter in der Restfrage verbleiben, und explizite Kennungen wie `KW 49` oder konkrete Daten, die in Dateinamen vorkommen können, nicht entfernen. Für themenlose Überblicksfragen („Was war diese Woche?“) explizit festlegen, wie sie ohne falsche Floor-Verweigerung beantwortet oder abgegrenzt werden.

### F04 — Harter Vorfilter auf Monatsnamen, Daten und relative Wörter blendet echte Treffer still aus
Schwere: hoch
ADR-Stelle: Schritt 1, Punkt 1 (`app/src/shared/rag/vaultIndex.ts:238-259`, `app/src/main/rag/vaultRetrieve.ts:179`)
Status: [OFFEN]
`matchesFilters` (`vaultIndex.ts:238-259`, aufgerufen in `vaultRetrieve.ts:179`) wirkt als harter Vorfilter vor jedem Vektorvergleich: Ein einziger falsch erkannter Zeitraum schließt 95–99,9 % des Vaults aus. Die Liste in Schritt 1 („Monatsname mit oder ohne Jahr“, „ausgeschriebenes Datum“, „heute“, „letzter Monat“, „dieses Jahr“, englische Entsprechungen) verwechselt systematisch **Themendatum** mit **Notizdatum**, ohne dass Anführungszeichen vorkommen:
- Eine im Januar angelegte Planungsnotiz „Fortbildung im Mai“ oder eine im Dezember 2025 angelegte „Jahresplanung 2026“ fällt bei Filtern auf „Mai“ bzw. „dieses Jahr“ heraus.
- Eine 2026 geschriebene Notiz über einen „Bescheid vom 14.03.2024“ fällt bei einem Tagesfilter auf den 14.03.2024 heraus.
- Unzitierte Titel und Wendungen („Heute im Fokus“, „Was ist diese Woche in Amerika los“, „der letzte Monat vor den Ferien“) tippen Nutzer im Chat nicht in Anführungszeichen.
- Im Englischen erzeugen `may` (Modalverb), `march` (Substantiv/Verb) und `today` („heutzutage“) massive Fehltrigger.

Der Chip (Schritt 5) mildert nur den Fall „nichts gefunden“ zuverlässig. Findet die gefilterte Suche stattdessen eine schwache, aber über 0,50 liegende Zufallsnotiz aus dem falschen Zeitraum, liefert das Modell eine scheinbar belegte Antwort mit plausibel wirkendem Chip — der Nutzer merkt nicht, dass die eigentlich relevante Notiz ausgesperrt war.

Vorschlag: Schritt 1 streng auf eindeutige deiktische Rückblicks-Wendungen begrenzen (heute/gestern/vorgestern, diese/letzte/vorige Woche, in den letzten N Tagen/Wochen, seit <Wochentag>) und bloße Monatsnamen, Jahresangaben sowie beliebige Datumsangaben nicht automatisch als harten Vorfilter schalten. Im Englischen `may`, `march` und allgemeines `today` nicht ohne klaren Zeitrahmen-Kontext matchen.

### F05 — Wochenberichte (`JJJJ-Www`) und UTC-Frontmatter-Zeitstempel verfälschen `resolveNoteDate`; Index-Platte-Drift ohne Rebuild
Schwere: hoch
ADR-Stelle: Schritt 3, Punkt 3 (`app/src/shared/noteKind.ts:136-192`, `app/src/main/rag/vaultIndexer.ts:502`, `app/src/main/rag/vaultRetrieve.ts:179,284,308`, `app/src/shared/rag/indexPolicy.ts:30`, `app/src/renderer/components/Agent/PetrolChat.tsx:615`)
Status: [OFFEN]
Der Plan prüft nicht, was `resolveNoteDate` (`app/src/shared/noteKind.ts:186-192`) für die auslösenden Dateien tatsächlich liefert:

1. **`_STATUS-2026-W22` / `_STATUS-2026-W49` haben kein Dateinamens-Datum:** `noteDateFromFileName` (`noteKind.ts:149-174`) kennt nur `JJJJMMTT[HHMM]` am Anfang, `JJJJ-MM-TT` am Anfang und `…/JJJJ/MM/TT.md`. Weder ein Präfix wie `_STATUS-` noch das Muster `JJJJ-Www` werden erkannt. Fehlt ein Frontmatter-Datum, fallen alte Wochenberichte auf `mtime` zurück (`noteKind.ts:191`) — eine im Dezember synchronisierte oder angefasste Mai-Statusnotiz landet trotz Zeitfilter weiterhin in KW 49.
2. **Kein Neuaufbau → Index-Platte-Drift:** Ergänzt man `noteDateFromFileName` um `JJJJ-Www`, ohne `INDEX_POLICY_VERSION` (`app/src/shared/rag/indexPolicy.ts:30`) anzuheben, behalten bestehende Indizes den beim Indexieren gespeicherten `dateValue` (`vaultIndexer.ts:502`), während `verifyHits` (`vaultRetrieve.ts:284,308`) auf der Platte frisch parst. `rankCandidates` und `verifyHits` urteilen dann unterschiedlich (und lösen bei `dateValue`-Wechsel ohne Hash-Änderung die `noFreshSource`-Sackgasse aus F02 aus).
3. **UTC-Fehler in `noteDateFromFrontmatter`:** `noteKind.ts:180-182` liest `^(?:date|created): … (\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?` und ignoriert ein nachgestelltes `Z` oder einen Offset (obwohl die App selbst `created: ${d.toISOString()}` schreibt, z. B. `PetrolChat.tsx:615`). Eine um 00:30 Uhr MEZ erstellte Notiz (`2026-12-03T23:30:00.000Z`) wird fälschlich als `03.12. 23:30` Ortszeit eingestuft und rutscht über Tages-/Wochengrenzen.
4. **`date:` vs. `created:` vermischt:** `noteKind.ts:180` nimmt den ersten Treffer von `date:` oder `created:` im Frontmatter. Termin-Notizen mit zukünftigem `date:` gelten dann als „diese Woche“, obwohl sie vor Monaten verfasst wurden.

Vorschlag: `JJJJ-Www` in `noteDateFromFileName` aufnehmen und `INDEX_POLICY_VERSION` erhöhen (da `embeddingsCompatible` in `vaultIndex.ts:154-157` `policyVersion` ausnimmt, bleiben vorhandene Vektoren beim Neuaufbau wiederverwendbar). In `noteDateFromFrontmatter` ISO-Zeitzonen (`Z` / `±HH:MM`) korrekt in Ortszeit umrechnen und die Vorrangregel zwischen `created:` und Termin-`date:` festlegen.

### F06 — Datumsangaben im Prompt und Quellenkopf drücken die Satzprüfung (`citations.ts`) und widersprechen den Prompt-Regeln
Schwere: hoch
ADR-Stelle: Schritt 4, Punkt 5 (`app/src/main/rag/vaultAnswerCore.ts:80-82`, `app/src/main/rag/vaultPrompt.ts:25-78`, `app/src/shared/rag/citations.ts:106-115,512-529,553-559`, `app/src/shared/webChatDeep.ts:92-96`)
Status: [OFFEN]
Schritt 4 verändert den Prompt und die Quellenköpfe, berücksichtigt aber die nachgelagerte Satzprüfung und bestehende Prompt-Regeln nicht:

1. **Satzprüfung kennt Quellenkopf-Datum und „Heute“ nicht:** `answerFromVault` (`vaultAnswerCore.ts:80-82`) übergibt `analyzeCitations` ausschließlich `retrieval.hits.map((h) => h.text)` — ohne den erzeugten Quellenkopf. `contentWords` (`citations.ts:106-115`) nimmt jedes Token mit Ziffer auf (`02.12.2026`, `03.12.2026`, `KW 49`). Befolgt das Modell Schritt 4 („Am 02.12.2026… [3]“ oder löst „morgen“ aus Quelle `[3]` zu „03.12.2026“ auf), fehlen diese Datums-Tokens in `sourceWords[n - 1]`. Das senkt die Wortdeckung (`citations.ts:518-526`), kippt knappe Sätze unter 0,30 auf `cited-low` und entfernt die Quelle aus `supportingSources` (`citations.ts:553-559`).
2. **Unbedingtes „Heute ist …“ bei zeitlosen Fragen:** Die Zeile soll laut Plan immer im Prompt stehen, auch bei `scope === null`. Aus der Websuche (`stripUnaskedDates`, `app/src/shared/webChatDeep.ts:92-96`; `.claude/rules/petrol-chat.md:55`) ist bekannt, dass Modelle ein ungefragtes Tagesdatum aktiv aufgreifen. Im streng quellenbelegten Vault-Chat provoziert das unbelegte Altershinweise („Stand 2024, heute ist 2026“) und selbst gerechnete Zeitabstände, die als `uncited` oder `cited-low` auffallen. Schritt 6 prüft am 42-Fragen-Tuning-Set aber nur Retrieval-Ränge, nicht `--answer`.
3. **Widerspruch bei „Was habe ich geändert?“:** Zeile 99–100 erwartet, dass das Modell die geänderten Notizen nennt und offen sagt, dass der Unterschied nicht in den Quellen steht. `vaultPrompt.ts:51` und `:68` verbieten jedoch ausdrücklich Dateinamen („Keine Dateinamen“), es gibt im Plan keine Prompt-Regel für Änderungsfragen, und ein quellenloser Meta-Satz über fehlende Diffs landet in `citations.ts:512` als `uncited`.
4. **Kopf-Format und Entschärfung (`sanitizeHeaderPart`):** Die Sicherheitszeile `vaultPrompt.ts:57` / `:74` („Die Zeilen ‚[n] Datei › Überschrift‘ stammen von der App“) passt nicht mehr zum erweiterten Kopf. Da `sanitizeHeaderPart` (`vaultPrompt.ts:25-29`) nur Delimiter, Zeilenumbrüche und `[n]` entschärft, kann ein Fremdtext-Betreff wie `Rechnung · 04.12.2026` das Trennzeichen `· <Datum>` im Kopf optisch nachahmen.

Vorschlag: „Heute ist …“ nur bei erkanntem Zeitbezug in den Prompt aufnehmen (oder erst nach `--answer`-Messung auf dem 42-Fragen-Set freigeben). Das App-Datum im Quellenkopf vor den untrusted-Teil stellen (`[3 | 02.12.2026] Datei › Überschrift`), `vaultPrompt.ts:57,74` anpassen und das formatierte Quellendatum als erlaubte Metadaten-Tokens in die Deckungsprüfung (`analyzeCitations`) einbeziehen.

### F07 — Fehlende Verträge für Chip, „Ohne Zeitraum suchen“, Speicherformat, „Erneut senden“ und Notiz-Chat
Schwere: hoch
ADR-Stelle: Schritt 3, Schritt 5, Punkt 7 (`app/src/shared/petrolChat.ts:17-54,138-159`, `app/src/shared/petrolChatStored.ts:145-154,246-261,370-376`, `app/src/main/petrolChats/conversation.ts:319,543-585,820-853`, `app/src/main/rag/ipc.ts:118`, `app/src/main/preload.ts:546`, `app/src/shared/types.ts:106-148`, `app/src/renderer/stores/petrolChatStore.ts:573`, `app/src/renderer/components/Agent/PetrolChat.tsx:426-432,480-505,907-949`, `app/src/renderer/components/NotesChat/NotesChat.tsx:399-445,551-573,783`)
Status: [OFFEN]
Schritt 5 beschreibt Chip-Abwahl, neuen Ausgang ohne Modellaufruf und identisches Verhalten in beiden Chats, lässt aber sämtliche Daten-, IPC-, Speicher- und Zustandsgrenzen offen:

1. **Keine IPC-Schnittstelle für „Ohne Zeitraum suchen“:** Weder `PetrolConvSendRequest` / `parseSendRequest` (`petrolChat.ts:138-159`, `conversation.ts:820-853`) noch `vault-rag-answer` (`rag/ipc.ts:118`, `preload.ts:546`, `vaultRequest.ts:14`) kennen einen Parameter, um die automatische Zeitauflösung gezielt abzuschalten.
2. **Fehlende Metadaten und strenges Speicherformat (`petrolChatStored.ts`):** `VaultHit` (`vaultRetrieve.ts:25-39`) und `VaultRagHitDto` (`types.ts:106-120`) enthalten weder `dateSource` noch `mtime`, `VaultChatSource` (`petrolChat.ts:17-28`) nicht einmal `dateValue` — die Anzeige aus Schritt 3 („vom 02.12.“ vs. „geändert am 02.12.“) hat damit keine Datengrundlage. `storedVault` und `storedVaultSource` (`petrolChatStored.ts:246-261`) prüfen über `shape({...})` streng (`petrolChatStored.ts:145-154`): jedes neue Feld muss `maybe(...)` sein, sonst werden bestehende Gespräche unlesbar. Ein neuer vierter Ausgang (`kind`) widerspricht zudem der eigenen Rahmenregel „drei Ausgänge ohne Modellaufruf bleiben“ (Plan Zeile 176, `vaultAnswerCore.ts:11`, `petrolChatStored.ts:251`), obwohl ein optionales `timeScope` am bestehenden `not-found` denselben Zweck ohne neuen `kind` erfüllt.
3. **Geladene Gespräche, `vaultArmed`, `validSequence` und „Erneut senden“:**
   - Beim Öffnen eines gespeicherten Gesprächs ist `vaultArmed` immer `false` (`petrolChatStore.ts:573`). Bleiben Chip oder „Ohne Zeitraum suchen“ an älteren Antworten klickbar, ohne `vaultOn`, `vaultBlock` (`setup`/`lmstudio`/`consent`/`saving`, `PetrolChat.tsx:426-432`) und `petrolVaultFollowUpSaving` (Zeile 494) zu prüfen, unterläuft der Klick die Schalter- und Freigabe-Schranken. Im Notiz-Chat (`NotesChat.tsx:402,783`) fehlt ebenso eine Sperre gegen Vault-Wechsel (`msg.vaultPath !== vaultPath`) und eine Wiederholungs-Aktion für `not-found` (`renderVaultFooter` rendert nur bei `msg.citations`, Zeile 1333).
   - `validSequence` (`petrolChatStored.ts:370-376`) verbietet zwei Assistenten-Nachrichten hintereinander; „Frage läuft ohne Filter neu“ muss daher einen neuen `(user, assistant)`-Wechsel anhängen und darf dabei die eben abgewählte erste Antwort nicht über `vaultFollowUpHistory` (`vaultFollowUp.ts:48-59`) als Vorfrage in die Folgefragen-Umschreibung speisen.
   - Bei „Erneut senden“ einer gescheiterten Frage vom Vortag (`PetrolChat.tsx:907-908`) läuft `question` frisch an den Main und deutet „heute“ still auf das neue Datum um; der Plan legt nicht fest, ob das gewollt ist.
   - Das Zusammenspiel von „Ohne Zeitraum suchen“ mit dem bestehenden Knopf „Ohne Notizen beantworten“ (`PetrolChat.tsx:938-941`) ist ungeklärt.

Vorschlag: Bestehende drei Ausgänge beibehalten (`not-found` trägt optional `timeScope`), neue Felder in `storedVault`/`storedVaultSource` nur als `maybe(...)` ergänzen, ein explizites `ignoreTimeScope?: boolean` in beide IPC-Verträge aufnehmen, Chip-Neulauf an `vaultOn && !vaultBlock` (bzw. gleiches `vaultPath` im Notiz-Chat) binden, bei Chip-Neulauf Folgefragen-History für diesen einen Aufruf überspringen und bei `not-found` mit Zeitfilter primär „Ohne Zeitraum suchen“ statt „Ohne Notizen beantworten“ anbieten.

### F08 — Zeitgrenzen- und Zeitzonen-Lücken in Schritt 1 (`23:59:59`, Sommerzeit, Jahreswechsel, `localDate`)
Schwere: mittel
ADR-Stelle: Schritt 1, Punkt 4 (`app/src/shared/noteKind.ts:136-142`, `app/src/shared/rag/vaultIndex.ts:232-257`, `app/src/main/rag/vaultStore.ts:71`)
Status: [OFFEN]
1. **Fehlende 999 ms an der Obergrenze:** Schritt 1 definiert das Wochenende als „Sonntag 23:59:59 Ortszeit“. `stats.mtimeMs` (`vaultStore.ts:71`) hat Millisekunden-Genauigkeit und `matchesFilters` (`vaultIndex.ts:256`) prüft `file.dateValue > filters.dateTo`. `23:59:59.000` schneidet die letzten 999 ms ab; korrekt ist `23:59:59.999` (bzw. `new Date(y, m, d + 1).getTime() - 1`).
2. **Sommerzeitwechsel:** Eine Berechnung über feste Millisekunden (`± 86_400_000`) verschiebt Grenzen an 23-/25-Stunden-Tagen um eine Stunde. Alle Tages- und Wochenberechnungen müssen über lokale Kalender-Arithmetik (`new Date(y, m, d + delta, ...)`) laufen.
3. **Ungeklärte Jahreszuordnung bei ISO-Wochen und nackten Monaten:** `KW 1` kann im Dezember beginnen, `KW 53` bis in den Januar reichen. Wie „KW 53“ am 02.01. oder „Dezember“ im Januar (bzw. „Mai“ im Dezember) ohne Jahreszahl aufgelöst werden, lässt der Plan offen — ebenso die Erwartung bei „heute“ kurz nach Mitternacht (00:05 Uhr).
4. **Zeitzonenwechsel verschiebt `localDate`-Untergrenze:** `noteKind.ts:138` speichert reine Tagesdaten als `00:00:00.000` in der Ortszeit zum **Indexzeitpunkt**. Ändert sich danach die Geräte-Zeitzone nach Westen (Reise/OS-Umstellung), liegt das neue `from = 00:00` später in UTC als das indexierte `dateValue` desselben Kalendertags — Notizen vom ersten Tag des Zeitraums fallen aus dem Filter.

Vorschlag: Obergrenzen durchgehend auf `23:59:59.999` per Kalender-Arithmetik setzen, Jahres- und ISO-Wochen-Regeln für jahreslose Angaben explizit festlegen (oder jahreslose `KW`/Monatsnamen gar nicht erst filtern, siehe F04) und den Zeitzonen-Effekt auf `localDate`-Werte dokumentieren bzw. in Tests abdecken.

### F09 — Cloud-Freigabe `petrol-vault` nennt Notizdaten und heutiges Datum nicht in der Datenliste
Schwere: mittel
ADR-Stelle: Schritt 4, Punkt 7 (`app/src/renderer/utils/translations.ts:113,3686`, `app/src/renderer/utils/i18n/petrolChat.ts:132,571`)
Status: [OFFEN]
Beide Freigabetexte für den Cloud-Weg (`settings.cloud.petrolVaultConfirm` in `translations.ts:113,3686` und `petrolChat.vaultConsentAsk` in `app/src/renderer/utils/i18n/petrolChat.ts:132,571`) zählen die ausgehenden Daten explizit auf: Frage, bis zu 8 Auszüge, je Auszug Dateiname und Überschrift sowie ggf. frühere Fragen. Schritt 4 übermittelt auf dem Cloud-Weg zusätzlich pro Quelle das Notiz- bzw. Änderungsdatum, das lokale Tagesdatum und den erkannten Zeitraum, ohne diese Texte anzupassen. Zudem nennt der Plan (Zeile 177) nur `translations.ts`, obwohl der Chat-Freigabetext in `app/src/renderer/utils/i18n/petrolChat.ts` liegt.

Vorschlag: Beide Stellen (`translations.ts:113,3686` und `i18n/petrolChat.ts:132,571`) in DE und EN um das Datum je Auszug (und das heutige Datum bzw. den erkannten Zeitraum) ergänzen.

### F10 — Falsche Annahme zu Brain-Tageszusammenfassungen in „Bewusst nicht Teil dieses Plans“
Schwere: mittel
ADR-Stelle: „Bewusst nicht Teil dieses Plans“ (Plan Zeile 97–101; `app/src/main/brain/dailyConsolidation.ts:268`, `app/src/shared/rag/indexPolicy.ts:14,34-40`, `app/src/main/rag/vaultIndexer.ts:488`, `app/src/main/rag/vaultRetrieve.ts:302`)
Status: [OFFEN]
Der Plan behauptet: „Das wissen nur die Brain-Tageszusammenfassungen (falls erzeugt, dann über Schritt 2 auffindbar)“. Tatsächlich tragen Brain-Tageszusammenfassungen `type: brain-day` im Frontmatter (`app/src/main/brain/dailyConsolidation.ts:268`) und werden von `isDerivedAiNote` (`app/src/shared/rag/indexPolicy.ts:34-40`) **hart ausgeschlossen** — sowohl beim Indexieren (`vaultIndexer.ts:488`) als auch bei der Abfrageprüfung (`vaultRetrieve.ts:302`). Über Schritt 2 sind sie prinzipiell nicht auffindbar. Umgekehrt erwähnt der Plan das bereits vorhandene lokale Änderungsprotokoll `dayLog` (`app/src/main/dayLog.ts`, genutzt von `day_overview` in `app/src/main/noteAgent/dayOverview.ts`) gar nicht.

Vorschlag: Die Aussage im Plan korrigieren (Brain-Tagesnotizen sind absichtlich aus dem Vault-Index ausgeschlossen) und für einen späteren Ausbau von „Was habe ich geändert?“ auf `dayLog` / `day_overview` statt auf Brain-Notizen im Vault-Index verweisen.

### F11 — `vault:eval` hat im `--answer`-Pfad einen `dateValue`-Bug; Messplan prüft zentrale Risiken nicht mit
Schwere: mittel
ADR-Stelle: Schritt 6, Punkt 8 (`app/scripts/vault-eval.ts:61,147,154,171,233,291-295`, `app/src/shared/rag/vaultIndex.ts:60-70`)
Status: [OFFEN]
1. **Bestehender Bug in `vault-eval.ts:291-295`:** Für `--answer` rekonstruiert das Skript `VaultHit`-Objekte aus `container.meta.chunks[row]` (`VaultChunkMeta`) und liest dabei `c.sourceHash`, `c.kind` und `c.dateValue` (mit `as VaultHit`-Cast). `VaultChunkMeta` (`vaultIndex.ts:60-70`) hat diese Felder nicht — sie stehen in `container.meta.files[c.fileRel]`. Damit ist `dateValue` im `--answer`-Pfad immer `null`, sodass Schritt 4 (Quellenkopf-Daten) im Eval gar nicht beim Modell ankäme.
2. **Retrieval- und Reproduzierbarkeitslücke im Harness:** `vault-eval.ts:233` bettet `c.question` einmal roh vor `runConfig` ein, und die Zeilen 147, 154 (`candidateRank`) sowie 171 (`verifyHits`) übergeben `undefined` als Filter. Zudem liest `verifyHits` die **aktuelle Platten-`mtime`**; nutzt Schritt 3 `mtime`, kippen eingefrorene `"now"`-Fälle bei späteren Dateiänderungen im Vault.
3. **Zu dünne Gegenproben (25 Fälle):**
   - Ohne ausdrückliche Positivfälle mit verifizierten Zielnotizen **im** Zeitraum (inklusive allgemeiner Fragen wie „Was war diese Woche?“) beweist eine Abnahme alter Mai-Treffer nur, dass der Filter blockiert — nicht, dass er Dezember-Notizen findet (vgl. F03).
   - 5 Fallen sind zu wenig, um unzitierte Titel, Themendatum ≠ Notizdatum („Fortbildung Mai“ aus Januar, „Bescheid 14.03.2024“) und englische Fallen (`may`, `march`, `today`) abzudecken.
   - Das Tuning-Tor („42 Fragen ohne Rangänderung“) prüft nur Retrieval, nicht `--answer` (ob „Heute ist …“ + Kopfdaten dort `cited-low`/`uncited` erhöhen). Folgefragen (`vaultTurn.ts`) werden von `vault:eval` gar nicht erfasst.

Vorschlag: In `vault-eval.ts` die echten `VaultHit`-Objekte aus `verifyHits` durchreichen (statt fehlerhaft aus `VaultChunkMeta` zu bauen) und Einbettung/Filter sauber pro Konfiguration ausführen. Das Prüfset gezielt erweitern um (a) Positivfälle mit echten Zielnotizen im Zeitraum inkl. breiter Zeitfragen, (b) mindestens 10–15 realistische Fehltrigger-Fallen (DE + EN, unzitiert, Themendatum ≠ Notizdatum) und (c) eine `--answer`-Prüfung auf einem Teil des 42-Fragen-Sets sowie dedizierte Tests für `vaultTurn.ts`-Folgefragen.

### F12 — DE/EN-Parität im Prompt/Format und kleine Ungenauigkeiten in Kontext/Anker
Schwere: niedrig
ADR-Stelle: Schritt 1, Schritt 4, Ursache, Kontext/Anker (`app/src/main/rag/vaultPrompt.ts:64-78`, `app/src/main/rag/ipc.ts:158`, `app/src/shared/noteKind.ts:149`, `app/src/main/noteAgent/ipc.ts:664`)
Status: [OFFEN]
- Schritt 4 und die Label-Beispiele formulieren nur die deutschen Texte („Heute ist Freitag, 04.12.2026 (KW 49)“, „30.11.–06.12.2026“); `buildVaultPrompt` (`vaultPrompt.ts:64-78`) hat aber einen eigenen englischen Zweig, und `resolveTimeScope` nimmt `language: 'de' | 'en'` entgegen — englische Prompt-Regeln und Datums-/Spannenformate fehlen im Plan.
- Kleine Zeilen-/Fakten-Abweichungen in der Ankertabelle: `getVaultRagManager().query(…, undefined, …)` im Notiz-Chat steht in `app/src/main/rag/ipc.ts:158` (nicht 157), `noteDateFromFileName` beginnt in `app/src/shared/noteKind.ts:149` (nicht 148). Neben den beiden Chat-Aufrufern ruft auch das Agenten-Werkzeug `vault_search` in `app/src/main/noteAgent/ipc.ts:664` `mgr.query` mit `filters = undefined` auf (bewusst abgrenzen, ob das unverändert bleibt).

Vorschlag: Englische Prompt- und Label-Formate in Schritt 1 und 4 mitdefinieren und die Zeilenanker sowie die Abgrenzung zu `vault_search` im Plan kurz nachziehen.

### F13 — `INDEX_POLICY_VERSION` 3 aktualisiert bei Neuaufbau keine Metadaten unveränderter Dateien; Altindex läuft im Kern inkonsistent
Schwere: kritisch
ADR-Stelle: Plan Rev. 2 Abschnitt E, Antwort auf F05 (`app/src/main/rag/vaultIndexer.ts:415-416,489-494,502,575-577`, `app/src/main/rag/vaultRagManager.ts:301,673-698`, `app/src/main/rag/vaultRetrieve.ts:394-405`)
Status: [OFFEN]
Stufe 0 verlässt sich darauf, dass ein Neuaufbau nach Erhöhung von `INDEX_POLICY_VERSION` auf 3 alle korrigierten Notizdaten (`JJJJ-Www`, UTC-Frontmatter, `created:` vor `date:`) in den Index schreibt und Vektoren unveränderter Dateien wiederverwendet. Am echten Code passiert das Gegenteil:

1. **Neuaufbau schreibt alte v2-Metadaten unverändert in den v3-Index:** Bei `policyChanged = true` (`vaultIndexer.ts:415-416`) setzt der Indexer `rescanAll = true`, liest jede Datei (`:482`) und prüft `isDerivedAiNote` (`:488`). Direkt danach greift jedoch Zeile `489-494`: `if (prevMeta && prevMeta.sourceHash === file.sourceHash && existingRows.has(f.rel))` setzt `decisions.set(f.rel, { kind: 'existing' })` und springt per `continue` an `resolveNoteDate` (`:502`) vorbei! Beim Zusammensetzen kopiert Zeile `576` (`metaFiles[f.rel] = existing.meta.files[f.rel]`) den alten v2-Metadatensatz — samt falschem `dateValue` und `dateSource: 'mtime'` für `_STATUS-2026-W22` — unverändert in den neuen Index mit `policyVersion: 3`. Der Zeitfilter schaltet sich danach auf veralteten v2-Daten scharf, während `verifyHits` auf der Platte v3-Daten berechnet.
2. **Vor dem Neuaufbau (v2-Altindex) laufen Kern und Abfrage auseinander:** Abschnitt E verlangt „Ohne Neuaufbau bleibt der Zeitfilter aus“. `VaultRagManager.query` (`vaultRagManager.ts:686-698`) prüft `policyVersion` bisher gar nicht (nur `getStatus` in Zeile `301` setzt `policyOutdated`) und lädt den Container erst innerhalb von `query()`. Schaltet `query()` bei `policyVersion < 3` still den Filter ab, ohne den Kern zu informieren, hat `prepareVaultQuestion` / `answerFromVault` zuvor schon den Suchtext gekürzt, `needsTopic` ausgelöst, „Die Frage meint …“ in den Prompt geschrieben und den Zeitraum-Chip über ungefilterte Treffer gesetzt.

Vorschlag: In `vaultIndexer.ts:489-494` bei `policyChanged` nur die Vektorzeilen (`existingRows`) wiederverwenden, `VaultFileMeta` (`resolveNoteDate`, `getNoteKindStrict`) aber aus `file.canonical` neu berechnen und speichern. Zudem die Policy-Version vor `prepareVaultQuestion` (oder über ein Rückgabefeld wie `timeFilterApplied`) prüfen, damit auf einem v2-Altindex weder gekürzt noch gechipped noch im Prompt ein aktiver Zeitraum behauptet wird.

### F14 — Ausschluss von `origin: 'app'` im Tagesprotokoll blendet echte Nutzer-Aktionen aus
Schwere: hoch
ADR-Stelle: Plan Rev. 2 Abschnitt B, Prüfauftrag Punkt 2 (`app/src/main/index.ts:2416,2423,2521,2553,4936,5120,9210,11369,11420,11532,11747`, `app/src/main/email/ipc.ts:2028,2292`, `app/src/main/workflows/ipc.ts:382,394,426`, `app/src/main/noteAgent/ipc.ts:1023`, `app/src/renderer/components/Editor/MarkdownEditor.tsx:1625,2012,2954,2964`, `app/src/renderer/components/Canvas/GraphCanvas.tsx:2857`)
Status: [OFFEN]
Abschnitt B schließt `origin: 'app'` als „automatische Schreibvorgänge“ aus. Im echten Code ist `'app'` jedoch der Standard-Rückfall von `writeMarkdownLocked` (`index.ts:2416,2423`) und kennzeichnet zahlreiche bewusste Nutzer-Aktionen:
- E-Mail als Notiz ablegen (`app/src/main/email/ipc.ts:2292`: `writeFileSafe` ohne `origin` → `'app'`),
- Lesemodus-Annotationen anhängen und löschen (`app/src/main/index.ts:2521,2553` → `'app'`),
- Office-Importe `.docx`/`.pptx` (`app/src/main/index.ts:11369,11420` → `'app'`),
- Projektstatus markieren / Status setzen (`app/src/main/index.ts:4936,5120` → `'app'`),
- Schnellerfassung (`app/src/main/index.ts:11532,11747` → `'app'`),
- Workflow-Notizen (`app/src/main/workflows/ipc.ts:382,394,426` → `'app'`).

Gerade Annotationen an Altnotizen, Office-Importe ohne Datum im Namen und heute abgelegte ältere E-Mails haben kein Notizdatum im aktuellen Zeitraum und fallen durch den Ausschluss von `'app'` komplett weg. Tatsächliche Massen-/Hintergrund-Schreiber unter `'app'` sind nur `stripWikilinks` (`index.ts:9210`) und `email-relevance-config-save` (`email/ipc.ts:2028`).

Gegenprüfung der übrigen Ursprünge: Bloßes Öffnen im Lesen-Modus erzeugt keinen Eintrag mit `origin: 'renderer'` (`MarkdownEditor.tsx:1625,2954,2964` und `main/dayLog.ts:209` sperren unveränderte Saves); allerdings schreiben automatische Nebeneffekte wie Block-ID-Nachtrag in einer Zielnotiz (`MarkdownEditor.tsx:2012`) oder Link-Bereinigung aus dem Canvas (`GraphCanvas.tsx:2857`) ebenfalls mit `origin: 'renderer'`. `origin: 'agent'` entsteht nur bei ausdrücklicher Nutzer-Übernahme in `note-agent-accept-result` (`app/src/main/noteAgent/ipc.ts:1023`) und ist als Nutzerarbeit vertretbar.

Vorschlag: Vor dem Filtern nach `origin` die echten Nutzer-Schreibstellen (`email-create-note`, `append-annotation`/`delete-annotation`, `office-import-*`, `transport-save-*`, `project-status-mark`/`-set-status`) auf einen Nutzer-`origin` umstellen, sodass `'app'` sauber auf automatische/Massen-Schreibvorgänge beschränkt bleibt.

### F15 — Pfad-, `vaultPath`-Hash-, Intervall- und `state`-Brüche zwischen Tagesprotokoll und Vault-Index
Schwere: hoch
ADR-Stelle: Plan Rev. 2 Abschnitt B, Prüfauftrag Punkt 1 (`app/src/main/dayLog.ts:27-30,255-258,268,287,293-294`, `app/src/shared/dayLog.ts:200-212,237`, `app/src/main/index.ts:1302-1305,1322,1420,1436-1440,2328-2331,6487`, `app/src/main/rag/ipc.ts:118,141`, `app/src/main/rag/vaultIndexer.ts:148`, `app/src/shared/rag/vaultIndex.ts:177-184,238-259`)
Status: [OFFEN]
Beim Abgleich zwischen `readDayLog` und `VaultIndexContainer.meta.files` klaffen vier konkrete Lücken:

1. **`vaultPath`-Hash-Drift im Notiz-Chat:** `logFile(vaultPath)` (`main/dayLog.ts:27-30`) hasht den übergebenen String roh ohne `realpath`. `noteWriteForDayLog` (`index.ts:2328-2331`) nutzt `findApprovedRootForPath(safe)` nach `assertSafePath` (`realpath`, `index.ts:1420`), und der Petrol-Chat kanonisiert über `petrolChatVault` (`fs.realpath`, `index.ts:6487`). Im Notiz-Chat (`rag/ipc.ts:118,141`) kommt `vaultPath` dagegen ungekanonisiert aus dem Renderer (`assertApprovedVault` prüft nur `path.resolve`, `index.ts:1322`). Bei einem Symlink-Vault oder abschließendem `/` liest `readDayLog(vaultPath)` eine andere Hash-Datei und meldet `state: 'missing'`.
2. **Unicode-Normalform (NFC/NFD) und Variation-Selektoren:** `scanVaultFiles` (`vaultIndexer.ts:148`) übernimmt `entry.name` direkt aus `fs.readdir` (unter macOS häufig NFD), während `noteWriteForDayLog` (`index.ts:2330`) bei Neuanlagen Renderer-Namen (NFC) erhält. `matchesFilters` (`vaultIndex.ts:241`) nutzt für Ordner bereits `foldPathForMatch` (`vaultIndex.ts:177-184`, NFC ohne `U+FE0E`/`U+FE0F`). Ein rohes `ReadonlySet<string>` für `touched` (und ebenso das exakte `===` / `.startsWith` in `remapDayLogPaths`, `shared/dayLog.ts:205-206`) verfehlt Pfade mit Umlauten oder Emojis still.
3. **Verlorene `note-moved`-Pfade nach Ordnerverschiebung:** `remapDayLogPaths` (`shared/dayLog.ts:203`) überspringt `note-moved` bewusst. Wird eine Notiz nur umbenannt/verschoben (`X/A.md` → `X/B.md`) und danach ihr Ordner `X` → `Y` verschoben (`main/dayLog.ts:256` schreibt bei `isDirectory: true` kein `note-moved`), zeigt das Ereignis weiter auf `X/B.md` statt `Y/B.md`. (Für Stufe 2 zudem: gelöschte Notizen werden im `dayLog` nicht entfernt und müssen gegen den Bestand geprüft werden.)
4. **Halboffenes `readDayLog` vs. inklusives `to`, fehlendes `missing`/`broken` und fehlender Zeitpunkt in `touched`:** `readDayLog` (`main/dayLog.ts:293-294`) filtert `e.at < range.to` und `g.from < range.to`; mit inklusivem `to` aus Abschnitt A (`23:59:59.999` bzw. `now`) fallen Treffer genau auf `to` heraus (`to + 1` nötig). Abschnitt B behandelt ferner nur `from < since` und `gaps`, nicht aber `state === 'missing'` und `state === 'broken'` (`main/dayLog.ts:268,287`), bei denen `since` `null` und `gaps` leer sind — dort bliebe der Abdeckungshinweis aus. Schließlich genügt `touched?: ReadonlySet<string>` nicht für „am 02.12. … bearbeitet“ und das Kopfdatum; gebraucht wird eine `Map<string, number>` (Pfad → letzter Zeitpunkt im Zeitraum) plus Vorrangregel, falls `note-date` und `edited` beide passen.

Vorschlag: `vaultPath` vor `readDayLog` in beiden Chats über `fs.realpath` kanonisieren, `touched` als `Map<string, number>` mit `foldPathForMatch`-Schlüsseln führen, `readDayLog(vaultReal, { from, to: to + 1 })` aufrufen, `state === 'missing' | 'broken'` als eigenen Abdeckungshinweis ausweisen und die Vorrangregel zwischen `note-date` und `edited` festlegen.

### F16 — Abschnitt D kappt Themenwechsel bei Folgefragen und prüft `at` nicht gegen alle Vorfragen
Schwere: hoch
ADR-Stelle: Plan Rev. 2 Abschnitt D, Prüfauftrag Punkt 4, Antwort auf F01 (`app/src/main/petrolChats/vaultTurn.ts:194-206`, `app/src/shared/vaultFollowUp.ts:19-23,48-59`, `app/src/shared/petrolChat.ts:131`, `app/src/shared/petrolChatStored.ts:279`)
Status: [OFFEN]
1. **Erzwungener Filter für `typed` bricht Themenwechsel:** Die Probe in `vaultTurn.ts:194-197` existiert ausdrücklich für den gemessenen Fall, dass das Umschreiben bei einer Frage zu einem **neuen Thema** das alte Thema (und künftig dessen Zeitbezug) fälschlich hineinzieht. Stellt der Nutzer nach einer KW-49-Frage eine zeitlose Frage zu einem neuen Thema (Notiz von 2024) und die Umschreibung schleppt „diese Woche“ mit, zwingt Abschnitt D („Hat nur die umgeschriebene einen, gilt er für beide Suchläufe“) auch die getippte Frage `typed` in den KW-49-Filter. Beide Suchläufe filtern die 2024-Notiz aus und enden in „nichts gefunden“, obwohl `typed` ungefiltert sofort getroffen hätte.
2. **Bis zu drei Vorfragen im Verlauf:** `PetrolChatMessage.at` (`petrolChat.ts:131`, `petrolChatStored.ts:279`) steht verlässlich an jeder gespeicherten Nachricht, fehlt aber bislang im Typ `VaultFollowUpTurn` (`vaultFollowUp.ts:19-21`). Vor allem liefert `vaultFollowUpHistory` (`vaultFollowUp.ts:23,58`) bis zu **drei** frühere Fragen (`VAULT_FOLLOWUP_TURNS = 3`). Stammt Frage 1 von gestern (mit „heute“) und Frage 2 von heute (ohne Zeitwort), greift eine Prüfung nur auf „die Vorfrage“ zu kurz — die Umschreibung kann „heute“ aus Frage 1 übernehmen.
3. **`needsTopic` bei `typed` vs. `rewritten` ungeklärt:** Bei einer echten Folgefrage wie „Und gestern?“ liefert `prepareVaultQuestion` für `typed` `needsTopic: true`, für `rewritten` („Welche Fortbildungen gab es gestern?“) dagegen `needsTopic: false`. Abschnitt D klärt nicht, dass `typed.needsTopic` den Lauf nicht vor der Probe abbrechen darf.

Vorschlag: `VaultFollowUpTurn` um `at: number` erweitern und einen geerbten Zeitraum nur zulassen, wenn alle zeittragenden Fragen in `history` vom selben Kalendertag stammen (oder Fragen früherer Kalendertage nicht in den Umschreib-Verlauf aufnehmen). Hat nur `rewritten` einen Zeitraum, den Filter nicht auf `typed` übertragen, wenn `rewritten` unter dem Floor bleibt (Themenwechsel-Schutz); bei `typed.needsTopic && !rewritten.needsTopic` direkt `rewritten` verwenden.

### F17 — `needsTopic` (Abschnitt C) greift bei themenlosen Meta-Fragen wie „Welche Notizen habe ich diese Woche geändert?“ nicht
Schwere: hoch
ADR-Stelle: Plan Rev. 2 Abschnitt C und G, Antwort auf F03 (`app/src/shared/rag/lexical.ts:15-21,72-87`, `app/src/main/rag/vaultRetrieve.ts:82,151`)
Status: [OFFEN]
Abschnitt C setzt `needsTopic`, wenn nach Streichen der Zeitwendung weniger als zwei Wörter aus `lexicalQueryTokens` bleiben. In `STOPWORDS` (`app/src/shared/rag/lexical.ts:15-21`) und `REQUEST_WORDS` (`:72-79`) stehen aber keine Meta- oder Aktivitätswörter wie `notizen`, `notiz`, `geändert`, `bearbeitet`, `erstellt`, `geschrieben`, `angelegt`, `gemacht`, `passiert`, `neu` oder `während`.

Damit liefern genau die themenlosen Überblicksfragen, für die `needsTopic` gedacht ist — etwa „Welche Notizen habe ich diese Woche geändert?“ (`['notizen', 'geändert']`) oder „Was habe ich gestern neu bearbeitet?“ (`['neu', 'bearbeitet']`) — zwei oder mehr Tokens und umgehen `needsTopic`. Die Suche bettet „Welche Notizen habe ich geändert?“ ein, scheitert am 0,50-Floor (`vaultRetrieve.ts:82,151`) und meldet fälschlich „nichts gefunden“. Zudem ist in Abschnitt G nicht festgelegt, ob bei `reason: 'needs-topic'` der Knopf „Ohne Zeitraum suchen“ ausgeblendet bleibt — ein Klick darauf würde „Was war diese Woche?“ ungefiltert suchen und den ursprünglichen Mai-Fehler zurückbringen.

Vorschlag: Für die `needsTopic`-Zählung eine enge Liste themenfreier Meta-/Aktivitätswörter (DE + EN: `notiz(en)`, `datei(en)`, `geändert`, `bearbeitet`, `erstellt`, `geschrieben`, `gemacht`, `passiert`, `notes`, `changed`, `edited`, `created`, `done`, `happened`) herausrechnen und bei `reason: 'needs-topic'` keinen „Ohne Zeitraum suchen“-Knopf anzeigen.

### F18 — Abschnitt A: Deckelung auf `now` schließt heutige Nachmittagsnotizen aus; „bis heute“ und Randfälle ungeklärt
Schwere: mittel
ADR-Stelle: Plan Rev. 2 Abschnitt A, Prüfauftrag Punkt 3 (`app/src/shared/noteKind.ts:136-167`, `app/src/shared/rag/vaultIndex.ts:251-257`)
Status: [OFFEN]
1. **Deckelung auf `now` statt Tagesende heute:** Um 09:00 Uhr morgens schließt `to = now` jede Notiz mit heutigem Nachmittags-Zeitstempel aus (z. B. Besprechungsnotiz `date: 2026-12-04 14:00` oder Zettel-ID `202612040905` von einem zweiten Gerät mit leicht vorgehender Uhr). Um morgige oder Samstags-Termine aus „diese Woche“ fernzuhalten, genügt die Deckelung auf **Tagesende heute (`23:59:59.999` von `now`)**.
2. **Fehltrigger trotz enger Liste:** „bis heute“ / „until today“ / „up to today“ („Welche Fortbildungen habe ich bis heute besucht?“) meint den gesamten Bestand bis heute, nicht nur den heutigen Tag — ein Match auf „heute“ schneidet den gesamten Altbestand ab. Ebenso bleiben „ab heute“, „Stand heute“ / „wie funktioniert X heute?“ und unzitierte Titel („Heute im Fokus“, „Was ist diese Woche in Amerika los“) ungeschützt, weil die Ausnahme in Abschnitt A nur direkt nach „Abschnitt“/„Überschrift“/„Titel“ greift.
3. **Unspezifizierte Randfälle:** Offen bleiben die Bedeutung von „seit Montag“ an einem Montag (heute vs. Montag vor 7 Tagen), ob „in den letzten 7 Tagen“ heute mitzählt (`today - 6` vs. `today - 7`, Obergrenze/Untergrenze für `N`), und ob Präpositionen wie „in dieser Woche“ / „während dieser Woche“ mit in `matched` fallen (sonst bleibt z. B. „während“ als Inhaltswort in `searchText`).

Vorschlag: Obergrenze auf `23:59:59.999` des heutigen Tages deckeln, Negativ-Präfixe vor „heute“/„today“/„gestern“ (`bis `, `ab `, `stand `, `until `, `up to `, `as of `) ausschließen, „seit <heutiger Wochentag>“ sowie `1 ≤ N ≤ 365` (inklusiv heute) festlegen und Präpositionen in `matched` einschließen.

### F19 — Abschnitt F: Datums-Allowlist in `citations.ts` und unentschärfte `[n | …]`-Attrappen in `sanitizeHeaderPart`
Schwere: mittel
ADR-Stelle: Plan Rev. 2 Abschnitt F, Prüfauftrag Punkt 6 (`app/src/shared/rag/citations.ts:106-115,514-527,553-559`, `app/src/main/rag/vaultPrompt.ts:25-29,57,74`)
Status: [OFFEN]
1. **Lücken der Datums-Allowlist in `analyzeCitations`:**
   - `contentWords` (`citations.ts:106-115`) zerlegt ausgeschriebene Daten („am 2. Dezember 2026“) in Einzel-Tokens (`2`, `dezember`, `2026`), während der Quellenkopf `02.12.2026` trägt. Eine exakte Token-Allowlist verfehlt natürliche Prosa-Daten; eine Allowlist auf Einzelzahlen (`02`, `12`, `2026`, `04`) schwächt dagegen die Deckungsprüfung für beliebige Zahlen (Preise, Mengen, falsche Jahre) in allen Sätzen.
   - Werden alle Kopfdaten pauschal statt **pro Quellennummer `[n]`** zugelassen, kann das Modell das Datum von `[3]` in einem mit `[1]` belegten Satz nennen, ohne dass die Prüfung anschlägt.
   - Bleibt nach Abzug der Metadaten-Tokens kein Inhaltswort übrig (`words.size === 0`, `citations.ts:515-516`), stuft `analyzeCitations` den Satz als `cited-unchecked` ein — und `supportingSources` (`citations.ts:556`) wertet ihn als tragenden Beleg, obwohl nichts gegen den Auszugstext geprüft wurde.
2. **Unentschärfte Kopf-Attrappen:** `sanitizeHeaderPart` (`vaultPrompt.ts:27`) ersetzt nur `\[(\d{1,3})\]`. Mit dem neuen Format `[3 | 02.12.2026]` läuft ein fremder Mail-Betreff oder Dateiname wie `[2 | 04.12.2026]` unentschärft durch `sanitizeHeaderPart` und ahmt den App-Teil des Quellenkopfs nach.

(Die geforderte Zeichengleichheit von `buildVaultPrompt` ohne Zeitraum ist an `vaultPrompt.ts:31-79` dagegen sauber erreichbar.)

Vorschlag: Zugelassene Datums-Tokens strikt **pro Quelle** und nur als vollständige Datumsformen (`02.12.2026`, `2.12.2026`, `2026-12-02`, keine losen Einzelzahlen) behandeln, Sätze ohne verbleibende Inhaltswörter nach Metadaten-Abzug nicht ungeprüft in `supportingSources` heben und in `vaultPrompt.ts:27` zusätzlich `\[(\d{1,3})\s*\|[^\]]*\]` entschärfen.

### F20 — Kleine Lücken in Abschnitt E (`JJJJ-Www` ohne W53-Prüfung, `created:` vor `date:`) und Abschnitt I (`touched` ohne Zeitstempel)
Schwere: niedrig
ADR-Stelle: Plan Rev. 2 Abschnitt E und I, Prüfauftrag Punkt 5 und 7 (`app/src/shared/noteKind.ts:136-142,177-183`, `app/src/main/projectStatus/crystallizer.ts:778-790`)
Status: [OFFEN]
1. **ISO-Wochen-Validierung (`noteDateFromFileName`):** Das Muster `(\d{4})-W(\d{2})` muss `01 ≤ ww ≤ isoWeeksInYear(yyyy)` prüfen (sonst rollt z. B. `2025-W53` still in `2026-W01`, analog zu `2026-02-31` in `noteKind.ts:139-140`). Da `_STATUS-2026-W49.md` Montag `00:00` bekommt und `crystallizer.ts` am `dayLog` vorbeischreibt (obwohl `crystallizer.ts:785` `ki-datum` im Frontmatter setzt), treffen Wochenberichte ab Dienstag nur Wochen-, nicht Tagesfragen — als bewusste Grenze festhalten.
2. **`created:` vor `date:` im Bestand:** Bei aus Vorlagen kopierten Notizen oder importierten E-Mails können beide Schlüssel mit verschiedenen Daten stehen; vor dem Umschalten in Stufe 0 per Stichprobe am echten Vault prüfen, wie viele Notizen betroffen sind. (Außerhalb von `vaultIndexer.ts:502` und `vaultRetrieve.ts:284` gibt es im Code aktuell keine produktiven Aufrufer von `noteDateFromFileName`/`noteDateFromFrontmatter`.)
3. **`touched` ohne Zeitstempel in `vault-eval.ts`:** Abschnitt I sieht `"touched": [Pfade]` ohne Zeitstempel vor, während Abschnitt B/F für `scopeReason: 'edited'` einen Bearbeitungszeitpunkt im Kopf `[3 | TT.MM.JJJJ]` und in der Quellenliste verlangen — für `--answer` fehlt dann das Datum (bzw. es muss ein Format `{ path, at }` oder ein Fallback auf `now` festgelegt werden).

Vorschlag: ISO-Wochen-Obergrenze je Jahr prüfen, Dual-Key-Notizen vor Stufe 0 kurz auszählen und für `touched` im Eval-Format optional `{ path, at }` oder den Fallback auf `now` definieren.

### F21 — Kaltstart-Build und Watcher laden nach Policy-Wechsel den v2-Altindex nicht und betten alles neu ein
Schwere: hoch
ADR-Stelle: Stufe 0, Punkt 1 (`app/src/main/rag/vaultRagManager.ts:158-176,373,528-539`, `app/src/main/rag/vaultIndexer.ts:402,411,419-424`)
Status: [OFFEN]
`VaultRagManager.startBuildLocked` reicht an `VaultIndexJob` nur `existing = this.loaded?.container ?? null` weiter (`vaultRagManager.ts:373`). Im Job lädt `vaultIndexer.ts:423` als Rückfall ausschließlich `loadVaultIndexFile(indexFile)` — also den **neuen** Dateinamen für `policyVersion: 3` (`vaultIndexer.ts:402,411`), den es vor der Migration noch nicht gibt.

Nach einem App-Start ist `this.loaded` zunächst `null`, weil `setVault` (`vaultRagManager.ts:158-176`) den Container nicht lädt. Bearbeitet der Nutzer nach dem Update auf Stufe 0 eine einzelne Notiz, bevor er die Einstellungen öffnet oder eine Abfrage ausführt, sieht `flushQueue` (`vaultRagManager.ts:528-539`) die v2-`.ragbin`-Datei (`hasIndex === true`) und startet `startBuild(vaultPath, 'incremental', changed)` mit `existing: null`. Da `vaultIndexer.ts:423` keinen vorhandenen v2-Container aus `ragDir` sucht, verwirft der Job sämtliche bestehenden Vektoren und bettet den gesamten Vault still von Grund auf neu ein. Dasselbe gilt für einen direkten `vault-rag-build`-Aufruf vor dem ersten `getStatus`/`query`.

(Geprüft ohne Befund: die aktualisierte `mtime`/`size` aus `fileMetaFor` stört weder `diffIndexAgainstVault` in `app/src/shared/rag/reconcile.ts:24-48` noch den Watcher in `vaultRagManager.ts:471-492`, da beide nur `sourceHash` bzw. Vorhandensein prüfen; v3-Staging-Segmente nutzen eine eigene `stagingDirFor`-Identität und tragen bereits v3-Metadaten.)

Vorschlag: In `startBuildLocked` (oder im Job bei `existing === null`) den jüngsten vorhandenen Container aus `listVaultIndexFiles(ragDir)` laden, sobald `embeddingsCompatible` zutrifft — dann übernimmt auch ein Kaltstart-Build oder Watcher-Lauf die v2-Vektoren zuverlässig.

### F22 — `vault-eval.ts` (`--answer`) stürzt bei relokalisierten Chunks ab und verwirft echte `VaultHit`-Daten
Schwere: hoch
ADR-Stelle: Stufe 0 (`app/scripts/vault-eval.ts:171-180,291-298`, `app/src/main/rag/vaultRetrieve.ts:318,356-366`; vgl. Plan Rev. 2 Abschnitt I Zeile 510)
Status: [OFFEN]
Anders als in Abschnitt I geplant („echte `VaultHit`-Objekte aus `verifyHits` durchreichen statt aus `VaultChunkMeta` nachzubauen“), rekonstruiert `vault-eval.ts:291-298` die Treffer im `--answer`-Pfad weiterhin per `container.meta.chunks.findIndex((c) => c.fileRel === h.fileRel && c.startLine === h.startLine)`.

Wurde eine Datei auf der Platte geändert, sodass `verifyHits` (`vaultRetrieve.ts:356-366`) den Chunk an eine neue `startLine` relokalisiert hat, steht in `r.hits` (`vault-eval.ts:177`) die **neue** `startLine`. Die Suche in `container.meta.chunks` (alte `startLine`) liefert `-1`, `c` ist `undefined`, und Zeile `296` (`container.meta.files[c.fileRel]`) stürzt mit `TypeError` ab. Auch ohne Relokalisierung nimmt Zeile `296` `fm.dateValue` aus dem Index statt das frische `dateValue` aus `verifyHits` (`vaultRetrieve.ts:318`), und bei zwei Abschnitten auf derselben `startLine` trifft `findIndex` den falschen Chunk.

Vorschlag: Die von `verifyHits` (`vault-eval.ts:171`) gelieferten `VaultHit`-Objekte direkt für `--answer` aufbewahren und ohne Nachbau an `buildVaultPrompt` geben.

### F23 — `noteDateFromFileName` trifft Buchstaben-Suffixe; `noteDateFromFrontmatter` liest `z`, `±HH` und `JJJJ-MM-TTZ` still als Ortszeit
Schwere: mittel
ADR-Stelle: Stufe 0, Punkt 2 (`app/src/shared/noteKind.ts:189,206-222`)
Status: [OFFEN]
1. **Fehlende rechte Buchstabengrenze bei `JJJJ-Www`:** `noteKind.ts:189` prüft nur `(?:^|[ _-])(\d{4})-W(\d{2})(?!\d)`. Ein nachfolgender Buchstabe — z. B. Produkt-, Bauteil- oder Revisionskennungen wie `Teil-2026-W01A.md` oder `2026-W22b.md` — wird nicht abgelehnt und fälschlich als ISO-Woche geparst.
2. **Stiller Rückfall auf Ortszeit bei unerkanntem Zeitzonen-Suffix:** In `noteKind.ts:206` ist die Zeitzonengruppe `(Z|[+-]\d{2}:?\d{2})?` optional, großgeschrieben und nicht verankert. Dadurch werden gültige oder grenzwertige Formen wie `2026-12-03T23:30:00z` (kleines `z`), `2026-12-03T23:30:00+01` (ISO-8601-Kurzoffset ohne Minuten) und `2026-12-03Z` (Datum mit `Z` ohne Uhrzeit) nicht als UTC/Offset gelesen und nicht verworfen, sondern mit `line[6] === undefined` **still als Ortszeit** interpretiert. Außerdem lässt Zeile `219` (`oh > 14 || om > 59`) unmögliche Versätze wie `+14:59` durch (`oh === 14 && om > 0`), und die Sekundengruppe `:\d{2}` prüft nicht `<= 59`.

(Geprüft ohne Befund: `isoWeekMonday` in `noteKind.ts:148-156` rechnet an Jahresgrenzen, bei `2025-W53` und über Sommerzeitwechsel hinweg korrekt; `2026-12-03T24:00:00Z` wird über `h > 23` in `localDate` sauber abgelehnt.)

Vorschlag: In `noteKind.ts:189` rechts gegen Buchstaben und Ziffern abgrenzen (`(?![\p{L}\d])` mit `/u`). In `noteKind.ts:206-222` `z`/`Z` und `±HH` unterstützen, die Zeile sauber verankern (damit ein unerkanntes Suffix nicht still zu Ortszeit wird) und `oh === 14 && om > 0` ablehnen.

### F24 — Policy-Hinweis fehlt unter Chat-Antworten (Rev. 3 Punkt 6); Einstellungs-Text nennt noch Policy 2
Schwere: mittel
ADR-Stelle: Stufe 0, Punkt 1 und 3; Plan Rev. 3 Punkt 6 (`app/src/renderer/components/Settings/VaultIndexSection.tsx:167-171`, `app/src/renderer/utils/i18n/settingsPages.ts:339,746`, `app/src/renderer/components/Agent/PetrolVaultAnswer.tsx:91`, `app/src/main/rag/vaultRagManager.ts:301`)
Status: [OFFEN]
1. **Veralteter Warnungstext in den Einstellungen:** `VaultIndexSection.tsx:167-171` bietet bei `policyOutdated: true` (`vaultRagManager.ts:301`) zwar den „Neu aufbauen“-Knopf an, aber `settings.vaultIndex.policyOutdated` (`app/src/renderer/utils/i18n/settingsPages.ts:339,746`) nennt ausschließlich die alte Begründung von Policy 2 („gespeicherte Chat-Antworten, Gehirn-Tagesnotizen und die Agent-Skills“). Wer nach Policy 2 bereits neu aufgebaut hat, sieht nach Stufe 0 eine sachlich veraltete Begründung.
2. **Rev. 3 Punkt 6 baut auf einem nicht vorhandenen Chat-Hinweis auf:** Rev. 3 Punkt 6 (Zeile 713) geht davon aus, dass bei veraltetem Index unter der Chat-Antwort „der vorhandene Hinweis ‚Index neu aufbauen‘“ steht. Im Code existiert `policyOutdated` jedoch ausschließlich in `VaultIndexSection.tsx:167`; unter Chat-Antworten gibt es bisher nur `excludeMismatch` (`PetrolVaultAnswer.tsx:91`), weder Petrol-Chat noch Notiz-Chat reichen `policyOutdated` durch.

(Geprüft ohne Befund: außerhalb von `vaultIndexer.ts`, `vaultRetrieve.ts` und `vaultIndex.ts` konsumiert derzeit kein produktiver Code `dateValue`/`dateSource`.)

Vorschlag: `settings.vaultIndex.policyOutdated` (`i18n/settingsPages.ts:339,746`) auf die geänderten Indexregeln inkl. Notizdaten aktualisieren und für Stufe 1 das Durchreichen von `policyOutdated` bis in `VaultRagAnswerDone` / `VaultChatResult` / `StoredVaultResult` explizit einplanen.

### F25 — Widerspruch in Plan Rev. 3 Punkt 7: Prompt-Regel verweist auf ein Quellendatum, das der Kopf nicht mehr trägt
Schwere: mittel
ADR-Stelle: Plan Rev. 3 Punkt 7 (Plan Zeile 714-717; vgl. Rev. 2 Abschnitt F Zeile 476 und Abschnitt H Zeile 502-505)
Status: [OFFEN]
Rev. 3 Punkt 7 streicht das Datum aus `sourceHeader`, behält im Prompt bei erkanntem Zeitraum aber ausdrücklich „die Regel zu Zeitwörtern in Quellen“ bei (Rev. 2 Zeile 476: „Zeitwörter in einer Quelle beziehen sich auf das Datum dieser Quelle“). Ohne Datum im Quellenkopf kennt das Modell das Datum vieler Quellen gar nicht (etwa Notizen ohne Datum im Namen, die über das Tagesprotokoll passen, oder spätere Abschnitte ohne Frontmatter). Eine Regel, die auf ein fehlendes Quellendatum verweist, läuft ins Leere oder verleitet das Modell zum Raten. Entsprechend steht in Rev. 2 Abschnitt H (Zeile 503) für die Cloud-Freigabe weiterhin „Datum je Auszug“, obwohl es mit Rev. 3 Punkt 7 nicht mehr gesendet wird.

Vorschlag: Die Prompt-Regel in Rev. 3 Punkt 7 so fassen, dass sie kein Kopfdatum voraussetzt (z. B. Zeitwörter wie „diese Woche“ oder „morgen“ in Quellen nicht auf heute beziehen, sofern die Quelle kein Datum nennt), und Abschnitt H auf heutiges Datum und erkannten Zeitraum ohne „Datum je Auszug“ bereinigen.

### F26 — Testlücken in `vaultIndexer.test.ts` und `noteKind.test.ts`: Kategorie-Auffrischung und `mode: 'full'` ungeprüft
Schwere: niedrig
ADR-Stelle: Stufe 0, Punkt 4 (`app/src/main/rag/vaultIndexer.test.ts:215-246`, `app/src/shared/noteKind.test.ts:67-71,85-97`, `app/src/main/rag/ipc.ts:71`)
Status: [OFFEN]
1. Der Test `vaultIndexer.test.ts:215-246` behauptet im Titel „bekommt aber Datum **und Kategorie** neu“, verwendet aber eine Datei ohne Kategorie (`oldMeta.kind: null` in Zeile `226`, bleibt `null`) und hat keine einzige Assertion auf `kind`.
2. Der Test läuft nur mit `job({ mode: 'incremental', existing: oldContainer })`, prüft aber weder `mode: 'full'` (den produktiven Pfad des „Neu aufbauen“-Knopfs in `VaultIndexSection.tsx:99` → `ipc.ts:71`) noch `VaultRagManager.startBuild` / `flushQueue` ohne vorab geladenes `this.loaded` (wodurch F21 unentdeckt blieb).
3. In `noteKind.test.ts:87-88` unterscheiden die beiden `Z`-Fälle unter `TZ=UTC` (z. B. CI) nicht zwischen Ortszeit und UTC (`local === Date.UTC`); die Offset-Fälle (`:89-91`) tun es, testen aber weder kleines `z`, `±HH`, `JJJJ-MM-TTZ`, `24:00` noch `+14:30`, und `:67-71` prüft keine Buchstaben-Suffixe wie `2026-W22A`.

Vorschlag: In `vaultIndexer.test.ts` eine Datei mit geänderter Kategorie (`oldMeta.kind: null` → `problem`) sowie einen `VaultRagManager`-Kaltstart-Test (v2 auf Platte, `this.loaded === null`) ergänzen; in `noteKind.test.ts` die fehlenden Randfälle abdecken.

### F27 — `seit gestern`, `seit letzter Woche`, `vor dieser Woche` und `nach gestern` (DE/EN) berechnen einen falschen oder invertierten Zeitraum
Schwere: hoch
ADR-Stelle: Stufe 1, Prüfpunkt 1 (`app/src/shared/rag/timeScope.ts:69-89,193-205`)
Status: [OFFEN]
`NEGATIVE_BEFORE` (`timeScope.ts:89`) sperrt nur `bis`, `ab`, `until`, `up to` und `as of` — nicht aber `seit`, `since`, `vor`, `before`, `nach` und `after`. Während `seit <Wochentag>` eigene Muster besitzt (`:76,85`), greifen bei allen anderen Zeitwendungen die Einzel-Muster (`:69-75,78-84`) und schneiden die Präposition davor still ab. Das führt bei alltäglichen Fragen zu falschen oder genau umgekehrten Filtern (Beispiele für `now = 2026-12-05`, Samstag):

1. `"Welche Mails kamen seit gestern?"` / `"What changed since yesterday?"`: matcht nur `"gestern"` (`:70`) bzw. `"yesterday"` (`:79`) → Zeitraum `04.12.2026` (`00:00–23:59:59.999`). Alle Notizen von **heute (`05.12.2026`)** werden ausgeschlossen, und `"seit"`/`"since"` bleibt im Suchtext.
2. `"Welche Fortbildungen gab es seit letzter Woche?"` / `"What happened since last week?"`: matcht `"letzter Woche"` (`:73`) bzw. `"last week"` (`:82`) → Zeitraum `23.11.–29.11.2026`. Die gesamte laufende Woche (`30.11.–05.12.2026`) fällt weg.
3. `"Welche Fortbildungen hatte ich vor dieser Woche?"` / `"Which notes existed before this week?"`: matcht `"dieser Woche"` (`:72`) bzw. `"this week"` (`:81`) → filtert auf **nur diese Woche (`30.11.–05.12.2026`)**, also das exakte Gegenteil der Frage. Ebenso filtert `"Was passierte nach gestern?"` auf gestern statt ab heute.

Vorschlag: Entweder `seit gestern` / `seit vorgestern` / `seit letzter Woche` (und englische Pendants `since …`) explizit als offene Rückblicke bis Tagesende heute abbilden, oder `seit|since` (soweit nicht durch `seit <Wochentag>` gematcht) sowie in jedem Fall `vor|before|nach|after` in `NEGATIVE_BEFORE` (`timeScope.ts:89`) sperren, damit keine Frage mit einem falschen oder invertierten Filter läuft.

### F28 — `QUOTED` verpasst einfache Anführungszeichen (`'...'`, `‘...’`, `‚...’`), und `found.length !== 1` verwirft gültige Zeitfragen mit zitiertem Abschnittstitel
Schwere: mittel
ADR-Stelle: Stufe 1, Prüfpunkt 1 (`app/src/shared/rag/timeScope.ts:97,118-124,194-202`)
Status: [OFFEN]
Zwei konkrete Lücken in `resolveTimeScope` (`timeScope.ts:193-206`):

1. **Unvollständiges `QUOTED`-Muster (`:97`):** `const QUOTED = /[„“"«‚]([^„“”"«»‚‘]*)[“”"»‘]/gu` erkennt weder einfache ASCII-Anführungszeichen (`'...'`), noch englisches öffnendes `‘` (`U+2018`), noch typografisch schließendes `’` (`U+2019` — Standard-Schlusszeichen nach deutschem `‚` und englischem `‘`).
   - Konkrete Eingaben: `"Was bedeutet 'diese Woche' im Statusbericht W22?"`, `"What does 'this week' mean in report W22?"` oder `"Was bedeutet ‚diese Woche’ im Statusbericht W22?"`. `inQuotes` (`:118-124`) liefert `false`, der Zeitfilter `30.11.–05.12.2026` greift hart und blendet den Statusbericht W22 aus.
2. **Mehrdeutigkeits-Abbruch vor dem Aussortieren von Titeln/Zitaten (`:196`):** `if (found.length !== 1) return null` läuft, bevor `inQuotes`, `TITLE_BEFORE` und `TITLE_AFTER` (`:198-202`) Nicht-Zeitangaben aussortieren.
   - Konkrete Eingaben: `"Was habe ich diese Woche im Abschnitt „Diese Woche“ geändert?"` oder `"Was stand gestern unter Heute im Fokus?"`. `findAll` findet zwei Treffer, davon ist der zweite ein zitierter bzw. eingeleiteter Abschnittstitel; wegen `:196` liefert `resolveTimeScope` sofort `null` und schaltet den gültigen Zeitraum ab.

Vorschlag: `QUOTED` auf paarige Anführungszeichen inkl. `'...'`, `‘...’` und `‚...’` ausweiten (mit Wortgrenze bei `'`, damit englische Apostrophe wie `today's` nicht als Zitat zählen) und in `resolveTimeScope` erst nach dem Herausfiltern von `inQuotes` / `TITLE_BEFORE` / `TITLE_AFTER` prüfen, ob genau ein gültiger Zeittreffer übrig bleibt.

### F29 — `TOPIC_FREE` verpasst englische Grundformen (`change`, `edit`, `work`, `write`, `create`) und deutsche Kurzverben (`gab`, `lag`): reine Zeitfragen umgehen `needs-topic`
Schwere: mittel
ADR-Stelle: Stufe 1, Prüfpunkt 1 & Abweichung 2 (`app/src/shared/rag/timeScope.ts:213-219,235-245`, `app/src/shared/rag/lexical.ts:15-26,72-87`)
Status: [OFFEN]
`topicWordCount` (`timeScope.ts:235-237`) zählt `lexicalQueryTokens(text)` ohne `TOPIC_FREE`. `lexicalTokens` (`lexical.ts:25`) behält alle Wörter ab drei Zeichen, die weder in `STOPWORDS` (`:15-21`) noch in `REQUEST_WORDS` (`:72-79`) stehen. In `TOPIC_FREE` (`timeScope.ts:213-219`) fehlen aber häufige Verben genau für themenlose Rückblicksfragen:

1. **Englisch (`did I <Grundform>`):** `TOPIC_FREE` listet nur Partizipien (`changed`, `edited`, `created`, `written`, `worked`, `done`, `happened`), keine einzige Grundform.
   - Konkrete Eingaben: `"What did I change this week?"` → nach `stripTimePhrase` bleibt `"What did I change?"` → `lexicalQueryTokens` liefert `['did', 'change']` → nach `TOPIC_FREE` bleibt `['change']` → `topicWordCount = 1` → `needsTopic = false`. Derselbe Fehllauf bei `"What did I edit yesterday?"`, `"What did I work on this week?"`, `"What did I write yesterday?"` und `"What did I create today?"`.
2. **Deutsch (3-Zeichen-Füllverben):** `gab` und `lag` fehlen sowohl in `STOPWORDS` (`lexical.ts:15-21`, dort steht nur `gibt`) als auch in `TOPIC_FREE`.
   - Konkrete Eingaben: `"Was gab es diese Woche?"` → Rest `"Was gab es?"` → `['gab']` → `topicWordCount = 1` → `needsTopic = false`. Ebenso `"Was lag gestern an?"` (`['lag']`).

Folge: Statt der ehrlichen `needs-topic`-Meldung ohne Suche bettet die App inhaltsleere Reste wie `"Was gab es?"` oder `"What did I change?"` ein, scheitert am 0,50-Floor (oder zieht beliebige Zufalls-Chunks) und meldet fälschlich „nichts gefunden“ samt Knopf „Ohne Zeitraum suchen“.

Vorschlag: In `TOPIC_FREE` (`timeScope.ts:213-219`) die englischen Grundformen (`change`, `edit`, `work`, `write`, `create`, `happen`, `make`, `update`, `modify`) sowie deutsche Präteritum-/Füllformen (`gab`, `lag`, `geschehen`, `erledigt`) ergänzen und mit Tests in `timeScope.test.ts` absichern.

### F30 — Folgefragen in `vaultTurn.ts`: (a) themenlose Umschreibung überschreibt Frage mit Thema und kippt in `needs-topic`, (b) reine Zeit-Folgefrage ruft vor `needs-topic` das Modell auf
Schwere: mittel
ADR-Stelle: Stufe 1, Prüfpunkt 2 (`app/src/main/petrolChats/vaultTurn.ts:184-209,235-259,281-283`, `app/src/shared/vaultFollowUp.ts:93-106`, `app/src/renderer/components/Agent/PetrolChat.tsx:958,966-975`, `app/src/renderer/utils/i18n/petrolChat.ts:143,595`)
Status: [OFFEN]
Im Zusammenspiel zwischen Folgefragen-Umschreibung und Zeitbezug treten zwei konkrete Fehler auf:

1. **Verlorenes Thema in der Probe (`vaultTurn.ts:235-259`, `vaultFollowUp.ts:93-106`):**
   - Konkretes Beispiel (Folgefragen an, Vorfrage vorhanden): getippt `"Reisekosten diese Woche?"` (`typedNeedsTopic = false`, Themenwort `reisekosten`). `contentWords("Reisekosten diese Woche?")` (`vaultFollowUp.ts:93`) ist `['reisekosten', 'diese', 'woche']`. Liefert das Umschreib-Modell eine themenlose Fassung, die `"diese Woche"` behält (z. B. `"Welche Notizen habe ich diese Woche geändert?"` oder `"Was war diese Woche?"`), passiert sie `keepsTypedQuestion` (`vaultFollowUp.ts:100-106`), weil 2 von 3 Inhaltswörtern (`diese`, `woche` → `2 * 2 >= 3`) vorkommen.
   - Liefern im Zeitraum weder `typed` noch `changed` einen Treffer über dem Floor (`belowFloor: true`), gibt `preferTypedQuestion(typed, changed)` (`vaultTurn.ts:137-143`) wegen `!finds(typed)` `false` zurück und übernimmt `rewritten` (`question = rewritten`, `prepared = changed`).
   - Anschließend berechnet `vaultTurn.ts:258` `needsTopic: topicWordCount(finalSearchText) < 1` auf `rewritten` → `true`. `answerFromVault` beendet daraufhin mit `reason: 'needs-topic'`, obwohl der Nutzer ein Thema genannt hat und bereits zwei Suchen plus ein Umschreib-Aufruf liefen. Im UI (`PetrolChat.tsx:958,966-975`) erscheint „Für … brauche ich ein Thema … Es wurde kein Modell gefragt“, und beide Ausweg-Knöpfe („Ohne Zeitraum suchen“, „Ohne Notizen antworten“) verschwinden.
2. **Modellaufruf vor `needs-topic` widerspricht der Meldung „Es wurde kein Modell gefragt“ (`vaultTurn.ts:184-209,281-283`, `i18n/petrolChat.ts:143,595`):**
   - Konkretes Beispiel (Folgefragen an, Cloud-Route freigegeben, Vorfrage vorhanden): Nutzer tippt `"Was war diese Woche?"` (ohne Bezug auf die Vorfrage). `vaultTurn.ts:187` sendet Frage und Vorfragen zuerst an das Umschreib-Modell (bei Cloud-Route extern). Gibt das Modell die Frage unverändert zurück (Regel `vaultFollowUp.ts:75`: neues Thema → unverändert), bleibt `rewritten === undefined`, `:258` setzt `needsTopic = true`, und `PetrolChat.tsx:958` meldet `petrolChat.vaultNeedsTopic` („… Es wurde kein Modell gefragt.“) — sachlich unzutreffend nach erfolgtem Modellaufruf.

Vorschlag: Zu (1): Eine Umschreibung, die selbst `topicWordCount(searchTextFor(rewritten)) < 1` ergibt (oder wenn `typed` bereits ein Thema hat und `rewritten` es verliert), vor der Probe verwerfen (`rewritten = undefined`, `question = input.question`). Zu (2): Bei `needs-topic` nach versuchtem Umschreiben keinen Text „Es wurde kein Modell gefragt“ ausgeben (oder in `vaultTurn` festhalten, ob das Umschreib-Modell lief, und den Hinweis entsprechend anpassen).

### F31 — `NotesChat.tsx` verwirft `payload.timeScope` beim Ausgang `no-fresh-source`
Schwere: niedrig
ADR-Stelle: Stufe 1, Prüfpunkt 6 (`app/src/renderer/components/NotesChat/NotesChat.tsx:622-624`, vgl. `app/src/main/rag/ipc.ts:233-235`, `app/src/renderer/components/Agent/PetrolChat.tsx:879,981`)
Status: [OFFEN]
`app/src/main/rag/ipc.ts:234` sendet bei `no-fresh-source` ausdrücklich `...timeInfo` (inklusive `timeScope`), und der Petrol-Chat (`PetrolChat.tsx:879,981`) zeigt Zeitraum-Zeile und Tagesprotokoll-Hinweis auch bei `no-fresh-source` an. In `NotesChat.tsx:623` wird dagegen nur `payload.policyOutdated` nach `vaultTime` übernommen und `payload.timeScope` weggelassen:
`finish(t('notesChat.vaultNoFreshSource'), { model: payload.model, ...(payload.policyOutdated ? { vaultTime: { policyOutdated: true } } : {}) })`.

Konkretes Beispiel: Im Notiz-Chat (Modus „Vault“) stellt der Nutzer `"Was stand diese Woche zu Projekt X?"`, und die einzige passende Notiz dieser Woche wurde nach dem letzten Indexlauf geändert (stale). Die Meldung „Passende Notizen wurden seit dem Index geändert …“ erscheint ohne Zeitraum-Zeile und ohne Hinweis auf ein fehlendes oder erst später gestartetes Tagesprotokoll.

Vorschlag: In `NotesChat.tsx:623` analog zu Zeile `619` sowohl `payload.timeScope` als auch `payload.policyOutdated` in `vaultTime` übernehmen (`...(payload.timeScope || payload.policyOutdated ? { vaultTime: { timeScope: payload.timeScope, policyOutdated: payload.policyOutdated } } : {})`).

### F32 — F27-Lücke bei bestimmtem Artikel: `seit/vor/nach der letzten Woche` und `bis zur letzten Woche` umgehen `NEGATIVE_BEFORE`
Schwere: mittel
ADR-Stelle: Runde 4, Korrektur zu F27 (`app/src/shared/rag/timeScope.ts:73,92,216-217`)
Status: [OFFEN]
`PATTERNS[4]` (`timeScope.ts:73`) bindet `der ` nur zusammen mit `in|während` (`(?:(?:in|während)\s+der\s+)?(?:letzte[nr]?|vorige[nr]?|vergangene[nr]?)\s+woche`), und `NEGATIVE_BEFORE` (`timeScope.ts:92`) erwartet unmittelbar nach der Präposition nur Leerraum (`(?:bis|ab|seit|vor|nach|…)\s+$`). Steht dazwischen der bestimmte Artikel (`der`, `zur`, `zu`), greift `NEGATIVE_BEFORE` nicht, und `resolveTimeScope` liefert weiter den falschen bzw. umgekehrten Zeitraum `last-week` (`23.11.–29.11.2026` bei `now = 2026-12-05`):

- `"Welche Fortbildungen gab es seit der letzten Woche?"`: `match = "letzten Woche"`, `before = "Welche Fortbildungen gab es seit der "` → `NEGATIVE_BEFORE` ist `false` → filtert auf `23.11.–29.11.2026` und schließt die gesamte laufende Woche aus.
- `"Welche Fortbildungen hatte ich vor der letzten Woche?"` / `"Was passierte nach der letzten Woche?"`: `before` endet auf `"vor der "` bzw. `"nach der "` → filtert auf genau die letzte Woche statt davor bzw. danach.
- `"Welche Fortbildungen habe ich bis zur letzten Woche besucht?"` / `"Was gilt ab der letzten Woche?"`: `before` endet auf `"bis zur "` bzw. `"ab der "` → filtert auf `23.11.–29.11.2026`.

Vorschlag: In `NEGATIVE_BEFORE` (`timeScope.ts:92`) einen optionalen deutschen Artikel/Anschluss zwischen Präposition und Zeitwendung zulassen (z. B. `(?:(?:der|dem|den|zur|zum|zu)\s+)?` nach den deutschen Präpositionen) und die Artikelformen in `timeScope.test.ts` ergänzen.

### F33 — Neue `QUOTED`-Regel verpasst einfach zitierte Titel mit Apostroph (`'today's plan'`, `‘the team’s plan today’`)
Schwere: niedrig
ADR-Stelle: Runde 4, Korrektur zu F28 (`app/src/shared/rag/timeScope.ts:104-105,127-135`)
Status: [OFFEN]
Die beiden neuen Muster für einfache Anführungszeichen (`timeScope.ts:104-105`) brechen, sobald der zitierte Titel selbst einen Apostroph enthält:

1. **Gerades `'` (`:105`: `/(?<![\p{L}\d])'[^']*'(?![\p{L}\d])/gu`):** Bei `"What does 'today's plan' mean in report W22?"` stoppt `[^']*` am Apostroph von `today's`; dort scheitert `(?![\p{L}\d])` am folgenden `s`, und `[^']*` kann den Apostroph nicht überqueren. Das Muster findet gar keinen Treffer → `inQuotes` liefert `false` → `today` löst den Tagesfilter `05.12.2026` aus und blendet W22 aus.
2. **Typografisches `’` (`:104`: `/[‚‘][^‚‘’]*[‘’]/gu`):** Bei `"What does ‘the team’s plan today’ mean in report W22?"` schließt `[‘’]` vorzeitig am Apostroph `’` von `team’s` (`‘the team’`). Das folgende `today` liegt außerhalb des Treffers → `inQuotes` liefert `false` → harter Tagesfilter blendet W22 aus.

Vorschlag: Innerhalb von `QUOTED[1]` und `QUOTED[2]` wortinterne Apostrophe zulassen (z. B. `(?:[^']|(?<=[\p{L}\d])'(?=[\p{L}\d]))*` bzw. analog für `’` in `QUOTED[1]`, und beim schließenden `’` ebenfalls `(?![\p{L}\d])` verlangen).

### F34 — Nachprüfung ohne Befund
Schwere: niedrig
ADR-Stelle: Runde 5 (`app/src/shared/rag/timeScope.ts:94,104-109`, `app/src/shared/rag/timeScope.test.ts:131-140`, `app/src/main/rag/vaultPrompt.ts:55-60`, `app/src/main/rag/vaultPrompt.test.ts:79-93`)
Status: [OFFEN]
Alle drei geprüften Punkte der Runde 5 sind sauber umgesetzt, ohne neue Fehler oder falsche Ablehnungen echter Zeitfragen (`timeScope.test.ts` und `vaultPrompt.test.ts`: 86/86 Tests grün):

1. **F32 (`timeScope.ts:94`):** `NEGATIVE_BEFORE` lässt optional `(?:(?:der|dem|den|zur|zum|zu|the)\s+)?` zwischen Präposition und Zeitwendung zu. `"Welche Fortbildungen gab es seit der letzten Woche?"`, `"vor der letzten Woche"`, `"nach der letzten Woche"`, `"bis zur letzten Woche"`, `"ab der letzten Woche"`, `"bis zu dieser Woche"` und `"since the last week"` liefern `null`. Echte Zeitfragen wie `"Welche Fortbildungen gab es in der letzten Woche?"`, `"Was habe ich vor dem Termin diese Woche notiert?"`, `"Was habe ich nach der Sitzung heute notiert?"` oder `"Welche Mails kamen seit Montag?"` bleiben unberührt, weil vor der Zeitwendung kein `NEGATIVE_BEFORE`-Präfix steht bzw. `in der` / `seit <Wochentag>` im eigenen Muster (`:73,76`) gebunden wird.
2. **F33 (`timeScope.ts:107-108`):** Beide Muster für einfache Anführungszeichen erlauben wortinterne Apostrophe (`(?<=[\p{L}\d])'(?=[\p{L}\d])` bzw. `’`) und prüfen am Abschluss `(?![\p{L}\d])`. `"What does 'today's plan' mean in report W22?"` und `"What does ‘the team’s plan today’ mean in report W22?"` werden als Zitat erkannt (`null`). Echte Zeitfragen mit Possessiv-Apostroph (`"What did I note in project's file yesterday?"`, `"project’s file yesterday"`) sowie mit zwei getrennten Zitaten um eine Zeitangabe (`"What did I note in 'Alpha' yesterday about 'Beta'?"`, `"‚Alpha‘ gestern zu ‚Beta‘"`) werden weiter korrekt mit Zeitraum erkannt; beide Alternativen in der Wiederholung sind disjunkt (kein Backtracking-Risiko).
3. **`vaultPrompt.ts:55-60`:** Ohne `time` bleiben `timeDe`/`timeEn` leer und der Prompt für DE und EN zeichengleich zum Stand vor dem Zeitbezug (SHA-256-Prüfsummentest `vaultPrompt.test.ts:79-83`). Mit `time` steht die neue Zeile in DE (`:56`) und EN (`:59`) inhaltlich deckungsgleich vor dem `UNTRUSTED`-Block und lässt Quellenköpfe unverändert.

### F35 — Lernkarten (`petrol-conv-flashcards`) schicken lokale Zeitraum-Zusammenfassungen samt Mail-Inhalten in die Cloud
Schwere: hoch
ADR-Stelle: Stufe 2, Prüfpunkt 1 (`app/src/main/petrolChats/vaultTurn.ts:280-296,338`, `app/src/main/petrolChats/conversation.ts:584,720-729`, `app/src/main/index.ts:9886-9916`, `app/src/renderer/components/Agent/PetrolChat.tsx:724,777-798`)
Status: [OFFEN]
Bei einer Zeitraumfrage ohne Thema liest `runVaultTurn` (`vaultTurn.ts:282-296`) auf dem lokalen Weg die Anfänge aller Notizen der Übersicht — ausdrücklich auch Mail-Notizen aus vom Vault-Index ausgeschlossenen Ordnern — und speichert die erzeugte Zusammenfassung als `origin: 'vault'` mit `vault.overviewRead` (`vaultTurn.ts:338`, `conversation.ts:584`). Der Abfluss über Lernkarten hebt die Grenze „Mail-Inhalte nie in die Cloud“ jedoch auf:

- `answerForCards` (`conversation.ts:720-729`) gibt nur `{ question, answer, noteContent: carriesNoteContent(a) }` zurück und unterscheidet nicht zwischen einer regulären Index-Antwort und einer lokal erzwungenen Zeitraum-Zusammenfassung (`a.vault?.overviewRead`).
- `petrol-conv-flashcards` (`index.ts:9891-9916`) prüft bei `src.noteContent && cloud` lediglich `isPetrolVaultCloudAllowed(cloud, ...)`. Hat der Nutzer die Cloud-Freigabe `petrol-vault` für indexierte Notizen erteilt (bei denen Mail-Ordner ausgeschlossen sind) und wechselt später im Gespräch auf dieses Cloud-Modell, sendet `generateFlashcards` (`:9916`) den kompletten Antworttext der lokalen Zeitraum-Zusammenfassung — einschließlich zusammengefasster Mail-Inhalte — an den Cloud-Anbieter.
- In der Oberfläche (`PetrolChat.tsx:724, 777-798`) reicht es dafür aus, dass irgendeine andere Nachricht im selben Gespräch `learningChat` auslöst (`msg.learning` oder `looksLikeLearning`): dann erscheint der Knopf „Lernkarten“ auch unter der lokalen Zeitraum-Zusammenfassung (`!msg.restored`) und schickt sie über `activeCloudRoute` (`:793`) an den Main. Auf IPC-Ebene (`petrol-conv-flashcards`) gibt es weder eine `learningChat`- noch eine `restored`-Sperre.

Konkretes Beispiel: Im Gespräch wird zuerst eine Lernfrage gestellt (oder ein Web-Wechsel mit `learning: true`), dann auf lokalem Ollama `"Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung"` (fasst 16 Mail-Notizen zusammen), danach Modellauswahl auf OpenRouter mit aktivem `petrol-vault` und Klick auf „Lernkarten“ unter der Zusammenfassung → der Text der Mail-Zusammenfassung wird an OpenRouter gesendet.

Vorschlag: `answerForCards` (`conversation.ts:720-729`) um ein Flag `localOnly: Boolean(a.vault?.overviewRead)` erweitern; in `petrol-conv-flashcards` (`index.ts:9897-9908`) bei `src.localOnly && cloud` hart ablehnen (unabhängig von `petrol-vault`, eigene Fehlermeldung wie `vaultSummaryLocalOnly`), und in `PetrolChat.tsx:777` den Lernkarten-Knopf unter Zeitraum-Zusammenfassungen bei aktivem Cloud-Weg (oder generell bei `msg.vault?.overviewRead`) sperren.

### F36 — Folgefragen-Umschreibung läuft vor `questionTime`: Cloud-Versand trotz „nichts gesendet / kein Modell gefragt“ und stilles Umbiegen von Überblicksfragen
Schwere: hoch
ADR-Stelle: Stufe 2, Prüfpunkt 1 (`app/src/main/petrolChats/vaultTurn.ts:193-205,213,243-250,273,320`, `app/src/renderer/components/Agent/PetrolChat.tsx:960-961`, `app/src/renderer/utils/i18n/petrolChat.ts:143-148,607-612`)
Status: [OFFEN]
In `runVaultTurn` läuft Schritt 3 (Umschreiben einer Folgefrage per `deps.stream(route, buildVaultFollowUpMessages(...))`, `vaultTurn.ts:193-205`) **vor** `deps.questionTime` (`:213`). Bei eingeschaltetem `petrolVaultFollowUp` und mindestens einer früheren beantworteten Notiz-Frage im Gespräch (`input.history.length > 0`) entstehen zwei Fehler:

1. **Cloud-Modellaufruf + unwahre Meldung „es wurde kein Modell gefragt“ (Regression zu F30):** Auf dem Cloud-Weg wird bei `"Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung"` in Zeile `196` zuerst ein Cloud-Aufruf mit der Frage und bis zu drei früheren Vault-Fragen gesendet (Notizinhalte gehen dabei nicht mit, wohl aber die Fragen an den Cloud-Anbieter — die Kernaussage „auf dem Cloud-Weg wird nichts gesendet“ hält also nicht). Gibt das Modell die Frage unverändert zurück (`parsed === null`), liefert Zeile `320` `kind: 'not-found', reason: 'needs-topic', overview, summaryLocalOnly: true`. `PetrolChat.tsx:961` rendert darauf `petrolChat.vaultOverviewLead` (`i18n/petrolChat.ts:144, 608`: „Die Liste stammt von der App, es wurde kein Modell gefragt.“) bzw. bei leerer Übersicht `vaultOverviewEmpty` (`:148, 612`: „Es wurde kein Modell gefragt.“) — obwohl unmittelbar davor ein Modell (auf dem Cloud-Weg sogar extern) aufgerufen wurde. Exakt diese Fehlaussage wurde in F30 für `vaultNeedsTopic` (`:143, 607`) bereits entfernt und ist in den beiden neuen Texten zurückgekehrt.
2. **Überblicksfrage wird still zu einer thematischen Suche umgebogen:** Hängt das Umschreib-Modell einer allgemeinen Überblicksfrage („Was ist gestern alles vorgefallen?“) das Thema der Vorfrage an („Was ist gestern alles zu Projekt Alpha vorgefallen?“), ist `typedNeedsTopic` zwar `true` (`:243`), `:246` behält `rewritten` (da `topicWordCount >= 1`), `:250` überspringt die Gegenprobe und `:273` setzt `answerTime.needsTopic = false`. Statt der Tagesübersicht bzw. lokalen Zusammenfassung (inkl. Mail-Notizen) läuft still eine thematische Index-Suche nur zu „Projekt Alpha“.

Konkretes Beispiel: Turn 1: `"Was steht zu Projekt Alpha?"` (beantwortet). Turn 2 auf Cloud-Modell mit aktivem `petrolVaultFollowUp`: `"Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung."` → Cloud-API wird in `vaultTurn.ts:196` aufgerufen; antwortet das Modell unverändert, zeigt die UI „es wurde kein Modell gefragt“, ergänzt es „Projekt Alpha“, entfällt die Übersicht komplett.

Vorschlag: `prepareVaultQuestion` / `deps.questionTime` vor dem Umschreiben ausführen und bei expliziten Überblicksfragen (oder allgemein auf dem Cloud-Weg, wenn `needsTopic` zutrifft und kein kurzer Rückbezug vorliegt) keinen Umschreib-Aufruf starten. In `vaultOverviewLead` und `vaultOverviewEmpty` (`i18n/petrolChat.ts:144, 148, 608, 612`) wie in `vaultNeedsTopic` keine pauschale Behauptung „es wurde kein Modell gefragt“ ausgeben, solange ein vorgelagerter Umschreib-Schritt möglich ist.

### F37 — Pfadprüfung für Tagesprotokoll-Pfade lässt versteckte Ordner (`.mindgraph`, `.git`, `.obsidian`), Nicht-Markdown-Dateien, interne Symlinks, abgeleitete KI-Notizen und unbegrenzte Dateigrößen durch
Schwere: hoch
ADR-Stelle: Stufe 2, Prüfpunkt 2 (`app/src/main/index.ts:6383-6389,6415-6417,2491-2495`, `app/src/main/rag/overviewHits.ts:69-95`, `app/src/main/rag/vaultStore.ts:68-72`, `app/src/main/dayLog.ts:52,104-106,208-210`, `app/src/shared/dayLog.ts:163-173`, `app/src/shared/rag/indexPolicy.ts:3-6,37-44`)
Status: [OFFEN]
Lexische Pfadausbrüche (`../`) und Symlinks **aus dem Vault heraus** fangen `validatePath` (`resolveInsideBase`, `safePath.ts:66-77`) und `assertSafePath` (`index.ts:1414-1438`) zuverlässig ab. Innerhalb der Vault-Wurzel bleiben jedoch vier Lücken offen:

1. **Versteckte Ordner, Nicht-Markdown-Dateien und interne Symlinks werden gelesen:** Weder `vaultTimeDeps.noteExists` (`index.ts:6383-6389`) noch `readOverviewHits` (`index.ts:6415-6417`) noch `isDayLogEvent` beim Laden (`shared/dayLog.ts:167`, aufgerufen in `dayLog.ts:52`) prüfen auf `.md`-Endung oder versteckte Pfadsegmente (`.`-Präfix). `dayLog.ts:104-106` schließt beim Schreiben nur case-sensitiv `.mindgraph/` aus — Dateien in `.obsidian/`, `.git/` oder `.hidden/` landen regulär im Tagesprotokoll (anders als im Index, wo `isIndexable` in `vaultIndex.ts:207-211` jede Nicht-`.md`-Datei und jedes `.`-Segment abweist). Zudem akzeptieren `validatePath` und `assertSafePath` jeden **Symlink innerhalb des Vaults**: Zeigt eine früher protokollierte Notiz (oder ein Protokolleintrag) per Symlink auf `.mindgraph/vault-settings.json`, `.mindgraph/rag/vault-….ragbin`, `.git/config` oder `.env`, liegt der aufgelöste Zielpfad weiter im Vault → `readOverviewHits` liest die interne Datei ein und gibt ihren Inhalt an das Modell weiter.
2. **Keine Größenbegrenzung vor vollständigem Einlesen:** `readCanonicalFile` (`vaultStore.ts:69`) liest jede Datei komplett per `fs.readFile(absPath, 'utf-8')` in den RAM, und `overviewHits.ts:69` startet bis zu 60 Lesevorgänge parallel per `Promise.all`. Bei sehr großen Dateien oder einem internen Symlink auf eine Binär-/`.ragbin`-Datei werden dutzende Megabyte komplett eingelesen, um danach 400–1500 Zeichen zu schneiden.
3. **Gespeicherte Chat-Antworten (`ki-typ: vault-chat-antwort`) wandern in Übersicht und Zusammenfassung (Selbstzitat):** `PetrolChat.tsx:629, 645` speichert Antworten mit `ki-typ: vault-chat-antwort` über `write-file-new` (`index.ts:2493` → `writeFileSafe` → `noteWriteForDayLog` → `recordNoteWrite`). `dayLog.ts:210` überspringt aber nur `isBrainDayNote`, nicht `isDerivedAiNote` (`indexPolicy.ts:37-44`), und `overviewHits.ts:71-75` prüft `isDerivedAiNote` ebenfalls nicht. Eine als Notiz gespeicherte Chat-Antwort erscheint daher in der Übersicht und wird bei der nächsten Zeitraum-Zusammenfassung wieder als Quelle an das Modell gegeben (entgegen `indexPolicy.ts:3-6`).

Konkretes Beispiel: (a) Eine Notiz in `.obsidian/daily.md` oder ein Symlink `Notiz.md -> .mindgraph/vault-settings.json` im Vault wird von `noteExists` als existent gemeldet und von `readOverviewHits` in den Prompt geladen. (b) Der Nutzer speichert eine lokale Tageszusammenfassung über „Als Notiz speichern“ und fragt später erneut „Was ist heute alles vorgefallen?“ → die eigene KI-Antwort wird als Quelle `[n]` zurückgespielt.

Vorschlag: Für `noteExists` und `readOverviewHits` eine gemeinsame Prüf-Hilfsfunktion nutzen, die **auf dem per `realpath` aufgelösten Pfad** relativ zum realen Vault-Root prüft: (a) Endung `.md` (case-insensitiv), (b) kein Segment beginnt mit `.` (deckt `.mindgraph`, `.git`, `.obsidian`, `.trash`, `.env` auch case-insensitiv und hinter Symlinks ab), (c) Dateigrößen-Deckel (oder nur Dateianfang lesen). In `readOverviewHits` (und idealerweise `dayLog.ts:210`) zusätzlich `isDerivedAiNote(file.canonical)` herausfiltern.

### F38 — `readOverviewHits` kennt `contextTokens` des lokalen Modells nicht: bei 8k-Modellen schneidet Ollama Regeln und `UNTRUSTED`-Schutz still vorne ab; Surrogatpaar-Schnitt in `overviewExcerptSpan`
Schwere: hoch
ADR-Stelle: Stufe 2, Prüfpunkt 5 (`app/src/main/rag/overviewHits.ts:20-23,36-48,67-68`, `app/src/main/rag/vaultPrompt.ts:60-85`, `app/src/main/index.ts:6436-6437`, `app/src/shared/webChat.ts:123-138`, `app/src/shared/rag/chunking.ts:99-102`)
Status: [OFFEN]
1. **Prompt sprengt 8k-Kontextfenster lokaler Modelle ohne Budgetanpassung:** `overviewHits.ts:20-23` packt fest bis zu `OVERVIEW_SUMMARY_BUDGET = 24_000` Zeichen reinen Auszugstext (bei 60 Notizen à 400 Zeichen). Dazu kommen bis zu 60 Quellenköpfe + Trenner (`vaultPrompt.ts:67`: `[n] <bis 120 Z.>\n` + `\n\n---\n\n` ≈ 3 000–7 800 Zeichen), System-Prompt + Zeitblock (`~1 500` Zeichen) und Frage (bis `2 000` Zeichen) → insgesamt rund **30 000–35 000 Zeichen (~10 000–12 000 Token)**. `runPetrolVault` (`index.ts:6437`) ruft `webChatNumCtx(totalChars, await ollamaContextLength(route.model))` auf, das bei einem lokalen Modell mit 8192 Token Kontextlänge hart auf `8192` deckelt (`webChat.ts:137`: `Math.min(want, contextTokens)`). Da `readOverviewHits` das Quellenbudget vorher nicht wie der Web-Chat (`webChatCharBudget`, `webChat.ts:123-126`) an `contextTokens` anpasst, schneidet Ollama den überlangen Prompt still **von vorne** ab — genau dort stehen in `vaultPrompt.ts:71-83` die Zitierregeln, der Zeitblock und der `SICHERHEIT` / `BEGIN_UNTRUSTED_CONTEXT`-Prompt-Injection-Rahmen (besonders kritisch, weil gerade hier fremde Mail-Notizen im Kontext stehen).
2. **Defektes UTF-16 durch Surrogatpaar-Schnitt:** `overviewExcerptSpan` (`overviewHits.ts:40-46`) schneidet bei `start + cap` ohne Surrogatpaar-Ausrichtung (anders als `alignEnd` in `shared/rag/chunking.ts:99-102`). Am echten Code nachgeprüft: bei `'a'.repeat(399) + '🔥' + 'b'.repeat(50)` und `cap = 400` liefert `overviewExcerptSpan` `{ start: 0, end: 400 }`; der Auszug endet mit einem einsamen High-Surrogate `0xD83D` (`slice.isWellFormed() === false`).

Vorschlag: Vor `readOverviewHits` die Kontextlänge des gewählten lokalen Modells (`ollamaContextLength(route.model)`) abfragen und ein effektives Zeichenbudget (abzüglich System-Prompt, Frage, Kopfzeilen-Overhead je Notiz und Antwortreserve) an `readOverviewHits` übergeben, sodass `maxNotes` und `cap` bei kleineren Modellen (z. B. 8k) sicher unter `contextTokens` bleiben. In `overviewExcerptSpan` den Schnittpunkt wie in `chunking.ts:99-102` an UTF-16-Surrogatpaaren ausrichten.

### F39 — `timeScope.ts`: `TOPIC_FREE` verschluckt echte Themenfragen (2-Zeichen-Kürzel, „Waren“, „Zusammenfassung“), englische Funktionswörter fehlen, und die neue `inQuotes`-Regel behandelt ganze Zitate/Titel als Zeitraum (ohne Ausweg-Knopf)
Schwere: mittel
ADR-Stelle: Stufe 2, Prüfpunkt 3 (`app/src/shared/rag/timeScope.ts:130-143,237-253,269-280`, `app/src/shared/rag/lexical.ts:15-26`, `app/src/renderer/components/Agent/PetrolChat.tsx:884,971`, `app/src/renderer/components/NotesChat/NotesChat.tsx:421`)
Status: [OFFEN]
Gegen den echten Code (`prepareVaultQuestion`, `now = 2026-12-10`) geprüft:

1. **Fragen MIT echtem Thema werden fälschlich als themenlos (`needsTopic: true`) behandelt:** Weil `lexicalTokens` (`lexical.ts:25`) alle Wörter unter 3 Zeichen verwirft und `TOPIC_FREE` (`timeScope.ts:237-251`) deutlich breiter geworden ist, kippen reale Fachfragen in die 60-Notizen-Übersicht bzw. -Zusammenfassung:
   - 2-Zeichen-Themen (`KI`, `IT`, `EU`, `HR`, `AI`, `VW`, `DB`) mit den neuen Wörtern:
     - `"Welche wichtigen Dokumente zu KI gab es gestern?"` → `needsTopic: true`
     - `"Welche wichtigen Unterlagen zu IT gibt es heute?"` → `needsTopic: true`
     - `"Alle wichtigen Dokumente zu EU von dieser Woche"` → `needsTopic: true`
     - `"What important AI documents were edited yesterday?"` / `"Which important HR documents changed this week?"` → `needsTopic: true`
   - Kleingeschriebene Homographen und Dokumentarten als Thema:
     - `"Welche Waren gab es gestern?"` (`Waren` → `waren` in `TOPIC_FREE:247`) → `needsTopic: true`
     - `"Welche Zusammenfassung habe ich diese Woche geschrieben?"` / `"Welche Übersicht war gestern?"` → `needsTopic: true`
   - **Verschärfung in der UI:** Bei `overviewRead` (`PetrolChat.tsx:884`) und `reason === 'needs-topic'` (`PetrolChat.tsx:971`, `NotesChat.tsx:421`) wird der Knopf „Ohne Zeitraum suchen“ ausgeblendet — bei einer Fehleinstufung gibt es keinen Ein-Klick-Ausweg zur normalen Suche.
   - **Gegenrichtung im Englischen:** `from` und `that` fehlen sowohl in `STOPWORDS` (`lexical.ts:20`) als auch in `TOPIC_FREE` (`timeScope.ts:241-250`). Deshalb liefern naheliegende englische Überblicksfragen wie `"Give me a summary of everything from yesterday"` und `"Summarize everything that happened this week"` weiter `needsTopic: false` (`searchText` behält `from` bzw. `that` als „Themenwort“) und scheitern an der 0,50-Schwelle.
2. **Ganze Zitate und gesuchte Titel werden durch `inQuotes` (`timeScope.ts:138`) fälschlich als Zeitraum erkannt:** Die Regel `if (m.index === lead && m[0].length === body.length) continue` hebelt den Zitatschutz für jeden vollständig in Anführungszeichen eingegebenen Suchtext aus:
   - `„Diese Woche“` → `scope: 07.12.–10.12.2026`, `needsTopic: true` (statt nach dem Abschnittstitel zu suchen, entsteht eine Wochenübersicht).
   - `"Yesterday"` → `scope: 9 Dec 2026`, `needsTopic: true`.
   - `„Was ist diese Woche in Amerika los?“` (das Fortbildungstitel-Beispiel aus dem eigenen Plan, Zeile 114) → `scope: 07.12.–10.12.2026`, harter Filter blendet die Monate alte Fortbildungsnotiz aus.
   - `"Gestern war alles gut"` → `scope: 09.12.2026` (Volltext-Zitat wird auf gestern gefiltert).
   - Umgekehrt greift die Ausnahme bei kopierten Fragen mit Satzzeichen außerhalb der Anführungszeichen (`"Was war gestern los"?`) nicht (`m[0].length === body.length - 1` → `null`).

Vorschlag: (a) Vor der Kleinschreibung in `topicWordCount` 2-Zeichen-Großbuchstaben-Kürzel (`/\b[A-ZÄÖÜ]{2}\b/`) als Themenwort zählen und großgeschriebenes `Waren` (nicht am Satzanfang) nicht als Hilfsverb `waren` aussortieren; im Englischen `from`, `that` in `TOPIC_FREE` ergänzen. (b) Die Ganzfrage-Ausnahme in `inQuotes` nicht auf nackte Phrasen/Titel ohne Frage- oder Aufforderungsstruktur anwenden (mindestens ein Frage-/Befehlswort oder Satzende, sodass `„Diese Woche“` und `"Yesterday"` Zitate bleiben).

### F40 — `overviewFor`: ungeprüfter Rest ab `OVERVIEW_EXISTS_LIMIT` (1000) verfälscht Liste und `total`, bis zu 2 000 synchrone `realpathSync`-Aufrufe blockieren den Main-Thread, und `foldPathForMatch` erzeugt Case-Duplikate
Schwere: mittel
ADR-Stelle: Stufe 2, Prüfpunkt 4 (`app/src/main/rag/vaultTimeFilter.ts:93,99-115`, `app/src/main/index.ts:6383-6389`, `app/src/main/safePath.ts:66-76`, `app/src/shared/rag/timeOverview.ts:53-81`, `app/src/shared/rag/vaultIndex.ts:182-184`)
Status: [OFFEN]
1. **Ungeprüfte gelöschte (und ungeprüfte) Pfade ab Index 1000:** In `vaultTimeFilter.ts:108-113` prüft `overviewFor` nur die ersten `OVERVIEW_EXISTS_LIMIT = 1000` Einträge mit `noteExists` und hängt den Rest ungeprüft wieder an (`notes = [...head.filter((_, i) => alive[i]), ...notes.slice(OVERVIEW_EXISTS_LIMIT)]`). Gelöschte Notizen ab Index 1000 blähen `overview.total` und `overview.cut` auf — und wurden in `head` viele Dateien gelöscht (z. B. nach einem Massenimport und anschließendem Aufräumen), rücken ungeprüfte Einträge aus `notes.slice(1000)` in die Top 200 der sichtbaren Liste (`groupOverview`) und sogar in die Top 60 für `readOverviewHits` auf.
2. **Main-Thread-Blockade durch bis zu 2 000 synchrone `realpathSync`-Aufrufe:** `head.map((n) => exists(vaultPath, n.path))` ruft `vaultTimeDeps.noteExists` (`index.ts:6385`) synchron für alle bis zu 1 000 Einträge auf, bevor der erste `await` greift. `validatePath` (`safePath.ts:66-76`) führt je Aufruf zweimal `canonicalizeAllowingMissingSync` (`fs.realpathSync`) aus — bis zu 2 000 synchrone Syscalls in einem einzigen Event-Loop-Tick ohne `setImmediate`-Yield (entgegen der eigenen <50-ms-Leitlinie in `vaultStore.ts:126-135` und `vaultIndexer.ts:165`).
3. **Duplikate auf case-insensitiven Dateisystemen (macOS/Windows):** `foldPathForMatch` (`vaultIndex.ts:182-184`) normalisiert Unicode (NFC) und entfernt Variantenselektoren, führt aber kein `.toLowerCase()` aus. Nach einer Groß-/Kleinschreibungs-Umbenennung (`Plan.md` → `plan.md`), solange der Index in `datedFiles` noch `Plan.md` hält, erzeugen `events` (`plan.md`) und `datedFiles` (`Plan.md`) zwei verschiedene Schlüssel in `collectOverviewNotes` (`timeOverview.ts:62, 76`). Auf APFS/NTFS bestätigt `noteExists` (`fs.stat`) beide Schreibweisen — dieselbe Datei erscheint doppelt in der Übersicht und wird zweimal in `readOverviewHits` gelesen.

Vorschlag: `noteExists` vollständig asynchron ausführen (Vault-Realpath einmal vorab per `fs.realpath`, Einträge paketweise mit Yield prüfen) und nicht ungeprüfte Reste aus `notes.slice(1000)` in die sichtbare Spitze aufrücken lassen. Für die Deduplizierung zwischen `events` und `datedFiles` auf case-insensitiven Plattformen case-insensitiv oder über den kanonischen Pfad zusammenführen.

### F41 — `VaultTimeOverviewList` ohne Vault-Bindung (Notiz-Chat öffnet falschen Vault), ohne Fehleranzeige und ohne Ordner-Tooltip; `openVaultNote` prüft Vault-Wechsel nach `await` nicht
Schwere: mittel
ADR-Stelle: Stufe 2, Prüfpunkt 6 (`app/src/renderer/components/Shared/VaultTimeOverviewList.tsx:18-52`, `app/src/renderer/components/NotesChat/NotesChat.tsx:421,424,454,473`, `app/src/renderer/components/Agent/PetrolVaultAnswer.tsx:118`, `app/src/renderer/utils/openVaultNote.ts:4-20`)
Status: [OFFEN]
1. **Fehlende Vault-Bindung im Notiz-Chat:** `NotesChat.tsx` behält den Verlauf über Vault-Wechsel hinweg und prüft deshalb sowohl in `canRetry` (`:421`: `msg.vaultPath === vaultPath`) als auch in `renderVaultFooter` (`:454`: `sameVault = msg.vaultPath === vaultPath`) die Vault-Zugehörigkeit. `<VaultTimeOverviewList overview={v.overview} />` (`:424`) bekommt `msg.vaultPath` jedoch nicht übergeben. Nach einem Wechsel von Vault A zu Vault B ruft ein Klick auf einen Listeneintrag `openVaultNote(n.path)` (`VaultTimeOverviewList.tsx:30`) gegen den **neuen** Vault B auf (`openVaultNote.ts:5`): existiert dort zufällig derselbe relative Pfad (z. B. `Inbox/Notizen.md` oder `README.md`), öffnet die App still die fremde Datei aus Vault B.
2. **Kein Feedback bei fehlender Notiz:** Fehlt eine Notiz inzwischen (z. B. gelöscht/verschoben oder in einem wiedergeöffneten Petrol-Chat vom Vortag), schlägt `readFile` in `openVaultNote.ts:11` fehl, `:18` schreibt nur ein `console.warn('[Regelwerk] Notiz konnte nicht geöffnet werden:', e)` und der Nutzer erhält keinerlei sichtbaren Hinweis (anders als beim Quellenklick über `sourceJump.ts:72-74`).
3. **Race Condition bei Vault-Wechsel in `openVaultNote.ts:11-15`:** Nach `await window.electronAPI.readFile(abs)` und `await createNoteFromFile(...)` prüft `openVaultNote` nicht erneut, ob `useNotesStore.getState().vaultPath === vault` noch gilt (anders als `PetrolChat.tsx:654-657`). Ein Vault-Wechsel während des Ladens fügt eine Notiz aus Vault A in den Store von Vault B ein.
4. **Fehlender Ordner-Tooltip (`title`):** Der Button in `VaultTimeOverviewList.tsx:30` zeigt nur `overviewNoteName(n.path)` ohne `title={n.path}` (im Gegensatz zu `PetrolVaultAnswer.tsx:118` und `NotesChat.tsx:473`). Gleichnamige Notizen in verschiedenen Ordnern (z. B. `Projekt A/Notizen.md` und `emails/Notizen.md`) sind vor dem Klick optisch ununterscheidbar.

Vorschlag: `VaultTimeOverviewList` ein optionales `vaultPath?: string` mitgeben (`NotesChat.tsx:424`: `msg.vaultPath`; `PetrolChat.tsx` / `PetrolVaultAnswer.tsx`: `vaultPath`), Klicks bei abweichendem aktiven Vault blockieren bzw. `notesChat.vaultOtherVault` melden, fehlgeschlagene `openVaultNote`-Aufrufe sichtbar anzeigen, `title={n.path}` am Button setzen und in `openVaultNote.ts` nach den `await`-Aufrufen `useNotesStore.getState().vaultPath === vault` prüfen.

### F42 — Synthetische Treffer (`overviewHits.ts`) brechen Relokalisierung in `locateSource`, Store-Lücke beim Quellenklick und Pfadlängen-Diskrepanz im Speicherformat (`1000` vs. `1024`)
Schwere: niedrig
ADR-Stelle: Stufe 2, Prüfpunkt 5 (`app/src/main/rag/overviewHits.ts:72-86`, `app/src/main/rag/vaultRetrieve.ts:461-476`, `app/src/renderer/components/Agent/PetrolVaultAnswer.tsx:75`, `app/src/shared/petrolChatStored.ts:247,256,523`)
Status: [OFFEN]
1. **Relokalisierung nach Änderung praktisch tot:** `overviewHits.ts:74-86` bildet `chunkHash: sha256Hex(text)` über einen beliebigen Dateianfang (`overviewExcerptSpan`: 400–1500 Zeichen über H1–H3-Grenzen hinweg). `locateSource` (`vaultRetrieve.ts:472`) sucht nach jeder Dateiänderung aber ausschließlich nach einem Treffer in `chunkMarkdown(file.canonical)` mit identischem `chunkHash`. Schon ein am Dateiende angehängter Absatz führt deshalb zuverlässig zum Scheitern der Relokalisierung (`status: 'changed'`, Sprung auf Zeile 1 mit Hinweis — sicher, aber unpräzise).
2. **Store-Abweichung zwischen Quellenklick und Überblicksliste:** Klickt der Nutzer in `PetrolVaultAnswer.tsx:75, 118` auf eine zitierte Quelle `[n]` einer Zusammenfassung, löst `findNoteByVaultPath(useNotesStore.getState().notes, ...)` nur bereits im Store geladene Notizen auf; eine frisch im Hintergrund angelegte Mail-Notiz, die noch nicht im Renderer-Store steht, liefert trotz `locateSource === 'fresh'` „Notiz fehlt“, während derselbe Eintrag direkt darunter in `VaultTimeOverviewList` per `openVaultNote` öffnet.
3. **Pfadlängen-Diskrepanz beim Speichern (`petrolChatStored.ts:247, 256, 523`):** `storedVaultSource.fileRel` erlaubt bis `1024` Zeichen, `storedOverviewNote.path` aber nur `1000` Zeichen. Enthält `overview` einen Pfad zwischen 1001 und 1024 Zeichen, verwirft `parseStoredChat(out)` in `buildStoredChat` (`:523`) das gesamte Gespräch (`StoredChatError`). (Bestehende Gespräche ohne `overview`/`overviewRead`/`summaryLocalOnly` laden dank `maybe(...)` rückwärtskompatibel — geprüft.)

Vorschlag: In `petrolChatStored.ts:256` die Pfadlänge von `storedOverviewNote.path` auf `1024` angleichen (bzw. überlange Pfade vorab abfangen). Beim Quellenklick in `PetrolVaultAnswer.tsx:75` bzw. `sourceJump.ts` optional nachladen (wie `openVaultNote`), wenn `locateSource` die Datei als vorhanden bestätigt, sie aber im Renderer-Store noch fehlt; und für Überblicks-Quellen in `locateSource` entweder die fehlende Relokalisierung bewusst dokumentieren oder den Textpräfix ab `frontmatterEndOffset` prüfen.

### F43 — `asksForOverview` ruft `lexicalQueryTokens` mit `dropRequestWords: true` auf und macht `alles`, `zusammenfassung` und `summary` in `OVERVIEW_WORDS` zu totem Code
Schwere: mittel
Release-Blocker: Nein (kein Cloud-Leck von Notizinhalten — bei Folgefragen gehen nur Nutzerfragen an das Modell, keine Notizanfänge; aber klarer Funktionsfehler bei aktivem `petrolVaultFollowUp` mit Ein-Zeilen-Korrektur, vor dem Release leicht zu beheben).
ADR-Stelle: Nachprüfung F36 (`app/src/shared/rag/timeScope.ts:287-295`, `app/src/shared/rag/lexical.ts:68,72-87`, `app/src/main/petrolChats/vaultTurn.ts:204,211-223`, `app/src/shared/rag/timeScope.test.ts:282-286`)
Status: [OFFEN]
`asksForOverview` (`timeScope.ts:293-295`) prüft `lexicalQueryTokens(text).some((w) => OVERVIEW_WORDS.has(w))`. `lexicalQueryTokens` (`lexical.ts:84-87`) verwendet standardmäßig `DEFAULT_LEXICAL_OPTIONS = { dropRequestWords: true, compoundHeads: true }` (`lexical.ts:68`) und entfernt damit **alle Wörter aus `REQUEST_WORDS`** (`lexical.ts:72-79`) — darunter ausdrücklich `'zusammenfassung'` (`:75`), `'alles'` (`:77`) und `'summary'` (`:78`).

Die drei entsprechenden Einträge in `OVERVIEW_WORDS` (`timeScope.ts:288-289`) sind deshalb **vollständig unerreichbar**. Der neue Test in `timeScope.test.ts:283` hat das übersehen, weil der einzige Positivfall zusätzlich `'vorgefallen'` enthielt. Am echten Code nachgeprüft (`now = 2026-12-10`):

- `"Gib mir eine Zusammenfassung von gestern"` → `needsTopic: true`, **`asksForOverview: false`**
- `"Was war gestern alles?"` → `needsTopic: true`, **`asksForOverview: false`**
- `"Give me a summary of yesterday"` → `needsTopic: true`, **`asksForOverview: false`**
- `"Fasse diese Woche zusammen"` → `needsTopic: true`, **`asksForOverview: false`** (`zusammenfassen`/`fasse`/`zusammen` fehlen ebenfalls)

Folge in `vaultTurn.ts:204, 211-216`: Bei eingeschaltetem `petrolVaultFollowUp` und einer früheren Notiz-Antwort im Gespräch ist `explicitOverview` für alle diese Überblicksfragen `false`. Auf dem Cloud-Weg wird unnötig ein Umschreib-Aufruf abgesetzt (Verlust der F36-Zusicherung), und hängt das Umschreib-Modell das Thema der Vorfrage an, läuft still eine thematische Index-Suche statt der Übersicht/Zusammenfassung.

Vorschlag: In `asksForOverview` (`timeScope.ts:294`) `lexicalQueryTokens(text, { dropRequestWords: false })` (oder `lexicalTokens(text)`) verwenden, `'zusammenfassen'`, `'fasse'`, `'summarize'`, `'summarise'` in `OVERVIEW_WORDS` ergänzen und die genannten vier Sätze als Tests in `timeScope.test.ts` aufnehmen.

### F44 — `topicWordCount` zählt großgeschriebene Füllkürzel (`OK`, `HI`, `PS`) als Thema; `WHOLE_QUESTION` verpasst Ja/Nein-Fragen mit `?` hinter dem Zitat
Schwere: niedrig
Release-Blocker: Nein.
ADR-Stelle: Nachprüfung F39 (`app/src/shared/rag/timeScope.ts:131,139-145,275-283`)
Status: [OFFEN]
1. **Großgeschriebene 2-Buchstaben-Füllwörter in `topicWordCount` (`timeScope.ts:280`):** Das neue Kürzelmuster `/(?<![\p{L}\d])\p{Lu}{2}(?![\p{L}\d])/gu` zählt jedes zweibuchstabige Großbuchstabenwort als Thema — auch übliche Gesprächs- und Gliederungskürzel wie `OK`, `HI`, `PS`. Am echten Code nachgeprüft:
   - `"OK, was ist gestern alles passiert?"` → `needsTopic: false` (`acronyms = 1` durch `OK`) → läuft in die Bedeutungssuche auf `"OK, was ist alles passiert?"` statt in die Übersicht und scheitert an der 0,50-Schwelle.
   - `"HI, gib mir eine Zusammenfassung von gestern"` → `needsTopic: false`.
2. **Satzzeichen hinter dem Zitat bei Ja/Nein-Fragen (`timeScope.ts:131, 140, 144`):** `body` streicht ein nachgestelltes `?` vor dem Längenvergleich, aber `WHOLE_QUESTION` testet nur den Text **innerhalb** der Anführungszeichen (`m[0].slice(1, -1)`). Kopierte Fragen, die nicht mit einem W-Wort aus `WHOLE_QUESTION` beginnen und ihr `?` hinter dem schließenden Zeichen tragen (`"Hast du gestern etwas notiert"?`, `"Gibt es gestern neue Notizen"?`, `"Did anything happen yesterday"?`), bleiben daher als Zitat ausgesperrt (`resolveTimeScope` → `null`).

Vorschlag: Eine kurze Ausschlussliste für 2-Zeichen-Füllkürzel (`OK`, `HI`, `PS`, `NO`, `JA`) in `topicWordCount` von `acronyms` ausnehmen; in `inQuotes:144` das nachgestellte `?` am Original (`question.trim()`) als Fragezeichen für `WHOLE_QUESTION` mitzählen (sofern `m[0]` davor den ganzen Rest umfasst).

### F45 — Verbleibendes schmales TOCTOU-Fenster zwischen `resolveOverviewNote` und `readCanonicalFile`, fehlende `\`-Behandlung in `isOverviewPath` unter Windows und fehlendes `vaultPath`-Prop im Petrol-Chat
Schwere: niedrig
Release-Blocker: Nein (F35–F38, F40–F42 tragen im Kern; kein Cloud-Abfluss von Notizinhalten oder Zusammenfassungen mehr auffindbar — geprüft über `vaultTurn.ts`, `conversation.ts`, `index.ts`, `petrolChatStored.ts`, `chatHistory.ts`, `chatHandover.ts` und `rag/ipc.ts`).
ADR-Stelle: Nachprüfung F37, F40, F41 (`app/src/main/rag/overviewPaths.ts:21-40`, `app/src/main/index.ts:6377-6403,6430-6436`, `app/src/main/rag/vaultStore.ts:68-72`, `app/src/shared/rag/timeOverview.ts:48-52`, `app/src/renderer/components/Agent/PetrolChat.tsx:967`, `app/src/renderer/components/Agent/PetrolVaultAnswer.tsx:143`)
Status: [OFFEN]
Die Korrekturen zu F35 (`localOnly` in `answerForCards` + harte Cloud-Sperre in `petrol-conv-flashcards`), F37 (`resolveOverviewNote`, `isDerivedAiNote`), F38 (`overviewBudgetFor`, `overviewPlan`, Surrogatpaar-Schnitt), F40 (asynchrone 50er-Pakete, Grenze 2000, `overviewKey`), F41 (Vault-Bindung im Notiz-Chat, Tooltip, Fehlerhinweis, `openVaultNote`-Check nach `await`) und F42 (`1024`) tragen. Drei kleine Restpunkte bleiben:

1. **TOCTOU zwischen Prüfung und Lesen (`index.ts:6432-6434`, `overviewPaths.ts:34-36`, `vaultStore.ts:68-72`):** `resolveOverviewNote` prüft `realpath`, `isOverviewPath` und `st.size <= OVERVIEW_MAX_FILE_BYTES`, gibt aber nur den Pfadstring zurück; `assertSafePath` und `readCanonicalFile` öffnen danach erneut über den Pfadstring statt über ein bereits geöffnetes `FileHandle` (ohne erneute Größen-/Hidden-Prüfung). Bei einem lokalen Einzelplatz-Desktop nur theoretisches Race-Fenster.
2. **Backslashes in `isOverviewPath` (`timeOverview.ts:48-52`):** `isOverviewPath` teilt nur an `'/'`. Ein Pfad mit Backslash wie `sub\.mindgraph\a.md` passiert `collectOverviewNotes` (`timeOverview.ts:78, 92`) und wird erst im Main beim `realpath`-Abgleich (`overviewPaths.ts:33`) gefangen; ein frühzeitiges Ablehnen von `'\\'` (oder Teilen an `/[\\/]/`) hält die pure Funktion plattformunabhängig dicht.
3. **Verteidigung in der Tiefe in `PetrolChat.tsx:967` / `PetrolVaultAnswer.tsx:143`:** Nur `NotesChat.tsx:424` reicht `vaultPath` an `<VaultTimeOverviewList />` weiter; die beiden Aufrufer im Petrol-Chat übergeben `vaultPath` nicht (obwohl ein Vault-Wechsel das Petrol-Gespräch regulär schließt, ist `vaultPath={vaultPath}` dort kostenlos und schützt bei verzögerten Klicks). Zudem nennt die LM-Studio-Fehlermeldung in `index.ts:9927-9929` auch bei `src.localOnly === true` noch „oder einem freigegebenen Cloud-Anbieter“, obwohl Cloud für diese Antwort gesperrt ist.

Vorschlag: In `isOverviewPath` Backslashes zurückweisen (oder an `/[\\/]/` trennen), in `PetrolChat.tsx:967` und `PetrolVaultAnswer.tsx:143` `vaultPath` durchreichen und bei `src.localOnly && r.backend === 'lm-studio'` in `index.ts:9918` direkt die `localOnly`-Meldung ausgeben. Optional `readOverviewHits` über ein `FileHandle` mit `handle.stat()` lesen.

## Claude-Antwort

### Runde 1 — Antworten auf F01–F12 (04.12.2026)

Alle Belege habe ich im Code nachgelesen, soweit unten nicht anders vermerkt. Kein Befund wird
abgelehnt. „[ADRESSIERT]“ heißt hier: **im Plan Rev. 2 berücksichtigt** — gebaut ist nichts.

- **F01 [ADRESSIERT — trägt]** `preferTypedQuestion` vergleicht nur `bestScore`
  (`vaultTurn.ts:129`), und `prepared` umgeht den Kern (`vaultTurn.ts:226`). Rev. 2, Abschnitt D:
  Zeitauflösung vor der Probe, beide Fassungen im selben Filter. Einstufung aus meiner Sicht
  „hoch“ statt „kritisch“, weil Folgefragen Opt-in und standardmäßig aus sind; für die Lösung
  ändert das nichts.
- **F02 [ADRESSIERT — trägt]** `syncEngine.ts:1651-1658` schreibt neu und liest die frische
  mtime; `verifyHits` meldet filterbedingtes Ausscheiden bei gleichem Hash nicht als veraltet
  (`vaultRetrieve.ts:308-311`), `queryVaultIndex` macht daraus `noFreshSource` (`:423`). Rev. 2
  streicht „ODER mtime“ ganz (Abschnitt B) und korrigiert die Sackgasse (Abschnitt B, letzter
  Punkt). Der Hinweis auf das Tagesprotokoll ist der Kern von Rev. 2.
- **F03 [ADRESSIERT — teilweise gemessen]** Die leere Anfrage endet in `belowFloor`
  (`vaultRetrieve.ts:392`). Dass ein dünner Rest unter 0,50 fällt, ist plausibel, aber nicht
  gemessen. Rev. 2, Abschnitt C: Zeitwendung nur streichen, wenn zwei Inhaltswörter bleiben;
  sonst eigener Ausgang „Thema fehlt“ statt einer Suche. Kennungen wie „KW 49“ werden in Rev. 2
  gar nicht mehr erkannt, also auch nicht gestrichen.
- **F04 [ADRESSIERT — trägt]** Rev. 2, Abschnitt A: nur noch Rückblick-Wendungen relativ zu
  heute. Monatsnamen, Jahre, Kalenderwochen und ausgeschriebene Daten lösen keinen Filter aus.
- **F05 [ADRESSIERT — trägt]** `noteDateFromFileName` kennt `JJJJ-Www` nicht
  (`noteKind.ts:149-174`), `noteDateFromFrontmatter` ignoriert `Z`/Offset (`noteKind.ts:180`),
  die App schreibt selbst `created: …toISOString()` (`PetrolChat.tsx:615`). Rev. 2, Abschnitt E,
  als eigene Stufe 0 mit `INDEX_POLICY_VERSION` 3.
- **F06 [ADRESSIERT — trägt]** `analyzeCitations` bekommt nur `h.text` und die Titel
  (`vaultAnswerCore.ts:80-82`), `contentWords` zählt jedes Zifferntoken (`citations.ts:106-115`).
  Rev. 2, Abschnitt F: Datum nur bei erkanntem Zeitraum, Kopfdatum im App-Teil, Datums-Tokens der
  App für die Deckung zugelassen, keine Modellregel für „was habe ich geändert“ — das sagt die
  App.
- **F07 [ADRESSIERT — nicht vollständig nachgelesen]** Die Einzelstellen in `petrolChatStored.ts`,
  `conversation.ts` und `NotesChat.tsx` habe ich nicht alle geprüft; dass Rev. 1 dazu nichts
  festlegte, ist offensichtlich. Rev. 2, Abschnitt G übernimmt den Vorschlag (drei Ausgänge
  bleiben, `maybe`-Felder, `ignoreTimeScope`, Bindung an Schalter und Vault).
- **F08 [ADRESSIERT — trägt]** Rev. 2, Abschnitt A: Kalender-Arithmetik, Obergrenze
  Tagesende ,999, zusätzlich auf `now` gedeckelt. Jahres- und KW-Regeln entfallen mit F04. Der
  Zeitzonenwechsel wird als bekannte Grenze dokumentiert und getestet, nicht gelöst.
- **F09 [ADRESSIERT — trägt]** Text gelesen (`i18n/petrolChat.ts:132`). Rev. 2, Abschnitt H.
- **F10 [ADRESSIERT — trägt, mein Fehler]** `isDerivedAiNote` schließt `type: brain-day` aus
  (`indexPolicy.ts:34-40`). Die Aussage in Rev. 1 war falsch. Rev. 2 baut auf dem Tagesprotokoll
  auf (`shared/dayLog.ts`, `main/dayLog.ts`).
- **F11 [ADRESSIERT — an den Typen nachvollzogen, nicht ausgeführt]** `VaultChunkMeta` hat weder
  `sourceHash` noch `kind` noch `dateValue` (`vaultIndex.ts:60-70`). Rev. 2, Abschnitt I.
- **F12 [ADRESSIERT]** Anker oben berichtigt, `vault_search` abgegrenzt, englische Formate in
  Abschnitt F.

### Plan Rev. 2

**Leitgedanke.** Die Ausgangsfrage hat zwei Bedeutungen von „diese Woche“: Notizen, die in der
Woche **entstanden** sind, und Notizen, mit denen der Nutzer sich in der Woche **befasst** hat.
Für das Erste gibt es das Notizdatum, für das Zweite das Tagesprotokoll — es hält an der einen
Schreibgrenze des Hauptprozesses fest, welche Notiz wann in dieser App auf diesem Rechner
gespeichert wurde, und der Sync schreibt bewusst daran vorbei. Der Änderungszeitpunkt der Datei
(mtime) wird für den Zeitfilter nicht mehr benutzt.

**A — Zeitangabe erkennen (eng, ohne Modell).** `shared/rag/timeScope.ts`, pur, getestet:

```ts
resolveTimeScope(question: string, now: Date, language: 'de' | 'en'):
  { from: number; to: number; label: string; matched: string } | null
```

- Erkannt werden ausschließlich Rückblick-Wendungen relativ zu heute: heute, gestern, vorgestern,
  diese Woche, letzte/vorige/vergangene Woche, „in den letzten N Tagen/Wochen“, „seit
  <Wochentag>“; englisch today, yesterday, this week, last week, „in the last/past N
  days/weeks“, „since <weekday>“.
- **Nicht** erkannt: Monatsnamen, Jahre, „KW 49“, ausgeschriebene Daten, „diesen/letzten Monat“,
  „dieses Jahr“, „neulich“, „aktuell“, „zuletzt“. Diese Fragen laufen wie heute.
- Kein Filter bei: zwei erkannten Wendungen in einer Frage; Wendung in Anführungszeichen;
  Wendung als Teil eines längeren Wortes („Wochenplan“, „Digitalwoche“); Wendung direkt hinter
  „Abschnitt“/„Überschrift“/„Titel“ („im Abschnitt Diese Woche“).
- Grenzen über Kalender-Arithmetik in Ortszeit (`new Date(y, m, d + n)`), nie über feste
  Millisekunden. Woche = Montag 00:00 bis Sonntag; Obergrenze = Tagesende ,999, **zusätzlich auf
  `now` gedeckelt** — ein Rückblick endet jetzt, eine Notiz mit Termindatum am kommenden Samstag
  gehört nicht zu „diese Woche“.
- Entscheidung zu englisch „today“: wird erkannt; die Bedeutung „heutzutage“ kommt in Fragen an
  die eigenen Notizen selten vor und steht als Falle im Prüfset.

**B — Welche Dateien im Zeitraum liegen.** Eine Datei passt, wenn mindestens eines gilt:

1. **Notizdatum im Zeitraum**, und zwar nur ein eigenes Datum: `dateSource` ist `frontmatter`
   oder `filename`. `dateSource === 'mtime'` zählt nie.
2. **Im Tagesprotokoll steht für den Zeitraum ein Ereignis zu dieser Notiz**: `note-saved`,
   `note-moved` (neuer Pfad) oder `task-checked`, mit `origin` `renderer`, `tasks` oder `agent`.
   `origin: 'app'` (automatische Schreibvorgänge) zählt nicht.

Umsetzung: `readDayLog(vaultPath, { from, to })` liefert die Pfade; `VaultQueryFilters` bekommt
`touched?: ReadonlySet<string>` und `ownDateOnly?: boolean`. `matchesFilters` lässt eine Datei
durch, wenn sie in `touched` steht ODER (`dateSource !== 'mtime'` und `dateValue` im Zeitraum).
Dieselbe Menge geht an `rankCandidates` und an `verifyHits`, beide urteilen also gleich.

- Jede Quelle trägt den Grund: `scopeReason: 'note-date' | 'edited'` und den Zeitpunkt. Anzeige
  in der Quellenliste: „Notiz vom 02.12.“ bzw. „am 02.12. in MindGraph auf diesem Rechner
  bearbeitet“.
- **Grenzen des Protokolls werden gesagt, nicht verschwiegen:** Beginnt der Zeitraum vor `since`
  oder schneidet er eine Lücke (`gaps`), steht unter der Antwort ein fester Satz der App
  („Bearbeitungen sind erst seit TT.MM. erfasst“ bzw. „… am TT.MM. nicht erfasst“). Immer dabei:
  Bearbeitungen auf anderen Geräten und in anderen Programmen kennt das Protokoll nicht.
- Das Protokoll wird nur gelesen. Es enthält keinen Notizinhalt und bekommt keinen neuen.
- **Sackgasse aus F02 beheben:** Scheiden alle ausgewählten Treffer in `verifyHits` allein wegen
  des Filters aus (kein Hash-Unterschied, `staleFiles` leer), ist das Ergebnis „nichts gefunden“
  (`belowFloor`-Zweig), nicht `noFreshSource`.

**C — Suchtext und Fragen ohne Thema.** Ein gemeinsamer purer Vorbereiter
`prepareVaultQuestion(question, now, language)` → `{ scope, searchText, needsTopic }`:

- Bleiben nach Entfernen der erkannten Wendung mindestens zwei Inhaltswörter (nach den Regeln
  von `lexicalQueryTokens`), ist `searchText` die Frage ohne die Wendung. Das Modell bekommt
  immer die unveränderte Frage.
- Bleiben weniger („Was war diese Woche?“), ist `needsTopic` gesetzt: **keine Suche, kein
  Modell**. Stufe 1 antwortet mit einem festen Satz („Für 30.11.–04.12. brauche ich ein Thema
  — oder nutze im Auftrag den Tagesüberblick“). Stufe 2 (eigene Freigabe) zeigt stattdessen eine
  von der App erzeugte Liste der im Zeitraum bearbeiteten und datierten Notizen, nach Tagen,
  klickbar, ohne Modell.

**D — Folgefragen.** `vaultTurn.ts` ruft `prepareVaultQuestion` für die getippte und die
umgeschriebene Fassung **vor** der Probe:

- Hat die getippte Fassung einen Zeitraum, gilt er für beide Suchläufe.
- Hat nur die umgeschriebene einen (aus der Vorfrage geerbt), gilt er für beide Suchläufe nur,
  wenn die Vorfrage vom selben Kalendertag stammt (`at` am gespeicherten Wechsel); sonst für
  keinen. Ein „heute“ von gestern wird nie auf das neue Datum umgedeutet.
- `preferTypedQuestion` vergleicht damit immer zwei Ergebnisse aus demselben Filter. Das
  vorbereitete Ergebnis, sein Zeitraum und sein Suchtext gehen gemeinsam an `answerFromVault`;
  der Kern löst dann nicht ein zweites Mal auf.

**E — Notizdatum reparieren (Stufe 0, für sich nützlich).**

- `noteDateFromFileName`: zusätzlich `JJJJ-Www` als abgegrenztes Namensstück
  (`(^|[ _-])(\d{4})-W(\d{2})(?!\d)`), Wert = Montag 00:00 der ISO-Woche. `_STATUS-2026-W22`
  bekommt damit den 25.05.2026 statt der mtime.
- `noteDateFromFrontmatter`: `Z` und `±HH:MM` in Ortszeit umrechnen; `created:` hat Vorrang vor
  `date:`.
- `INDEX_POLICY_VERSION` 3: sichtbarer Hinweis „neu aufbauen“, Vektoren unveränderter Abschnitte
  werden übernommen. Ohne Neuaufbau bleibt der Zeitfilter aus (keine Mischung aus altem
  Indexdatum und neuem Plattendatum).

**F — Prompt und Satzprüfung.**

- Ohne erkannten Zeitraum ist der Prompt **zeichengleich** zu heute (Test: Vergleich mit dem
  bisherigen Wortlaut). Kein „Heute ist …“, kein Datum im Quellenkopf.
- Mit Zeitraum: eine Zeile „Heute ist Freitag, 04.12.2026.“ / „Today is Friday, 4 Dec 2026.“,
  eine Zeile „Die Frage meint 30.11.–04.12.2026.“ / „The question refers to 30 Nov – 4 Dec
  2026.“, und das Datum im App-Teil des Kopfs: `[3 | 02.12.2026] Datei › Überschrift`. Die
  Sicherheitszeile nennt das neue Kopfformat; nur der Teil in der Klammer stammt von der App.
- Regel nur mit Zeitraum: Zeitwörter in einer Quelle beziehen sich auf das Datum dieser Quelle.
- `analyzeCitations` bekommt die Datums-Tokens der App (Kopfdatum je Quelle, heutiges Datum,
  Zeitraumgrenzen) als zugelassene Metadaten; sie zählen weder für noch gegen die Wortdeckung.
- „Was habe ich geändert?“: keine Modellregel. Enthält die Frage ein Änderungswort (geändert,
  bearbeitet, changed, edited) und gibt es Quellen mit `scopeReason: 'edited'`, setzt die App
  einen festen Satz unter die Antwort: „Die Quellen zeigen den heutigen Stand der Notizen, nicht,
  was sich geändert hat.“

**G — Verträge und Anzeige.**

- Die drei Ausgänge ohne Modellaufruf bleiben. `not-found` trägt optional `timeScope` und
  `reason: 'needs-topic'`; `answer` trägt optional `timeScope`. Alle neuen gespeicherten Felder
  in `storedVault`/`storedVaultSource` als `maybe(...)`, alte Gespräche bleiben lesbar.
- `ignoreTimeScope?: boolean` in `PetrolConvSendRequest` und im Aufruf `vault-rag-answer`.
- Chip „Zeitraum: 30.11.–04.12.2026“ über der Antwort. Abwählen und „Ohne Zeitraum suchen“
  hängen einen **neuen** Wechsel an (dieselbe Frage, `ignoreTimeScope`), ohne Folgefragen-Verlauf
  für diesen einen Aufruf. Klickbar nur bei `vaultOn && !vaultBlock` (Petrol-Chat) bzw. gleichem
  `vaultPath` (Notiz-Chat); in einem wiedergeöffneten Gespräch mit ausgeschaltetem Schalter ist
  der Chip nur Anzeige.
- Bei „nichts gefunden“ mit Zeitraum ist „Ohne Zeitraum suchen“ der erste Knopf, „Ohne Notizen
  beantworten“ der zweite.
- „Erneut senden“ löst mit dem aktuellen `now` neu auf; der Chip zeigt die Daten, also ist eine
  Verschiebung über Mitternacht sichtbar. Bewusste Entscheidung.
- Gilt für Petrol-Chat (Schalter „Notizen“) und Notiz-Chat (Modus „Vault“). `vault_search` des
  Agenten bleibt unverändert; dort gibt es `day_overview`.

**H — Datenweg.** Neu an das Antwortmodell (auf dem Cloud-Weg also an den Anbieter): heutiges
Datum, Zeitraum, Datum je Auszug. Beide Freigabetexte werden ergänzt, DE und EN:
`settings.cloud.petrolVaultConfirm` (`translations.ts`) und `petrolChat.vaultConsentAsk`
(`i18n/petrolChat.ts`). Pfade aus dem Tagesprotokoll verlassen den Rechner nicht; sie wirken nur
als Filter.

**I — Messen vor dem Einschalten.**

- `vault-eval.ts` reparieren: echte `VaultHit`-Objekte aus `verifyHits` durchreichen statt aus
  `VaultChunkMeta` nachzubauen.
- Je Fall optional `"now"` und `"touched": [Pfade]` — das Tagesprotokoll wird im Prüfset
  eingefroren, die Messung hängt nicht vom laufenden Protokoll ab. Einbettung des `searchText`
  und Filter je Fall wie in der App.
- Prüfset `questions.time.json` (im Vault, nicht im Repo), mindestens 40 Fälle: 15 Positivfälle
  mit nachgeprüfter Zielnotiz im Zeitraum (davon mindestens 5, die nur über `touched` passen),
  5 Zeitfragen ohne passende Notiz, 15 Fallen ohne gemeinten Zeitbezug (DE und EN, ohne
  Anführungszeichen, Themendatum ungleich Notizdatum), 5 Fragen ohne Thema.
- Tore: Tuning-Set (42 Fragen) mit unveränderten Rängen **und** der Zeichengleichheits-Test für
  den Prompt ohne Zeitraum; `--answer` auf dem ganzen Zeit-Set mit Handbewertung; Folgefragen
  über Unit-Tests in `vaultTurn.test.ts` (einseitiger Zeitraum, Vorfrage vom Vortag).

**Stufen.** 0: Abschnitt E und die Reparatur von `vault-eval.ts` (kein neues Verhalten außer
richtigeren Notizdaten; Neuaufbau). 1: A–D, F–I für beide Chats. 2: Liste für Fragen ohne Thema.
Jede Stufe eigener Commit, Stufe 1 erst nach bestandener Messung.

**Bewusst nicht Teil:** inhaltliche Unterschiede („was genau habe ich geändert“ — bräuchte den
Vergleich mit den Backups), Monate/Jahre/Kalenderwochen als Filter, Zeitauflösung durch das
Modell, Ordner- und Kategoriefilter aus der Frage, Schwellenänderungen.

### Prüfauftrag Runde 2

Bitte Rev. 2 gegen den Code angreifen, besonders:

1. **Pfadgleichheit Tagesprotokoll ↔ Index.** Sind `DayLogEvent.note` und die Schlüssel von
   `meta.files` wirklich dieselbe Form (Unicode-Normalform, Groß/Klein, Schrägstriche,
   umbenannte und verschobene Notizen, `remapDayLogPaths`, gelöschte Notizen)? Was passiert bei
   einer Notiz, die bearbeitet und danach verschoben wurde?
2. **Was das Protokoll wirklich zählt.** Ein `note-saved` je Notiz und Kalendertag: Löst schon
   das Öffnen im Lesen-Modus (Autosave, turndown-Roundtrip, Auto-Heal) ein Ereignis mit
   `origin: 'renderer'` aus, ohne dass der Nutzer etwas geändert hat? Ist `origin: 'agent'`
   als „damit befasst“ vertretbar? Welche Schreibstellen laufen am Protokoll vorbei?
3. **Abschnitt A.** Fehltrigger, die trotz der engen Liste bleiben; die Deckelung auf `now`;
   „seit Montag“ am Montag; „heute“ um 00:05.
4. **Abschnitt D.** Hat ein gespeicherter Wechsel verlässlich einen Zeitpunkt für die Regel
   „selber Kalendertag“ (`shared/petrolChat.ts:131`, `vaultFollowUpHistory`)? Trägt die Regel
   „beide Suchläufe im selben Filter“ die Probe wirklich?
5. **Abschnitt E.** Nebenwirkungen der geänderten Datumsauflösung außerhalb des Vault-Index
   (weitere Verbraucher von `noteDateFromFileName`/`noteDateFromFrontmatter`); falsche Treffer
   des Musters `JJJJ-Www`; `created:` vor `date:` bei bestehenden Notizen.
6. **Abschnitt F.** Zeichengleichheit ohne Zeitraum erreichbar? Ist „Datums-Tokens zählen weder
   für noch gegen die Deckung“ in `analyzeCitations` sauber umsetzbar, ohne die Prüfung an
   anderer Stelle zu schwächen?
7. **Neue Lücken**, die Rev. 2 gegenüber Rev. 1 aufgemacht hat.

**Kein Code-Edit, kein Commit, kein Push.** Neue Befunde ab F13 im Abschnitt „Codex-Findings“
anhängen; F01–F12 nicht umschreiben. Wer einen Befund aus Runde 1 für nicht erledigt hält,
schreibt einen neuen mit Verweis.

### Runde 2 — Antworten auf F13–F20 (05.12.2026)

Belege im Code nachgelesen; kein Befund abgelehnt. Nutzerentscheidung vom 05.12.2026: drei
Vereinfachungen statt weiterer Einzelregeln (siehe Rev. 3), keine dritte Planrunde, Stufe 0 bauen
und den Code prüfen lassen.

- **F13 [ADRESSIERT — gebaut, Stufe 0]** Trägt: der Zweig „Hash gleich“ sprang an
  `resolveNoteDate` vorbei, das Zusammensetzen kopierte die alten Metadaten. Jetzt berechnet
  `fileMetaFor` Datum, Kategorie, mtime und Größe für jede **gelesene** Datei neu, auch wenn ihre
  Vektoren übernommen werden (`vaultIndexer.ts`, `refreshedMeta`). Test mit Gegenprobe: ohne die
  Korrektur scheitert er mit „expected 'mtime' to be 'filename'“. Teil 2 (Kern weiß nichts vom
  veralteten Index) gehört zu Stufe 1 und steht in Rev. 3, Punkt 6.
- **F14 [ADRESSIERT — durch Vereinfachung]** Trägt. Rev. 3: alle Einträge des Tagesprotokolls
  zählen, ohne Unterscheidung nach `origin`. Keine Schreibstelle wird umgestellt.
- **F15 [ADRESSIERT — Rev. 3, Punkt 4]** Trägt, soweit nachgelesen (`logFile` hasht den rohen
  Pfad, `readDayLog` filtert `e.at < range.to`, `remapDayLogPaths` lässt `note-moved` aus).
- **F16 [ADRESSIERT — durch Vereinfachung]** Trägt. Rev. 3: nur die getippte Frage kann einen
  Zeitraum tragen; eine Umschreibung erbt keinen.
- **F17 [ADRESSIERT — Rev. 3, Punkt 5]** Trägt: „notizen“, „geändert“ usw. stehen in keiner
  Füllwortliste (`lexical.ts:15-21,72-79`).
- **F18 [ADRESSIERT — Rev. 3, Punkt 1]** Trägt.
- **F19 [ADRESSIERT — durch Vereinfachung]** Trägt (`citations.ts:515-516,556`). Rev. 3: kein
  Datum im Quellenkopf, `analyzeCitations` und `sanitizeHeaderPart` bleiben unverändert.
- **F20 [ADRESSIERT — gebaut bzw. ausgezählt]** Wochenprüfung gebaut (`isoWeekMonday` lehnt
  `2025-W53` ab). Auszählung am echten Vault (5493 Notizen, nur gelesen): 188 tragen `created:`
  und `date:`, **bei keiner unterscheidet sich der Tag** — die Vorrangregel bleibt deshalb, wie
  sie ist (erster Treffer). 1183 Notizen tragen einen Zeitstempel mit `Z`/Versatz, 20 Dateinamen
  das Muster `JJJJ-Www`. `touched` im Prüfset bekommt das Format `{ path, at }`.

### Plan Rev. 3 (Änderungen gegenüber Rev. 2)

Rev. 2 gilt weiter, mit diesen Änderungen:

1. **Abschnitt A:** Obergrenze ist das **Tagesende heute** (,999), nicht `now`. Kein Filter, wenn
   vor dem Zeitwort `bis`, `ab`, `stand`, `until`, `up to`, `as of` steht. „Seit <Wochentag>“
   meint am selben Wochentag heute. `1 ≤ N ≤ 365`, heute zählt mit. Präpositionen („in“,
   „während“) gehören zur erkannten Wendung.
2. **Abschnitt B:** Alle Ereignisse des Tagesprotokolls zählen (`note-saved`, `note-moved`,
   `task-checked`), jede Herkunft. Bekannte Unschärfe: zwei seltene Sammelvorgänge
   (`stripWikilinks`, Speichern der Relevanz-Einstellungen) zählen mit.
3. **Abschnitt D entfällt.** Nur die getippte Frage wird auf einen Zeitraum geprüft. Die
   Umschreibung einer Folgefrage erbt keinen; `preferTypedQuestion` vergleicht beide Fassungen
   im Filter der getippten Frage (meist: keinem). `typed.needsTopic` beendet den Wechsel nur,
   wenn es keine Umschreibung gibt.
4. **Abgleich Protokoll ↔ Index:** `vaultPath` vor `readDayLog` per `realpath`; Aufruf mit
   `to + 1` (das Protokoll filtert halboffen); `touched` als `Map<Schlüssel, Zeitpunkt>` mit
   `foldPathForMatch`-Schlüsseln auf beiden Seiten; `state` `missing`/`broken` ergibt einen
   eigenen Hinweis („Bearbeitungen sind auf diesem Rechner nicht erfasst“) und es zählt nur das
   Notizdatum. Passen beide Gründe, gewinnt `edited` in der Anzeige. Ein nach Ordnerverschiebung
   veralteter `note-moved`-Pfad trifft keinen Indexeintrag und fällt still weg — bekannte Grenze.
5. **Abschnitt C:** Für die Zählung „bleiben zwei Inhaltswörter“ wird eine enge Liste
   themenfreier Wörter herausgerechnet (notiz, notizen, datei, dateien, geändert, bearbeitet,
   erstellt, geschrieben, angelegt, gemacht, passiert, neu; notes, files, changed, edited,
   created, written, done, happened, new). Bei `needs-topic` gibt es keinen Knopf „Ohne Zeitraum
   suchen“.
6. **Veralteter Index:** Der Aufrufer liest `policyOutdated` **vor** der Zeitauflösung. Ist der
   Index nach alten Regeln gebaut, wird keine Zeit erkannt, nichts gekürzt, kein Chip gezeigt;
   unter der Antwort steht der vorhandene Hinweis „Index neu aufbauen“.
7. **Abschnitt F:** Kein Datum im Quellenkopf, keine Änderung an `sourceHeader`,
   `sanitizeHeaderPart` und `analyzeCitations`. Mit Zeitraum kommen nur die zwei Zeilen „Heute
   ist …“ und „Die Frage meint …“ sowie die Regel dazu: Zeitwörter in einer Quelle gelten für
   den Tag, an dem die Notiz geschrieben wurde, nicht für heute (kein Verweis auf ein
   Quellendatum — der Kopf trägt keines, agy F25). Die Daten der Notizen zeigt allein die
   Quellenliste der App. Freigabetexte nennen heutiges Datum und Zeitraum, kein „Datum je
   Auszug“.
8. **Abschnitt E:** Vorrang `created:`/`date:` bleibt unverändert (Auszählung oben).

### Stufe 0 — gebaut (05.12.2026), bitte den CODE prüfen

Kein Verhalten im Chat ändert sich; es geht um richtigere Notizdaten im Index.

| Datei | Änderung |
|---|---|
| `app/src/shared/noteKind.ts` | `isoWeekMonday`; `noteDateFromFileName` erkennt `JJJJ-Www` als abgegrenztes Namensstück (nach allen bisherigen Mustern); `noteDateFromFrontmatter` liest `Z`/`±HH:MM` als festen Zeitpunkt |
| `app/src/shared/rag/indexPolicy.ts` | `INDEX_POLICY_VERSION = 3` |
| `app/src/main/rag/vaultIndexer.ts` | `fileMetaFor` (eine Stelle für Metadaten), `refreshedMeta` für gelesene Dateien mit unverändertem Hash, Zusammensetzen nimmt die neu berechneten Metadaten |
| `app/scripts/vault-eval.ts` | `--answer`: Hash, Kategorie, Datum aus `meta.files` statt aus dem Abschnitt |
| `app/src/shared/noteKind.test.ts`, `app/src/main/rag/vaultIndexer.test.ts` | neue Tests |

Belegt: `npm run typecheck` ohne Befund, `npm run test` 4882 bestanden / 13 übersprungen
(353 Dateien). Der neue Indexer-Test scheitert ohne die Korrektur. **Nicht geprüft:** ein echter
Neuaufbau am Vault, `npm run build`, ein Lauf von `vault:eval --answer` (das Skript liegt außerhalb
der Typprüfung der App).

Bitte angreifen:

1. **Indexer:** Gibt es einen Weg, auf dem nach der Policy-Erhöhung doch alte Metadaten im neuen
   Index landen (Dateien aus Staging-Segmenten eines abgebrochenen Laufs, Wiederaufnahme,
   `mode: 'full'`, `changed`-Liste, Abgleich nach Sync)? Ändert die neu geschriebene `mtime`/Größe
   etwas für `reconcile`, `diffIndexAgainstVault` oder den Watcher? Wie kommt der Nutzer vom
   Index der Version 2 zum Neuaufbau — bietet die Oberfläche ihn wirklich an, und was tun
   Abfragen bis dahin?
2. **Datum:** falsche Treffer des Wochenmusters an echten Dateinamensformen; Rechenfehler in
   `isoWeekMonday` (Jahresgrenzen, Sommerzeit); der Zeitzonenzweig (`+0530`, `-00:00`, Datum ohne
   Uhrzeit mit `Z`, Uhrzeit 24:00); Verhalten für Notizen, die bisher ein Datum hatten und jetzt
   ein anderes bekommen.
3. **Folgen außerhalb des Index:** Wer liest `dateValue`/`dateSource` oder `policyOutdated`
   sonst (Agent `vault_search`, `find_notes`, Smart Connections, Einstellungen)?
4. **Tests:** Was behaupten die neuen Tests, ohne es zu prüfen?

Neue Befunde ab F21. **Kein Code-Edit, kein Commit, kein Push.**


### Runde 3 — Antworten auf F21–F26 (05.12.2026)

Alle sechs am Code nachvollzogen, keiner abgelehnt.

- **F21 — behoben.** Der Job sucht jetzt selbst nach einem vorhandenen Index: findet er unter dem
  neuen Dateinamen nichts und bekam er keinen hereingereicht, lädt er den jüngsten anderen Index
  aus `.mindgraph/rag/`, sofern `embeddingsCompatible` (`vaultIndexer.ts`, nach dem bisherigen
  Laden). Damit übernimmt auch ein Start ohne geladenen Index (App-Start, Watcher-Nachlauf) die
  Vektoren. Test: „Policy-Migration ohne hereingereichten Altindex“ für `incremental` und `full`,
  keine einzige Einbettung, Metadaten neu.
- **F22 — behoben.** `vault-eval.ts --answer` reicht die echten `VaultHit`-Objekte aus
  `verifyHits` durch (`fullHits`, nicht im Ergebnis-JSON); der Nachbau über `findIndex` ist weg.
- **F23 — behoben.** Wochenmuster mit rechter Grenze `(?![\p{L}\d])` (`2026-W22b` ist keine
  Woche). Zeitzone: `Z`/`z`, `±HH`, `±HHMM`, `±HH:MM`, auch direkt hinter dem Datum; ein nicht
  erkanntes Anhängsel (`+1`, `abc`) ergibt kein Datum statt still Ortszeit; `+14:30`, Sekunde 75
  und Stunde 24 werden abgewiesen. Tests mit Versätzen, die in jeder Zeitzone des Testrechners
  unterscheidbar sind.
- **F24 — behoben.** Text `settings.vaultIndex.policyOutdated` DE/EN nennt jetzt Quellenregeln
  und Notizdatum und verspricht keine „wenigen Sekunden“ mehr. Der Hinweis unter den
  Chat-Antworten ist mit Stufe 1 gebaut (`policyOutdated` am Ergebnis beider Chats).
- **F25 — behoben.** Die Regel im Prompt setzt kein Quellendatum voraus: „Zeitwörter in einer
  Quelle gelten für den Tag, an dem die Notiz geschrieben wurde, nicht für heute. Rechne sie
  nicht um und nenne kein Datum, das nicht in einer Quelle steht.“ Freigabetexte ohne „Datum je
  Auszug“: genannt werden heutiges Datum und gemeinter Zeitraum.
- **F26 — behoben.** Kategorie-Auffrischung geprüft (Titel-Emoji im Altindex leer → `problem`),
  `mode: 'full'` und der Start ohne hereingereichten Index als eigene Fälle, zusätzliche
  Zeitzonen- und Suffixfälle. Der Kaltstart ist auf Job-Ebene geprüft (dort sitzt die Korrektur),
  nicht zusätzlich über den Manager.

### Stufe 1 — gebaut (05.12.2026), bitte den CODE prüfen

**Was jetzt geschieht.** Eine Frage mit Rückblick-Wendung („diese Woche“, „gestern“, „in den
letzten 3 Tagen“, „seit Montag“) sucht nur in Notizen, die im Zeitraum liegen, und sagt dem
Modell das heutige Datum. Gilt für den Petrol-Chat (Schalter „Notizen“) und den Notiz-Chat
(Modus „Vault“).

| Baustein | Datei |
|---|---|
| Erkennung, Suchtext, „ohne Thema“, Formatierung | `app/src/shared/rag/timeScope.ts` (+ Test, 56 Fälle) |
| Filter `timeScope`, `timeScopeMatch` | `app/src/shared/rag/vaultIndex.ts` |
| Tagesprotokoll → Filter, Indexstand, Grund je Quelle | `app/src/main/rag/vaultTimeFilter.ts` (+ Test) |
| Sackgasse „keine frische Quelle (0)“, `dateSource` am Treffer | `app/src/main/rag/vaultRetrieve.ts` |
| drei Prompt-Zeilen nur mit Zeitraum | `app/src/main/rag/vaultPrompt.ts` |
| Kern trägt Zeitraum, `needs-topic` | `app/src/main/rag/vaultAnswerCore.ts` |
| Petrol-Chat: Probe im Filter der getippten Frage | `app/src/main/petrolChats/vaultTurn.ts`, `conversation.ts` |
| Notiz-Chat | `app/src/main/rag/ipc.ts`, `preload.ts`, `renderer/utils/vaultRequest.ts`, `NotesChat.tsx` |
| Verträge, Speicherformat | `shared/petrolChat.ts`, `shared/petrolChatStored.ts`, `shared/types.ts` |
| Anzeige | `PetrolChat.tsx`, `PetrolVaultAnswer.tsx`, Texte in `i18n/petrolChat.ts` |
| Messung | `app/scripts/vault-eval.ts` (`--time`, `--refresh-meta`, `now`, `touched`) |

**Abweichungen vom Plan Rev. 3, bewusst:**

1. **Ein Themenwort genügt** (Plan: zwei). Die Ausgangsfrage selbst hat nach Abzug der
   Zeitwendung und der themenfreien Wörter nur eines („Fortbildungen“) — mit der Zweier-Regel
   wäre genau sie als „ohne Thema“ abgewiesen worden.
2. **Die Liste themenfreier Wörter ist länger** als in Punkt 5 (zusätzlich u. a. getan,
   gearbeitet, beschäftigt, befasst, auseinandergesetzt, womit, woran; englische Hilfsverben).
   Sonst zählte „Womit habe ich mich diese Woche beschäftigt?“ als Frage mit Thema.
3. **„Stand“ sperrt nur vor „heute“.** „Was stand gestern an?“ ist ein Rückblick. Preis: „Was
   stand heute an?“ bekommt keinen Filter und läuft wie bisher.
4. **Der Chip ist eine Textzeile** unter der Frage („Zeitraum: 30.11.–05.12.2026“) mit dem Knopf
   „Ohne Zeitraum suchen“ daneben, kein abwählbarer Chip.
5. **Tagesprotokoll-Pfad:** erst der aufgelöste Pfad, bei `missing` der gegebene — das Protokoll
   hängt an der Schreibweise, unter der geschrieben wurde.
6. **Auch in einer Umschreibung fällt die Zeitwendung aus dem Suchtext**, wenn die getippte Frage
   einen Zeitraum hat. Der Zeitraum selbst kommt weiter nur aus der getippten Frage.

**Messung (05.12.2026, bge-m3, echter Vault, Index im Speicher auf Regeln 3 gerechnet — 698 von
3280 Dateien bekamen dabei ein anderes Datum; nichts wurde geschrieben):**

| Prüfung | Ergebnis |
|---|---|
| Tuning-Set (54 Fragen), mit gegen ohne `--time` | 0 abweichende Fälle, keine Frage als Zeitfrage erkannt; Hit@K 37/42, MRR 0,77 unverändert |
| Prompt ohne Zeitraum | zeichengleich zum Stand vor der Änderung (Prüfsummen DE und EN) |
| Zeit-Set, Erkennung | 42 von 42 wie erwartet (17 Zeitfragen, 5 ohne passende Notiz, 15 Fallen, 5 ohne Thema) |
| Zeitfragen ohne passende Notiz | mit Zeitbezug 4 von 5 verweigert, ohne 0 von 5 (dort antwortet das Modell aus alten Notizen) |
| Zeitfragen mit Zielnotiz | mit Zeitbezug 14 von 17, ohne 15 von 17 — ohne Zeitbezug stehen aber Notizen von außerhalb des Zeitraums daneben |
| Fragen ohne Thema | 5 von 5 ohne Suche und ohne Modell beendet |

Die drei verfehlten Zielnotizen (kurze Einzelnotizen) liegen im Zeitraum auf Kandidatenrang 1
bis 3, aber mit 0,48 bis unter 0,50 unter der Schwelle; einmal führt das zu „nichts gefunden“.
Die Schwelle bleibt, wie sie ist: die fünf Fragen ohne passende Notiz liegen im Zeitraum bei
0,41 bis 0,50, eine niedrigere Schwelle ließe sie durch. Der Ausweg für den Nutzer ist der Knopf
„Ohne Zeitraum suchen“.

**Nicht gemessen / nicht geprüft:**

- `--answer` mit dem Antwortmodell auf dem Zeit-Set (Handbewertung): braucht das große
  Chat-Modell und ein Zeitfenster des Nutzers.
- Anzeige am Bildschirm in beiden Chats (Zeitraum-Zeile, Knopf, Hinweise, wiedergeöffnetes
  Gespräch).
- Neuaufbau des echten Index über die App (Regeln 3). Bis dahin erkennt die App keine Zeit und
  zeigt den Hinweis „neu aufbauen“.

**Bitte gezielt angreifen:**

1. `timeScope.ts`: Wendungen, die fälschlich einen Filter auslösen oder fälschlich keinen;
   Grenzen (Montag, Sonntag, Jahreswechsel, Zeitumstellung); `TOPIC_FREE` zu breit oder zu eng.
2. `vaultTurn.ts`: Zusammenspiel Umschreiben ↔ Zeitraum ↔ `preferTypedQuestion` ↔ `prepared`
   (wird je mit dem falschen Suchtext oder ohne Filter gesucht? dritte Suche?).
3. `vaultRetrieve.ts`: die neue „nichts gefunden“-Regel bei leerem `staleFiles` — verdeckt sie
   einen Fall, der „keine frische Quelle“ bleiben müsste?
4. Datenweg: gelangen Pfade aus dem Tagesprotokoll oder `scopeAt` an das Modell oder in die
   Cloud? Stimmen die Freigabetexte mit dem überein, was gesendet wird?
5. Speicherformat: laden alte Gespräche unverändert; lehnt das strenge Laden Unbekanntes ab?
6. Notiz-Chat: `searchVaultWithoutScope` bei laufender Anfrage, Vault-Wechsel, altem Verlauf.

### Runde 4 — Antworten auf F27–F31 (05.12.2026)

Alle fünf am Code nachvollzogen, keiner abgelehnt, alle behoben.

- **F27 — behoben.** `seit`, `vor`, `nach`, `since`, `before`, `after` vor einer Zeitwendung
  sperren den Filter (`NEGATIVE_BEFORE`). „Seit <Wochentag>“ hat ein eigenes Muster und bleibt.
  Bewusst die enge Lösung: „seit gestern“ läuft ohne Zeitraum wie vor dieser Funktion, statt
  einen neuen offenen Zeitraum einzuführen.
- **F28 — behoben.** Einfache Anführungszeichen (`'…'` nur an Wortgrenzen, `‚…‘`, `‘…’`)
  zählen als Zitat. Zitate und Abschnittstitel werden aussortiert, **bevor** gezählt wird: eine
  echte Zeitangabe neben einem zitierten Titel gilt.
- **F29 — behoben.** `TOPIC_FREE` um englische Grundformen und `gab`, `lag`, `geschehen`,
  `erledigt`, `geschafft` ergänzt; Tests mit den genannten Fragen.
- **F30 — behoben.** (a) Eine Umschreibung ohne eigenes Thema wird verworfen, bevor die Probe
  läuft — es gilt die getippte Frage. (b) Der Satz bei „brauche ein Thema“ behauptet nicht mehr,
  es sei kein Modell gefragt worden; er sagt: nicht gesucht, keine Antwort erzeugt.
- **F31 — behoben.** Der Notiz-Chat übernimmt den Zeitraum auch bei „keine frische Quelle“.

Nachmessung nach den Korrekturen: Zeiterkennung 42 von 42, Tuning-Set 0 abweichende Fälle,
Typprüfung, 5000 Tests und Build ohne Fehler. Eine weitere Prüfrunde lief nicht.

### Runde 5 — Antworten auf F32–F33 und Prüfung am Bildschirm (05.12.2026)

- **F32 — angenommen, behoben.** `NEGATIVE_BEFORE` lässt zwischen Präposition und Wendung einen
  Artikel zu (`der|dem|den|zur|zum|zu|the`). „seit der / vor der / nach der / bis zur / ab der
  letzten Woche“ lösen keinen Zeitraum mehr aus. Fünf Testfälle ergänzt.
- **F33 — angenommen, behoben.** Beide Muster für einfache Anführungszeichen lassen einen Apostroph
  mitten im Wort zu; das schließende Zeichen darf nicht vor einem Buchstaben stehen. Zwei Testfälle.
- **Zusatz aus der Bildschirmprüfung:** Das kleine Modell nannte in der Antwort einen selbst
  errechneten, falschen Zeitraum („28.11.–04.12.“), obwohl die App den richtigen anzeigt. Der
  Zeitblock im Prompt sagt jetzt: Zeitraum und heutiges Datum nicht wiederholen. Der Prompt ohne
  Zeitraum bleibt zeichengleich (Prüfsummentest grün).

**Prüfung am Bildschirm** (Dev-App mit eigenem Profil und Mini-Vault, sechs Notizen, eingefrorenes
Tagesprotokoll, `bge-m3` + `qwen3.5:4b`, gesteuert über das DevTools-Protokoll):

| Fall | Petrol-Chat „Notizen“ | Notiz-Chat „Vault“ |
|---|---|---|
| „… in dieser Woche auseinandergesetzt?“ | Zeile „Zeitraum: 30.11.–05.12.2026“, zwei Quellen dieser Woche mit Grund („Notiz vom …“, „am … auf diesem Rechner bearbeitet“), Statusbericht W22 fehlt | gleich |
| Knopf „Ohne Zeitraum suchen“ | neue Antwort ohne Zeitraumzeile, vier Quellen inkl. W22 | gleich |
| „Was habe ich heute gemacht?“ | Satz „brauche ich ein Thema“, kein Modell gefragt | gleich |
| „… gestern zum Verleih der Beamer …?“ | „Für 04.12.2026 … nichts Passendes“, Knopf „Ohne Zeitraum suchen“ | gleich |
| „Abschnitt Diese Woche des Statusberichts“ | kein Zeitraum, W22 zitiert | über IPC geprüft |
| „… diese Woche geändert?“ | — | Änderungshinweis gesetzt (IPC) |

Nicht am Bildschirm gezeigt: der Hinweis bei veraltetem Index (nur Unit-Tests).

**Antworten mit dem kleinen Modell** (`qwen3.5:4b`, echter Vault, 22 Zeitfragen): Die Ausgangsfrage
wird nur aus Quellen der laufenden Woche beantwortet. Die Handbewertung mit dem großen Modell steht
aus (Regel: keine schweren Läufe, während der Nutzer arbeitet).

### Antwort auf F35–F42 (10.12.2026, Stufe 2)

Alle acht Befunde im Code gegengeprüft; keiner abgelehnt, zwei Teilpunkte bewusst offen.

- **F35 [ADRESSIERT]** — `answerForCards` liefert `localOnly` (Antwort trägt `overviewRead`);
  `petrol-conv-flashcards` lehnt bei `localOnly` und Cloud-Weg ab, bevor die Freigabe
  „Notizen im Chat“ überhaupt gefragt wird. Test in `conversation.vault.test.ts`. Der Knopf
  bleibt sichtbar; die Ablehnung kommt als Meldung aus dem Main (dort sitzt die Grenze).
- **F36 [ADRESSIERT]** — `questionTime` läuft in `runVaultTurn` jetzt VOR dem Umschreiben. Eine
  ausdrückliche Überblicksfrage (`asksForOverview`: alles, vorgefallen, Zusammenfassung …) wird
  nicht umgeschrieben, also geht dafür auch kein Aufruf an ein Modell; ein knappes „Und diese
  Woche?“ wird weiter umgeschrieben (F30). Die Sätze über der Liste behaupten nicht mehr „kein
  Modell gefragt“. Test: Folgefrage über die Cloud → kein Aufruf, kein Lesen.
- **F37 [ADRESSIERT]** — `main/rag/overviewPaths.ts` (`resolveOverviewNote`): nach `realpath`
  im Vault, Endung `.md`, kein verstecktes Segment (lexisch UND am Ziel), Datei, höchstens 2 MB.
  Genutzt von `noteExists` und vom Leser. `isOverviewPath` filtert dieselben Pfade schon beim
  Sammeln. `isDerivedAiNote` wird nie zur Quelle. Tests mit echten Symlinks. Das Tagesprotokoll
  selbst schreibt unverändert (gefiltert wird beim Lesen); gespeicherte Chat-Antworten stehen
  weiter in der LISTE, nur nicht in der Zusammenfassung.
- **F38 [ADRESSIERT]** — `overviewBudgetFor(contextTokens, …)` und `overviewPlan` rechnen
  Quellenköpfe und den festen Promptteil mit; der Leser bekommt das Modell des lokalen Wegs.
  8k-Fenster → 15 468 Zeichen, 28 Notizen. Folge: höchstens 44 statt 60 Notizen im vollen
  Budget. Surrogatpaar-Schnitt behoben. Rest: wechselt das Modell zwischen Lesen und Senden
  auf ein kleineres, gilt noch das Budget des ersten; `num_ctx` wird weiter gesetzt.
- **F39 [ADRESSIERT]** — Kürzel aus zwei Großbuchstaben und „Waren“ mitten im Satz zählen als
  Thema; `from`/`that` sind themenfrei; die Ganzfrage-Ausnahme gilt nur, wenn im Zitat eine
  Frage oder Aufforderung steht, und verträgt ein Satzzeichen dahinter. Alle Beispiele als
  Tests. Nicht geändert: „Welche Zusammenfassung habe ich diese Woche geschrieben?“ bleibt
  themenlos — die Liste der Woche ist dort die brauchbare Antwort.
- **F40 [ADRESSIERT]** — Existenzprüfung asynchron in Paketen zu 50, Grenze 2000, ungeprüfter
  Rest fällt weg statt nachzurücken; Zusammenführen ohne Rücksicht auf Groß-/Kleinschreibung.
- **F41 [ADRESSIERT]** — Liste kennt ihren Vault (Notiz-Chat), meldet „anderer Vault“ und
  „ließ sich nicht öffnen“, zeigt den Pfad als Tooltip; `openVaultNote` prüft den Vault nach
  dem Laden erneut.
- **F42 [TEILWEISE]** — Pfadlänge 1024 angeglichen. Offen und so gewollt: eine Überblicks-Quelle
  springt nach einer Änderung der Notiz auf Zeile 1 mit Hinweis (sicher, ungenau). Offen: der
  Quellenklick lädt eine noch nicht geladene Notiz nicht nach — die Liste darunter öffnet sie.

### Antwort auf F43–F45 (10.12.2026, Nachprüfung)

- **F43 [ADRESSIERT]** — `asksForOverview` läuft ohne den Auftragswort-Filter; „zusammenfassen“,
  „fasse“, „summarize“ ergänzt; die vier Sätze sind Tests.
- **F44 [ADRESSIERT]** — Gesprächskürzel (`OK`, `HI`, `PS` …) zählen nicht als Thema; ein
  Fragezeichen hinter dem schließenden Anführungszeichen macht den Inhalt zur Frage.
- **F45 [TEILWEISE]** — Backslash-Pfade weist `isOverviewPath` ab; LM Studio bekommt bei einer
  Zeitraum-Zusammenfassung die Nur-lokal-Meldung. Nicht geändert: das Lesen über ein offenes
  Datei-Handle (auf einem Einzelplatzrechner theoretisch) und `vaultPath` im Petrol-Chat — dort
  käme der Wert aus demselben Bestand, gegen den geprüft wird, der Vergleich wäre immer wahr.

## Status

- 04.12.2026 — Plan geschrieben, wartet auf die Prüfung durch agy. Nichts gebaut.
- 04.12.2026 — Runde 1: agy F01–F12, alle im Code gegengeprüft, keiner abgelehnt. Rev. 2
  geschrieben (Tagesprotokoll statt mtime, enge Erkennung, Notizdatum-Reparatur als Stufe 0).
  Runde 2 läuft. Nichts gebaut.
- 05.12.2026 — Runde 2: agy F13–F20, gegengeprüft, keiner abgelehnt. Nutzerentscheidung: drei
  Vereinfachungen (Rev. 3), keine dritte Planrunde. **Stufe 0 gebaut, nicht committet**; Runde 3
  prüft den Code. Stufe 1 (Zeitfilter) nicht begonnen.
- 05.12.2026 — Runde 3: agy F21–F26 zum Code von Stufe 0, gegengeprüft, alle behoben.
  Nutzerauftrag „baue das fertig“: **Stufe 1 gebaut, nicht committet.** Retrieval gemessen
  (Tuning-Set unverändert, Zeiterkennung 42/42); offen sind die Handbewertung mit dem
  Antwortmodell, die Prüfung am Bildschirm und der Neuaufbau des echten Index. Runde 4 prüft den
  Code von Stufe 1. Stufe 2 (Liste für Fragen ohne Thema) nicht begonnen.
- 05.12.2026 — Runde 4: agy F27–F31 zum Code von Stufe 1, gegengeprüft, alle behoben und
  nachgemessen. Nicht committet. Offen: Handbewertung mit dem Antwortmodell, Prüfung am
  Bildschirm, Neuaufbau des echten Index, Abnahme durch den Nutzer.
- 05.12.2026 — Runde 5: agy-Nachprüfung F32–F33, beide behoben. Beide Chats am Bildschirm geprüft
  (Testprofil, Mini-Vault). Typprüfung und 5007 Tests grün. Nicht committet. Offen, jeweils Schritt
  des Nutzers: Neuaufbau des echten Index nach dem Start der neuen Fassung, Handbewertung mit dem
  großen Modell, Abnahme und Commit.
- 10.12.2026 — Nutzerbefund am echten Vault (installierte 1.4.23): „was ist gestern alles vorgefallen
  durchsuche alle relevanten Dokumente und gebe mir eine Zusammenfassung“ → „nichts Passendes
  gefunden“; dasselbe für „diese Woche“. Nachgemessen: Zeitraum erkannt, bester Treffer 0,456 bzw.
  0,486 (Schwelle 0,50); die Frage galt wegen „vorgefallen/durchsuche/alle/relevanten/Dokument“ als
  Frage mit Thema. Das Tagesprotokoll kannte für den 07.–09.12. 67 Notizen, 64 davon Mail-Notizen
  (vom Index ausgeschlossen). **Stufe 2 gebaut, nicht committet:** Wortliste erweitert, Liste der
  Notizen des Zeitraums nach Tagen (ohne Modell, auch nicht indexierte Ordner), in beiden Chats.
  Gegenprobe mit den echten Daten: gestern 19 Notizen, diese Woche 71, je rund 10 ms. Zeit-Prüfset
  unverändert 42/42, Trefferwerte unverändert. Offen: Prüfung am Bildschirm (Dev-App des Nutzers
  lief in einer Videokonferenz und wurde nicht neu gestartet), Prüfer, Entscheidung des Nutzers zu
  einer Zusammenfassung durch ein Modell. „Diesen Monat“ bewusst weiter nicht erkannt.
- 10.12.2026 — Nutzerentscheidung: Zusammenfassung ja, Mail-Inhalte „nie in die Cloud“. **Gebaut,
  nicht committet:** Im Petrol-Chat fasst ein lokales Modell die Notizen des Zeitraums zusammen
  (`main/rag/overviewHits.ts`: Notizanfänge als Quellen, danach der unveränderte Antwortkern). Auf
  dem Cloud-Weg werden die Notizen nicht gelesen; es bleibt bei der Liste mit Hinweis. Ein echter
  Lauf mit den Daten vom 09.12. (qwen3.8:27b-mlx): 19 von 19 Notizen gelesen, 18 509 Zeichen Prompt,
  6 320 Token, 57 s, gegliederte Antwort, 4 Quellen zitiert, Satzprüfung 4 hoch, 1 niedrig, 1 ohne
  Nummer (Einleitungssatz). Typprüfung, Tests und Build grün. Offen: Prüfung am Bildschirm, Prüfer,
  eine Woche mit 71 Notizen (dann 400 Zeichen je Notiz, 60 gelesen) ist nicht gemessen, der
  Notiz-Chat zeigt weiter nur die Liste.
- 10.12.2026 — Prüfung am Bildschirm (Dev-App, Testprofil, Computer-Use). Befund: die Frage des
  Nutzers stand als Ganzes in Anführungszeichen (aus einem Beispiel kopiert) und lief deshalb ohne
  Zeitraum durch die normale Suche. Behoben: umschließen die Anführungszeichen die ganze Frage,
  ist das kein Zitat (`inQuotes`, Tests). Danach gesehen: „heute“ mit einer frisch angelegten
  Notiz → Zusammenfassung in 8 s mit Quelle, Grundlage „1 von 1 gelesen“, Notizliste aufklappbar,
  Klick öffnet die Notiz; „gestern“ ohne Einträge → fester Satz, kein Modell. Nachgezogen: „1 Notiz“
  statt „1 Notizen“, kein „Ohne Zeitraum suchen“ an einer Zusammenfassung. Nicht am Bildschirm
  geprüft: der Cloud-Weg (im Testprofil ist „Notizen im Chat“ für den Anbieter nicht freigegeben,
  und die Freigabe wurde nicht erteilt) — er ist über Tests belegt.
- 10.12.2026 — Runde 6: agy F35–F42 zur Stufe 2 (vier davon schwer: Lernkarten über die Cloud,
  Umschreib-Aufruf vor der Zeitprüfung, Pfade in versteckte Ordner, Kontextfenster). Alle
  gegengeprüft, behoben und getestet; F42 teilweise. Nachprüfung läuft.
- 10.12.2026 — Runde 7: agy-Nachprüfung F43–F45, kein Release-Blocker, „kein Cloud-Abfluss von
  Notizinhalten oder Zusammenfassungen mehr auffindbar“. F43/F44 behoben, F45 teilweise.
  Typprüfung, 5290 Tests, Build grün; Zeit-Prüfset am echten Index 42/42.
