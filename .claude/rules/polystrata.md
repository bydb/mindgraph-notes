---
paths:
  - "app/src/main/polystrata/**"
  - "app/src/shared/polystrataSetup*"
  - "app/src/renderer/components/Settings/PolystrataSetupCard*"
  - "app/src/renderer/utils/i18n/polystrata*"
  - "app/src/shared/polystrataStatus*"
  - "app/src/renderer/components/Settings/PolystrataMemoryCard*"
  - "app/src/renderer/utils/polystrataStatusClient*"
---

# PolyStrata: zweite lokale Laufzeit für Windows mit NVIDIA-Karte

> Stufe 1 (geführte Einrichtung) gebaut am 02.12.2026. **03.12.2026, laut Nutzer: PolyStrata läuft auf dem Windows-Rechner mit Inkling 2 Mini in 3-Bit-Fassung unter 16 GB Grafikspeicher, angebunden über den LM-Studio-Weg mit Port 8080 (App 1.4.17, von Hand eingerichtet) — „läuft wirklich gut“.** Die geführte Einrichtung in der App (Probe, Download, Setup-Fenster) ist dort noch NICHT durchlaufen; Tokens/s, Grafikspeicher-Belegung und Mail-/Agent-Qualität sind noch nicht gemessen.

## Karten Kontextfenster und Speicherbild (03.12.2026)
- Mit PolyStrata gewählt zeigen Einstellungen → KI → Agent-Fähigkeiten eigene Karten statt der Ollama-Karten (die messen über Ollama und blendeten sich auf dem LM-Studio-Weg aus). Quelle: PolyStratas `/health` (ohne Schlüssel, `service === "strata"`) und `/v1/status` (Grafik-/Arbeitsspeicher); **nie `/status`** — liefert Text der letzten Antwort. nvidia-smi nur als Ersatz, wenn der Server bereit ist und keinen Wert meldet.
- Kein Regler: PolyStrata legt das Fenster beim Start fest; die Karte warnt, wenn es kleiner ist als `ASSUMED_CONTEXT_WINDOW`, mit dem der Agent rechnet.
- Offline vs. fremder Dienst: keine Verbindung = „läuft nicht“, jede andere HTTP-Antwort ohne gültiges `/health` = „anderer Dienst“ (`healthFromResponse`). Plan und Prüfung F01–F09, G01–G06: `docs/codex-collab/polystrata-agent-karten.md`. Auf dem Windows-Rechner noch nicht angesehen.

## Was es ist
- PolyStrata (`github.com/simplexai-labs/PolyStrata`, MIT) hält bei Mixture-of-Experts-Modellen die meistgenutzten Experten auf der Grafikkarte. OpenAI-Schnittstelle auf `127.0.0.1:8080/v1`, ein Modell je Server, kein Einbettungs-Endpunkt.
- Anlass: Windows-Rechner mit RTX 4080 (16 GB Grafikspeicher) und nur 16 GB Arbeitsspeicher. Dort passt Inkling 2 Mini in der Fassung `IQ3_S` (11,4 GB, 3,5 Bit) ganz auf die Karte; alles Größere bräuchte Arbeitsspeicher, der fehlt.

## Anbindung: derselbe Weg wie LM Studio
- **Kein viertes Backend.** PolyStrata läuft über `ollama.backend: 'lm-studio'` mit `lmStudioPort: 8080`; `ollama.localServer: 'polystrata'` unterscheidet nur Name und Port-Vorgabe in Einstellungen → KI (dreiteilige Auswahl Ollama / LM Studio / PolyStrata). Alle Stellen, die `'lm-studio'` prüfen, gelten damit unverändert.
- **Seit 12.12.2026 trägt PolyStrata alle KI-Funktionen im Main** (Gehirn, Mail-Analyse, Projekt-Status, Aufgaben-Tags, Lernkarten, Workflows …) — Regeln in `local-servers.md`, Abschnitt „Gewählte Laufzeit macht alles“. **Auf Windows mit PolyStrata noch nicht gelaufen.** Weiter Ollama nötig: Einbettungen (Smart Connections, Notizen-Index), Bild-/Texterkennung, Fragen an Notizen/Projekt (`vault-rag-answer`, `project-rag-answer`). Fehlermeldungen der alten Direktwege (Chat) sagen teils noch „LM Studio“.
- PolyStrata prüft den Modellnamen der Anfrage nicht und meldet eigene IDs — die Kompatibilitäts-Matrix kennt sie nicht (`untested`), der Hard-Lock greift dort also nicht.

