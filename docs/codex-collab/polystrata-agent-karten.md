# PolyStrata: Kontextfenster- und Speicherbild-Karte (Plan zur Prüfung)

Stand 03.12.2026 · Claude schreibt, agy prüft · Gebaut wird erst nach der Prüfung.

## Anlass

PolyStrata (zweite lokale Laufzeit unter Windows, `.claude/rules/polystrata.md`, Commit `e760a706`) läuft beim
Nutzer auf dem Windows-Rechner (RTX 4080, 16 GB Grafikspeicher, 16 GB Arbeitsspeicher) mit Inkling 2 Mini `IQ3_S`.
In Einstellungen → KI → „Agent-Fähigkeiten“ fehlen dann zwei Dinge:

1. **Kontextfenster** (`renderer/components/Settings/AgentContextCard.tsx`): Regler ausgegraut, Hinweis
   „nicht lokal … LM Studio legt es selbst fest“. Grund: `ollama.backend === 'lm-studio'` → `not-local`.
2. **Speicherbild** (`renderer/components/Settings/MemoryPictureCard.tsx`): Karte fehlt ganz
   (`if (isLmStudio || …) return null`). Die Messung (`noteAgentMemoryPicture`, main `noteAgent/memoryPicture.ts`)
   ist auf Ollama gebaut (`/api/ps`, `/api/show`, Ollama-Log für Token-Kosten).

PolyStrata läuft über den LM-Studio-Weg (`backend: 'lm-studio'`, `localServer: 'polystrata'`, Port 8080).

## Fakten

- PolyStratas Setup legt das Fenster beim Start fest (`--context 32768` aus `polystrataSetupArgs`). Der Server
  reserviert den Speicher fürs ganze Fenster beim Laden; ein Regler in der App ändert daran nichts.
- Der Agent rechnet auf dem LM-Studio-Weg mit `ASSUMED_CONTEXT_WINDOW` (`shared/contextBudget.ts`,
  `resolveContextWindow` → `source: 'assumed'`). Zu prüfen: ist das 32 768? Dann passt es zum Setup zufällig.
- PolyStrata-Doku (`docs/MCP_SERVER.md` am Tag `v0.2.20-poly.9`): der Server beantwortet `GET /health`,
  `/v1/status`, `/status`, `/metrics` auf 127.0.0.1 — „model, engine version, context, busy or idle, VRAM and RAM in use“.
  **Das genaue JSON-Format kenne ich nicht.** Auf dem Windows-Gerät nicht gemessen.
- `nvidia-smi --query-gpu=memory.total,memory.used` liefert belegten/gesamten Grafikspeicher;
  Parser `nvidiaSmiMemory` (shared/memoryPicture.ts) und Fundorte von nvidia-smi (`polystrata/ipc.ts` `readGpus`) gibt es.

## Plan

### A. Kontextfenster-Karte bei PolyStrata

- `isPoly = backend === 'lm-studio' && localServer === 'polystrata'`.
- Statt des grauen Reglers: kein Regler, ein Satz: „PolyStrata arbeitet mit dem Fenster, mit dem der Server gestartet
  wurde: {n} Token. Ändern lässt es sich nur über eine neue Einrichtung.“
- `{n}`: aus `/v1/status` des Servers, falls ein Kontextfeld lesbar ist; sonst der Setup-Wert 32 768 mit Zusatz
  „(Vorgabe der Einrichtung, vom Server nicht bestätigt)“.
- **Offen (Frage an agy):** Soll der Agent auf dem PolyStrata-Weg das gemeldete Fenster auch fürs Budget nutzen
  (neue Quelle in `resolveContextWindow`), oder bleibt er bei `assumed`? Mein Vorschlag: erst nur anzeigen; wenn
  gemeldet ≠ angenommen, einen Warnhinweis auf der Karte. Budget-Umbau erst nach Messung.

### B. Speicherbild bei PolyStrata (nur Windows/Linux mit NVIDIA)

Eigener, schlanker Weg statt der Ollama-Rechnung:

- Neuer IPC `polystrata-memory` in `main/polystrata/ipc.ts` (Modul gibt es schon, `isTrustedSender`-Prüfung wie dort):
  - `nvidia-smi --query-gpu=memory.total,memory.used` → gesamt/belegt (vorhandener Parser).
  - Optional `nvidia-smi --query-compute-apps=pid,used_memory` → Anteil des Servers. Unter Windows (WDDM) meldet das
    oft `[N/A]` → dann weglassen, nicht schätzen.
  - `/v1/status` → Kontext, VRAM/RAM laut Server, falls lesbar.
  - `os.totalmem()`/`os.freemem()` für den Arbeitsspeicher (16-GB-Gerät, Laufzeit + Ladevorgang).
- Neue Komponente oder Zweig in `MemoryPictureCard`: Balken „Grafikspeicher: belegt / frei“, Zeile „Arbeitsspeicher“.
  Aussage: Weil das ganze Fenster beim Start reserviert wird, ist die gemessene Belegung schon der Stand bei vollem
  Fenster — kein „passt rechnerisch“, kein „Platz schaffen“ (gibt es unter Windows ohnehin nicht).
