# Windows: übertragene Modellbewertungen und Speicherbild für Grafikspeicher

Prüfer dieser Runde: **agy**. Der Abschnitt heißt weiter „Codex-Findings“, weil
`scripts/pruefgrenze.sh` genau diese Überschrift erwartet.

## Aufgabe

Zwei Änderungen vom 01.12.2026 adversarial prüfen. Stand: Commit `9ab12157` plus uncommittete
Änderungen im Arbeitsbaum. Anlass: Der Nutzer hat 1.4.14 unter Windows (NVIDIA-Grafikkarte, Ollama
mit GGUF-Modellen) getestet. Dabei fielen zwei Dinge auf: (a) in der Modell-Kompatibilitätsmatrix
waren fast alle Chips grau („ungetestet“), weil nur die Mac-Fassungen (`-mlx`, `nvfp4`) gemessen
sind; (b) unter Einstellungen → KI → Agent-Fähigkeiten fehlte das Speicherbild ganz.

### Änderung A — Mac-Messung auf GGUF-Fassungen übertragen

Nutzerentscheidung: keine neuen Messungen unter Windows, sondern die Mac-Bewertung übertragen.
Hat ein Modell keinen eigenen Eintrag, erbt es die Bewertung der Mac-Fassung gleicher Familie und
Größe, die sich nur in `mlx`/`bf16`/`fp16`/`f16`/MoE-Kennzeichen (`a3b`, `a5b`) unterscheidet —
nur bei genau einem Kandidaten. Der erste Grund im Verdict sagt dann „übertragen“. Rot wird mit
übertragen, der Hard-Lock (`isHardLocked`) greift also auch für die Windows-Fassung.

### Änderung B — Speicherbild unter Windows/Linux

Bisher nur macOS auf Apple Silicon (gemeinsamer Speicher). Jetzt:
- Windows/Linux **mit NVIDIA-Karte**: Balken = Grafikspeicher aus `nvidia-smi` (mehrere Karten
  addiert). Ist das Modell geladen, zählt der Prozessoranteil aus `/api/ps` (`size − size_vram`)
  als Überhang („Läuft auf dem Prozessor“), dazu ein Satz „Ollama rechnet gerade N % auf dem
  Prozessor“. Mindestanteil anderer Programme 0,5 GB statt 2 GB.
- **ohne NVIDIA-Karte**: Arbeitsspeicher (`os.totalmem() − os.freemem()`); meldet Ollama dann
  trotzdem einen Grafikanteil (AMD/Intel), gibt es kein Bild.
- Keine Ollama-Vorausrechnung, keine eigene Messreihe; Kosten je Token aus dem Modellaufbau
  (`kvBytesPerTokenFromShow`). „Platz schaffen“ (Programme beenden) bleibt macOS-only.

Worauf es ankommt (bitte gezielt angreifen):

1. **A — falsche Übertragung.** Kann ein Modell eine Bewertung erben, die nicht zu seinen Gewichten
   gehört? Fine-Tunes (`-abliterated`, `-instruct`, `-coder`), andere Größen, `:latest`, Cloud-Tags,
   LM-Studio-IDs, Tags mit anderer Quantisierung (`q8_0`, `q4_k_m`), `a\d+b` als Teil eines anderen
   Namens. Kann die Übertragung einen **echten** Eintrag (auch `untested`) oder `latestSizeFallback`
   überdecken? Greift der Hard-Lock korrekt und ist die Kennzeichnung im UI sichtbar (wo erscheint
   `reasons[0]`)?
2. **B — Richtigkeit der Rechnung.** `usedBytes = vramUsed + offloaded`, `loadedBytes = size`:
   stimmen `otherBytes`, `modelBytes`, `freeBytes`, Balken (`memoryBar`) und `reliefPlan` für
   geladen/ungeladen, teil-ausgelagert, mehrere geladene Modelle, mehrere Karten (Ollama verteilt
   nicht immer auf alle), `nvidia-smi` meldet MiB? Ist `impossible: 'memory'` mit 0,5 GB Mindestanteil
   die richtige Aussage für eine Grafikkarte, auf der Ollama den Rest ja trotzdem rechnet?
   GGUF belegt das Fenster beim Laden — wird der Kontext doppelt gezählt, wenn geladen?
3. **B — Messung/Plattform.** `execFile('nvidia-smi.exe')` unter Windows (PATH, Laufzeit, Fehler);
   WSL, Linux ohne Treiber, Laptops mit Optimus; `os.freemem()` unter Windows/Linux als „frei“.
   Kann die Karte unter Windows falsche Zusagen machen („passt“), wo es nicht passt?
4. **B — Oberfläche.** Bleiben unter Windows irgendwo Mac-Texte stehen (macOS, Auslagerung,
   „Platz schaffen“, Programme beenden)? Wird die macOS-only-Relief-Funktion unter Windows
   irgendwo doch erreichbar (IPC `note-agent-memory-relief-quit`/`-reopen`)? Fehlen EN-Texte?
5. **Regressionen auf dem Mac**: ändert sich durch `minOtherBytes` oder `kind` etwas am bisherigen
   Mac-Verhalten? Alte Zwischenstände im Renderer-Cache ohne `minOtherBytes`/`kind`?

**Kein Code-Edit, kein Commit, kein Push.** Findings nur in diese Datei, Abschnitt „Codex-Findings“.

