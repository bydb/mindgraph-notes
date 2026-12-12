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
- `shared/polystrataSetup.ts` (pur, getestet): `assessPolystrata` macht aus Karte, Treiber, Arbeitsspeicher und Plattenplatz eine Prüfliste und einen Plan; `polystrataSetupArgs` liefert die festen Setup-Angaben. Schwellen: Treiber ≥ 580 (CUDA 13), ab 12 GB Grafikspeicher `IQ3_S`, ab 24 GB `UD-Q4_K_XL`, darunter kein Angebot. Wenig Arbeitsspeicher warnt nur.
- `main/polystrata/ipc.ts`: `polystrata-probe` (liest aus, ändert nichts), `polystrata-install` (lädt den festen Stand nach `~/PolyStrata/app`, startet `START-HERE.bat --setup --family inkling --model … --context 32768 --vision no --yes` in einem sichtbaren Fenster), `polystrata-start` (nur starten).
- **Der Renderer löst nur aus.** Ordner, Download-Adresse und Setup-Angaben sind fest bzw. werden im Main aus der eigenen Messung berechnet — nie Argumente aus dem Renderer in den `cmd.exe`-Aufruf durchreichen.
- **Fester Stand** `POLYSTRATA_TAG`, nie „neuester“. PolyStrata veröffentlicht fast täglich; vor dem Anheben das Setup auf geänderte Schalter prüfen (`--family`, `--model`, `--yes`, `--vision`) und einmal auf Windows durchlaufen lassen.
- **Sichtbares Fenster ist Absicht** (Stufe 1): Das Fenster ist der Modellserver, Schließen beendet ihn. Stilles Installieren mit Start/Stopp durch die App wäre Stufe 2 und erst nach einem sauberen Durchlauf auf echten Geräten dran.
- Den Grafiktreiber installiert die App nicht; sie prüft und verlinkt.

## Vor einer Empfehlung messen
- Inkling steht in der Matrix (4-Bit-Fassung über Ollama) auf brain red, task-extraction yellow, note-agent yellow. Die 3,5-Bit-Fassung `IQ3_S` ist nicht gemessen; stärkere Verdichtung hat bei Qwen3.6 `needsReply` auf 50 % gedrückt. Erst deutsche Mail-Fälle und den Agent-Test über PolyStrata auf dem Windows-Gerät laufen lassen (Prüfstand: `BENCH_BACKEND=openai`).