- Server nicht erreichbar → Karte mit Hinweis „PolyStrata läuft nicht — Speicher erst nach dem Start messbar“.
- Die bestehende Ollama-Rechnung bleibt unangetastet.

### Grenzen / bewusst nicht

- Kein Start/Stopp des Servers aus dieser Karte (Stufe 2).
- Keine Token-Kosten je Token für PolyStrata (keine Messung vorhanden).
- LM Studio selbst bleibt wie bisher (Karten aus / grau).

### Prüfung

- Pure Teile (Status-JSON-Leser, Wortwahl-Entscheidung) nach `shared/polystrataSetup.ts` + Tests.
- typecheck, test, Windows-Portable-Build für den Stick; echte Prüfung nur auf dem Windows-Gerät.

## Fragen an agy

1. Trägt der Plan, oder fehlt ein Fall (z. B. zwei Karten, Server lädt noch, Modellwechsel)?
2. A: nur anzeigen oder Budget anpassen?
3. B: eigene Karte oder Zweig in `MemoryPictureCard`? (Ich neige zu eigener Komponente `PolystrataMemoryCard`, damit
   die gewachsene Ollama-Karte nicht noch mehr Fallunterscheidungen bekommt.)
4. Darf die App `/v1/status` ungeprüft auswerten, oder nur einzelne Zahlenfelder defensiv lesen? (Mein Plan: nur
   Zahlen, alles andere ignorieren.)

## Befunde agy

### Vorab: Echte Endpunkte in PolyStrata (`v0.2.20-poly.9`)

Im PolyStrata-Repo (`github.com/simplexai-labs/PolyStrata`, Tag `v0.2.20-poly.9`) geprüft (`terminal/serve/server.py`, `terminal/serve/telemetry.py`, `terminal/tools/strata_mcp.py`):

- **`GET /health`** (`server.py:9229-9233`, **ohne API-Key**):
  ```json
  {
    "status": "ok",
    "max_context": 32768,
    "model": "inkling-2-mini-...",
    "images": false,
    "api_key": false,
    "image_generation": false,
    "api_monitor": false,
    "loaded": true,
    "service": "strata"
  }
  ```
- **`GET /v1/status`** (`server.py:6456-6499`, Route `9298-9300`, prüft `_authorized()` → 401 bei gesetztem `api_key`):
  ```json
  {
    "service": "strata",
    "model": "inkling-2-mini-...",
    "loaded": true,
    "auto_load": true,
    "engine": "0.2.x",
    "uptime_s": 42,
    "cache_max_tokens": 32768,
    "context": { "native": 32768, "max_positions": 32768 },
    "concurrency": { "serving": 1, "requested": 1 },
    "vram": { "elastic": false },
    "machine": {
      "at": 1791322154,
      "gpu": {
        "name": "NVIDIA GeForce RTX 4080",
        "used_mib": 14123,
        "total_mib": 16376,
        "util_pct": 0,
        "temp_c": 45,
        "power_w": 18.2
      },
      "ram": { "used_gib": 10.4, "total_gib": 15.8 }
    }
  }
  ```
- **Wichtige Eigenheiten aus dem Code:**
  - `machine.gpu` ist `null`, wenn `static.gpu_name` fehlt (`server.py:6497`). Auch bei vorhandenem Objekt können `used_mib`/`total_mib` (und ebenso `machine.ram`) `null` sein — insbesondere in der ersten Sekunde nach Serverstart, bevor `Telemetry._loop()` sein erstes Sample geschrieben hat (`telemetry.py:1809-1810, 1893-1903`).
  - `machine.gpu.used_mib` / `total_mib` liest per NVML die **gesamte Grafikkarte** (nicht den Prozessanteil von PolyStrata), aber gezielt nur die Karte(n), auf der PolyStrata läuft (`gpu_index` / `gpu_indices`, `telemetry.py:1754-1759, 1831-1838`).
  - `vram` enthält im Normalbetrieb nur `{"elastic": false}` (`server.py:6491-6492`); Felder wie `expert_cache_mib` oder `vram_free_mib` tauchen erst nach einem `POST /v1/vram`-Aufruf auf (`server.py:1528`).
  - `max_context` / `cache_max_tokens` stammen aus `reported_ctx()` (`server.py:5707-5711`): `0` beim Erststart vor `READY`, danach der echte Engine-Wert (bleibt bei Neustarts über `known_ctx` erhalten).
  - `GET /status` (`server.py:9247-9260`) **nicht** abfragen — liefert Text aus der letzten Antwort (`#212`).

---