## Kontext/Anker

Änderung A:
- `app/src/shared/modelCompatibility.ts:930-933` — Aufruf nach `latestSizeFallback`
- `app/src/shared/modelCompatibility.ts:940-962` — `TRANSFER_DROPPABLE`, `TRANSFERRED_VERDICT_REASON`, `macMeasurementTransfer`
- `app/src/shared/modelCompatibility.ts:755-770` — Kommentar zur Kanonisierung
- `app/src/shared/modelCompatibility.ts:870` — `latestSizeFallback`
- `app/src/shared/modelCompatibility.test.ts:373` — neue Tests
- `CLAUDE.md` Abschnitt „Modell-Kompatibilitäts-Matrix“, Bullet Kanonisierung

Änderung B:
- `app/src/shared/memoryPicture.ts:28` — `nvidiaSmiMemory`
- `app/src/shared/memoryPicture.ts:311-377` — `minOtherBytes`, `MIN_OTHER_GPU_BYTES`, `memoryPicture`
- `app/src/shared/memoryPicture.ts:429` — `reliefPlan` (`impossible`)
- `app/src/main/noteAgent/memoryPicture.ts:131-187` — Ergebnis-Typ, `readDiscreteMemoryPicture`, Plattformweiche
- `app/src/main/noteAgent/localContext.ts:36-62` — `loadedModelFromPs` (`size`, `size_vram`)
- `app/src/main/noteAgent/ipc.ts:347-380` — IPC-Handler Speicherbild und Relief
- `app/src/renderer/utils/memoryPictureClient.ts` — `kind`, `offloadedBytes`, Cache
- `app/src/renderer/components/Settings/MemoryPictureCard.tsx:97,110-115,229-301` — Weiche, Texte, Prozessoranteil
- `app/src/renderer/components/Agent/ContextWindowRow.tsx:52-125` — Modell-Menü
- `app/src/renderer/utils/i18n/settingsPages.ts` (`settings.memoryPicture.*Gpu`, `hintRam`, `onGpu`, `offloadGpu`, `reliefNothingOther`), `app/src/renderer/utils/i18n/agentCard.ts` (`agentCard.context*Gpu`, `contextDetails`)
- `app/src/shared/memoryPicture.test.ts` — Abschnitt „Grafikspeicher (Windows/Linux mit NVIDIA)“
- `.claude/rules/note-agent.md` — Absatz „Speicherbild“

Vorgeschichte: `docs/codex-collab/speicherbild.md` (agy F01–F22 zur Mac-Fassung).

## Codex-Findings

Kurzer Hinweis zu Prüfpunkten ohne Befund:
- **Prüfpunkt 5 (Regressionen auf dem Mac):** ohne Befund. `memoryPicture()` und `reliefPlan()` fallen ohne `minOtherBytes` weiter auf `MIN_OTHER_BYTES` (2 GB) zurück (`app/src/shared/memoryPicture.ts:358,429`), der Apple-Silicon-Pfad setzt `kind: 'unified'` und `offloadedBytes: null` (`app/src/main/noteAgent/memoryPicture.ts:214-224`), der Intel-Mac-Pfad bleibt bei `{ supported: false, reason: 'platform' }` (`memoryPicture.ts:188`), und `cache` in `app/src/renderer/utils/memoryPictureClient.ts:28,62` ist rein im Arbeitsspeicher und setzt stets `kind: res.kind ?? 'unified'`.
- **EN-Übersetzungen (Teil von Prüfpunkt 4):** ohne fehlende Schlüssel — alle neuen `...Gpu`- und `ram`-Keys in `settingsPages.ts` und `agentCard.ts` sind in `de` und `en` vollständig und typgeprüft (`Record<keyof typeof de, string>`).

### F01 — `macMeasurementTransfer` überträgt ungerichtet (auch von GGUF, über 16-Bit→4-Bit-Sprünge und fremde MoE-/Dense-Architekturen) mit falschem „MLX“-Hinweis
Schwere: hoch
Stelle: app/src/shared/modelCompatibility.ts:948-962
Status: [OFFEN]
`macMeasurementTransfer()` prüft weder, ob der Matrix-Kandidat tatsächlich eine Mac-/MLX-Messung ist, noch unterscheidet die Funktion die Richtung beim Abwerfen von `TRANSFER_DROPPABLE = /^(?:mlx|bf16|fp16|f16|a\d+b)$/` (`modelCompatibility.ts:948,952-958`). Dadurch entstehen drei konkrete Fehlübertragungen:
1. **GGUF-Einträge als „Mac-Fassung (MLX)“ gestempelt:** Anfragen wie `qwen3.5:4b-fp16`, `qwen3.5:4b-bf16`, `ministral-3:8b-f16` oder `llama3.1:8b-bf16` matchen den GGUF-Matrix-Eintrag (`qwen3.5:4b`, `ministral-3:8b`, `llama3.1:8b`) und hängen `TRANSFERRED_VERDICT_REASON` („Gemessen an der Mac-Fassung (MLX) …“, `modelCompatibility.ts:949`) an — sachlich falsch.
2. **Architektur-Verwechslung durch beidseitiges Streichen von `a\d+b`:** Weil `core()` auf beiden Seiten (`parts.variants` und `e.parts.variants`) `a\d+b` entfernt, erbt ein MoE-Modell wie `qwen3.8:27b-a3b` oder `llama3.1:8b-a2b` das Verdict eines dichten Modells (`qwen3.8:27b-mlx` bzw. `llama3.1:8b`), und ein anderes MoE-Modell gleicher Gesamtgröße (`qwen3.6:35b-a8b`) erbt das Verdict von `qwen3.6:35b-a3b-nvfp4` — obwohl es sich um andere Gewichte handelt.
3. **16-Bit-BF16 → niedrig quantisiert (auch in `damageRelevant`-Modulen):** `qwen3.5:9b-mlx-bf16` (16 Bit) ist in `dashboard-snapshot` (`damageRelevant: true`, `modelCompatibility.ts:497-501`) `green`. Über `TRANSFER_DROPPABLE` und `isPostSizeNoiseToken` (`modelCompatibility.ts:785-786`, das auch `q2_k`/`iq1_s` abwirft) erben sowohl 4-Bit-MLX (`qwen3.5:9b-mlx` auf dem Mac!) als auch stark quantisierte GGUF-Tags (`qwen3.5:9b`, `qwen3.5:9b-q2_k`, `qwen3.8:27b-iq1_s`) dieses `green` trotz des 4×- bis 8×-Genauigkeitssprungs.