## Geführte Einrichtung (nur `win32`)
- `shared/polystrataSetup.ts` (pur, getestet): `assessPolystrata` macht aus Karte, Treiber, Arbeitsspeicher und Plattenplatz eine Prüfliste und einen Plan; `polystrataSetupArgs` liefert die festen Setup-Angaben. Schwellen: Treiber ≥ 580 (CUDA 13), ab 12 GB Grafikspeicher Inkling `IQ3_S`, ab 24 GB Inkling `UD-Q4_K_XL`, darunter kein Angebot; Qwen 4 siehe eigener Abschnitt. Wenig Arbeitsspeicher warnt nur.
- `main/polystrata/ipc.ts`: `polystrata-probe` (liest aus, ändert nichts), `polystrata-install` (lädt den festen Stand nach `~/PolyStrata/app`, startet `START-HERE.bat --setup --family inkling --model … --context 32768 --vision no --yes` in einem sichtbaren Fenster), `polystrata-start` (nur starten).
- **Der Renderer löst nur aus.** Ordner, Download-Adresse und Setup-Angaben sind fest bzw. werden im Main aus der eigenen Messung berechnet — nie Argumente aus dem Renderer in den `cmd.exe`-Aufruf durchreichen.
- **Fester Stand** `POLYSTRATA_TAG`, nie „neuester“. PolyStrata veröffentlicht fast täglich; vor dem Anheben das Setup auf geänderte Schalter prüfen (`--family`, `--model`, `--yes`, `--vision`) und einmal auf Windows durchlaufen lassen.
- **Sichtbares Fenster ist Absicht** (Stufe 1): Das Fenster ist der Modellserver, Schließen beendet ihn. Stilles Installieren mit Start/Stopp durch die App wäre Stufe 2 und erst nach einem sauberen Durchlauf auf echten Geräten dran.
- Den Grafiktreiber installiert die App nicht; sie prüft und verlinkt.

## Qwen 4 über die geführte Einrichtung (14.12.2026)
- Anlass: Schulung in Frankfurt auf Rechnern mit RTX 3090 (24 GB), 64 GB Arbeitsspeicher. `planFor(vram, ram)`: Karte ab 16 GB UND Arbeitsspeicher ab 32 GB → Qwen4-35B-A3B `UD-IQ4_XS` (`--family qwen4`, 32 GB Download, 40 GB Platz); sonst Inkling wie bisher. Der Rechner mit RTX 4080 und 16 GB Arbeitsspeicher bleibt deshalb bei Inkling `IQ3_S` (Prüfzeile `ram.okNoQwen4` sagt warum) — dort ginge nur die 2-Bit-Fassung `UD-IQ2_XS`, bewusst nicht angeboten (ungemessen).
- **PolyStrata hat keine Einstellungen je Grafikkarte.** Das Setup wählt die Fassung nach Arbeitsspeicher, die Laufzeit verteilt die Experten beim Start selbst auf Karte und Arbeitsspeicher (unter Windows 1280 MiB Reserve für die Anzeige ab 15 GiB). `UD-IQ4_XS` (17,45 + 2,46 GB) liegt auf 24 GB ganz auf der Karte, auf 16 GB zu rund zwei Dritteln (`vram.okPartial`). Gewählt, weil die Matrix-Einträge mit dieser Fassung gemessen sind; PolyStrata selbst empfiehlt ab 32 GB Arbeitsspeicher `UD-Q4_K_XL`.
- `POLYSTRATA_TAG` dafür von poly.9 auf poly.14 angehoben (Qwen 4 gibt es erst ab poly.10; poly.10 brach unter Windows Inkling, behoben in poly.11). Geprüft am Quelltext: `START-HERE.bat` unverändert, Schalter `--setup/--family/--model/--context/--vision/--yes` unverändert, das Qwen-4-Setup stellt mit diesen Angaben keine Rückfrage, `/health` (`service: strata`, `json_object`), `/v1/status` und `enable_thinking: false` unverändert. **Auf Windows NICHT gelaufen** — weder Inkling noch Qwen 4 unter poly.14.
- **Vermerk `~/PolyStrata/mindgraph-setup.json`** (`PolystrataMarker`: Stand, Familie, Fassung), geschrieben nach dem Start des Setups. `modelInstalled` im Probe-Ergebnis entscheidet in der Karte zwischen „Starten“ und „Laden und einrichten“; `installed` (Ordner vorhanden) bleibt für das Mitstarten. Ohne Vermerk gilt ein Ordner als Inkling unter poly.9 (`POLYSTRATA_LEGACY_TAG`). Weicht der Stand ab, wird der Programmordner neu geladen (Modelldateien in `PolyStrata-data` bleiben); läuft dabei noch ein Server, bricht die Einrichtung mit Hinweis ab.
- Fremdmessungen, keine eigene: RTX 4090 D 24 GB (Linux) 161–225 Tok/s mit `UD-Q4_K_XL`; RTX A5000 Laptop 16 GB (Windows) 75–95 Tok/s. Für RTX 3090 und Desktop-4080 gibt es bei PolyStrata keine Messung mit Qwen 4.
- PolyStrata meldet das Modell als `qwen4-35b-a3b-ud-iq4_xs`; ob das den Matrix-Eintrag `qwen4-35b-a3b` trifft, ist nicht geprüft.

## Vor einer Empfehlung messen
- Inkling steht in der Matrix (4-Bit-Fassung über Ollama) auf brain red, task-extraction yellow, note-agent yellow. Die 3,5-Bit-Fassung `IQ3_S` ist nicht gemessen; stärkere Verdichtung hat bei Qwen3.6 `needsReply` auf 50 % gedrückt. Erst deutsche Mail-Fälle und den Agent-Test über PolyStrata auf dem Windows-Gerät laufen lassen (Prüfstand: `BENCH_BACKEND=openai`).