### F01 — Konfigurierter Port (`ollama.lmStudioPort`) fehlt im Plan und in `main/polystrata/ipc.ts`
Schwere: hoch
Stelle: Plan §Anlass/§A/§B · `app/src/renderer/components/Settings/Settings.tsx:1682-1686` · `app/src/main/polystrata/ipc.ts:75-77`
Status: [OFFEN]
Der Plan geht pauschal von Port 8080 aus, und `readServer()` in `main/polystrata/ipc.ts:77` verdrahtet `POLYSTRATA_DEFAULT_PORT` (8080) fest. In `Settings.tsx:1682-1686` darf der Nutzer den „PolyStrata-Port“ (`ollama.lmStudioPort`, 1–65535) aber frei ändern, und Chat sowie Agent nutzen diesen Port (`AgentView.tsx:582`, `main/noteAgent/ipc.ts:525`). Läuft PolyStrata auf einem anderen Port (z. B. 8081), melden Hero und Agent „Verbunden“, während beide neuen Karten „PolyStrata läuft nicht“ anzeigen.
Vorschlag: Den neuen Status-/Speicher-IPC mit optionalem `port` (aus `ollama.lmStudioPort`) versorgen und im Main strikt wie `getLMStudioUrl` (`main/index.ts:4138-4141`) validieren (`typeof port === 'number' && Number.isInteger(port) && port >= 1 && port <= 65535`, sonst `POLYSTRATA_DEFAULT_PORT`), ausschließlich gegen `http://127.0.0.1:${port}`. (Perspektivisch sollte `polystrata-probe` denselben Port berücksichtigen.)

### F02 — Fehlende Server-Identitätsprüfung (`service === "strata"`) und Auth-401 auf `/v1/status`
Schwere: hoch
Stelle: Plan §A/§B · PolyStrata `terminal/serve/server.py:9229-9233, 9298-9300` · `terminal/tools/strata_mcp.py:1753-1767`
Status: [OFFEN]
Der Plan will direkt `GET /v1/status` lesen. Zwei reale Fehlerfälle bleiben dabei unbemerkt:
1. Auf Port 8080 (oder dem konfigurierten Port) läuft ein anderer lokaler Dienst (z. B. ein Dev-Server oder LM Studio), der zufällig JSON mit Zahlenfeldern auf `/v1/status` liefert — ohne Prüfung auf `service === "strata"` nimmt die App fremde Daten als PolyStrata an.
2. Hat der Nutzer PolyStrata manuell mit `api_key` konfiguriert, beantwortet `/v1/status` Anfragen ohne Key mit HTTP 401 (`_authorized()`, `server.py:8896-8904`), während `/health` ohne Key mit HTTP 200 antwortet und bereits `service`, `model`, `max_context`, `loaded` und `api_key: true` liefert (`server.py:9229-9233`).
Vorschlag: Wie PolyStratas eigenes `strata_mcp.py:1753-1767` vorgehen: zuerst `GET /health` lesen und strikt `service === "strata"` prüfen. Nur dann `GET /v1/status` nachziehen. So lassen sich sauber unterscheiden: „läuft nicht“, „anderer Dienst auf Port {port}“, „PolyStrata braucht API-Key“ (Kontext aus `/health` trotzdem nutzbar!) und „PolyStrata erreichbar“.

### F03 — Zustand `loaded: false` (Server startet/lädt noch oder Modell entladen) und `max_context === 0` fehlen
Schwere: hoch
Stelle: Plan §A/§B · PolyStrata `terminal/serve/server.py:973, 1130, 1424, 5032-5033, 5707-5711, 6474`
Status: [OFFEN]
PolyStrata kann über HTTP erreichbar sein, während **`loaded: false`** gilt: beim ersten Laden oder Neustart der Engine (`ended = True` bis `READY`, dauert laut PolyStrata-Doku 1–3 Minuten) sowie nach `idle_unload_s`, `--lazy` oder `POST /unload`.
- In diesem Zustand ist die GPU leer (kein Modell im VRAM). Würde Karte B dann wie geplant behaupten, die gemessene Belegung sei „schon der Stand bei vollem Fenster“, wäre die Aussage grob falsch.
- Beim Erststart vor `READY` liefert `reported_ctx()` zudem `0` (`server.py:5711`). Karte A darf `0` nicht als „0 Token“ anzeigen und sollte bei `loaded: false` keinen „bestätigten“ Laufzustand vortäuschen.
Vorschlag: `loaded` aus `/health` bzw. `/v1/status` immer auswerten:
- Karte A: Kontext nur bei Ganzzahl `> 0` als vom Server bestätigt zeigen; bei `loaded === false` und `context === 0` melden „PolyStrata lädt noch — Fenster erst nach dem Laden lesbar“.
- Karte B: Bei `loaded === false` klar anzeigen „PolyStrata läuft, hat aber noch kein Modell geladen (lädt noch oder entladen) — nach dem Laden neu messen“, ohne die gemessene Belegung dem Modell zuzuschreiben.