Vorschlag: Übertragung strikt einseitig fassen (Kandidat trägt Mac-Format `mlx`/`nvfp4`, Anfrage nicht); `a\d+b` höchstens auf Kandidatenseite tolerieren, wenn die Anfrage gar kein `a\d+b` enthält (niemals `a8b` auf `a3b` oder `a3b` auf ein dichtes Modell abbilden); bei `bf16`/`fp16`/`f16` den Präzisionssprung nicht still unter „(MLX)“ verstecken bzw. extreme Quantisierungen (`q2`/`iq1`/`iq2`) nicht über `isPostSizeNoiseToken` verwerfen.

### F02 — Stille Übertragung ohne Hinweis bei `nvfp4`-Einträgen (`inkling-2-mini:26b-a5b`, `qwen3.6:35b-a3b-q4_k_m`)
Schwere: mittel
Stelle: app/src/shared/modelCompatibility.ts:788,923-927
Status: [OFFEN]
`isPostSizeNoiseToken()` verwirft `nvfp4` (`modelCompatibility.ts:788`). Dadurch kanonisieren `inkling-2-mini:26b-a5b-nvfp4` und `qwen3.6:35b-a3b-nvfp4` auf `inkling2mini:26b:a5b` bzw. `qwen3.6:35b:a3b`. Fragt ein Windows-Nutzer `inkling-2-mini:26b-a5b`, `inkling-2-mini:26b-a5b-q4_k_m`, `qwen3.6:35b-a3b` oder `qwen3.6:35b-a3b-q8_0` ab, greift bereits `canonicalIndexFor()` in `modelCompatibility.ts:924-927` — **vor** `macMeasurementTransfer()`. Die GGUF-Fassung erbt das `nvfp4`-Verdict also still **ohne** `TRANSFERRED_VERDICT_REASON`, während `inkling-2-mini:26b` (ohne `-a5b`) über `macMeasurementTransfer()` läuft und den Hinweis bekommt. Der neue Test in `app/src/shared/modelCompatibility.test.ts:383` prüft für `inkling-2-mini:26b-a5b` nur `.verdict` und übersieht, dass `macMeasurementTransfer()` dabei gar nicht durchlaufen wird.

Vorschlag: `nvfp4` (und `mxfp4`) nicht in `isPostSizeNoiseToken` verwerfen, sondern als Variante behalten und erst in `macMeasurementTransfer()` gezielt zulassen, damit GGUF-Fassungen von `nvfp4`-Messungen konsistent den Übertragungshinweis tragen; den Test in `modelCompatibility.test.ts:383` auf `reasons[0] === TRANSFERRED_VERDICT_REASON` erweitern.

### F03 — `TRANSFERRED_VERDICT_REASON` an `reasons[0]` verdrängt echte Warnungen in `EmailSettingsTab` und erzeugt Widersprüche im `DetailDrawer`
Schwere: mittel
Stelle: app/src/renderer/components/Settings/EmailSettingsTab.tsx:247-250
Status: [OFFEN]
Weil `macMeasurementTransfer()` den Übertragungshinweis an Index 0 voranstellt (`app/src/shared/modelCompatibility.ts:961`), treten an drei UI-Stellen Sichtbarkeits- und Konsistenzprobleme auf:
1. **`EmailSettingsTab.tsx:249`** zeigt im `StatusChip` ausschließlich `analysisVerdict.reasons[0]` an (`... && \` — ${analysisVerdict.reasons[0]}\``). Bei jedem übertragenen `yellow`-Modell (z. B. `qwen3.5:9b` mit „Richtungs-Erkennung (for_whom) nur 63 %“ oder `inkling-2-mini:26b` mit „needs_reply nur ~53 % richtig“) verdrängt der Übertragungssatz den eigentlichen Warngrund vollständig — der Nutzer erfährt dort nicht mehr, warum das Modell nur gelb ist.
2. **`ActiveModelStatusBadge` (`app/src/renderer/components/Settings/ModelCompatibilitySection.tsx:327-348`)** und **`ActiveModelBadge` (`app/src/renderer/components/Shared/ActiveModelBadge.tsx:73,91-129`)** zeigen auf den Chips selbst keinen Unterschied zu direkt gemessenen Modellen; `reasons[0]` erscheint nur im HTML-`title`-Tooltip.
3. **`DetailDrawer` (`ModelCompatibilitySection.tsx:199-260`)** rendert `v.reasons` gar nicht, übernimmt aber `v.metrics` und `v.notes` der Mac-Fassung unverändert unter dem GGUF-Modellnamen. Für `qwen3.5:9b` (GGUF Q4) zeigt `DetailDrawer` dadurch `~18 GB` RAM aus `qwen3.5:9b-mlx-bf16`, während `ModelRamWarning` in derselben Zeile (`ModelCompatibilitySection.tsx:129`, über `getModelRamGb` → `estimateModelRamFromName`) mit ~7,3 GB rechnet.