### F04 — Zwei VRAM-Quellen ohne Vorrang und Multi-GPU-Widerspruch (`nvidiaSmiMemory` vs. `machine.gpu`)
Schwere: mittel
Stelle: Plan §B · `app/src/shared/memoryPicture.ts:28-43` · `app/src/shared/polystrataSetup.ts:155-158` · PolyStrata `terminal/serve/telemetry.py:1753-1764, 1831-1838`
Status: [OFFEN]
Der Plan will sowohl `nvidia-smi --query-gpu=memory.total,memory.used` (über `nvidiaSmiMemory`) als auch `/v1/status` lesen, klärt aber weder die Vorrangregel noch den Zwei-Karten-Fall:
- `nvidiaSmiMemory` (`shared/memoryPicture.ts:28-43`) **summiert** alle NVIDIA-Karten, weil Ollama Modelle verteilt. `polystrataSetup.ts:155-158` geht für Inkling dagegen explizit von **einer** Karte aus (größter VRAM). Auf einem Rechner mit zwei Karten (z. B. 16 GB + 8 GB) addiert `nvidiaSmiMemory` beide zu 24 GB, während PolyStratas `machine.gpu` nur die Karte(n) meldet, auf der die Engine läuft (`gpu_index`, Standard 0).
- Gleichzeitig liefert `machine.gpu` per NVML bereits denselben Wert (gesamt/belegt der aktiven Karte), ohne dass MindGraph `nvidia-smi.exe` starten muss (was auf Laptops zusätzlich schlafende dGPUs weckt, vgl. `ContextWindowRow.tsx:66-68`).
- Nur im Sonderfall `machine.gpu == null` oder `used_mib/total_mib == null` (z. B. erste Sekunde nach Serverstart vor dem ersten Telemetry-Sample, oder NVML nicht lesbar) braucht es den `nvidia-smi`-Fallback.
Vorschlag: Wenn `/v1/status` gültige `machine.gpu`-Werte liefert (`total_mib > 0`, `0 <= used_mib <= total_mib`), diese als Primärquelle nutzen und `nvidia-smi` gar nicht erst starten. Nur als Fallback `nvidia-smi` abfragen; bei `gpus > 1` entweder je Karte/größte Karte statt blinder Summe nutzen oder wie in `MemoryPictureCard.tsx:321-323` ausdrücklich auf mehrere Karten hinweisen.

### F05 — Aussage „ganzes Fenster beim Start reserviert → Stand bei vollem Fenster“ gilt nicht uneingeschränkt
Schwere: mittel
Stelle: Plan §Fakten/§B · PolyStrata `engine/include/strata/core/kv_grow_rules.hpp` · `docs/models/inkling.md:14-21` · `terminal/setup.py:938`
Status: [OFFEN]
Der Plan leitet aus „Fenster beim Start festgelegt“ ab, die gemessene Leerlauf-Belegung nach dem Start sei bereits der Endstand bei vollem Fenster. Das stimmt im PolyStrata-Code (`v0.2.20-poly.9`) nicht allgemein:
- Die Engine kennt elastisches KV-Wachstum (`--kv-grow`, startet bei 16 384 Zellen und mappt erst bei längeren Prompts nach, `kv_grow_rules.hpp`) und elastischen VRAM-Cache (`vram.elastic`, `server.py:6492`).
- Auch bei Inkling 2 Mini entstehen beim Lesen langer Prompts zusätzliche Prefill-Puffer (`setup.py:938`), und auf der Zielmaschine (RTX 4080, 16 GB) ist das Verhalten noch ungemessen (PolyStratas eigene Tabelle in `docs/models/inkling.md:17` nennt für `IQ3_S` + DFlash2 bei 24k Prompt bereits **15,1 GiB Peak VRAM** — sehr nah an 16 GB!).
Vorschlag: Auf Karte B nüchtern sagen, was tatsächlich gemessen ist: „Aktuell belegter Grafikspeicher (inkl. geladenem Modell mit {n} Token Fenster)“ statt zuzusagen, dass der Bedarf bei vollem Fenster garantiert nicht mehr steigt. Bei `vram.elastic === true` ggf. neutral erwähnen, dass PolyStrata Grafikspeicher dynamisch verwaltet.

### F06 — Offline-Fallback auf `32 768`, fehlender Refresh/Port-Wechsel und Plattform-Gate
Schwere: mittel
Stelle: Plan §A/§B · `app/src/renderer/components/Settings/AgentContextCard.tsx:24-34` · `app/src/renderer/components/Settings/Settings.tsx:1641, 1815, 1855-1856`
Status: [OFFEN]
Drei konkrete Lücken in der UI-Verdrahtung:
1. **Irreführender 32 768-Text bei Offline-Server / manueller Einrichtung:** Laut `.claude/rules/polystrata.md:11` hat der Nutzer PolyStrata aktuell von Hand eingerichtet (`setup.py` erlaubt u. a. `8192`, `32768`, `65536`, `131072`). Wenn der Server aus ist, weiß die App das Fenster nicht — der Text „PolyStrata arbeitet mit dem Fenster, mit dem der Server gestartet wurde: 32 768 Token (Vorgabe …)“ klingt trotzdem nach einer Tatsache über den Server. Besser bei nicht erreichbarem Server klar trennen: „PolyStrata läuft nicht — das Fenster lässt sich erst nach dem Start ablesen (Einrichtungs-Vorgabe: 32 768 Token).“
2. **Kein Aktualisieren bei Port-/Modellwechsel oder nachträglichem Start:** `AgentContextCard.tsx:34` reagiert nur auf `[model, isLmStudio]`. Ändert der Nutzer den PolyStrata-Port (`Settings.tsx:1684`), startet PolyStrata erst nach dem Öffnen der Einstellungen oder wechselt im laufenden Server das Modell (`switch_on_request` / Neustart), bleiben die Karten veraltet. Beide Karten müssen auf `lmStudioPort` reagieren und eine „Neu messen“/„Neu prüfen“-Aktion anbieten (und bei Abweichung zwischen `status.model` und `ollama.selectedModel` das tatsächlich geladene Modell nennen).
3. **Plattform-Gate:** `Settings.tsx:1641` bietet `PolyStrata` auf allen Betriebssystemen an (nur `PolystrataSetupCard` ist auf `win32` beschränkt, `Settings.tsx:1815`), und PolyStrata läuft laut Repo auch auf macOS (Metal) und AMD. Wenn Karte B über `/v1/status` (`machine.gpu` + `machine.ram`) misst, funktioniert sie plattformübergreifend; soll sie bewusst auf Windows/Linux beschränkt bleiben, muss der Nicht-unterstützt-Zweig explizit sauber `null` oder einen Hinweis liefern.

### F07 — Redundante Abfragen zwischen Karte A und Karte B
Schwere: mittel
Stelle: Plan §A/§B · `app/src/renderer/components/Settings/Settings.tsx:1855-1856`
Status: [OFFEN]
`AgentContextCard` und `PolystrataMemoryCard` hängen direkt untereinander. Wenn beide eigenständig den Server abfragen (und ggf. `nvidia-smi` starten), entstehen doppelte Requests und kurzzeitig widersprüchliche Zustände (Karte A zeigt ein Fenster, Karte B meldet „läuft nicht“).
Vorschlag: Einen gemeinsamen IPC (`polystrata-status` oder `polystrata-memory`) plus kleinen Renderer-Client mit kurzlebigem In-Flight-/Freshness-Cache (analog `memoryPictureClient.ts`) für beide Karten nutzen, oder den Stand gemeinsam laden.

### F08 — `nvidia-smi --query-compute-apps` besser ganz weglassen
Schwere: niedrig
Stelle: Plan §B (Zeile 50–51)
Status: [OFFEN]
`--query-compute-apps=pid,used_memory` meldet unter Windows (WDDM) nicht nur meist `[N/A]`, sondern listet **alle** CUDA-Prozesse (auch andere Apps oder Ollama) und der Speicher von PolyStrata liegt im Kindprozess (`strata.exe` / ggf. Vision-Encoder), nicht im Python-HTTP-Server. Ohne zuverlässige PID-Zuordnung drohen Fehlzurechnungen — bei gleichzeitig einem zweiten `nvidia-smi.exe`-Start je Messung.
Vorschlag: In Stufe 1 komplett streichen; die Gesamtbelegung der Karte genügt.

### F09 — Arbeitsspeicher: `os.freemem()` verfälscht unter Linux, `/v1/status` liefert `machine.ram` bereits korrekt
Schwere: niedrig
Stelle: Plan §B (Zeile 53) · PolyStrata `terminal/serve/telemetry.py:1859`
Status: [OFFEN]
Unter Windows entspricht `os.freemem()` brauchbar `ullAvailPhys`; unter Linux liefert `os.freemem()` jedoch `MemFree` ohne rückgewinnbaren Dateicache und zeigt selbst auf einem leeren System oft > 90 % „belegt“. PolyStrata liefert in `/v1/status` bereits `machine.ram` (`used_gib = total - available` über `psutil`).
Vorschlag: Wenn `machine.ram` aus `/v1/status` vorliegt, diesen Wert verwenden; `os.totalmem()`/`os.freemem()` nur als Windows-Fallback bei nicht erreichbarem Server oder fehlendem `machine.ram` heranziehen.

---

### Antworten auf die vier Fragen

1. **Trägt der Plan, oder fehlt ein Fall?**
   Die Grundrichtung trägt (schlanker eigener Weg statt Ollama-Rechnung aufbohren, kein Regler, keine geratenen Token-Kosten). Es fehlen aber konkrete reale Fälle aus PolyStrata `v0.2.20-poly.9`:
   - benutzerdefinierter Port (`ollama.lmStudioPort`, F01),
   - Fremddienst auf Port 8080 bzw. aktivierter API-Key → erst `/health` mit `service === "strata"` prüfen (F02),
   - `loaded: false` (Server startet/lädt 1–3 Min. oder Modell entladen) und `max_context === 0` (F03),
   - erste Sekunde nach Serverstart (`machine.gpu.used_mib` / `machine.ram` noch `null`, F04),
   - zwei GPUs (`nvidiaSmiMemory` summiert alle Karten, PolyStrata meldet nur seine aktive(n) Karte(n), F04),
   - Modell-/Port-Wechsel und nachträglicher Serverstart ohne Refresh (F06),
   - eingeschränkte Gültigkeit von „volles Fenster schon reserviert“ (`--kv-grow`, `vram.elastic`, Prefill-Puffer, F05).