Vorschlag: Die Übertragung als eigenes Feld am `ModelVerdict` führen (z. B. `transferredFrom?: string`) statt `reasons[0]` zu belegen; in `EmailSettingsTab` den ersten fachlichen Grund beibehalten, am Chip einen sichtbaren Marker ergänzen und im `DetailDrawer` fremde Mac-Metriken (`ramGigabytes`, `latencySecondsPerRun`) als Werte der Quellfassung markieren oder ausblenden.

### F04 — Hard-Lock-Test für übertragene `red`-Verdicts bricht ohne Assertion als No-op ab
Schwere: mittel
Stelle: app/src/shared/modelCompatibility.test.ts:386-391
Status: [OFFEN]
Der Test `'ein red überträgt sich mit — der Hard-Lock greift auch auf der GGUF-Fassung'` sucht in `MODEL_COMPATIBILITY.modules['task-extraction']` nach einem `-mlx`-Eintrag mit `verdict === 'red'` und beendet sich bei `if (!mlxRed) return` (Zeile 389). In `task-extraction` existiert jedoch kein einziger `red`-Eintrag (`app/src/shared/modelCompatibility.ts:329-398`, vgl. Kommentar Zeile 983); im zweiten `damageRelevant`-Modul `dashboard-snapshot` ist der einzige `red`-Eintrag `llama3.1:8b` (kein `-mlx`). Der Test wird also stets mit null ausgeführten Assertions grün und deckt `isHardLocked` auf übertragenen Verdicts faktisch nicht ab.

Vorschlag: Den stillen `if (!mlxRed) return`-Ausstieg entfernen, `expect.assertions(1)` setzen und den Hard-Lock-Pfad deterministisch prüfen (z. B. über einen expliziten Testfall mit injiziertem Matrix-Eintrag oder abstrahiertem Lookup).

### F05 — `minOtherBytes`-Clamp auf NVIDIA-GPU stiehlt `modelBytes`, führt zu >100 % Prozessoranteil und bläht `memoryBar` auf
Schwere: hoch
Stelle: app/src/shared/memoryPicture.ts:360-366,474-476
Status: [OFFEN]
In `app/src/main/noteAgent/memoryPicture.ts:156,165-167` wird für NVIDIA-GPUs `usedBytes = gpu.usedBytes + offloaded`, `loadedBytes = loaded.sizeBytes` und `minOtherBytes = MIN_OTHER_GPU_BYTES` (0,5 GB) übergeben. In `shared/memoryPicture.ts:360-365` rechnet `memoryPicture()` dann `otherBytes = Math.max(minOtherBytes, input.usedBytes - input.loadedBytes)` und anschließend **`modelBytes = input.usedBytes - otherBytes`**.
Sobald andere Programme auf der NVIDIA-Karte weniger als 0,5 GB belegen — Regelfall auf Windows-Optimus-Laptops (Desktop/DWM läuft auf der iGPU → 0 MB Fremdbelegung auf der dGPU), auf Zweitkarten und auf vielen ruhigen Desktops — klemmt Zeile 361 `otherBytes` auf 0,5 GB hoch und zieht die Differenz direkt von `modelBytes` ab. Folgen:
1. **Prozessoranteil > 100 % im UI (`app/src/renderer/components/Settings/MemoryPictureCard.tsx:266`):** Der Prozentsatz rechnet `Math.round((offloadedBytes / picture.modelBytes) * 100)` statt über `loaded.sizeBytes`. Läuft ein 17-GB-Modell komplett auf der CPU (`vramBytes = 0`, `offloaded = 17 GB`) auf einer Optimus-Karte (`gpu.usedBytes = 0`), entsteht `otherBytes = 0,5 GB`, `modelBytes = 16,5 GB` → Anzeige: **„103 % des geladenen Modells“**. Bei einem 1-GB-Modell mit 0,7 GB Offload (`gpu.usedBytes = 0,3 GB`) wird `modelBytes = 0,5 GB` → **„140 %“**. Ist `gpu.usedBytes + offloaded < 0,5 GB`, wird `picture.modelBytes` sogar negativ.
2. **Aufgeblähter Bedarf in `memoryBar` (`shared/memoryPicture.ts:474-476`):** `context = Math.max(0, baseModelBytes + full - modelBytes)` schlägt jedes von `modelBytes` abgezogene Byte als zusätzliches `contextBytes` wieder drauf; `needed = otherBytes + modelBytes + context` liegt dadurch um bis zu +0,5 GB über dem realen Bedarf.
3. **Versatz zwischen `nvidia-smi` und `/api/ps`:** Ist `loaded.vramBytes` wegen zeitlich versetzter Abfrage oder Windows-WDDM-Shared-Memory leicht höher als `gpu.usedBytes`, schrumpft `modelBytes` zusätzlich.