2. **A: nur anzeigen oder Budget anpassen?**
   **Erst nur anzeigen + Warnhinweis bei Abweichung — Zustimmung zum Vorschlag.**
   - Geprüft: `ASSUMED_CONTEXT_WINDOW` (`shared/contextBudget.ts:17`) ist tatsächlich `32_768`. Beim Standard-Setup (`--context 32768`) passt das Budget also ohne Umbau.
   - Geprüft in PolyStrata (`server.py:6966-6999`): Im Standardbetrieb kürzt PolyStrata **nie still**, sondern bricht bei Überlauf laut mit HTTP 400 (`ContextOverflow`) ab.
   - Wichtig für den Warnhinweis auf Karte A: besonders deutlich warnen, wenn `gemeldet < 32 768` (z. B. manuell mit `--context 8192` gestartet) — dann rechnet der Agent mit 32 768 (und erlaubt bis zu 8 192 Token je Einzel-Tool-Ergebnis, `TOOL_RESULT_SHARE = 0.25`) und läuft in den 400-Abbruch. Bei `gemeldet > 32 768` bleibt der Agent nur konservativer als nötig.
   - Für Stufe 2 (nach Messung auf Windows) lohnt sich dann eine eigene Quelle in `resolveContextWindow` (auch **nach unten** begrenzend, im Unterschied zu `catalog` in `contextBudget.ts:98`), gespeist aus `/health` `max_context` beim Laufstart.

3. **B: eigene Karte oder Zweig in `MemoryPictureCard`?**
   **Klare Empfehlung: eigene Komponente `PolystrataMemoryCard`.**
   `MemoryPictureCard.tsx` (339 Zeilen) hängt mit Modell-Picker, `memoryBar`/`reliefPlan`, `quitSelected`/`reopen`, `loadMemoryPicture`-Cache und dem `mindgraph:memoryPictureModel`-Event aus `ContextWindowRow` vollständig an der Ollama-Welt. PolyStrata braucht nichts davon. In `Settings.tsx:1856` sauber schalten (`isPoly ? <PolystrataMemoryCard /> : <MemoryPictureCard />`) und nur die bestehenden `sui-membar*`-CSS-Klassen wiederverwenden. Die Ollama-Karte bleibt vollständig unangetastet. (Für Karte A dagegen reicht bei 96 Zeilen ein sauberer `isPoly`-Zweig in `AgentContextCard.tsx`.)

4. **Darf die App `/v1/status` ungeprüft auswerten, oder nur einzelne Zahlenfelder defensiv lesen?**
   **Niemals ungeprüft auswerten — strikt defensiv per Allowlist parsen (pure Funktion + Tests in `shared/polystrataSetup.ts`).**
   - Erst `GET /health` prüfen (`service === "strata"`), danach `GET /v1/status` — **nie** `GET /status` (enthält Antworttext, `server.py:9248`).
   - Im Main: Port strikt als Ganzzahl `1..65535` gegen `127.0.0.1` validieren, Timeout (~2–3 s) und maximale Antwortgröße (z. B. 64 KB) begrenzen.
   - Im Parser: nur explizit erlaubte Felder mit Typ- und Bereichsprüfung übernehmen (`loaded`: boolean; `context`: positive Ganzzahl aus `cache_max_tokens` / `context.max_positions` / `health.max_context`; `gpu.used_mib`/`total_mib` und `ram.used_gib`/`total_gib`: endliche Zahlen mit `total > 0` und `0 <= used <= total` bzw. auf `[0, total]` begrenzt; optional `vram.elastic`: boolean). Optionale Anzeige-Strings (`model`, `gpu.name`) nur als geprüfte, längenbegrenzte Plain-Strings ohne Steuerzeichen und ausschließlich als React-Text ausgeben (nie HTML, nie Pfade/Shell-Argumente). Alle übrigen Felder ignorieren.

---

## Umsetzung (Claude, 03.12.2026) — alle Befunde F01–F09 übernommen

- `shared/polystrataStatus.ts` (+ Test): `parsePolystrataHealth`, `parsePolystrataStatus` (Allowlist, Bereichsprüfung,
  `safeLabel`), `combinePolystrataStatus` (offline / foreign / loading / ready, `needsKey`), `needsSmiFallback`,
  `contextMismatch`, `safePort`. `AGENT_ASSUMED_WINDOW` = `ASSUMED_CONTEXT_WINDOW` (kein Doppelwert).
- `main/polystrata/ipc.ts`: `polystrata-status(port)` — Port über `safePort`, nur 127.0.0.1, erst `/health`, dann
  `/v1/status` nur bei `service === "strata"` und ohne Schlüssel, nie `/status`; 2,5 s Zeitlimit, 64 KB Grenze.
  nvidia-smi nur als Ersatz (F04), `--query-compute-apps` gestrichen (F08), `os.freemem` nur unter Windows (F09).
- `renderer/utils/polystrataStatusClient.ts`: ein Abruf je Port, 15 s Zwischenstand, „Neu prüfen“ aktualisiert beide Karten (F07).
- `AgentContextCard.tsx`: bei PolyStrata eigener Zweig ohne Regler; Fenster nur bei Ganzzahl > 0; Warnung bei kleiner,
  Hinweis bei größer als 32 768; offline/fremd/lädt getrennt formuliert (F03, F06.1).
- `PolystrataMemoryCard.tsx` (neu, F-Antwort 3): Balken Grafik- und Arbeitsspeicher, Text „was gerade belegt ist“,
  kein Versprechen zum vollen Fenster, Hinweis auf kurzzeitigen Mehrbedarf bei langen Texten bzw. Warnung unter 1,5 GB frei (F05),
  `vram.elastic`, nvidia-smi-Herkunft und Summe über mehrere Karten benannt.