Vorschlag: Auf `kind === 'gpu'` ist `loaded.sizeBytes` bekannt; `modelBytes` bei geladenem Modell nicht durch einen `minOtherBytes`-Clamp auf `otherBytes` verkürzen (`otherBytes = Math.max(0, gpu.usedBytes - loaded.vramBytes)`, `modelBytes = loaded.sizeBytes`), und den Prozentsatz in `MemoryPictureCard.tsx:266` gegen `loaded.sizeBytes` (mit Deckelung auf 100 %) berechnen.

### F06 — `impossible: 'memory'` mit 0,5-GB-Mindestanteil widerspricht auf derselben GPU-Karte einem zu 100 % im VRAM liegenden Modell
Schwere: hoch
Stelle: app/src/shared/memoryPicture.ts:427-429
Status: [OFFEN]
`reliefPlan()` markiert ein Fenster als `impossible: 'memory'`, sobald `allowedOtherBytes < picture.minOtherBytes` (`shared/memoryPicture.ts:429`, auf GPU also `< 0,5 GB`). Auf einer 12-GB-NVIDIA-Karte (etwa Optimus oder ruhiger Desktop mit 0,1 GB DWM), auf der ein geladenes Modell samt 32k-Kontext `11,7 GB` vollständig im VRAM belegt (`vramBytes = 11,7 GB`, `offloaded = 0`), ergibt sich `allowedOtherBytes = 0,3 GB < 0,5 GB` → `impossible: 'memory'`.
Die Karte zeigt dann zwei sich direkt widersprechende Meldungen untereinander:
- Kopfzeile (`app/src/renderer/components/Settings/MemoryPictureCard.tsx:151`, `tone="danger"`): *„Modell und ein volles Fenster von 32.768 Token brauchen zusammen **11,7 GB**, die Grafikkarte hat **12,0 GB**. Den Rest rechnet Ollama auf dem Prozessor, das ist deutlich langsamer.“*
- Direkt darunter (`MemoryPictureCard.tsx:267`, `tone="ok"`): *„Das geladene Modell liegt ganz im Grafikspeicher.“*
Auch `app/src/renderer/components/Agent/ContextWindowRow.tsx:114` behauptet dann „Passt nicht in den Grafikspeicher: … 11,7 GB von 12,0 GB. Den Rest rechnet Ollama auf dem Prozessor“ (ohne die versteckte 0,5-GB-Reserve zu nennen und ohne Link zur Detailkarte). Auf einer dedizierten Grafikkarte ist eine starre 0,5-GB-Systemreserve keine harte Unmöglichkeitsgrenze — erst `needBytes > totalBytes` erzwingt tatsächlich CPU-Offload.

Vorschlag: Auf `kind === 'gpu'` `impossible: 'memory'` erst bei `needBytes > totalBytes` auslösen (darunter bei knappem Rest `< 0,5 GB` als `tight` mit Hinweis auf fremde Grafikbelegung behandeln) und bei `offloaded === 0` keinen Prozessor-Überhang behaupten, solange das Zielfenster nicht größer als das geladene ist.

### F07 — `os.freemem()` unter Linux zählt den gesamten Page-Cache als „belegt“ → freie Rechner erscheinen als voll
Schwere: hoch
Stelle: app/src/main/noteAgent/memoryPicture.ts:172-183
Status: [OFFEN]
Im `ram`-Zweig berechnet `readDiscreteMemoryPicture()` die Belegung über `usedBytes: Math.max(0, totalBytes - os.freemem())` (`app/src/main/noteAgent/memoryPicture.ts:179`). Unter Linux liefert Node.js `os.freemem()` `sysinfo().freeram` (`MemFree`) und **nicht** `MemAvailable` aus `/proc/meminfo`. Da Linux nahezu den gesamten freien Arbeitsspeicher als jederzeit freigebbaren Page-Cache nutzt — erst recht, nachdem Ollama mehr GB große GGUF-Dateien von Platte gelesen hat —, meldet `os.freemem()` auf einem weitgehend leeren 32-GB-System typischerweise nur 1–2 GB. Das Speicherbild weist dann 30–31 GB als „System und Programme“ aus und markiert selbst kleine 4B-/8B-Modelle fälschlich als roten Überhang. Auf macOS wurde aus genau diesem Grund bewusst `vm_stat` statt `os.freemem()` verwendet (`memoryPicture.ts:190,201`).

Vorschlag: Unter Linux `/proc/meminfo` auslesen und `MemTotal - MemAvailable` (in Bytes) als `usedBytes` verwenden; `os.freemem()` nur als letzten Fallback nutzen.