- Beide Karten reagieren auf `lmStudioPort` (F01, F06.2). Kein Plattform-Gate: `/v1/status` gilt überall (F06.3).
- Offen gelassen: `polystrata-probe` der Einrichtungskarte fragt weiter fest Port 8080 ab (Einrichtung startet immer dort).

## Gegenprobe agy zur Umsetzung

Geprüft gegen `git diff` + alle neuen Dateien (`shared/polystrataStatus.ts`, `.test.ts`, `main/polystrata/ipc.ts`, `renderer/utils/polystrataStatusClient.ts`, `AgentContextCard.tsx`, `PolystrataMemoryCard.tsx`, `Settings.tsx`, `preload.ts`, `shared/types.ts`, `i18n/polystrata.ts`); 16 Unit-Tests in `polystrataStatus.test.ts` laufen grün. F01–F09 sind strukturell sauber aufgegriffen — sechs konkrete Fehler/Lücken im Code:

### G01 — `foreign`-Erkennung verfehlt reale Fremddienste (404 / HTML / Redirects) und `STATUS_MAX_BYTES` begrenzt RAM erst nach `res.text()`
Schwere: hoch
Stelle: `app/src/main/polystrata/ipc.ts:81-106` · `app/src/shared/polystrataStatus.ts:136-143`
Status: [UMGESETZT] — `getLocal()` mit `redirect: 'manual'`, Body per Reader auf 64 KB gedeckelt; `healthFromResponse()` (pur, getestet): keine Verbindung → offline, jede andere HTTP-Antwort ohne gültiges `/health` → foreign.
1. `getLocalJson()` gibt bei `!res.ok` (z. B. HTTP 404 bei LM Studio, Ollama oder Dev-Servern ohne `/health`) sowie bei Nicht-JSON (HTML-200) einfach `null` zurück. In `combinePolystrataStatus()` wird `health === null` als `'offline'` gewertet (`polystrataStatus.ts:142`). Der Zustand `'foreign'` feuert damit nur, wenn ein Fremddienst zufällig `GET /health` mit HTTP 200 und einem JSON-Objekt ohne `service: "strata"` beantwortet — bei fast allen echten Fremddiensten melden die Karten fälschlich „antwortet nicht“.
2. `fetch()` folgt ohne `redirect: 'manual'` 3xx-Weiterleitungen eines lokalen Fremddienstes (ggf. auch auf fremde Hosts).
3. `await res.text()` liest die komplette Antwort zuerst in den Speicher und prüft `text.length > STATUS_MAX_BYTES` erst danach (zudem UTF-16-Zeichen statt Bytes).
Vorschlag: `fetch(..., { redirect: 'manual', signal: AbortSignal.timeout(2500) })` verwenden, den Body über `res.body.getReader()` auf `STATUS_MAX_BYTES` Bytes deckeln (bei Überschreitung `reader.cancel()`), und im Rückgabewert zwischen Verbindungsfehler/Timeout (`offline`) und „HTTP-Antwort erhalten, aber kein gültiges PolyStrata-`/health`“ (`foreign`, analog PolyStratas `strata_mcp.py:1753-1758`) unterscheiden.

### G02 — `polystrataStatusClient`: `refresh()` ignoriert `fresh: true` bei laufender Abfrage, Race bei Port-Wechsel/Unmount, und `null`/`offline` werden 15 s gecacht
Schwere: mittel
Stelle: `app/src/renderer/utils/polystrataStatusClient.ts:15-55`
Status: [UMGESETZT] — Laufende Abfrage nur ohne `fresh` geteilt, `started`-Schutz, `inFlight` nur von sich selbst gelöscht, offline/null nicht gemerkt, `loading` beider Karten aus `inFlight.has(port)` über die Listener.
1. Zeile 18–19: `if (running) return running` prüft `!fresh` nicht. Klickt der Nutzer während einer laufenden Abfrage auf „Neu prüfen“, bekommt er die alte Antwort statt einer neuen Messung (vgl. `memoryPictureClient.ts:50-53`).
2. Zeile 23: `cache.set(port, { at: Date.now(), data })` merkt sich auch `null` (IPC-Fehler) und `'offline'` für 15 s. Startet der Nutzer PolyStrata und verbindet oben in `PolystrataSetupCard`, können beide Karten darunter bis zu 15 s lang beim erneuten Laden den alten Offline-Stand aus dem Cache zeigen.
3. Zeile 51–54: `refresh()` hat keinen `alive`- oder Port-Guard (`void load(port, true).finally(() => setLoading(false))`). Nach Port-Wechsel oder Unmount setzt die alte Abfrage `loading` für den neuen Port falsch zurück; außerdem bleibt der „Neu prüfen“-Knopf der jeweils anderen Karte während des Refreshs aktiv.
Vorschlag: Wie in `memoryPictureClient.ts`: `if (running && !fresh) return running`, `startedAt`-Schutz beim Cache-Schreiben, `if (inFlight.get(port) === p) inFlight.delete(port)`, Fehlschläge (`null` / `'offline'`) nicht 15 s cachen, und `loading` für beide Karten synchron aus `inFlight.has(port)` über `listeners` ableiten (dann braucht `refresh` kein eigenes `setLoading`).

### G03 — `PolystrataMemoryCard`: „Neu prüfen“-Knopf fehlt bei `ready` ohne `gpu` und ohne `model`
Schwere: mittel
Stelle: `app/src/renderer/components/Settings/PolystrataMemoryCard.tsx:62-77`
Status: [UMGESETZT] — Ohne Grafikspeicherwert trägt die `noGpu`-Note immer „Neu prüfen“ (mit Modellname).
Ist `status.state === 'ready'`, aber `gpu === null` (z. B. erste Sekunde nach Serverstart, AMD unter Windows, oder `needsKey` ohne `nvidia-smi`) und gleichzeitig `model === null`, greifen weder Zeile 69 (`{gpu && ...}`) noch Zeile 77 (`{!gpu && model && ...}`). Zeile 65 (`noGpu`) hat kein `{...recheck}` — die Karte zeigt dann gar keinen „Neu prüfen“-Knopf mehr.
Vorschlag: Im `!gpu`-Fall `{...recheck}` immer mitgeben (z. B. eine gemeinsame Note für `noGpu` + optional `model` mit `{...recheck}` statt Aufteilung über Zeile 65 und 77).

### G04 — `needsSmiFallback` startet `nvidia-smi` auch bei `state: 'loading'` (`loaded === false`), obwohl die Karte nichts anzeigt
Schwere: mittel
Stelle: `app/src/shared/polystrataStatus.ts:132-134` · `app/src/main/polystrata/ipc.ts:98-100` · `app/src/renderer/components/Settings/PolystrataMemoryCard.tsx:43`
Status: [UMGESETZT] — `needsSmiFallback` verlangt jetzt denselben Bereit-Zustand wie `combinePolystrataStatus` (gemeinsames `isReady`), getestet.
`needsSmiFallback` prüft nur `!!health?.isStrata && !status?.gpu`. Während PolyStrata noch lädt oder entladen ist (`loaded === false`, insbesondere bei `apiKey: true` oder vor dem ersten Telemetry-Sample), startet der Main trotzdem `nvidia-smi.exe` (bis zu 5 s, weckt Laptop-dGPU), obwohl `PolystrataMemoryCard.tsx:43` bei `status.state !== 'ready'` sofort den Ladehinweis rendert und `gpu` ignoriert.
Vorschlag: `needsSmiFallback` nur auslösen, wenn der kombinierte Zustand `'ready'` ergibt (also `(status?.loaded ?? health.loaded) !== false` und bei `loaded === null` ein `context !== null` vorliegt).

### G05 — `<Note>` innerhalb von `<Row>` erzeugt doppeltes Padding (32 px) und bricht die Karten-Trennlinie
Schwere: niedrig
Stelle: `app/src/renderer/components/Settings/AgentContextCard.tsx:42-46` · `app/src/renderer/components/Settings/PolystrataMemoryCard.tsx:51-53, 63-68` · `app/src/renderer/components/Settings/SettingsUI.css:61-63, 166, 213`
Status: [UMGESETZT] — Notes stehen in beiden Karten als direkte Kinder von `<Card>` unter einer `<Row>` ohne Inhalt.
Sowohl `.sui-row` (`padding: 12px 16px`) als auch `.sui-note` (`padding: 12px 16px`) sind als direkte Kinder von `<Card>` gestaltet (mit `.sui-card > * + *` Trennlinie dazwischen, wie in `OllamaContextCard:93-131` und `MemoryPictureCard:102-110`). Verschachtelt in `<Row>` rücken die Notes auf 32 px ein — bei `PolystrataMemoryCard` besonders sichtbar, wenn `noGpu` (Zeile 65) in `<Row>` liegt, die weiteren Notes ab Zeile 77 aber direkt in `<Card>`.
Vorschlag: `<Note>` in beiden Karten als direktes Kind von `<Card>` unter `<Row label=... hint=... />` setzen (wie in `MemoryPictureCard.tsx:102-110`).

### G06 — `port` im Renderer nicht über `safePort` normalisiert
Schwere: niedrig
Stelle: `app/src/renderer/components/Settings/AgentContextCard.tsx:27, 35-38` · `app/src/renderer/components/Settings/PolystrataMemoryCard.tsx:17, 45-48` · `app/src/renderer/utils/polystrataStatusClient.ts:32`
Status: [UMGESETZT] — `usePolystrataStatus` normalisiert per `safePort` und gibt den geprüften Port für die Texte zurück.
Im Main normalisiert `ipc.ts:258` per `safePort(port, POLYSTRATA_DEFAULT_PORT)` auf `8080`, im Renderer wird `ollama.lmStudioPort` aber unbereinigt als Cache-Key und für `{ port }` in den Meldungen genutzt. Bei fehlendem oder ungültigem Wert in älteren `ui-settings.json` zeigen die Texte „Port undefined“ statt `8080`.
Vorschlag: In `usePolystrataStatus` (und für die Textplatzhalter) `safePort(rawPort, POLYSTRATA_DEFAULT_PORT)` verwenden bzw. `status?.port ?? safePort(...)` ausgeben.