### F08 — AMD-/Intel-GPU oder fehlgeschlagenes `nvidia-smi` fällt bei ungeladenem Modell still auf System-RAM zurück und verspricht fälschlich „passt“
Schwere: hoch
Stelle: app/src/main/noteAgent/memoryPicture.ts:171-183
Status: [OFFEN]
Die Schutzregel `if (loaded && loaded.vramBytes > 0) return { supported: false }` (`app/src/main/noteAgent/memoryPicture.ts:171`) greift nur, wenn genau das angefragte Modell **bereits geladen** ist. Im Normalzustand vor dem ersten Lauf — oder beim Prüfen eines anderen Modells im Picker — ist `loaded === null`. Selbst wenn ein anderes Modell in `/api/ps` gerade `size_vram > 0` meldet, verwirft `loadedModelFromPs()` (`app/src/main/noteAgent/localContext.ts:42`) alle anderen Einträge.
Auf jedem Windows-/Linux-Rechner mit AMD-Radeon- oder Intel-Arc-Grafikkarte (oder einer NVIDIA-Karte, deren `nvidia-smi.exe` nicht im `PATH` liegt oder in den Timeout läuft) fällt der Code deshalb still in `kind: 'ram'` mit `os.totalmem()` (z. B. 32 GB). Für ein 17-GB-Modell auf einer 8-GB-AMD-Karte verspricht die Oberfläche dann vor dem Start grün *„Ein volles Fenster von 32.768 Token passt rechnerisch“* (nur der blasse `hintRam`-Satz deutet an, dass das Bild abweichen kann) — und erst nach dem Start, wenn Ollama langsam auf die CPU auslagert, verschwindet die Karte plötzlich (`supported: false`).

Vorschlag: Bei fehlendem `nvidia-smi` zuerst alle Einträge aus `/api/ps` auf `size_vram > 0` prüfen; zusätzlich ohne positiven CPU-only-Nachweis (oder unter Windows über DXGI/WMI bzw. Ollama-Server-Log zur GPU-Erkennung) bei `kind: 'ram'` keine grüne „passt“-Zusage auf Basis des System-RAM aussprechen, solange eine nicht-NVIDIA-GPU im Spiel sein kann.

### F09 — GGUF-Kontextrechnung ignoriert `loaded.contextLength` und CUDA-Rechenpuffer: Fehlalarm nach größerem Lauf und Unterschätzung im ungeladenen Zustand
Schwere: mittel
Stelle: app/src/shared/memoryPicture.ts:363-366,470-476
Status: [OFFEN]
`ollamaLoadedModel()` liest `contextLength` aus `/api/ps` (`app/src/main/noteAgent/localContext.ts:47`), aber `readDiscreteMemoryPicture()` (`app/src/main/noteAgent/memoryPicture.ts:164-168`) gibt diesen Wert nicht weiter. Für GGUF-Modelle (die das eingestellte Fenster beim Laden fest reservieren und bei geändertem `num_ctx` neu laden) führt das zu drei Rechenfehlern:
1. **Fehlalarm nach größerem Lauf:** War das Modell zuvor mit 64k oder 128k geladen (z. B. nach Webrecherche) und der Nutzer stellt den Regler auf 32k, rechnet `memoryBar()` (`shared/memoryPicture.ts:474-476`) mit dem geladenen 64k-/128k-`modelBytes` und `context = 0` — die Karte kann 32k als Überhang/`impossible` melden, obwohl Ollama das GGUF-Modell bei 32k kleiner neu lädt.
2. **Unterschätzung bei kleinem geladenen Fenster (z. B. 4k-Standard):** `baseModelBytes + full - modelBytes` unterstellt, dass die gesamte Differenz `loaded.sizeBytes - weights` bereits KV-Cache ist. Tatsächlich stecken darin Rechen-/Graph-Puffer (`shared/memoryPicture.ts:90-91`), sodass der verbleibende Kontextbedarf um diesen Puffer zu niedrig ausfällt.
3. **Unterschätzung im ungeladenen Zustand:** Da `projection: null` ist, bleibt `bufferBytes = 0` (`shared/memoryPicture.ts:363`). CUDA-Kontext- und Rechenpuffer (bei größeren Modellen oft 1–2 GB über Gewichte + KV-Cache) fehlen vollständig — auf knappen 8-/12-GB-Karten meldet die Karte vor dem Laden „passt rechnerisch“, obwohl Ollama beim Laden auf die CPU überläuft.

Vorschlag: Für geladene GGUF-Modelle mit bekanntem `loaded.contextLength` den enthaltenen KV-Anteil (`loaded.contextLength * bytesPerToken`) abziehen, um den fixen Anteil (`weights + Puffer`) zu erhalten und jedes `targetTokens` realistisch als `fix + targetKv` zu rechnen; im ungeladenen Zustand zumindest klarstellen, dass Grafik-/Rechenpuffer nicht eingerechnet sind.

### F10 — `execFile('nvidia-smi.exe')` unter Windows ohne `windowsHide: true`, nur über `PATH` und häufiges Aufwecken von Optimus-GPUs per Hover
Schwere: mittel
Stelle: app/src/main/noteAgent/memoryPicture.ts:30-34,146-148
Status: [OFFEN]
1. **Konsolenfenster-Aufblitzen:** `run()` ruft `execFile(file, args, { timeout, maxBuffer: ... })` ohne `windowsHide: true` auf (`app/src/main/noteAgent/memoryPicture.ts:32`). Unter Windows kann jeder Aufruf von `nvidia-smi.exe` aus der GUI-App kurz ein schwarzes Konsolenfenster einblenden.
2. **Brüchige Pfadsuche:** `memoryPicture.ts:146` verlässt sich ausschließlich auf `PATH`. Bei Standard-/älteren NVIDIA- oder CUDA-Treibern unter Windows liegt `nvidia-smi.exe` in `C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe` (nicht zwingend im `PATH`), unter WSL2 in `/usr/lib/wsl/lib/nvidia-smi`. Schlägt `execFile` fehl, greift unbemerkt der RAM-Fallback (F08).
3. **GPU-Wakeup alle 10 s beim Überfahren:** `app/src/renderer/components/Agent/ContextWindowRow.tsx:65-70,81` löst bei `onPointerEnter` ab 10 s Alter eine frische Messung aus. Auf Windows-Optimus-Laptops weckt jeder `nvidia-smi.exe`-Start die schlafende NVIDIA-dGPU aus D3cold (1–3 s Verzögerung, erhöhter Stromverbrauch, Timeout-Risiko).

Vorschlag: `windowsHide: true` in `run()` setzen; unter Windows bekannte Standardpfade (`%SystemRoot%\System32\nvidia-smi.exe`, `%ProgramFiles%\NVIDIA Corporation\NVSMI\nvidia-smi.exe`) und unter Linux `/usr/lib/wsl/lib/nvidia-smi` als Fallback prüfen; das Hover-Neu-Messen in `ContextWindowRow.tsx` auf GPU-Plattformen deutlich drosseln oder an Öffnen/Button binden.

### F11 — `nvidiaSmiMemory` summiert mehrere NVIDIA-Karten flach und verheimlicht die Summierung im UI
Schwere: mittel
Stelle: app/src/shared/memoryPicture.ts:24-43
Status: [OFFEN]
`nvidiaSmiMemory()` addiert `memory.total` und `memory.used` über alle von `nvidia-smi` gemeldeten Karten (`shared/memoryPicture.ts:38-42`), und `readDiscreteMemoryPicture()` verwirft das zurückgegebene Feld `gpus` (`app/src/main/noteAgent/memoryPicture.ts:153-168`). Das suggeriert einen einzelnen zusammenhängenden VRAM-Pool und führt in mehreren realen Mehrkarten-Setups zu falschen „passt“-Aussagen:
- Ist Ollama über `CUDA_VISIBLE_DEVICES` auf eine Karte begrenzt oder steckt eine ältere, von Ollama ignorierte NVIDIA-Karte im System, zählt `nvidia-smi` deren VRAM mit.
- Bei ungleicher Belegung (z. B. Karte 0: 10/12 GB belegt, Karte 1: 0/8 GB) weist die Summe 10 GB frei aus, obwohl ein 9-GB-Modell auf keiner Karte zusammenhängend liegt und eine Aufteilung pro Karte zusätzlichen Overhead (CUDA-Kontext, Puffer) kostet.

Vorschlag: `gpus` bis in die UI durchreichen und bei `gpus > 1` im Hinweis offen sagen, dass der Balken die Summe aus N Karten zeigt und Ollamas Verteilung bzw. Kartenauswahl abweichen kann.

### F12 — `noTokens`-Text unter Windows/Linux verweist auf nie gelesene Ollama-Vorausrechnung; Ladezustand nennt „Arbeitsspeicher / ausgelagert“
Schwere: niedrig
Stelle: app/src/renderer/components/Settings/MemoryPictureCard.tsx:103,159-160
Status: [OFFEN]
`readDiscreteMemoryPicture()` übergibt immer `projection: null` (`app/src/main/noteAgent/memoryPicture.ts:166,180`); das Ollama-Log wird unter Windows/Linux nie ausgewertet. Liefert `/api/show` für ein Modell keine Architektur-Parameter (`architectureBytesPerToken === null`), greift `MemoryPictureCard.tsx:159-160` dennoch auf `settings.memoryPicture.noTokens` zurück (`app/src/renderer/utils/i18n/settingsPages.ts:42,466`: *„… steht hier erst, wenn Ollama für dieses Modell eine Speicherrechnung geliefert hat …“*), was unter Windows/Linux nie eintreten kann. Zudem zeigt `MemoryPictureCard.tsx:103` im Zustand `loading` und `noPicture` stets `settings.memoryPicture.hint` („Was der Arbeitsspeicher gerade trägt. Sobald ausgelagert wird …“), auch auf Systemen mit dedizierter Grafikkarte.

Vorschlag: Für `kind === 'gpu'`/`'ram'` einen passenden `noTokens`-Text („Kosten je Token aus dem Modellaufbau nicht ermittelbar“) verwenden und den Lade-/Leer-Hinweis neutral halten.

### F13 — `reopenAppsAfterRelief` fehlt der `darwin`-Guard: IPC startet unter Linux/Windows `/bin/ps`
Schwere: niedrig
Stelle: app/src/main/noteAgent/memoryRelief.ts:177-182
Status: [OFFEN]
Während `quitAppsForRelief()` direkt am Anfang `if (process.platform !== 'darwin') return { closed: [], failed: [] }` prüft (`app/src/main/noteAgent/memoryRelief.ts:110`), fehlt derselbe Guard in `reopenAppsAfterRelief()` (`memoryRelief.ts:177-182`). Beide IPC-Kanäle sind plattformübergreifend registriert (`app/src/main/noteAgent/ipc.ts:362-377`). Ein Aufruf von `note-agent-memory-relief-reopen` unter Linux oder Windows führt daher zunächst `runningNow()` → `execFile('/bin/ps', ['-axo', 'pid=,rss=,comm='], 4000)` aus (unter Linux unnötiger Prozessstart, unter Windows ENOENT), bevor die leere `closedHere`-Map ohne Wirkung zurückkehrt.

Vorschlag: `if (process.platform !== 'darwin') return { reopened: [], skipped: [], failed: [] }` an den Anfang von `reopenAppsAfterRelief()` setzen (oder beide Relief-IPC-Handler auf Nicht-macOS-Plattformen direkt abweisen).

## Claude-Antwort

Gegengeprüft am Code (eigener Lauf über `getModelVerdict` für die genannten Tags), Umsetzung nach Freigabe des Nutzers am 01.12.2026. Belege: `npm run typecheck` fehlerfrei, `npm run test` 4658 grün (336 Dateien), `npx electron-vite build` ok.

- **F01 [ADRESSIERT]** — nachgemessen, trug vollständig (auch die Mac-Regression `qwen3.5:9b-mlx` ← `-mlx-bf16`). Übertragung jetzt nur Mac-Eintrag (`mlx`/`nvfp4`) → Anfrage ohne Mac-Kennzeichen und ohne Genauigkeitstoken; MoE-Kennzeichen darf fehlen, nie abweichen. `qwen3.5:4b-fp16`, `qwen3.8:27b-a3b`, `qwen3.6:35b-a8b`, `qwen3.5:9b-mlx` → untested. 16-Bit-Quelle wird im Hinweis genannt (`transferNote`). `app/src/shared/modelCompatibility.ts` (`macMeasurementTransfer`, `isMacMeasuredTag`). `q2_k`/`iq1` bleiben Rauschen der Kanonisierung (unverändert, nicht Teil dieser Änderung).
- **F02 [ADRESSIERT]** — trug (vor dieser Änderung schon so). Kanonischer Treffer auf einen Mac-Eintrag aus einer Nicht-Mac-Anfrage wird jetzt ebenfalls als übertragen markiert; `nvfp4` bleibt Rauschen der Kanonisierung (sonst Umbau aller Schlüssel).
- **F03 [ADRESSIERT]** — Übertragung als eigenes Feld `ModelVerdict.transferredFrom`; `reasons` bleibt die fachliche Liste. Anzeige über `verdictDisplayReasons` (Hinweis zuletzt). Mail-Einstellungen: „Grün (übertragen) — <fachlicher Grund>“. Chips im Modell-Status gestrichelt mit „· übertragen“. Detailansicht nennt „alle Werte stammen von der Mac-Messung an …“.
- **F04 [ADRESSIERT]** — Test spielt in ein frisch geladenes Modul einen roten Mac-Eintrag ein und prüft `isHardLocked` ohne Ausstieg.
- **F05 [ADRESSIERT]** — `minOtherBytes: 0` im Grafikspeicher, Belegung mindestens `size_vram`; Prozentsatz zusätzlich auf 100 gedeckelt.
- **F06 [ADRESSIERT]** — mit Sockel 0 heißt „unmöglich“ Modell + Fenster > Karte; ein kleiner Rest ist `tight`. Test mit 11,6 GB auf 12 GB.
- **F07 [ABGELEHNT]** — die App läuft mit Electron 42 (Node 24, libuv ≥ 1.45); `uv_get_free_memory` liest unter Linux `MemAvailable`, nicht `MemFree`. Der beschriebene Effekt tritt nicht auf.
- **F08 [ADRESSIERT]** — `/api/ps` wird ganz gelesen; belegt irgendein geladenes Modell Grafikspeicher und es gibt keine NVIDIA-Karte → kein Bild. Ohne Karte ist „passt“ nie grün (neutral), im Modell-Menü mit Zusatz „Gerechnet mit dem Arbeitsspeicher …“. Vor dem ersten Laden auf einem AMD-Rechner bleibt eine Restunsicherheit; die Karte sagt sie im Hinweis.
- **F09 [ADRESSIERT, teilweise]** — `context_length` aus `/api/ps` fließt als `loadedContextTokens` ein; fester Anteil = geladene Größe − Fenster × Kosten je Token (enthält die Rechenpuffer), Balken/Plan = fester Anteil + Zielfenster. Ungeladen werden Rechenpuffer NICHT geschätzt (nicht gemessen), die Karte sagt das ausdrücklich.
- **F10 [ADRESSIERT]** — `windowsHide: true`; Ersatzpfade System32/NVSMI bzw. `/usr/bin`, WSL; gefundener Pfad wird gemerkt; Modell-Menü misst außerhalb des Macs höchstens je Minute neu.
- **F11 [ADRESSIERT]** — `gpuCount` bis in die Karte; bei mehr als einer Karte Hinweis „Summe aus N Grafikkarten …“.
- **F12 [ADRESSIERT]** — eigener `noTokensArch`-Text außerhalb des Macs; Lade-/Leerzustand mit neutralem Hinweis.
- **F13 [ADRESSIERT]** — `reopenAppsAfterRelief` kehrt außerhalb macOS sofort zurück.

Nicht geprüft: Verhalten auf echter Windows-Hardware (kein Gerät hier).

## Status

Runde 1 umgesetzt (F07 abgelehnt). Abnahme durch den Nutzer offen; Gegenprobe auf Windows offen.
