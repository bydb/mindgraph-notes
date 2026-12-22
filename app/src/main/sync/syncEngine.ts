import fs from 'fs/promises'
import path from 'path'
import WebSocket from 'ws'
import { BrowserWindow } from 'electron'
import { generateVaultId, deriveKey, encryptFile, decryptFile, hashContent, hashPath } from './crypto'
import {
  buildManifest,
  diffManifests,
  loadManifest,
  saveManifest,
  isSyncable,
  assessDeletions,
  isConfirmedDeletion,
  addConfirmedDeletions,
  isUnreadable,
  rescueLastCopies,
  type FileInfo,
  type FileManifest
} from './fileTracker'
import { moveToSyncTrash, removeEmptiedFolders } from './trash'
import { adoptSpelling, existsOnDisk, foldPath, isSameFile } from './spelling'
import { buildGuardMessage, type GuardMessageInput, type SyncLanguage } from './guardMessage'
import { SyncLogBuffer } from './logBuffer'
import { socketLooksAlive, transferTimeoutMs, receiveWatchVerdict, TRANSFER_IDLE_TIMEOUT_MS } from './transferTiming'
import { mergeIncomingEmailStore, EMAIL_STORE_REL_PATH } from '../email/store'
import type { SyncFailure, SyncProgress, SyncResult } from '../../shared/types'

type SyncStatus = SyncProgress['status']

// Festes Fenster: bündelt Watcher-Serien, ohne bei Dauerbetrieb den
// ersten Upload immer weiter hinauszuschieben. Ab 51 Pfaden lohnt der Diff.
const LIVE_WINDOW_MS = 350
const LIVE_LIMIT = 50
const PARALLEL_UPLOADS = 5
const PARALLEL_DOWNLOADS = 5

// Uploads gehen als EINE JSON-Nachricht mit base64-Payload (×4/3) über die WS-Verbindung.
// Der Server (ws-Default maxPayload) kappt Nachrichten über 100 MiB und killt dabei die
// Verbindung — die Datei würde endlos retryt und alles dahinter in der Queue nie synced.
// 64 MB roh → ~85,4 MiB Nachricht: sichere Marge unter dem Limit.
const MAX_SYNC_FILE_SIZE = 64 * 1024 * 1024

/**
 * Protokolldatei neben dem Manifest.
 *
 * Sie MUSS `.txt` heißen: `isSyncable` lässt unter `.mindgraph` nur `.json` durch,
 * damit bleibt das Protokoll geräte-lokal. Es gehört auch nicht auf andere Geräte —
 * es beschreibt, was DIESER Rechner erlebt hat.
 *
 * Vorher gab es das Protokoll nur im Arbeitsspeicher des Renderers, gedeckelt auf 200
 * Einträge. Bei 200 fehlgeschlagenen Downloads hat es sich damit exakt selbst
 * überschrieben, und ein Neustart löschte den Rest — der einzige Beleg dafür, WELCHE
 * Dateien fehlten, war weg, bevor jemand nachsehen konnte (real, 09/2026).
 */
const SYNC_LOG_REL_PATH = '.mindgraph/sync-log.txt'
/** Vorheriger Stand nach der Rotation. Muss in der Oberfläche mitgenannt werden. */
const SYNC_LOG_PREVIOUS_REL_PATH = '.mindgraph/sync-log.1.txt'
const SYNC_LOG_MAX_BYTES = 2 * 1024 * 1024
/**
 * Gesammelt wird im Speicher, geschrieben im Block — asynchron, höchstens EIN Vorgang
 * gleichzeitig.
 *
 * Dritter Entwurf, und die beiden davor sind der Grund für seine Form:
 *  1. Ein `appendFile` je Zeile, verkettet über ein Promise: Hängt ein Glied (blockierter
 *     Mount, SMB, schlafende Platte), sammeln sich alle nachfolgenden Zeilen unbegrenzt an.
 *  2. Synchrones Schreiben auf einem Zeitgeber: kein Rückstau mehr, dafür hält ein
 *     hängender Systemaufruf die Ereignisschleife des Main-Prozesses an — die ganze App
 *     friert ein, auch beim Beenden (`before-quit → disconnect`). Ein hängender
 *     asynchroner Download lässt die Schleife frei, ein `appendFileSync` nicht.
 *
 * Jetzt: gedeckelter Puffer (kein Rückstau) UND asynchrones Schreiben (kein Einfrieren).
 * Solange ein Block unterwegs ist, startet kein zweiter; was inzwischen anfällt, wartet im
 * Puffer und wird bei vollem Puffer gezählt verworfen.
 *
 * Der Preis, ausdrücklich: Nach `disconnect()` kann EIN letzter Block noch landen. Er
 * enthält nur Zeilen von vor dem Trennen und geht nur in das Protokoll DIESES Vaults.
 * „Blockiert nie", „verliert den Schluss nicht" und „nach dem Trennen kein Schreibvorgang"
 * sind zu dritt nicht zu haben, solange `disconnect()` synchron ist — aufgegeben wird das
 * dritte, weil ein verspäteter Protokollblock harmlos ist und eine eingefrorene App nicht.
 */
const SYNC_LOG_FLUSH_DELAY_MS = 250
/**
 * Deckel des Puffers (Einzelheiten in logBuffer.ts). `maxBytes` liegt bewusst unter der
 * Rotationsgrenze: Ein Block passt damit nach einer Rotation immer in die frische Datei.
 */
const SYNC_LOG_BUFFER_LIMITS = {
  maxLines: 2000,
  maxLineChars: 2000,
  maxBytes: 1024 * 1024
}

interface ServerMessage {
  type: string
  code?: string
  files?: Record<string, { hash: string; size: number; modifiedAt: number }>
  deletedFiles?: Record<string, { deletedAt: number }>
  unreadable?: Record<string, { reportedAt: number; attempts: number }>
  path?: string
  iv?: string
  tag?: string
  data?: string
  hash?: string
  size?: number
  event?: string
  message?: string
  error?: string
}

const RECONNECT_BASE_DELAY = 2000
const RECONNECT_MAX_DELAY = 60000
// Heartbeat: ping every 30s. If no pong arrives before the next tick AND no byte has
// moved in either direction, the socket is silently dead (laptop sleep / network change /
// NAT idle) and gets terminated so the close handler schedules a reconnect — instead of a
// sync hanging 15s into a "Manifest request timeout" and the status getting stuck red.
//
// „Kein Pong" ALLEIN reicht nicht (s. transferTiming.ts): Während ein 45-MB-Upload läuft,
// steckt der Ping dahinter in der Sendewarteschlange, und während ein großer Download
// läuft, steckt der Pong des Servers hinter seiner Nachricht. Die alte Regel kappte in
// beiden Fällen eine kerngesunde Verbindung — und riss damit alle wartenden Downloads mit
// (real: 200 und 194 Fehlschläge beim Erstabgleich, 22.09.2026).
const HEARTBEAT_INTERVAL = 30000
/** Frist für die Dateiliste des Servers. Als Feld überschreibbar, damit ein Test sie unterschreiten kann. */
const MANIFEST_TIMEOUT_MS = 15000

/** Der Stand, den der Server für einen Pfad bestätigt hat — s. uploadFile/downloadFile. */
interface UploadedState {
  hash: string
  size: number
  modifiedAt: number
}

export class SyncEngine {
  private ws: WebSocket | null = null
  private key: Buffer | null = null
  private manifest: FileManifest | null = null
  private vaultPath: string = ''
  /** Nach einem erfolgreichen Abgleich (Main-seitig, auch Auto-Sync) — der Vault-Index plant
   *  darauf seinen Abgleich (Codex F12). Nur Anlass, keine Daten. */
  onSyncComplete: ((vaultPath: string, downloaded: number) => void) | null = null
  /** Sprache der Meldungen, die der Nutzer direkt liest (Löschbremse). */
  getLanguage: () => SyncLanguage = () => 'en'
  /** Löschplan der zuletzt gezeigten Bremsmeldung. „Erzwingen" gilt nur für ihn (Codex F10). */
  private shownPlan: Map<string, string> | null = null
  private loggedUnreadable = new Set<string>()
  private vaultId: string = ''
  private relayUrl: string = ''
  private activationCode: string = ''
  private status: SyncStatus = 'idle'
  private syncing: boolean = false
  private destroyed: boolean = false  // SAFETY: blocks ALL file operations after disconnect
  private intentionalDisconnect: boolean = false
  private reconnectAttempts: number = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private autoSyncInterval: ReturnType<typeof setInterval> | null = null
  private syncDebounceTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private wsAlive: boolean = true
  /** Nur für Tests verstellbar (s. MANIFEST_TIMEOUT_MS). */
  manifestTimeoutMs: number = MANIFEST_TIMEOUT_MS
  /** Empfangene Bytes beim letzten Lebenszeichen — Empfang beweist, dass die Gegenseite lebt. */
  private bytesReadAtLastBeat: number = 0
  /**
   * Laufende Uploads mit dem Zeitpunkt, bis zu dem sie fertig sein müssen. Solange einer
   * in seiner Frist ist, wird die Verbindung geschont (der Ping hängt hinter dem Rahmen).
   * Die Frist ist zugleich die Grenze der Schonung — eine tote Leitung wird spätestens
   * dann erkannt.
   */
  private uploadDeadlines: Set<number> = new Set()
  private excludeConfig: { folders: string[]; extensions: string[] } = { folders: [], extensions: [] }
  /** Pfade, deren Upload noch aussteht (Sync lief / Push für denselben Pfad lief / Fehler). */
  private pendingPushes: Set<string> = new Set()
  private draining = false
  private suspended = false
  private pushWindow?: { timer: ReturnType<typeof setTimeout>, done: Promise<void>, finish: () => void }
  private activeBatch?: Promise<void>
  private syncFinished?: Promise<void>
  private manifestWrites: Promise<void> = Promise.resolve()

  private persistManifest(): Promise<void> {
    const vault = this.vaultPath
    const manifest = this.manifest
    if (!manifest) return Promise.resolve()
    // Ein Fehler erreicht den Aufrufer, sperrt aber nicht alle späteren Fassungen.
    const write = this.manifestWrites.then(() => this.destroyed ? undefined : saveManifest(vault, manifest, () => !this.destroyed))
    this.manifestWrites = write.catch(() => {})
    return write
  }

  /**
   * Wird vor jedem Überschreiben durch einen Download aufgerufen (Backup).
   * Gesetzt von index.ts, wo die abgesicherte Schreibgrenze liegt.
   */
  private beforeOverwrite: ((absPath: string, nextContent: Buffer) => Promise<void>) | null = null

  /** Gesammelte, noch nicht geschriebene Protokollzeilen (gedeckelt, s. logBuffer.ts). */
  private logBuffer = new SyncLogBuffer(SYNC_LOG_BUFFER_LIMITS)
  private logFlushTimer: ReturnType<typeof setTimeout> | null = null
  /** Der eine laufende Schreibvorgang — solange er läuft, startet kein zweiter. */
  private logWriting: Promise<void> | null = null
  /** Ab hier nimmt das Protokoll nichts mehr an — gesetzt in disconnect(), vor dem Abschluss. */
  private logClosed: boolean = false

  setBeforeOverwrite(hook: (absPath: string, nextContent: Buffer) => Promise<void>): void {
    this.beforeOverwrite = hook
  }

  /**
   * Nimmt entgegen, dass der Nutzer diese Pfade in der App ausdrücklich zum Löschen
   * bestätigt hat. Ohne diese Meldung sah die Sync-Engine beim nächsten Lauf nur
   * „400 Dateien sind weg" und blockierte mit dem SAFETY-Fehler — die Löschung wurde
   * nie auf den Server gezogen, obwohl die App „wird nachgezogen" versprach.
   *
   * `kind: 'directory'` vermerkt ein Pfad-Präfix und deckt damit den ganzen Baum ab.
   * Löschungen außerhalb der App (Finder) melden sich hier NICHT und laufen weiterhin
   * durch die Bremse — genau dort ist sie gewollt.
   */
  async registerIntentionalDeletion(relativePaths: string[], kind: 'file' | 'directory'): Promise<void> {
    if (this.destroyed || !this.manifest || relativePaths.length === 0) return
    addConfirmedDeletions(this.manifest, relativePaths, kind, Date.now())
    await this.persistManifest()
  }

  /**
   * Räumt verbrauchte Löschabsichten ab: exakte Pfade, sobald der Server sie bestätigt
   * hat; Präfixe, sobald unter ihnen serverseitig nichts mehr liegt. Ohne das Aufräumen
   * bliebe ein Pfad dauerhaft von der Bremse ausgenommen.
   */
  private consumeConfirmedDeletions(remoteManifest: FileManifest, deletedPaths: string[]): void {
    const confirmed = this.manifest?.confirmedDeletions
    if (this.destroyed || !confirmed) return

    for (const p of deletedPaths) delete confirmed.paths[p]

    const verbleibend = new Set(Object.keys(remoteManifest.files))
    for (const p of deletedPaths) verbleibend.delete(p)
    for (const prefix of Object.keys(confirmed.prefixes)) {
      let nochDa = false
      for (const p of verbleibend) {
        if (p.startsWith(prefix)) { nochDa = true; break }
      }
      if (!nochDa) delete confirmed.prefixes[prefix]
    }
  }

  private sendLog(entry: { type: string; message: string; fileName?: string }): void {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('sync-log', entry)
    }
    this.appendToLogFile(entry)
  }

  /** Pfad der Protokolldatei; leer, solange kein Vault gesetzt ist. */
  logFilePath(): string {
    return this.vaultPath ? path.join(this.vaultPath, SYNC_LOG_REL_PATH) : ''
  }

  /** Pfad des vorherigen Stands (nach einer Rotation). */
  previousLogFilePath(): string {
    return this.vaultPath ? path.join(this.vaultPath, SYNC_LOG_PREVIOUS_REL_PATH) : ''
  }

  /** Nimmt eine Zeile in den Puffer und sorgt dafür, dass sie bald geschrieben wird. */
  private appendToLogFile(entry: { type: string; message: string }): void {
    if (this.logClosed || !this.logFilePath()) return
    this.logBuffer.push(`${new Date().toISOString()}\t${entry.type}\t${entry.message}`)
    this.scheduleLogWrite()
  }

  private scheduleLogWrite(): void {
    if (this.logFlushTimer || this.logWriting) return
    this.logFlushTimer = setTimeout(() => {
      this.logFlushTimer = null
      void this.writeLogBlock()
    }, SYNC_LOG_FLUSH_DELAY_MS)
    // Der Zeitgeber darf den Prozess nicht am Beenden hindern — er ist Diagnose.
    this.logFlushTimer.unref?.()
  }

  /**
   * Schreibt alles Gepufferte als EINEN Block. Läuft schon ein Schreibvorgang, wird der
   * zurückgegeben statt eines zweiten — der Rest bleibt im (gedeckelten) Puffer.
   *
   * Fehler werden nie nach außen gereicht: ein Protokoll darf einen Sync nicht kippen.
   * Sie werden aber auch nicht mehr verschluckt — die Zeilen eines gescheiterten Blocks
   * zählen als fehlend und werden beim nächsten geglückten Schreiben ausgewiesen.
   */
  private writeLogBlock(): Promise<void> {
    if (this.logWriting) return this.logWriting
    const ziel = this.logFilePath()
    if (!ziel || !this.logBuffer.hasWork) return Promise.resolve()

    const { lines, missing } = this.logBuffer.take()
    if (missing > 0) {
      lines.push(
        `${new Date().toISOString()}\terror\t[${missing} Protokollzeile(n) fehlen hier — ` +
        'Puffer voll oder Schreibfehler]'
      )
    }
    const block = lines.join('\n') + '\n'

    this.logWriting = (async () => {
      let geschrieben = false
      try {
        await fs.mkdir(path.dirname(ziel), { recursive: true })
        const rotation = await this.rotateLogFileIfNeeded(ziel, Buffer.byteLength(block))
        if (rotation.neuBeginnen) {
          await fs.writeFile(ziel, rotation.hinweis + block, 'utf-8')
        } else {
          await fs.appendFile(ziel, block, 'utf-8')
        }
        geschrieben = true
      } catch {
        // `missing` war schon als Zeile im Block — mitzählen würde doppelt melden.
        this.logBuffer.noteLost(lines.length - (missing > 0 ? 1 : 0) + missing)
      } finally {
        this.logWriting = null
        // Nur nach einem ERFOLG selbst weitermachen. Nach einem Fehler sofort erneut zu
        // schreiben wäre bei vollem Datenträger eine Endlosschleife; die nächste
        // Protokollzeile stößt das Schreiben ohnehin wieder an.
        if (geschrieben && this.logBuffer.hasWork) {
          if (this.logClosed) void this.writeLogBlock()
          else this.scheduleLogWrite()
        }
      }
    })()
    return this.logWriting
  }

  /**
   * Rotiert, BEVOR der Block die Grenze reißt. Weil ein Block höchstens 1 MB groß ist
   * (s. SYNC_LOG_BUFFER_LIMITS), bleibt die Datei damit unter 2 MB plus einem Block.
   *
   * Scheitert das Umbenennen (Verzeichnis nicht beschreibbar, Vorgängerpfad blockiert),
   * wird NEU BEGONNEN statt angehängt. Der erste Entwurf hängte danach einfach weiter an
   * die zu große Datei an — sie wuchs dann unbegrenzt. Der ältere Inhalt geht in diesem
   * Fehlerfall verloren; die Hinweiszeile sagt das, und warum.
   */
  private async rotateLogFileIfNeeded(
    ziel: string,
    blockBytes: number
  ): Promise<{ neuBeginnen: boolean; hinweis: string }> {
    let vorhanden = 0
    try {
      vorhanden = (await fs.stat(ziel)).size
    } catch {
      return { neuBeginnen: false, hinweis: '' }  // gibt es noch nicht
    }
    if (vorhanden + blockBytes < SYNC_LOG_MAX_BYTES) return { neuBeginnen: false, hinweis: '' }
    try {
      // Genau EINE Vorgängerdatei: ein Sync-Fehler wird oft erst Tage später gemeldet,
      // ein einzelner Lauf darf den Beleg aber nicht sprengen.
      await fs.rename(ziel, this.previousLogFilePath())
      return { neuBeginnen: false, hinweis: '' }
    } catch (err) {
      const grund = err instanceof Error ? err.message : String(err)
      return {
        neuBeginnen: true,
        hinweis:
          `${new Date().toISOString()}\terror\t[Rotation fehlgeschlagen: ${grund} — ` +
          'Protokoll neu begonnen, der ältere Inhalt dieser Datei ist verworfen]\n'
      }
    }
  }

  /**
   * Wartet, bis alles Gepufferte geschrieben ist — auch nach `disconnect()`.
   *
   * Das Schreiben hängt an einem Zeitgeber, damit es keinen Download ausbremst; wer den
   * Inhalt lesen oder den Vault-Ordner entfernen will (Tests), muss es abwarten können.
   */
  async flushLog(): Promise<void> {
    if (this.logFlushTimer) {
      clearTimeout(this.logFlushTimer)
      this.logFlushTimer = null
    }
    if (this.logWriting) await this.logWriting
    await this.writeLogBlock()
  }

  private sendProgress(progress: Partial<SyncProgress>): void {
    const data: SyncProgress = {
      status: this.status,
      current: 0,
      total: 0,
      // JEDER Fehlerabschluss nennt Vault und Protokollpfade, auch der ohne Dateiliste
      // (Löschbremse, Verbindungsfehler) — der Weg zur Diagnose darf nicht daran hängen,
      // dass zufällig einzelne Dateien gescheitert sind.
      ...(progress.status === 'error'
        ? {
            vaultPath: this.vaultPath,
            logFile: this.logFilePath(),
            previousLogFile: this.previousLogFilePath(),
            failures: []
          }
        : {}),
      ...progress
    }
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('sync-progress', data)
    }
  }

  async init(
    vaultPath: string,
    passphrase: string,
    relayUrl: string,
    activationCode: string = ''
  ): Promise<{ vaultId: string }> {
    if (this.destroyed) throw new Error('Sync beendet')
    this.vaultPath = vaultPath
    this.relayUrl = relayUrl
    this.activationCode = activationCode
    this.vaultId = generateVaultId()
    this.key = deriveKey(passphrase, this.vaultId)

    // Always start fresh for a new vault — old syncedAt values from a previous
    // vault would cause diffManifests to incorrectly delete local files
    this.manifest = {
      files: {},
      lastSyncTime: 0,
      vaultId: this.vaultId
    }

    await this.persistManifest()

    return { vaultId: this.vaultId }
  }

  private validateVaultId(vaultId: string): void {
    // Cap großzügig genug für die 16-Byte-IDs (mg- + 8×4 Hex + 7 Bindestriche = 42 Zeichen).
    // Ältere 8-Byte-IDs (19 Zeichen) bleiben gültig — reine Obergrenze gegen Müll-Eingaben.
    if (!vaultId || !vaultId.startsWith('mg-') || vaultId.length > 50 || vaultId.includes('://')) {
      throw new Error(`Invalid vault ID: "${vaultId.slice(0, 50)}"`)
    }
  }

  async join(
    vaultPath: string,
    vaultId: string,
    passphrase: string,
    relayUrl: string,
    activationCode: string = ''
  ): Promise<boolean> {
    this.validateVaultId(vaultId)
    if (this.destroyed) throw new Error('Sync beendet')
    this.vaultPath = vaultPath
    this.relayUrl = relayUrl
    this.activationCode = activationCode
    this.vaultId = vaultId
    this.key = deriveKey(passphrase, this.vaultId)

    const loaded = await loadManifest(vaultPath)
    if (this.destroyed) return false

    if (loaded && loaded.vaultId === this.vaultId) {
      // Same vault — keep syncedAt values and tombstones (reconnecting to same vault)
      this.manifest = loaded
    } else {
      // Different vault or no manifest — start fresh to prevent stale
      // syncedAt values from causing incorrect local deletions
      if (loaded) {
        console.log(`[SyncEngine] Discarding old manifest (was ${loaded.vaultId}, now ${this.vaultId})`)
      }
      this.manifest = {
        files: {},
        lastSyncTime: 0,
        vaultId: this.vaultId
      }
    }

    await this.persistManifest()
    return true
  }

  private registered: boolean = false

  async connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.registered) return

    this.intentionalDisconnect = false
    this.registered = false
    this.status = 'connecting'
    this.sendProgress({ status: 'connecting' })

    return new Promise((resolve, reject) => {
      // connect() MUSS sich in jedem Fall entscheiden. Bleibt es hängen, kehrt das
      // `await this.connect()` in sync() nie zurück → das `finally` dort läuft nie →
      // `syncing` bleibt für immer true und jeder weitere Sync antwortet nur noch mit
      // "Sync already in progress", bis die App neu gestartet wird (real aufgetreten).
      let settled = false
      let timeoutTimer: ReturnType<typeof setTimeout> | null = null
      const settle = (err?: Error): void => {
        if (settled) return
        settled = true
        if (timeoutTimer) clearTimeout(timeoutTimer)
        if (err) reject(err)
        else resolve()
      }

      this.ws = new WebSocket(this.relayUrl)

      this.ws.on('pong', () => {
        this.wsAlive = true
      })

      this.ws.on('open', () => {
        console.log('[Sync] Connected to relay server')
        this.reconnectAttempts = 0
        // Register vault — do NOT resolve until server confirms registration
        this.wsSend({ type: 'register', vaultId: this.vaultId, ...(this.activationCode ? { activationCode: this.activationCode } : {}) })
      })

      this.ws.on('message', (data: WebSocket.Data) => {
        try {
          const msg: ServerMessage = JSON.parse(data.toString())

          // Handle registration response BEFORE resolving connect()
          if (!this.registered) {
            if (msg.type === 'registered') {
              this.registered = true
              this.status = 'idle'
              this.startHeartbeat()
              this.sendProgress({ status: 'idle' })
              this.sendLog({ type: 'connect', message: 'Connected' })
              console.log('[Sync] Vault registered on server')
              settle()
              return
            }
            if (msg.type === 'error') {
              console.error('[Sync] Registration rejected:', msg.message || msg.code)
              this.status = 'error'
              this.sendProgress({ status: 'error', error: msg.message || 'Registration rejected' })
              // Mark as intentional so the 'close' handler below does NOT schedule a
              // reconnect — otherwise a rejected vault (e.g. invalid activation code)
              // keeps re-registering forever (zombie engine / reconnect storm).
              this.intentionalDisconnect = true
              this.ws?.close()
              settle(new Error(msg.message || msg.code || 'Registration rejected'))
              return
            }
          }

          this.handleServerMessage(msg)
        } catch (err) {
          console.error('[Sync] Failed to parse server message:', err)
        }
      })

      this.ws.on('close', (code: number, reason: Buffer) => {
        console.log('[Sync] Disconnected from relay server', code)
        this.stopHeartbeat()
        // Code und Grund gehören ins Protokoll: 1000 = geordnet, 1005 = kein Status
        // (typisch: WIR haben terminiert), 1006 = Leitung weg, 1009 = Nachricht zu groß.
        // Ohne den Code sahen sechs selbst verursachte Abrisse aus wie Netzstörungen.
        const grund = reason?.length ? ` ${reason.toString()}` : ''
        this.sendLog({ type: 'disconnect', message: `Disconnected (code ${code}${grund})` })
        this.ws = null
        this.registered = false
        if (this.status !== 'error') {
          this.status = 'idle'
        }
        // Auto-reconnect if not intentional and engine is initialized
        if (!this.intentionalDisconnect && this.key) {
          this.scheduleReconnect()
        }
        // Verbindung ging auf und wieder zu, BEVOR die Registrierung bestätigt war:
        // hier muss connect() abgelehnt werden. Die Timeouts unten können das nicht
        // auffangen, weil dieser Handler `this.ws` bereits auf null gesetzt hat und
        // ihre `this.ws && …`-Bedingungen damit alle falsch sind.
        settle(new Error('Connection closed before registration'))
      })

      this.ws.on('error', (err) => {
        // Ein SELBST abgebrochener Verbindungsversuch meldet sich hier als Fehler: ws
        // wirft „WebSocket was closed before the connection was established", sobald der
        // Socket im Zustand CONNECTING geschlossen wird — mit close() genauso wie mit
        // terminate() (beides gemessen, terminate() ist kein Ausweg).
        //
        // Das ist eine Folge, keine Ursache. Ungefiltert landete sie über sendProgress
        // wörtlich in den Einstellungen und verdrängte den echten Grund: Der Nutzer las
        // eine Meldung über einen WebSocket, obwohl der Server schlicht nicht erreichbar
        // war oder er den Sync gerade selbst abgeschaltet hatte.
        if (this.intentionalDisconnect || (settled && !this.registered)) {
          console.log('[Sync] Verbindungsversuch beendet:', err.message)
          return
        }
        console.error('[Sync] WebSocket error:', err)
        this.status = 'error'
        this.registered = false
        this.sendProgress({
          status: 'error',
          error: err.message
        })
        settle(err)
      })

      // Timeout after 10 seconds. Letzte Instanz: entscheidet auch dann, wenn der
      // Socket weder 'open' noch 'close' noch 'error' gemeldet hat.
      timeoutTimer = setTimeout(() => {
        if (this.registered) return
        // Erst entscheiden, dann schließen: close() löst den 'close'-Handler aus, der
        // ebenfalls settle() ruft. Andersherum gewänne dessen unspezifische Begründung
        // und der eigentliche Grund (Zeitüberschreitung) ginge im Log verloren.
        const wasOpen = this.ws?.readyState === WebSocket.OPEN
        // Sichtbar melden, nicht nur ablehnen: Beim automatischen Neuverbinden gibt es
        // keinen Aufrufer, der die Ablehnung weiterreicht. Ohne diese Meldung stünde in
        // den Einstellungen gar nichts mehr — schlimmer als eine falsche Meldung, denn
        // der Sync liefe seit Stunden nicht und niemand wüsste davon.
        this.status = 'error'
        this.sendProgress({
          status: 'error',
          error: wasOpen
            ? 'Der Server antwortet nicht auf die Anmeldung (Zeitüberschreitung nach 10 Sekunden).'
            : 'Der Sync-Server ist nicht erreichbar (Zeitüberschreitung nach 10 Sekunden).'
        })
        settle(new Error(wasOpen ? 'Registration timeout' : 'Connection timeout'))
        this.ws?.close()
      }, 10000)
    })
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return

    const delay = Math.min(
      RECONNECT_BASE_DELAY * Math.pow(2, this.reconnectAttempts),
      RECONNECT_MAX_DELAY
    )
    this.reconnectAttempts++

    console.log(`[Sync] Reconnecting in ${delay / 1000}s (attempt ${this.reconnectAttempts})`)

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null
      if (this.intentionalDisconnect || !this.key) return

      try {
        await this.connect()
        console.log('[Sync] Reconnected successfully')
      } catch (err) {
        console.error('[Sync] Reconnect failed:', err)
        // close handler will schedule next attempt
      }
    }, delay)
  }

  private startHeartbeat(): void {
    this.stopHeartbeat()
    this.wsAlive = true
    this.bytesReadAtLastBeat = this.socketBytesRead() ?? 0
    this.heartbeatTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
      const gelesen = this.socketBytesRead()
      const now = Date.now()
      const uploadLaeuft = [...this.uploadDeadlines].some(frist => frist > now)
      const lebt = socketLooksAlive({
        pongSeen: this.wsAlive,
        // Ohne Zugriff auf den Socket ist Empfang nicht messbar → zählt als „nichts
        // empfangen"; dann entscheiden Pong und laufende Uploads allein.
        bytesReadBefore: this.bytesReadAtLastBeat,
        bytesReadNow: gelesen ?? this.bytesReadAtLastBeat,
        uploadInFlightWithinDeadline: uploadLaeuft
      })
      if (!lebt) {
        // Kein Pong, kein empfangenes Byte, kein laufender Upload — still tot.
        // terminate() fires the 'close' handler → scheduleReconnect (unless intentional).
        console.warn('[Sync] Heartbeat timeout — terminating dead socket')
        // Ins Protokoll, nicht nur auf die Konsole: Ein Abriss, den die App selbst
        // ausgelöst hat, muss von einem echten Netzausfall unterscheidbar sein.
        this.sendLog({ type: 'disconnect', message: 'Heartbeat timeout — no pong and nothing received for 30 s, closing dead socket' })
        this.stopHeartbeat()
        this.ws.terminate()
        return
      }
      if (gelesen !== null) this.bytesReadAtLastBeat = gelesen
      this.wsAlive = false
      try {
        this.ws.ping()
      } catch {
        // ignore — a failed ping will be caught on the next tick / by close
      }
    }, HEARTBEAT_INTERVAL)
  }

  /**
   * Empfangene Bytes des darunterliegenden TCP-Sockets — `null`, wenn nicht messbar.
   *
   * `ws` selbst meldet Empfangsfortschritt nicht (eine Nachricht kommt erst als Ganzes),
   * der Net-Socket darunter zählt aber jedes angekommene Byte; nachgemessen: der Zähler
   * wächst während eines großen Rahmens Schritt für Schritt. Der Zugriff über `_socket`
   * ist ws-intern und deshalb abgesichert. Fehlt er, gibt es KEINEN Ersatzwert — der
   * zweite Entwurf erfand einen aus `bufferedAmount`, und der hätte große Downloads wieder
   * gekappt. Nicht messbar heißt nicht messbar.
   */
  private socketBytesRead(): number | null {
    const roh = this.ws as unknown as { _socket?: { bytesRead?: number } } | null
    const wert = roh?._socket?.bytesRead
    return typeof wert === 'number' ? wert : null
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'notify':
        if ((msg.event === 'file-changed' || msg.event === 'file-deleted') && !this.suspended && !this.syncing) {
          // Another client changed or deleted a file, trigger debounced sync
          this.debouncedSync()
        }
        break

      case 'error':
        // Only set error status if we're not actively syncing (sync handles its own errors)
        if (!this.syncing) {
          console.error('[Sync] Server error:', msg.message || msg.error)
          this.status = 'error'
          this.sendProgress({
            status: 'error',
            error: msg.message || msg.error
          })
        }
        break
    }
  }

  private debouncedSync(): void {
    if (this.destroyed || this.syncing || this.suspended) return
    if (this.syncDebounceTimer) {
      clearTimeout(this.syncDebounceTimer)
    }
    this.syncDebounceTimer = setTimeout(() => {
      this.syncDebounceTimer = null
      if (this.suspended || this.destroyed) return
      this.sync().catch(err => {
        console.error('[Sync] Auto-sync failed:', err)
      })
    }, 2000)
  }

  async sync(force: boolean = false): Promise<SyncResult> {
    // SAFETY: refuse to sync if engine was destroyed
    if (this.destroyed) {
      console.warn('[SyncEngine] BLOCKED: sync() called on destroyed engine')
      return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error: 'Engine destroyed' }
    }

    if (!this.key || !this.vaultPath || !this.vaultId) {
      return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error: 'Sync not initialized' }
    }

    if (this.suspended) {
      return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error: 'Sync pausiert' }
    }

    // Prevent concurrent syncs
    if (this.syncing) {
      return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error: 'Sync already in progress' }
    }

    this.syncing = true
    // Der Scan übernimmt alle bereits bekannten Pfade. Nur neue Meldungen
    // während des Laufs werden im finally separat nachgezogen.
    this.cancelPushWindow()
    this.pendingPushes.clear()
    let finish!: () => void
    this.syncFinished = new Promise<void>(resolve => { finish = resolve })

    try {
      // Keine Live-Acks mehr zwischen Scan und Austausch des Manifests.
      if (this.activeBatch) await this.activeBatch
      if (this.destroyed) throw new Error('Sync beendet')
      // Ensure connection
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        await this.connect()
      }

      this.status = 'scanning'
      this.sendProgress({ status: 'scanning' })
      this.sendLog({ type: 'sync', message: 'Sync started' })

      // Build current local manifest
      const unreadable = new Set<string>()
      const currentManifest = await buildManifest(this.vaultPath, this.vaultId, this.excludeConfig, unreadable)

      // Merge with saved manifest to preserve syncedAt timestamps
      if (!this.destroyed && this.manifest) {
        for (const [filePath, info] of Object.entries(this.manifest.files)) {
          if (currentManifest.files[filePath]) {
            currentManifest.files[filePath].syncedAt = info.syncedAt
            // syncedHash MUSS mitwandern — ohne ihn fällt diffManifests auf den
            // Zeitstempel-Vergleich zurück und der Datenverlust-Pfad ist wieder offen.
            currentManifest.files[filePath].syncedHash = info.syncedHash ?? null
          }
        }
        currentManifest.lastSyncTime = this.manifest.lastSyncTime
      }

      // Get remote manifest
      const remoteManifest = await this.getRemoteManifest()
      if (this.destroyed) throw new Error('Sync beendet')

      // Filter out excluded files from remote manifest and saved manifest
      // so they are completely invisible to the diff algorithm
      for (const filePath of Object.keys(remoteManifest.files)) {
        if (!isSyncable(filePath, this.excludeConfig)) {
          delete remoteManifest.files[filePath]
        }
      }
      if (!this.destroyed && this.manifest) {
        for (const filePath of Object.keys(this.manifest.files)) {
          if (!isSyncable(filePath, this.excludeConfig)) {
            delete this.manifest.files[filePath]
          }
        }
      }

      // Ausschluss kam während des Laufs dazu: sonst sähe die Datei wie auf dem Server gelöscht aus.
      for (const filePath of Object.keys(currentManifest.files)) {
        if (!isSyncable(filePath, this.excludeConfig)) delete currentManifest.files[filePath]
      }

      // Vorhanden, aber nicht lesbar: weder löschen noch überschreiben, Sync-Stand behalten.
      const unreadableEntries: Record<string, FileInfo> = {}
      if (unreadable.size > 0) {
        for (const filePath of Object.keys(remoteManifest.files)) {
          if (isUnreadable(filePath, unreadable)) delete remoteManifest.files[filePath]
        }
        for (const [filePath, info] of Object.entries(this.manifest?.files ?? {})) {
          if (isUnreadable(filePath, unreadable)) unreadableEntries[filePath] = info
        }
        for (const entry of unreadable) {
          if (this.loggedUnreadable.has(entry)) continue
          this.loggedUnreadable.add(entry)
          this.sendLog({ type: 'error', message: `Skipped — cannot be read on this device: ${entry || 'vault folder'}`, fileName: entry })
        }
      }

      // Compute diff — pass saved manifest so we can detect locally deleted files
      // Also pass server tombstones so files deleted on another device don't get re-uploaded
      const diff = diffManifests(currentManifest, remoteManifest, this.manifest || undefined, this.lastServerTombstones, MAX_SYNC_FILE_SIZE)

      for (const filePath of rescueLastCopies(diff, currentManifest, remoteManifest, MAX_SYNC_FILE_SIZE)) {
        this.sendLog({ type: 'sync', message: `Kept — last copy of this content, uploading it instead: ${filePath}`, fileName: filePath })
      }

      // Erst nach der Rettung: diese Einträge sind Erinnerung, keine gelesene Kopie (F15).
      const readableEntries = { ...currentManifest.files }
      Object.assign(currentManifest.files, unreadableEntries)

      // Übergroße Dateien einmal pro Engine-Lauf melden (nicht bei jedem 5-min-Auto-Sync erneut)
      for (const skippedPath of diff.skippedTooLarge) {
        if (!this.loggedTooLargePaths.has(skippedPath)) {
          this.loggedTooLargePaths.add(skippedPath)
          this.sendLog({
            type: 'error',
            message: `Skipped — file exceeds 64 MB sync limit: ${skippedPath}`,
            fileName: skippedPath
          })
        }
      }

      // SAFETY: Mass-deletion protection.
      // Umbenennungen/Verschiebungen werden vorher herausgerechnet (assessDeletions):
      // eine Löschung, deren Inhalt im selben Lauf unter anderem Pfad in die
      // Gegenrichtung geht, ist kein Verlust. Was übrig bleibt, wird an den
      // Schwellen in DELETION_GUARD gemessen — ODER-verknüpft, nicht UND.
      {
        const approved = force ? this.shownPlan : null
        // Pfad UND Inhaltsstand müssen gezeigt worden sein, sonst gilt die Zustimmung nicht.
        const notApproved = (scope: 'local' | 'remote', paths: string[]): string[] => {
          const files = scope === 'local' ? currentManifest.files : remoteManifest.files
          return paths.filter(p => approved?.get(`${scope}:${p}`) !== files[p]?.hash)
        }
        /**
         * Ohne Zustimmung entscheiden die Schwellen. Mit Zustimmung genügt EINE unerklärte
         * Löschung, die nicht in der gezeigten Liste stand (F20).
         */
        const mustStop = (
          scope: 'local' | 'remote', paths: string[],
          assess: (deletions: string[]) => ReturnType<typeof assessDeletions>
        ): boolean => approved ? assess(notApproved(scope, paths)).unmatched.length > 0 : assess(paths).blocked
        const localFileCount = Object.keys(currentManifest.files).length
        const remoteFileCount = Object.keys(remoteManifest.files).length

        /**
         * Inhalte, die LOKAL überleben — alles auf der Platte außer den Pfaden, die dieser
         * Lauf gerade lokal entfernt. Liegt der Inhalt einer Server-Löschung hier noch,
         * verschwindet nur ein Pfad, kein Inhalt (s. assessDeletions → contentSurvives).
         *
         * Dieselbe Menge entlastet BEIDE Löschrichtungen, und zwar aus demselben Grund:
         * Sie besteht aus Hashes, die `buildManifest` beim tatsächlichen LESEN der Dateien
         * berechnet hat. Das ist ein Beweis, dass der Inhalt vorhanden und lesbar ist.
         *
         * Was hier ausdrücklich NICHT zählt, ist die Auskunft des Servers („ich habe den
         * Inhalt noch unter einem anderen Pfad"). Ein Server-Hash ist bloß eine Angabe im
         * Manifest; ob der zugehörige Blob überhaupt entschlüsselbar ist, weiß niemand. Auf
         * genau diesem Server liegen nachweislich einzelne unlesbare Blobs (seit
         * 06.08.2026) — einer davon hätte beliebig viele intakte lokale Dateien in den
         * `.sync-trash` geschoben, mit einem „überlebenden" Inhalt, der sich nie wieder
         * herstellen lässt. Maßstab ist deshalb nicht die Richtung, sondern die Quelle:
         * selbst gelesen zählt, behauptet nicht.
         */
        const survivingLocalHashes = (): Set<string> => {
          const removed = new Set([...diff.toDeleteLocal, ...diff.toDownload, ...diff.conflicts])
          const hashes = new Set<string>()
          for (const [filePath, info] of Object.entries(readableEntries)) {
            if (!removed.has(filePath) && info.hash) hashes.add(info.hash)
          }
          return hashes
        }

        const blockDeletions = (
          assessment: ReturnType<typeof assessDeletions>,
          scope: 'local' | 'remote',
          total: number
        ): SyncResult => {
          const { unmatched, renames, preserved, intentional, reason } = assessment
          const input: GuardMessageInput = {
            scope,
            unmatched,
            total,
            reason: reason ?? null,
            renames: renames.length,
            preserved: preserved.length,
            intentional: intentional.length,
            recordedOnServer: scope === 'local'
              ? unmatched.filter(p => Object.hasOwn(this.lastServerTombstones, p)).length
              : 0,
            alsoOther: scope === 'local' ? diff.toDeleteRemote.length : diff.toDeleteLocal.length
          }
          const errorMsg = buildGuardMessage(input, this.getLanguage())
          console.error('[SyncEngine]', errorMsg)
          this.sendLog({ type: 'error', message: errorMsg })
          this.shownPlan = new Map([
            ...diff.toDeleteLocal.map((p): [string, string] => [`local:${p}`, currentManifest.files[p].hash]),
            ...diff.toDeleteRemote.map((p): [string, string] => [`remote:${p}`, remoteManifest.files[p].hash])
          ])
          const failures: SyncFailure[] = [
            ...diff.toDeleteLocal.map((p): SyncFailure => ({ kind: 'would-delete-local', path: p, reason: '' })),
            ...diff.toDeleteRemote.map((p): SyncFailure => ({ kind: 'would-delete-remote', path: p, reason: '' }))
          ]
          this.status = 'error'
          this.sendProgress({ status: 'error', error: errorMsg, failures })
          return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error: errorMsg, failures }
        }

        /** Was die Bremse durchgelassen hat, gehört ins Protokoll — sonst ist eine
         *  weggewinkte Löschung von einer nie erkannten nicht zu unterscheiden. */
        const logWaved = (assessment: ReturnType<typeof assessDeletions>, scope: 'local' | 'remote'): void => {
          const { renames, preserved, intentional } = assessment
          if (renames.length + preserved.length + intentional.length === 0) return
          const parts: string[] = []
          if (renames.length > 0) parts.push(`${renames.length} rename(s)/move(s)`)
          if (preserved.length > 0) parts.push(`${preserved.length} with content preserved elsewhere`)
          if (intentional.length > 0) parts.push(`${intentional.length} confirmed in-app`)
          this.sendLog({
            type: 'sync',
            message: `Deletion guard passed ${scope} deletions: ${parts.join(', ')}`
          })
        }

        // Erst beide Richtungen bewerten, dann melden: die Meldung nennt den ganzen Plan.
        const waved: Array<() => void> = []
        if (diff.toDeleteLocal.length > 0) {
          // Gegenrichtung für lokale Löschungen: was gerade heruntergeladen wird.
          // Liste, nicht Set: jede eingehende Datei entlastet genau EINE Löschung.
          const incoming: string[] = []
          for (const p of diff.toDownload) {
            const h = remoteManifest.files[p]?.hash
            if (h) incoming.push(h)
          }
          // Auch eine lokale Löschung ist kein Inhaltsverlust, wenn derselbe Inhalt lokal
          // unter einem anderen Pfad LIEGEN BLEIBT (Dublette, verschobener Ordner). Der
          // Beleg dafür ist selbst gelesen, nicht vom Server behauptet — der Unterschied,
          // um den es bei survivingLocalHashes geht. Ohne das blockiert das Gegengerät
          // reihenweise, sobald hier ein doppelt abgelegter Ordner aufgeräumt wurde: es
          // hätte 396 „unerklärte" lokale Löschungen, deren Inhalt es längst am neuen Ort
          // hat.
          const localSurvivorsForLocal = survivingLocalHashes()
          const assess = (deletions: string[]) => assessDeletions({
            deletions,
            totalFiles: localFileCount,
            hashOf: p => currentManifest.files[p]?.hash,
            compensatingHashes: incoming,
            contentSurvives: h => localSurvivorsForLocal.has(h)
          })
          const assessment = assess(diff.toDeleteLocal)
          if (mustStop('local', diff.toDeleteLocal, assess)) return blockDeletions(assessment, 'local', localFileCount)
          waved.push(() => logWaved(assessment, 'local'))
        }

        if (diff.toDeleteRemote.length > 0) {
          // Gegenrichtung für Server-Löschungen: was gerade hochgeladen wird.
          // Liste, nicht Set: jede ausgehende Datei entlastet genau EINE Löschung.
          const outgoing: string[] = []
          for (const p of diff.toUpload) {
            const h = currentManifest.files[p]?.hash
            if (h) outgoing.push(h)
          }
          // Überlebende Seite ist hier die Platte — minus dem, was dieser Lauf lokal löscht.
          const localSurvivors = survivingLocalHashes()
          const assess = (deletions: string[]) => assessDeletions({
            // Nur hier: Server-Löschungen gehen auf eine Aktion DIESES Geräts zurück,
            // die der Nutzer bestätigt haben kann. Bei toDeleteLocal kommt die Ansage
            // vom anderen Gerät — dort gibt es keine lokale Bestätigung, die zählt.
            isIntentional: p => isConfirmedDeletion(p, this.manifest?.confirmedDeletions),
            deletions,
            totalFiles: remoteFileCount,
            hashOf: p => remoteManifest.files[p]?.hash,
            compensatingHashes: outgoing,
            contentSurvives: h => localSurvivors.has(h)
          })
          const assessment = assess(diff.toDeleteRemote)
          if (mustStop('remote', diff.toDeleteRemote, assess)) return blockDeletions(assessment, 'remote', remoteFileCount)
          waved.push(() => logWaved(assessment, 'remote'))
        }
        for (const log of waved) log()
        this.shownPlan = null
      }

      /*
       * Selbstheilung: Kopien, die ein anderes Gerät als unlesbar gemeldet hat und die
       * DIESES Gerät nachweislich intakt besitzt (gleiche Prüfsumme wie im Server-Manifest,
       * also derselbe Inhalt), werden neu hochgeladen — mit unserem Schlüssel.
       *
       * Der Prüfsummen-Vergleich ist die ganze Sicherung: Nur wenn Server und Platte
       * denselben Inhalt melden, ist unsere Kopie der richtige Ersatz. Ohne ihn würde ein
       * Gerät mit veraltetem Stand den neueren auf dem Server überschreiben.
       *
       * Ein Gerät, das die Datei selbst nicht lesen kann, hat sie in `toDownload` und
       * nicht auf der Platte — es repariert also nie mit seiner eigenen kaputten Kopie.
       */
      const reparaturen: string[] = []
      for (const filePath of Object.keys(this.lastServerUnreadable)) {
        if (diff.toUpload.includes(filePath)) continue
        const lokal = currentManifest.files[filePath]
        const fern = remoteManifest.files[filePath]
        if (!lokal || !fern || lokal.hash !== fern.hash) continue
        reparaturen.push(filePath)
      }
      if (reparaturen.length > 0) {
        diff.toUpload.push(...reparaturen)
        this.sendLog({
          type: 'upload',
          message: `Re-uploading ${reparaturen.length} file(s) another device could not decrypt: ${reparaturen.slice(0, 3).join(', ')}${reparaturen.length > 3 ? ` … and ${reparaturen.length - 3} more` : ''}`
        })
      }

      const total = diff.toUpload.length + diff.toDownload.length + diff.conflicts.length + diff.toDeleteRemote.length
      let current = 0

      // Upload files in parallel batches. Fehler pro DATEI abfangen statt den ganzen Sync
      // abzubrechen — sonst blockiert eine einzelne kaputte Datei alle dahinter in der Queue
      // und der Auto-Sync wiederholt den Komplett-Abbruch alle 5 Minuten (real passiert mit
      // dem 83-MB-Embeddings-Cache, s. MAX_SYNC_FILE_SIZE).
      const uploadFailures: string[] = []
      /** Inhalte, deren neuer Ort den Server nicht erreicht hat: die alte Serverkopie bleibt (Codex F07). */
      const notUploadedHashes = new Set<string>()
      for (const p of diff.skippedTooLarge) {
        const h = currentManifest.files[p]?.hash
        if (h) notUploadedHashes.add(h)
      }
      /**
       * JEDE gescheiterte Datei mit Grund — die Grundlage dafür, dass die Oberfläche
       * mehr zeigen kann als die erste von zweihundert. Die vier Zähllisten daneben
       * bleiben, weil die Bilanz am Ende nach Art getrennt gerechnet wird.
       */
      const failures: SyncFailure[] = []
      this.status = 'uploading'
      for (let i = 0; i < diff.toUpload.length; i += PARALLEL_UPLOADS) {
        const batch = diff.toUpload.slice(i, i + PARALLEL_UPLOADS)
        await Promise.all(batch.map(async (filePath) => {
          let uploaded: UploadedState
          try {
            uploaded = await this.uploadFile(filePath)
          } catch (err) {
            // syncedAt bleibt unangetastet → Datei wird beim nächsten Sync erneut versucht
            uploadFailures.push(filePath)
            const h = currentManifest.files[filePath]?.hash
            if (h) notUploadedHashes.add(h)
            const msg = err instanceof Error ? err.message : String(err)
            failures.push({ kind: 'upload', path: filePath, reason: msg })
            this.sendLog({ type: 'error', message: `Upload failed: ${filePath} — ${msg}`, fileName: filePath })
            return
          }
          // Bestätigt wird der HOCHGELADENE Stand, nicht der aktuelle Platteninhalt.
          // Hat der Nutzer währenddessen weitergeschrieben, weicht `hash` beim nächsten
          // Lauf von `syncedHash` ab → die Datei geht erneut hoch, statt still verloren
          // zu gehen.
          currentManifest.files[filePath] = {
            ...currentManifest.files[filePath],
            ...uploaded,
            syncedAt: Date.now(),
            syncedHash: uploaded.hash
          }
          current++
          this.sendLog({ type: 'upload', message: `Uploaded: ${filePath}`, fileName: filePath })
          this.sendProgress({
            status: 'uploading',
            current,
            total,
            fileName: filePath
          })
        }))
      }

      // Download files in parallel batches. Fehler pro DATEI abfangen — dieselbe Lehre wie
      // beim Upload oben: eine einzige nicht entschlüsselbare Datei riss sonst den ganzen
      // Durchlauf ab (Promise.all → äußeres catch). Folge war nicht nur "eine Datei fehlt",
      // sondern: Manifest wurde nie gespeichert, lastSyncTime nie gesetzt ("Nie
      // synchronisiert" trotz Hunderter Downloads) und jeder Auto-Sync starb alle 5 Minuten
      // an derselben Stelle. Real aufgetreten beim Multi-Device-Join eines großen Vaults.
      const downloadFailures: string[] = []
      /**
       * Inhalts-Hashes, die dieser Lauf holen WOLLTE, aber nicht bekommen hat.
       *
       * Die Löschbremse entlastet eine lokale Löschung, wenn derselbe Inhalt im selben Lauf
       * unter einem anderen Pfad hereinkommt (Verschiebung). Diese Rechnung entsteht aus
       * `diff.toDownload`, also aus einer ABSICHT — zu diesem Zeitpunkt ist kein Byte
       * übertragen. Kommt der Download dann nicht an (beschädigter Blob, Timeout,
       * Integritätsbruch), war die Entlastung gegenstandslos, die lokale Löschung lief
       * bisher trotzdem: ein unlesbarer Server-Blob verdrängte eine intakte lokale Datei.
       *
       * Bewusst ein Set und keine Mengenbilanz: hier wird nicht kompensiert, sondern
       * gebremst. Im Zweifel bleibt die lokale Datei liegen.
       */
      const nichtAngekommeneHashes = new Set<string>()
      // Ziel liegt schon auf der Platte, steht aber unter anderem Namen (oder gar nicht) im Scan.
      const occupiedTargets = new Set<string>()
      // Zwei Serverdateien, die hier derselbe Name wären: höchstens eine darf auf die Platte (F11).
      if (await isSameFile(this.vaultPath, '.mindgraph', '.MINDGRAPH')) {
        const taken = new Set<string>()
        for (const filePath of [...diff.toDownload].sort()) {
          if (taken.has(foldPath(filePath))) occupiedTargets.add(filePath)
          taken.add(foldPath(filePath))
        }
      }
      for (const filePath of [...diff.toDownload]) {
        if (this.destroyed) break  // SAFETY
        if (occupiedTargets.has(filePath) || currentManifest.files[filePath] || !(await existsOnDisk(this.vaultPath, filePath))) continue
        let previousName: string | undefined
        for (const candidate of diff.toDeleteLocal) {
          if (await isSameFile(this.vaultPath, candidate, filePath)) { previousName = candidate; break }
        }
        try {
          if (!previousName) throw new Error('Another file on this device already uses this name (only upper/lower case differs). Rename one of them.')
          await adoptSpelling(this.vaultPath, previousName, filePath)
        } catch (err) {
          occupiedTargets.add(filePath)
          if (previousName) diff.toDeleteLocal = diff.toDeleteLocal.filter(p => p !== previousName)
          this.sendLog({ type: 'error', message: `Not downloaded — name already in use: ${filePath} (${err instanceof Error ? err.message : String(err)})`, fileName: filePath })
          continue
        }
        const info = currentManifest.files[previousName]
        delete currentManifest.files[previousName]
        diff.toDeleteLocal = diff.toDeleteLocal.filter(p => p !== previousName)
        currentManifest.files[filePath] = { ...info, syncedAt: Date.now(), syncedHash: info.hash }
        if (info.hash === remoteManifest.files[filePath].hash) diff.toDownload = diff.toDownload.filter(p => p !== filePath)
        this.sendLog({ type: 'sync', message: `Spelling changed: ${previousName} → ${filePath}`, fileName: filePath })
      }
      this.status = 'downloading'
      for (let i = 0; i < diff.toDownload.length; i += PARALLEL_DOWNLOADS) {
        if (this.destroyed) break  // SAFETY: stop immediately
        const batch = diff.toDownload.slice(i, i + PARALLEL_DOWNLOADS)
        await Promise.all(batch.map(async (filePath) => {
          if (this.destroyed) return  // SAFETY
          try {
            // Rückgabewert auswerten, nicht nur auf eine Ausnahme warten: bei Server-Fehler,
            // Timeout oder gerissener Integritätsprüfung liefert downloadFile `null` und hat
            // NICHTS geschrieben. Vorher stempelte der Code danach trotzdem `syncedAt` —
            // die Datei galt als geholt, obwohl sie es nicht war.
            if (occupiedTargets.has(filePath)) throw new Error('Another file on this device already uses this name (only upper/lower case differs). Rename one of them.')
            const result = await this.downloadFile(filePath)
            if (!result) throw new Error('Transfer failed or integrity check failed')
            // Seit dem Manifest geändert: der erwartete Inhalt kam nicht an (Codex F29).
            const expected = remoteManifest.files[filePath]?.hash
            if (expected && result.hash !== expected) nichtAngekommeneHashes.add(expected)
          } catch (err) {
            // Kein syncedAt/Manifest-Eintrag → die Datei wird beim nächsten Sync erneut
            // versucht. Sie gilt weiterhin als "nur remote vorhanden", nie als gelöscht.
            downloadFailures.push(filePath)
            const erwarteterHash = remoteManifest.files[filePath]?.hash
            if (erwarteterHash) nichtAngekommeneHashes.add(erwarteterHash)
            const msg = err instanceof Error ? err.message : String(err)
            failures.push({ kind: 'download', path: filePath, reason: msg })
            this.sendLog({ type: 'error', message: `Download failed: ${filePath} — ${msg}`, fileName: filePath })
            return
          }
          if (currentManifest.files[filePath]) {
            currentManifest.files[filePath].syncedAt = Date.now()
            // Der gerade geschriebene Server-Stand ist ab jetzt der bestätigte.
            const written = this.manifest?.files[filePath]
            if (written) {
              currentManifest.files[filePath].hash = written.hash
              currentManifest.files[filePath].size = written.size
              currentManifest.files[filePath].modifiedAt = written.modifiedAt
              currentManifest.files[filePath].syncedHash = written.hash
            }
          } else if (this.manifest?.files[filePath]) {
            // File was newly downloaded (didn't exist on disk when buildManifest ran)
            // Copy the entry from this.manifest (set by downloadFile) into currentManifest
            currentManifest.files[filePath] = { ...this.manifest.files[filePath] }
          }
          // Clear tombstone — file is intentionally being downloaded
          if (currentManifest.tombstones?.[filePath]) {
            delete currentManifest.tombstones[filePath]
          }
          current++
          this.sendLog({ type: 'download', message: `Downloaded: ${filePath}`, fileName: filePath })
          this.sendProgress({
            status: 'downloading',
            current,
            total,
            fileName: filePath
          })
        }))
      }

      // SAFETY: abort if destroyed during downloads
      if (this.destroyed) {
        return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error: 'Engine destroyed during sync' }
      }

      // Handle conflicts (sequential — needs careful ordering).
      // Fehler pro DATEI abfangen — dieselbe Lehre wie beim Upload und beim Download, hier
      // beim dritten Mal: resolveConflict lädt am Ende hoch bzw. herunter, und beides kann
      // werfen (Ack-Timeout nach 30 s, nicht entschlüsselbarer Blob). Ungefangen riss das
      // den ganzen Durchlauf ab — NACH den Uploads, aber VOR den Löschungen und vor
      // saveManifest. Folge: lastSyncTime blieb stehen, der Sync galt als "nie
      // durchgelaufen", und jeder Auto-Sync starb an derselben Datei (real am 17.08.2026,
      // aufgefallen an einem stehenden Voll-Sync trotz erfolgreicher Uploads).
      const conflictFailures: string[] = []
      for (const filePath of diff.conflicts) {
        if (this.destroyed) break  // SAFETY
        current++
        this.sendLog({ type: 'conflict', message: `Conflict: ${filePath}`, fileName: filePath })
        this.sendProgress({
          status: 'downloading',
          current,
          total,
          fileName: filePath
        })
        try {
          await this.resolveConflict(filePath, currentManifest, remoteManifest)
        } catch (err) {
          // Kein syncedAt/syncedHash → die Datei kommt beim nächsten Lauf wieder als
          // Konflikt hoch. Der Pfad MUSS in die Meldung, sonst bleibt unbekannt, welche
          // Datei den Sync aufhält (genau diese Lücke stand seit dem 06.08. offen).
          conflictFailures.push(filePath)
          const msg = err instanceof Error ? err.message : String(err)
          failures.push({ kind: 'conflict', path: filePath, reason: msg })
          this.sendLog({
            type: 'error',
            message: `Conflict resolution failed: ${filePath} — ${msg}`,
            fileName: filePath
          })
        }
      }

      // Delete files on server that were deleted locally.
      // Auch hier Fehler pro DATEI abfangen: `deleteRemoteFile` wartet über `waitForAck`
      // bis zu 30 s und lehnt bei jedem Server-Fehler ab. Ungefangen riss eine einzige
      // nicht quittierte Löschung den Lauf ab, NACH allen Uploads und vor `saveManifest` —
      // dieselbe Folge wie bei der Konfliktschleife: lastSyncTime bleibt stehen, der ganze
      // Vault hängt an einer Datei.
      const remoteDeleted: string[] = []
      const deleteFailures: string[] = []
      const localNames = new Set(Object.keys(currentManifest.files).map(foldPath))
      for (const filePath of diff.toDeleteRemote) {
        if (this.destroyed) break  // SAFETY
        current++
        const remoteHash = remoteManifest.files[filePath].hash
        const previous = this.manifest?.files[filePath]
        const replacementMissing = notUploadedHashes.has(remoteHash) || nichtAngekommeneHashes.has(remoteHash)
        // Seit dem Scan wieder da (und nicht bloß eine andere Schreibweise): nächster Lauf entscheidet.
        const cameBack = !localNames.has(foldPath(filePath)) && await existsOnDisk(this.vaultPath, filePath)
        if (replacementMissing || cameBack) {
          if (previous) currentManifest.files[filePath] = previous
          this.sendLog({
            type: replacementMissing ? 'error' : 'sync',
            message: replacementMissing
              ? `Kept on server — its replacement did not arrive: ${filePath}`
              : `Kept on server — file is back on this device: ${filePath}`,
            fileName: filePath
          })
          continue
        }
        try {
          await this.deleteRemoteFile(filePath)
        } catch (err) {
          deleteFailures.push(filePath)
          // Löschabsicht erhalten. Der Pfad liegt nicht auf der Platte und steht deshalb
          // NICHT in currentManifest — genau das wird gleich als neues Manifest gespeichert.
          // Ohne diesen Übertrag wäre die Datei beim nächsten Lauf eine dem Gerät unbekannte
          // Server-Datei und käme als Download zurück, statt gelöscht zu werden. (Vorher
          // riss der Fehler den Lauf ab; dass nichts gespeichert wurde, war das zufällige
          // Sicherheitsnetz — mit dem Abfangen muss die Absicht ausdrücklich mitwandern.)
          if (previous) currentManifest.files[filePath] = previous
          const msg = err instanceof Error ? err.message : String(err)
          failures.push({ kind: 'delete-remote', path: filePath, reason: msg })
          this.sendLog({
            type: 'error',
            message: `Delete on server failed: ${filePath} — ${msg}`,
            fileName: filePath
          })
          continue
        }
        remoteDeleted.push(filePath)
        // Remove from saved manifest and record when this path was deleted
        if (!this.destroyed && this.manifest) {
          delete this.manifest.files[filePath]
          if (!this.manifest.tombstones) this.manifest.tombstones = {}
          this.manifest.tombstones[filePath] = Date.now()
        }
        this.sendLog({ type: 'delete', message: `Deleted on server: ${filePath}`, fileName: filePath })
        this.sendProgress({
          status: 'uploading',
          current,
          total,
          fileName: filePath
        })
      }

      // Löschabsicht ist eingelöst, sobald der Server sie quittiert hat — sonst bliebe
      // der Pfad dauerhaft von der Löschbremse ausgenommen.
      this.consumeConfirmedDeletions(remoteManifest, remoteDeleted)

      // Handle remote deletes — move to .sync-trash/ instead of permanent deletion
      const deferredLocalDeletes: string[] = []
      const trashedPaths: string[] = []
      const trashFailures: string[] = []
      for (const filePath of diff.toDeleteLocal) {
        if (this.destroyed) break  // SAFETY
        // Ersatz nicht angekommen → Datei bleibt liegen (s. nichtAngekommeneHashes).
        // Der Eintrag bleibt im Manifest, also steht die Löschung beim nächsten Lauf
        // wieder an — dann hoffentlich mit erfolgreichem Download.
        const eigenerHash = currentManifest.files[filePath]?.hash
        if (eigenerHash && nichtAngekommeneHashes.has(eigenerHash)) {
          deferredLocalDeletes.push(filePath)
          failures.push({
            kind: 'kept-local',
            path: filePath,
            reason: 'The copy on the server could not be transferred; nothing was moved to trash.'
          })
          this.sendLog({
            type: 'error',
            message:
              `Kept local file — its replacement did not arrive: ${filePath}. ` +
              'The copy on the server could not be transferred; nothing was moved to trash.',
            fileName: filePath
          })
          continue
        }
        try {
          // Seit dem Scan bearbeitet? Dann bleibt sie, der nächste Lauf lädt sie hoch.
          const onDisk = hashContent(await fs.readFile(path.join(this.vaultPath, filePath)))
          if (onDisk !== eigenerHash) {
            this.sendLog({ type: 'sync', message: `Kept — edited during this sync: ${filePath}`, fileName: filePath })
            continue
          }
          await moveToSyncTrash(this.vaultPath, filePath)
          trashedPaths.push(filePath)
          delete currentManifest.files[filePath]
          // Record when this path was deleted (no longer used to delete re-uploads)
          if (!currentManifest.tombstones) currentManifest.tombstones = {}
          currentManifest.tombstones[filePath] = Date.now()
          this.sendLog({ type: 'delete', message: `Moved to trash: ${filePath}`, fileName: filePath })
        } catch (err) {
          if (!(await existsOnDisk(this.vaultPath, filePath))) {
            delete currentManifest.files[filePath]
            continue
          }
          trashFailures.push(filePath)
          const reason = err instanceof Error ? err.message : String(err)
          failures.push({ kind: 'kept-local', path: filePath, reason })
          this.sendLog({ type: 'error', message: `Could not move to trash: ${filePath} — ${reason}`, fileName: filePath })
        }
      }

      // Der Sync kennt nur Dateien: ohne diesen Schritt bliebe nach einem Umzug auf dem
      // Gegengerät der leere alte Ordner stehen (Sync-Test 22.12.2026).
      if (!this.destroyed) {
        for (const folder of await removeEmptiedFolders(this.vaultPath, trashedPaths)) {
          this.sendLog({ type: 'delete', message: `Removed empty folder: ${folder}`, fileName: folder })
        }
      }

      // Löschabsichten, die dieser Lauf NICHT eingelöst hat, müssen ins neue Manifest
      // wandern. `buildManifest` kennt sie nicht (es liest nur die Platte), und gleich
      // ersetzt currentManifest das bisherige Manifest vollständig — ohne diesen Übertrag
      // verschwindet jede verbliebene Bestätigung. Folge: der nächste Lauf sieht dieselben
      // Löschungen als UNbestätigte Massenlöschung und blockiert an der Löschbremse. Genau
      // das sollte `confirmedDeletions` verhindern (v0.10.45).
      // `consumeConfirmedDeletions` hat oben schon abgeräumt, was der Server quittiert hat;
      // hier steht nur noch der Rest. `this.manifest` ist an dieser Stelle noch das alte.
      const offeneLoeschabsichten = this.manifest?.confirmedDeletions
      if (
        offeneLoeschabsichten &&
        (Object.keys(offeneLoeschabsichten.paths).length > 0 ||
          Object.keys(offeneLoeschabsichten.prefixes).length > 0)
      ) {
        currentManifest.confirmedDeletions = offeneLoeschabsichten
      }

      // Merge tombstones from saved manifest into current
      if (this.manifest?.tombstones) {
        if (!currentManifest.tombstones) currentManifest.tombstones = {}
        for (const [filePath, deletedAt] of Object.entries(this.manifest.tombstones)) {
          // Wieder abgeglichen vorhanden: der Vermerk ist verbraucht, sonst gälte er beim nächsten Mal noch.
          if (currentManifest.files[filePath]?.syncedAt != null) continue
          if (!currentManifest.tombstones[filePath]) {
            currentManifest.tombstones[filePath] = deletedAt
          }
        }
      }
      if (this.manifest?.tombstonePrefixes) {
        if (!currentManifest.tombstonePrefixes) currentManifest.tombstonePrefixes = {}
        for (const [prefix, deletedAt] of Object.entries(this.manifest.tombstonePrefixes)) {
          if (!currentManifest.tombstonePrefixes[prefix]) {
            currentManifest.tombstonePrefixes[prefix] = deletedAt
          }
        }
      }

      // Clean up tombstones older than 90 days
      const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000
      if (currentManifest.tombstones) {
        for (const [filePath, deletedAt] of Object.entries(currentManifest.tombstones)) {
          if (deletedAt < cutoff) {
            delete currentManifest.tombstones[filePath]
          }
        }
        if (Object.keys(currentManifest.tombstones).length === 0) {
          delete currentManifest.tombstones
        }
      }
      if (currentManifest.tombstonePrefixes) {
        for (const [prefix, deletedAt] of Object.entries(currentManifest.tombstonePrefixes)) {
          if (deletedAt < cutoff) {
            delete currentManifest.tombstonePrefixes[prefix]
          }
        }
        if (Object.keys(currentManifest.tombstonePrefixes).length === 0) {
          delete currentManifest.tombstonePrefixes
        }
      }

      // Update manifest
      // Blieb beim ERSTEN Abgleich etwas Gelöschtes liegen (Papierkorb gesperrt), gilt er nicht als
      // abgeschlossen: sonst hielte der nächste Lauf die Altdatei für neu und lüde sie hoch.
      const firstSyncUnfinished = trashFailures.length + deferredLocalDeletes.length > 0 && !this.manifest?.lastSyncTime
      currentManifest.lastSyncTime = firstSyncUnfinished ? 0 : Date.now()
      if (this.destroyed) throw new Error('Sync beendet')
      this.manifest = currentManifest
      await this.persistManifest()

      const uploadedCount = diff.toUpload.length - uploadFailures.length
      const downloadedCount = diff.toDownload.length - downloadFailures.length
      if (
        uploadFailures.length > 0 ||
        downloadFailures.length > 0 ||
        conflictFailures.length > 0 ||
        deleteFailures.length > 0 ||
        trashFailures.length > 0
      ) {
        // Teilerfolg: erfolgreiche Übertragungen sind im Manifest markiert; die
        // fehlgeschlagenen haben weiter kein syncedAt und werden beim nächsten Auto-Sync
        // erneut versucht. Entscheidend: das Manifest wurde oben trotzdem gespeichert, der
        // Durchlauf ist also abgeschlossen — der Rest des Vaults bleibt nicht blockiert.
        this.status = 'error'
        /**
         * Kurzfassung für die eine Zeile in den Einstellungen: Anzahl plus die ersten
         * DREI Pfade. Vorher stand hier genau EIN Pfad und dahinter „…" — bei 200
         * Fehlschlägen sah das aus, als sei es an einer einzigen Datei gescheitert,
         * und welche die anderen 199 waren, stand nirgends (real, 09/2026).
         * Die vollständige Liste geht als `failures` an die Oberfläche und steht
         * Zeile für Zeile in `logFile`.
         */
        const benenne = (anzahl: number, was: string, pfade: string[]): string => {
          const gezeigt = pfade.slice(0, 3).join(', ')
          const rest = anzahl > 3 ? ` … and ${anzahl - 3} more` : ''
          return `${anzahl} ${was}: ${gezeigt}${rest}`
        }
        const parts: string[] = []
        if (uploadFailures.length > 0) parts.push(benenne(uploadFailures.length, 'upload(s) failed', uploadFailures))
        if (downloadFailures.length > 0) parts.push(benenne(downloadFailures.length, 'download(s) failed', downloadFailures))
        if (conflictFailures.length > 0) parts.push(benenne(conflictFailures.length, 'conflict(s) unresolved', conflictFailures))
        if (deleteFailures.length > 0) parts.push(benenne(deleteFailures.length, 'server delete(s) failed', deleteFailures))
        if (trashFailures.length > 0) parts.push(benenne(trashFailures.length, 'file(s) could not be moved to trash', trashFailures))
        if (deferredLocalDeletes.length > 0) {
          parts.push(benenne(
            deferredLocalDeletes.length,
            'local file(s) kept because their replacement did not arrive',
            deferredLocalDeletes
          ))
        }
        // Beide Dateien nennen: nach einer Rotation liegt der frühere Teil eines langen
        // Laufs in der Vorgängerdatei, und „full list" wäre sonst eine halbe Wahrheit.
        const error =
          `${parts.join(' · ')} (will retry) — full list: ${SYNC_LOG_REL_PATH}` +
          ` (older part, if rotated: ${path.basename(SYNC_LOG_PREVIOUS_REL_PATH)})`
        // `failures` MUSS hier mit — dieser Aufruf erreicht die Oberfläche auch dann,
        // wenn niemand den Rückgabewert liest (Auto-Sync, entprellter Sync).
        this.sendProgress({ status: 'error', error, failures })
        return {
          success: false,
          uploaded: uploadedCount,
          downloaded: downloadedCount,
          conflicts: diff.conflicts.length,
          error,
          failures,
          logFile: this.logFilePath(),
          previousLogFile: this.previousLogFilePath()
        }
      }

      this.status = 'done'
      const result: SyncResult = {
        success: true,
        uploaded: uploadedCount,
        downloaded: downloadedCount,
        conflicts: diff.conflicts.length
      }

      this.sendLog({
        type: 'sync',
        message: `${uploadedCount} uploaded, ${downloadedCount} downloaded, ${diff.conflicts.length} conflicts`
      })
      this.sendProgress({ status: 'done', current: total, total })
      try { this.onSyncComplete?.(this.vaultPath, downloadedCount) } catch { /* Anlass, darf den Sync nicht stören */ }

      // Reset status to idle after a moment
      setTimeout(() => {
        if (!this.syncing) {
          this.status = 'idle'
          this.sendProgress({ status: 'idle' })
        }
      }, 3000)

      return result
    } catch (err) {
      this.status = 'error'
      const error = err instanceof Error ? err.message : 'Unknown sync error'
      this.sendLog({ type: 'error', message: `Error: ${error}` })
      this.sendProgress({ status: 'error', error })
      return { success: false, uploaded: 0, downloaded: 0, conflicts: 0, error }
    } finally {
      this.syncing = false
      this.syncFinished = undefined
      finish()
      if (this.pendingPushes.size) void this.schedulePushes()
    }
  }

  private lastServerTombstones: Record<string, { deletedAt: number }> = {}
  /**
   * Kopien, die IRGENDEIN Gerät nicht entschlüsseln konnte (Selbstheilung, 09/2026).
   * Leer, solange der Relay das Feld nicht schickt — dann bleibt alles wie bisher.
   */
  private lastServerUnreadable: Record<string, { reportedAt: number; attempts: number }> = {}
  /** Kann dieser Relay Meldungen entgegennehmen? Erkannt am Manifest-Feld. */
  private relayKanntUnreadable: boolean = false

  // Bereits gemeldete Zu-groß-Dateien (Log-Spam-Schutz: Auto-Sync läuft alle 5 min)
  private loggedTooLargePaths = new Set<string>()

  /**
   * Meldet dem Relay, dass eine Kopie nicht entschlüsselbar war.
   *
   * Feuern und vergessen: Die Meldung darf einen Lauf nicht aufhalten, und ob sie ankommt,
   * ändert für DIESES Gerät nichts — es hat die Datei so oder so nicht. Der Nutzen liegt
   * beim anderen Gerät, das sie intakt hat und daraufhin neu hochlädt.
   */
  private meldeUnlesbar(relativePath: string, erwarteterHash: string | undefined): void {
    if (!this.relayKanntUnreadable || !erwarteterHash) return
    this.wsSend({
      type: 'report-unreadable',
      vaultId: this.vaultId,
      path: hashPath(relativePath),
      hash: erwarteterHash
    })
    this.sendLog({
      type: 'error',
      message: `Reported unreadable copy to the relay: ${relativePath} — a device with an intact copy will re-upload it`,
      fileName: relativePath
    })
  }

  private async getRemoteManifest(): Promise<FileManifest> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('Not connected'))
      }

      /*
       * Die Frist MUSS beim Eintreffen der Antwort gelöscht werden. Seit 0.7.11 (Mai 2026)
       * feuerte sie IMMER, 15 s nach jeder Anfrage — und weil sie die Verbindung
       * „vorsichtshalber" kappt, riss sie jeden Abgleich ab, der länger als 15 s lief:
       * Erstabgleiche mit Tausenden Dateien (200 und 194 Fehlschläge auf einem neuen
       * Rechner, 22.09.2026), und jeder Upload der 34-MB-Mailliste. Kurze Abgleiche
       * merkten nichts, weil sie vor der Frist fertig waren. Gefunden über das
       * Sync-Protokoll auf der Platte: Abriss exakt 18 s nach jedem Start, sechsmal in Folge.
       */
      let frist: ReturnType<typeof setTimeout> | null = null
      const fertig = (): void => {
        if (frist) clearTimeout(frist)
        frist = null
        this.ws?.removeListener('message', handler)
      }

      const handler = (data: WebSocket.Data) => {
        try {
          const msg: ServerMessage = JSON.parse(data.toString())
          if (msg.type === 'manifest') {
            fertig()
            const remoteFiles: FileManifest['files'] = {}
            if (msg.files) {
              for (const [filePath, info] of Object.entries(msg.files)) {
                remoteFiles[filePath] = {
                  hash: info.hash,
                  size: info.size,
                  modifiedAt: info.modifiedAt,
                  syncedAt: null
                }
              }
            }
            // Store server tombstones for use in diffManifests
            this.lastServerTombstones = msg.deletedFiles || {}
            this.lastServerUnreadable = msg.unreadable || {}
            // Das Feld ist zugleich die Fähigkeitsanzeige: Ein älterer Relay schickt es
            // nicht, und dann darf der Client auch nichts melden.
            this.relayKanntUnreadable = msg.unreadable !== undefined
            resolve({
              files: remoteFiles,
              lastSyncTime: 0,
              vaultId: this.vaultId
            })
          } else if (msg.type === 'error') {
            fertig()
            reject(new Error(msg.message || msg.error || 'Server error'))
          }
        } catch (err) {
          fertig()
          reject(err)
        }
      }

      this.ws.on('message', handler)
      this.wsSend({ type: 'get-manifest', vaultId: this.vaultId })

      frist = setTimeout(() => {
        fertig()
        // A manifest timeout almost always means the socket is silently dead.
        // Tear it down so the close handler schedules a reconnect, instead of
        // leaving a half-open socket that keeps every future sync stuck red.
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.sendLog({ type: 'disconnect', message: 'Manifest request timeout — closing socket' })
          this.ws.terminate()
        }
        reject(new Error('Manifest request timeout'))
      }, this.manifestTimeoutMs)
    })
  }

  /**
   * Lädt den Inhalt hoch, der beim Lesen auf der Platte lag, und meldet GENAU diesen
   * Stand zurück. Der Rückgabewert ist die einzige zulässige Quelle für den
   * Manifest-Eintrag nach einem Upload: zwischen dem Lesen hier und dem Ack des Servers
   * liegen bis zu 30 Sekunden, in denen der Nutzer weiterschreibt. Wer die Datei danach
   * erneut liest und das Ergebnis als „synchronisiert" stempelt, erklärt einen Stand für
   * bestätigt, der den Server nie erreicht hat — genau so gingen Aufgaben-Häkchen verloren.
   */
  private async uploadFile(relativePath: string): Promise<UploadedState> {
    if (!this.key) throw new Error('No encryption key')

    const absPath = path.join(this.vaultPath, relativePath)
    const plaintext = await fs.readFile(absPath)
    const stats = await fs.stat(absPath)
    const { iv, tag, ciphertext } = encryptFile(plaintext, this.key)
    const hashedPath = hashPath(relativePath)
    const uploaded: UploadedState = {
      hash: hashContent(plaintext),
      size: plaintext.length,
      modifiedAt: Math.floor(stats.mtimeMs)
    }

    this.wsSend({
      type: 'upload',
      vaultId: this.vaultId,
      path: hashedPath,
      originalPath: relativePath,
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: ciphertext.toString('base64'),
      hash: uploaded.hash,
      size: uploaded.size,
      modifiedAt: uploaded.modifiedAt
    })

    // Sendefortschritt ist nicht messbar (s. transferTiming.ts) — die Frist kommt aus der
    // Größe. Während sie läuft, schont das Lebenszeichen die Verbindung: Der Ping hängt
    // hinter diesem Rahmen in der Warteschlange und KANN nicht beantwortet werden.
    const frist = transferTimeoutMs(ciphertext.length)
    const bisWann = Date.now() + frist
    this.uploadDeadlines.add(bisWann)
    try {
      // Wait for acknowledgment (per-Pfad korreliert, s. waitForAck)
      await this.waitForAck(hashedPath, frist)
    } finally {
      this.uploadDeadlines.delete(bisWann)
    }
    return uploaded
  }

  private async deleteRemoteFile(relativePath: string): Promise<void> {
    const hashedPath = hashPath(relativePath)
    this.wsSend({
      type: 'delete',
      vaultId: this.vaultId,
      path: hashedPath
    })
    await this.waitForAck(hashedPath)
  }

  private async downloadFile(relativePath: string): Promise<UploadedState | null> {
    // SAFETY: refuse to write if engine was destroyed
    if (this.destroyed) {
      console.warn('[SyncEngine] BLOCKED: downloadFile() on destroyed engine, path:', relativePath)
      return null
    }

    if (!this.key) throw new Error('No encryption key')

    // SAFETY: prevent path traversal attacks.
    //
    // Geprüft wird auf einen `..`-PFADABSCHNITT, nicht auf die Zeichenfolge „..".
    // Vorher stand hier `relativePath.includes('..')` — das lehnte jede Datei ab, deren
    // NAME zwei Punkte enthält. Genau das passiert dauernd: Mail-Notizen erben den
    // Betreff, endet der auf einen Punkt, heißt die Datei „… am 17.04..md". Solche
    // Dateien konnte dieses Gerät hochladen, aber nie herunterladen — sie fehlten auf dem
    // Zweitgerät dauerhaft und ohne jede Meldung (real: 22 Dateien im Vault, davon 2 in
    // der Gegenrichtung vermisst). Der eigentliche Schutz ist die Prüfung weiter unten,
    // dass der aufgelöste Pfad im Vault liegt.
    const segmente = relativePath.split(/[/\\]/)
    if (path.isAbsolute(relativePath) || segmente.includes('..') || segmente.includes('')) {
      console.error('[SyncEngine] BLOCKED: dangerous path:', relativePath)
      return null
    }

    const fileData = await this.requestFile(relativePath)
    if (!fileData) return null

    // SAFETY: check destroyed again after async operation
    if (this.destroyed) {
      console.warn('[SyncEngine] BLOCKED: downloadFile() destroyed during download, path:', relativePath)
      return null
    }

    const ciphertext = Buffer.from(fileData.data, 'base64')
    const iv = Buffer.from(fileData.iv, 'base64')
    const tag = Buffer.from(fileData.tag, 'base64')

    // AES-GCM meldet einen Schlüssel-/Integritätsfehler nur als rohes
    // "Unsupported state or unable to authenticate data" — ohne Dateinamen und ohne Hinweis,
    // was zu tun ist. Der Auth-Tag schlägt fehl, BEVOR die Hash-Prüfung unten greifen kann,
    // deshalb muss die Einordnung hier passieren.
    let plaintext: Buffer
    try {
      plaintext = decryptFile(ciphertext, this.key, iv, tag)
    } catch {
      // Dem Relay melden: Ein Gerät mit intakter Kopie gleicher Prüfsumme lädt sie neu hoch.
      this.meldeUnlesbar(relativePath, fileData.hash)
      throw new Error(
        'Decryption failed — the copy on the server was encrypted with a different passphrase, ' +
        'or its stored data is damaged. Re-upload this file from a device where it is intact.'
      )
    }

    // Integrity check: verify downloaded file matches expected hash and size
    if (fileData.hash && fileData.size) {
      const actualHash = hashContent(plaintext)
      if (plaintext.length !== fileData.size) {
        console.error(`[SyncEngine] INTEGRITY FAIL: ${relativePath} — expected ${fileData.size} bytes, got ${plaintext.length}`)
        this.sendLog({ type: 'error', message: `Integrity check failed for ${relativePath}: size mismatch (expected ${fileData.size}, got ${plaintext.length})`, fileName: relativePath })
        return null
      }
      if (actualHash !== fileData.hash) {
        console.error(`[SyncEngine] INTEGRITY FAIL: ${relativePath} — hash mismatch`)
        this.sendLog({ type: 'error', message: `Integrity check failed for ${relativePath}: hash mismatch — file may be corrupted on server`, fileName: relativePath })
        return null
      }
    }

    const absPath = path.join(this.vaultPath, relativePath)

    // SAFETY: verify the resolved path is inside the vault.
    // Trennzeichen-Grenze mitprüfen — ein reines `startsWith` würde auch einen
    // Nachbarordner wie „<vault>-alt/…" akzeptieren. Das ist jetzt die tragende
    // Sicherung, nachdem die Abschnittsprüfung oben nicht mehr über jeden Doppelpunkt
    // im Dateinamen stolpert.
    const vaultRoot = path.resolve(this.vaultPath)
    const aufgeloest = path.resolve(absPath)
    if (aufgeloest !== vaultRoot && !aufgeloest.startsWith(vaultRoot + path.sep)) {
      console.error('[SyncEngine] BLOCKED: path escapes vault:', absPath)
      return null
    }

    await fs.mkdir(path.dirname(absPath), { recursive: true })

    // Ein Download überschreibt eine Datei, die der Nutzer auf DIESEM Gerät bearbeitet
    // haben kann. Bis hierher war das der einzige Schreibpfad der App ohne Backup —
    // ein falsch entschiedener Download war damit spurlos und unwiederbringlich.
    // Der Haken wird in index.ts gesetzt (dort liegt die abgesicherte Schreibgrenze).
    if (this.beforeOverwrite) {
      try {
        await this.beforeOverwrite(absPath, plaintext)
      } catch (err) {
        console.warn('[SyncEngine] Backup vor Download fehlgeschlagen:', relativePath, err)
      }
    }

    // Die Mailliste ist die einzige Datei, bei der ein Download sie NICHT
    // ersetzen darf. Sie ist eine gemeinsame Sammlung, kein Dokument: Was hier
    // ankommt, kann Mails enthalten, die dieses Gerät nicht hat — und umgekehrt.
    // Ein reines Überschreiben ist genau der Verlustpfad aus
    // docs/email-store-multi-device-plan.md. Deshalb geht der eingehende Stand
    // durch dieselbe Tür wie jeder App-Schreibvorgang: unter derselben Sperre,
    // vereinigt und atomar geschrieben.
    if (relativePath === EMAIL_STORE_REL_PATH) {
      return this.downloadEmailStore(relativePath, plaintext)
    }

    await fs.writeFile(absPath, plaintext)

    // Update local manifest entry. modifiedAt kommt aus der echten mtime, nicht aus
    // Date.now() — sonst weicht der Manifest-Stand vom nächsten buildManifest ab.
    const downloaded: UploadedState = {
      hash: hashContent(plaintext),
      size: plaintext.length,
      modifiedAt: await this.mtimeOf(absPath)
    }
    if (!this.destroyed && this.manifest) {
      this.manifest.files[relativePath] = {
        ...downloaded,
        syncedAt: Date.now(),
        // Gerade vom Server geholt — dieser Inhalt IST der bestätigte Stand.
        syncedHash: downloaded.hash
      }
    }
    return downloaded
  }

  /**
   * Nimmt einen eingehenden Mail-Stand entgegen: vereinigen statt ersetzen,
   * anschließend das Ergebnis hochladen.
   *
   * Der Upload ist kein Beiwerk. Nach der Vereinigung liegt auf der Platte ein
   * Stand, den der Server nicht kennt — ohne Upload bliebe er auf diesem Gerät
   * und das andere sähe die eingearbeiteten Mails nie. Und ins Manifest gehört
   * der Hash dessen, was WIRKLICH auf der Platte liegt, nicht der des
   * Server-Stands.
   */
  private async downloadEmailStore(relativePath: string, remotePlaintext: Buffer): Promise<UploadedState | null> {
    const absPath = path.join(this.vaultPath, relativePath)

    const merged = await mergeIncomingEmailStore(this.vaultPath, remotePlaintext.toString('utf-8'), {
      beforeWrite: this.beforeOverwrite
        ? async (nextContent: Buffer) => { await this.beforeOverwrite!(absPath, nextContent) }
        : undefined
    })

    if (!merged.ok) {
      console.error('[Sync] Mailliste konnte nicht vereinigt werden:', merged.reason)
      this.sendLog({ type: 'error', message: `Mailliste konnte nicht vereinigt werden: ${merged.reason}`, fileName: relativePath })
      return null
    }

    console.log(`[Sync] Mailliste vereinigt: ${merged.localCount} lokal + ${merged.incomingCount} entfernt → ${merged.mergedCount}`)
    this.sendLog({
      type: 'sync',
      message: `Mailliste vereinigt: ${merged.localCount} lokal + ${merged.incomingCount} entfernt → ${merged.mergedCount} Mails`,
      fileName: relativePath
    })

    // Das Ergebnis zurueck zum Server, sonst bleibt die Vereinigung lokal.
    let uploaded: UploadedState
    try {
      uploaded = await this.uploadFile(relativePath)
    } catch (error) {
      // Lokal ist der vereinigte Stand da und nichts verloren — aber der Server
      // hat ihn NICHT. Als Erfolg zurueckzumelden waere hier falsch: Der
      // Aufrufer stempelt bei jedem Nicht-null-Ergebnis `syncedHash` und meldet
      // den Lauf gruen. Der Stand gaelte damit als bestaetigt, obwohl ihn
      // niemand bestaetigt hat — und der Nutzer erfuehre nichts davon.
      // Also: als Fehlschlag melden, Manifest unberuehrt lassen, naechster Lauf
      // versucht es erneut (das Vereinigen ist wiederholbar).
      const msg = error instanceof Error ? error.message : String(error)
      console.warn('[Sync] Vereinigte Mailliste konnte nicht hochgeladen werden:', error)
      this.sendLog({
        type: 'error',
        message: `Mailliste vereinigt, aber nicht hochgeladen: ${msg}. Der vereinigte Stand liegt lokal; der nächste Lauf versucht es erneut.`,
        fileName: relativePath
      })
      return null
    }

    if (!this.destroyed && this.manifest) {
      this.manifest.files[relativePath] = {
        ...uploaded,
        syncedAt: Date.now(),
        // Bestaetigt ist der VEREINIGTE Stand, nicht der vom Server geholte.
        syncedHash: uploaded.hash
      }
    }
    return uploaded
  }

  private async mtimeOf(absPath: string): Promise<number> {
    try {
      return Math.floor((await fs.stat(absPath)).mtimeMs)
    } catch {
      return Date.now()
    }
  }

  /** Sichert die unterlegene Fassung unter freiem Namen; eine zweite am selben Tag ersetzt die erste nicht. */
  private async saveConflictCopy(relativePath: string, content: Buffer): Promise<void> {
    const ext = path.extname(relativePath)
    const base = ext ? relativePath.slice(0, -ext.length) : relativePath
    const date = new Date().toISOString().split('T')[0]
    for (let n = 1; ; n++) {
      const target = path.join(this.vaultPath, `${base}.sync-conflict-${date}${n > 1 ? `-${n}` : ''}${ext}`)
      try {
        await fs.writeFile(target, content, { flag: 'wx' })
        return
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        if (hashContent(await fs.readFile(target)) === hashContent(content)) return
      }
    }
  }

  private async resolveConflict(
    relativePath: string,
    localManifest: FileManifest,
    remoteManifest: FileManifest
  ): Promise<void> {
    const localFile = localManifest.files[relativePath]
    const remoteFile = remoteManifest.files[relativePath]

    if (!localFile || !remoteFile) return

    // JSON merge for flashcards — merge by card ID instead of overwriting
    if (relativePath === '.mindgraph/flashcards.json') {
      await this.mergeFlashcardsConflict(relativePath, localManifest)
      return
    }

    // Mailliste: vereinigen statt „eine Seite als Konfliktkopie wegsichern".
    // Die Konfliktkopie ist vom Sync ausgeschlossen und wird von niemandem mehr
    // gelesen — schliesst die App ohne weiteren Mail-Schreibvorgang, ist der
    // weggesicherte Stand endgueltig weg.
    if (relativePath === EMAIL_STORE_REL_PATH) {
      await this.mergeEmailStoreConflict(relativePath, localManifest)
      return
    }

    const absPath = path.join(this.vaultPath, relativePath)

    if (localFile.hash === remoteFile.hash) {
      localManifest.files[relativePath].syncedAt = Date.now()
      return
    }

    let remotePlaintext: Buffer | null = null
    try {
      const fileData = await this.requestFile(relativePath)
      if (fileData) {
        const ciphertext = Buffer.from(fileData.data, 'base64')
        const iv = Buffer.from(fileData.iv, 'base64')
        const tag = Buffer.from(fileData.tag, 'base64')
        try {
          remotePlaintext = decryptFile(ciphertext, this.key!, iv, tag)
        } catch (err) {
          this.meldeUnlesbar(relativePath, fileData.hash)
          throw err
        }
        const localPlaintext = await fs.readFile(absPath)

        if (hashContent(localPlaintext) === hashContent(remotePlaintext)) {
          localManifest.files[relativePath] = {
            hash: hashContent(localPlaintext),
            size: localPlaintext.length,
            modifiedAt: Math.floor((await fs.stat(absPath)).mtimeMs),
            syncedAt: Date.now(),
            // Inhaltlich identisch — beide Seiten tragen denselben bestätigten Stand.
            syncedHash: hashContent(localPlaintext)
          }
          return
        }
      }
    } catch (error) {
      console.warn('[Sync] Could not verify conflict identity:', relativePath, error)
    }

    if (remoteFile.modifiedAt >= localFile.modifiedAt) {
      // Remote is newer — save local as conflict copy, then download remote
      await this.saveConflictCopy(relativePath, await fs.readFile(absPath))

      // `downloadFile` WIRFT nicht bei jedem Fehlschlag: Server-Fehler, Timeout und die
      // Integritätsprüfung (Größe/Hash) liefern `null`. Wer das als reguläres Ende
      // behandelt, meldet einen gelösten Konflikt, der keiner ist — der Lauf gilt als
      // erfolgreich, lastSyncTime rückt vor, und die Konfliktdatei ist trotzdem nicht
      // aufgelöst. Deshalb hier explizit zum Fehler machen; der Aufrufer sammelt ihn.
      const downloaded = await this.downloadFile(relativePath)
      if (!downloaded) {
        throw new Error('Could not fetch the server copy (transfer failed or integrity check failed)')
      }
      localManifest.files[relativePath] = {
        ...downloaded,
        syncedAt: Date.now(),
        syncedHash: downloaded.hash
      }
    } else {
      // Local is newer. Die Serverfassung HIER sichern: das andere Gerät hat sie als abgeglichen
      // vermerkt, lädt nur herunter und legt keine Kopie an. Vorher war sie still weg.
      if (!remotePlaintext) {
        throw new Error('Could not fetch the server copy, so it was not overwritten')
      }
      await this.saveConflictCopy(relativePath, remotePlaintext)
      const uploaded = await this.uploadFile(relativePath)
      localManifest.files[relativePath] = {
        ...localManifest.files[relativePath],
        ...uploaded,
        syncedAt: Date.now(),
        syncedHash: uploaded.hash
      }
    }
  }

  /**
   * Loest einen Konflikt der Mailliste durch Vereinigen.
   *
   * Kein Konfliktkopie-Zweig, keine „juengere Seite gewinnt"-Entscheidung: Bei
   * einer gemeinsamen Sammlung ist jede solche Entscheidung ein Datenverlust.
   */
  private async mergeEmailStoreConflict(relativePath: string, localManifest: FileManifest): Promise<void> {
    if (!this.key) return

    const fileData = await this.requestFile(relativePath)
    if (!fileData) {
      throw new Error('Could not fetch the server copy of the email list')
    }
    let remotePlaintext: Buffer
    try {
      remotePlaintext = decryptFile(
        Buffer.from(fileData.data, 'base64'),
        this.key,
        Buffer.from(fileData.iv, 'base64'),
        Buffer.from(fileData.tag, 'base64')
      )
    } catch (err) {
      this.meldeUnlesbar(relativePath, fileData.hash)
      throw err
    }

    const merged = await this.downloadEmailStore(relativePath, remotePlaintext)
    if (!merged) {
      throw new Error('Could not merge the email list')
    }
    localManifest.files[relativePath] = {
      ...merged,
      syncedAt: Date.now(),
      syncedHash: this.manifest?.files[relativePath]?.syncedHash ?? merged.hash
    }
  }

  /**
   * Merge flashcards.json by card ID.
   * - Cards only in local → keep
   * - Cards only in remote → keep
   * - Cards in both → take the one with the newer `modified` timestamp
   * Result is saved locally and uploaded to server.
   */
  private async mergeFlashcardsConflict(
    relativePath: string,
    localManifest: FileManifest
  ): Promise<void> {
    if (!this.key) return

    const absPath = path.join(this.vaultPath, relativePath)

    // Read local flashcards
    let localCards: Array<{ id: string; modified: string; [key: string]: unknown }> = []
    try {
      const localData = await fs.readFile(absPath, 'utf-8')
      localCards = JSON.parse(localData)
      if (!Array.isArray(localCards)) localCards = []
    } catch {
      localCards = []
    }

    // Download and decrypt remote flashcards.
    //
    // Eine Serverkopie, die nicht ankommt oder nicht lesbar ist, ist ein GESCHEITERTER
    // Konflikt — kein leeres Ergebnis. Vorher wurde daraus `[]`, dann die lokale
    // Sammlung als „Vereinigung" hochgeladen und als abgeglichen markiert: Karten, die
    // nur auf dem Server lagen, verschwanden damit aus dem Serverstand (Codex, F17).
    // Der Mail-Abgleich macht es seit jeher so; hier war es das Gegenteil.
    const fileData = await this.requestFile(relativePath)
    if (!fileData) {
      throw new Error('Could not fetch the server copy of the flashcards')
    }
    let remoteCards: Array<{ id: string; modified: string; [key: string]: unknown }>
    {
      const ciphertext = Buffer.from(fileData.data, 'base64')
      const iv = Buffer.from(fileData.iv, 'base64')
      const tag = Buffer.from(fileData.tag, 'base64')
      let plaintext: Buffer
      try {
        plaintext = decryptFile(ciphertext, this.key, iv, tag)
      } catch (err) {
        this.meldeUnlesbar(relativePath, fileData.hash)
        throw err
      }
      const parsed: unknown = JSON.parse(plaintext.toString('utf-8'))
      if (!Array.isArray(parsed)) {
        throw new Error('Server copy of the flashcards is not a card list')
      }
      remoteCards = parsed as typeof remoteCards
    }

    // Build map: id → card, using the newer version for duplicates
    const merged = new Map<string, typeof localCards[0]>()

    for (const card of localCards) {
      if (card.id) merged.set(card.id, card)
    }

    for (const remoteCard of remoteCards) {
      if (!remoteCard.id) continue
      const existing = merged.get(remoteCard.id)
      if (!existing) {
        // Card only on remote → add
        merged.set(remoteCard.id, remoteCard)
      } else {
        // Both have it → newer `modified` wins
        const localTime = new Date(existing.modified || 0).getTime()
        const remoteTime = new Date(remoteCard.modified || 0).getTime()
        if (remoteTime > localTime) {
          merged.set(remoteCard.id, remoteCard)
        }
      }
    }

    const mergedArray = Array.from(merged.values())
    const mergedJson = JSON.stringify(mergedArray, null, 2)

    // Write merged result locally
    await fs.writeFile(absPath, mergedJson, 'utf-8')

    // Upload merged result to server
    await this.uploadFile(relativePath)

    // Update manifest
    const content = Buffer.from(mergedJson, 'utf-8')
    localManifest.files[relativePath] = {
      hash: hashContent(content),
      size: content.length,
      modifiedAt: Date.now(),
      syncedAt: Date.now()
    }

    const localCount = localCards.length
    const remoteCount = remoteCards.length
    const mergedCount = mergedArray.length
    console.log(`[Sync] Merged flashcards: ${localCount} local + ${remoteCount} remote → ${mergedCount} merged`)
    this.sendLog({
      type: 'sync',
      message: `Flashcards merged: ${localCount} local + ${remoteCount} remote → ${mergedCount} cards`,
      fileName: relativePath
    })
  }

  private requestFile(
    relativePath: string
  ): Promise<{ data: string; iv: string; tag: string; hash?: string; size?: number } | null> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('Not connected'))
      }
      const ws = this.ws
      const hashedPath = hashPath(relativePath)

      const ende = (): void => {
        clearInterval(wache)
        ws.removeListener('message', handler)
      }

      const handler = (data: WebSocket.Data): void => {
        try {
          const msg: ServerMessage = JSON.parse(data.toString())
          if (msg.type === 'file-data' && msg.path === hashedPath) {
            ende()
            resolve({
              data: msg.data!,
              iv: msg.iv!,
              tag: msg.tag!,
              hash: msg.hash,
              size: msg.size
            })
          } else if (msg.type === 'error') {
            ende()
            resolve(null)
          }
        } catch (err) {
          ende()
          reject(err)
        }
      }

      /*
       * Empfangs-Wache statt fester Frist: Solange Bytes ANKOMMEN, läuft die Frist neu
       * an — egal, ob sie zu dieser Datei gehören oder zu einer der vier anderen, die
       * parallel angefragt sind. Genau das ist der Punkt: Eine kleine Notiz hinter der
       * 34-MB-Mailliste bekam vorher 31 s, obwohl allein die Mailliste drei Minuten
       * braucht (Codex, F16). Die Bytes der Mailliste halten jetzt ihre Frist am Leben.
       * Erst 30 s ohne ein einziges Byte, oder der harte Deckel, brechen ab.
       * Ist der Socket nicht messbar, bleibt es bei 30 s ab Anfrage.
       */
      const startedAt = Date.now()
      let lastProgressAt = startedAt
      let bytesReadBefore = this.socketBytesRead() ?? 0
      const wache = setInterval(() => {
        const now = Date.now()
        const bytesReadNow = this.socketBytesRead() ?? bytesReadBefore
        const { verdict } = receiveWatchVerdict({ startedAt, now, lastProgressAt, bytesReadBefore, bytesReadNow })
        if (verdict === 'progress') {
          bytesReadBefore = bytesReadNow
          lastProgressAt = now
          return
        }
        if (verdict === 'wait') return
        ende()
        resolve(null)
      }, 1000)
      wache.unref?.()

      ws.on('message', handler)
      this.wsSend({
        type: 'download',
        vaultId: this.vaultId,
        path: hashedPath
      })
    })
  }

  // expectedPath = hashPath(relativePath) des zugehörigen Uploads/Deletes. Der Server
  // echot `path` in jedem ack (server.ts), also korrelieren wir das ack zum konkreten
  // Request — sonst löst bei PARALLEL_UPLOADS>1 das ERSTE ack ALLE wartenden Uploads
  // aus (alle würden fälschlich als synced markiert, auch die, deren Speicherung noch
  // aussteht/fehlschlägt). Analog zu requestFile(), das ebenfalls per Pfad matcht.
  private waitForAck(expectedPath: string, timeoutMs: number = TRANSFER_IDLE_TIMEOUT_MS): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('Not connected'))
      }
      const ws = this.ws

      /*
       * Die Frist kommt vom Aufrufer und ist aus der GRÖSSE gerechnet. Ein Fortschritts-
       * messer fürs Senden gibt es nicht: `bufferedAmount` steht bis zur Übergabe des
       * ganzen Rahmens ans Betriebssystem konstant auf der vollen Größe (mit ws 8.21
       * nachgemessen). Der zweite Entwurf las genau das als „Stillstand" — und hätte die
       * 34-MB-Mailliste ein drittes Mal scheitern lassen (Codex, F14).
       */
      const ende = (fehler?: Error): void => {
        clearTimeout(frist)
        ws.removeListener('message', handler)
        if (fehler) reject(fehler)
        else resolve()
      }

      const handler = (data: WebSocket.Data): void => {
        let msg: ServerMessage
        try {
          msg = JSON.parse(data.toString())
        } catch (err) {
          ende(err instanceof Error ? err : new Error(String(err)))
          return
        }
        if (msg.type === 'ack' && msg.path === expectedPath) {
          ende()
        } else if (msg.type === 'error') {
          // Server-Fehler tragen keinen Pfad (server.ts) → nicht eindeutig einem Upload
          // zuordenbar. Konservativ: diesen Waiter ablehnen → die Batch (Promise.all)
          // schlägt fehl, NICHTS wird fälschlich als synced markiert. Retry beim nächsten Sync.
          ende(new Error(msg.message || msg.error || 'Upload failed'))
        }
        // Sonst: ack für einen anderen Pfad / notify / unrelated → ignorieren, Listener bleibt.
      }

      const frist = setTimeout(() => {
        ende(new Error(`Upload acknowledgment timeout (${Math.round(timeoutMs / 1000)} s for this size)`))
      }, timeoutMs)
      frist.unref?.()

      ws.on('message', handler)
    })
  }

  /**
   * Schiebt eine einzelne geänderte Datei hoch (Aufrufer: der Vault-Watcher).
   *
   * Zwei Regeln, an denen hier real Daten verloren gingen:
   * 1. Was der Server bestätigt hat, ist ausschließlich der Rückgabewert von uploadFile —
   *    NICHT der Platteninhalt nach dem Ack. Zwischen Lesen und Ack liegen bis zu 30 s.
   * 2. Läuft gerade ein voller Sync oder schon ein Push für denselben Pfad, wird die
   *    Änderung VORGEMERKT statt verworfen. Vorher stieg die Methode einfach aus und
   *    niemand kam je darauf zurück.
   */
  async pushFile(relativePath: string): Promise<void> {
    if (this.destroyed || !this.key || this.suspended) return
    if (!this.syncing && this.ws?.readyState !== WebSocket.OPEN) return
    if (!isSyncable(relativePath, this.excludeConfig)) return
    this.pendingPushes.add(relativePath)
    if (this.syncing || this.draining) return
    await this.schedulePushes()
  }

  private schedulePushes(): Promise<void> {
    if (this.destroyed || this.suspended || this.syncing) return Promise.resolve()
    if (this.pushWindow) return this.pushWindow.done
    let finish!: () => void
    const done = new Promise<void>(resolve => { finish = resolve })
    const timer = setTimeout(() => {
      this.pushWindow = undefined
      void this.drainPendingPushes().catch(error => {
        console.error('[Sync] Nachträglicher Push fehlgeschlagen:', error)
      }).finally(finish)
    }, LIVE_WINDOW_MS)
    this.pushWindow = { timer, done, finish }
    return done
  }

  private cancelPushWindow(): void {
    if (!this.pushWindow) return
    clearTimeout(this.pushWindow.timer)
    this.pushWindow.finish()
    this.pushWindow = undefined
  }

  async suspendLivePush(): Promise<void> {
    this.suspended = true
    this.cancelPushWindow()
    if (this.syncDebounceTimer) {
      clearTimeout(this.syncDebounceTimer)
      this.syncDebounceTimer = null
    }
    // Das Flag sperrt bereits alle neuen Einstiege. Auch ein Voll-Sync
    // aus dem Live-Fenster muss vor dem ersten Dateieingriff fertig sein.
    await Promise.all([this.activeBatch, this.syncFinished])
  }

  async resumeAndSync(): Promise<SyncResult> {
    while (this.syncFinished) await this.syncFinished
    // Der Vollscan umfasst auch sämtliche vor und während der Pause
    // eingegangenen Änderungen. Neue Ereignisse landen im nächsten Fenster.
    this.pendingPushes.clear()
    this.suspended = false
    return this.sync()
  }

  /**
   * Ein Upload-Versuch. Meldet Erfolg zurück, statt selbst über Wiedervorlage zu
   * entscheiden — diese Trennung ist das, was drainPendingPushes() erlaubt, „neue
   * Änderung" von „fehlgeschlagener Versuch" zu unterscheiden. Ohne sie kreist die
   * Nachzieh-Schleife auf einem dauerhaft scheiternden Upload endlos.
   */
  private async pushOnce(relativePath: string): Promise<boolean> {
    if (!this.key || !this.ws || this.ws.readyState !== WebSocket.OPEN) return false

    try {
      // Gleiche Größen-Schranke wie im Sync-Diff — pushFile umgeht diffManifests,
      // darf die WS-Verbindung aber genauso wenig am Server-Payload-Limit killen.
      const preStats = await fs.stat(path.join(this.vaultPath, relativePath))
      if (preStats.size > MAX_SYNC_FILE_SIZE) {
        if (!this.loggedTooLargePaths.has(relativePath)) {
          this.loggedTooLargePaths.add(relativePath)
          this.sendLog({ type: 'error', message: `Skipped — file exceeds 64 MB sync limit: ${relativePath}`, fileName: relativePath })
        }
        // Kein Fehler im Sinne der Wiedervorlage: ein erneuter Versuch scheitert genauso.
        return true
      }
      const uploaded = await this.uploadFile(relativePath)
      if (!this.destroyed && this.manifest) {
        this.manifest.files[relativePath] = {
          ...uploaded,
          syncedAt: Date.now(),
          syncedHash: uploaded.hash
        }
      }
      return true
    } catch (err) {
      console.error('[Sync] Failed to push file:', relativePath, err)
      // Das Manifest bleibt unangetastet — der nächste Versuch sieht die Datei
      // weiterhin als lokal geändert (syncedHash zeigt noch auf den alten Stand).
      return false
    }
  }

  /**
   * Zieht vorgemerkte Änderungen nach, BIS NICHTS NEUES MEHR ENTSTEHT.
   *
   * Eine einzelne Momentaufnahme reicht nicht: Wer sieben Aufgaben in wenigen Sekunden
   * abhakt, erzeugt Stand 3, während der nachgezogene Upload von Stand 2 noch läuft.
   * Mit nur einem Durchlauf blieb Stand 3 bis zum nächsten Voll-Sync liegen und das
   * andere Gerät zeigte minutenlang einen veralteten Stand.
   *
   * Gescheiterte Uploads werden zurückgestellt statt sofort wiederholt — sonst hielte
   * ein dauerhaft scheiternder Pfad die Schleife endlos am Leben. Sie kommen am Ende
   * zurück in die Vormerkung und damit in den nächsten Push oder Auto-Sync.
   */
  private async drainPendingPushes(): Promise<void> {
    if (this.draining) return
    this.draining = true
    const failed = new Set<string>()
    try {
      while (this.pendingPushes.size && !this.destroyed && !this.syncing && !this.suspended) {
        if (this.pendingPushes.size > LIVE_LIMIT) {
          failed.clear()
          this.pendingPushes.clear()
          // Ausschließlich normaler Sync mit Löschbremse. Sein finally
          // übernimmt die während des Scans neu hinzugekommenen Pfade.
          await this.sync()
          return
        }
        const paths = [...this.pendingPushes].slice(0, PARALLEL_UPLOADS)
        for (const p of paths) this.pendingPushes.delete(p)
        this.activeBatch = this.pushBatch(paths, failed)
        await this.activeBatch
        this.activeBatch = undefined
        for (const p of failed) this.pendingPushes.delete(p)
      }
    } finally {
      this.activeBatch = undefined
      if (!this.destroyed && !this.syncing) for (const p of failed) this.pendingPushes.add(p)
      this.draining = false
    }
  }

  private async pushBatch(paths: string[], failed: Set<string>): Promise<void> {
    const results = await Promise.all(paths.map(p => this.pushOnce(p)))
    paths.forEach((p, i) => { if (!results[i]) failed.add(p) })
    if (this.destroyed || !results.some(Boolean)) return
    try {
      await this.persistManifest()
    } catch (error) {
      console.error('[Sync] Manifest nicht gespeichert:', error)
      for (const p of paths) failed.add(p)
    }
  }

  startAutoSync(intervalSeconds: number): void {
    this.stopAutoSync()
    this.autoSyncInterval = setInterval(() => {
      // Retry from 'error' too — otherwise one failed sync wedges the status red
      // forever (the timer would never fire again). sync() reconnects if needed.
      if ((this.status === 'idle' || this.status === 'error') && !this.suspended && !this.destroyed && !this.syncing) {
        this.sync().catch(err => {
          console.error('[Sync] Periodic sync failed:', err)
        })
      }
    }, intervalSeconds * 1000)
  }

  stopAutoSync(): void {
    if (this.autoSyncInterval) {
      clearInterval(this.autoSyncInterval)
      this.autoSyncInterval = null
    }
  }

  disconnect(): void {
    this.cancelPushWindow()
    this.pendingPushes.clear()
    this.destroyed = true  // SAFETY: immediately block all file operations
    this.intentionalDisconnect = true
    this.syncing = false
    this.stopAutoSync()
    this.stopHeartbeat()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.syncDebounceTimer) {
      clearTimeout(this.syncDebounceTimer)
      this.syncDebounceTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.status = 'idle'
    this.key = null
    this.reconnectAttempts = 0
    // Protokoll zumachen und den Rest noch auf den Weg bringen. Der Puffer enthält Zeilen,
    // die VOR dem Trennen entstanden sind; sie gehören in genau diesen Vault, und
    // ausgerechnet sie erklären, warum der Lauf endete. Ab hier nimmt das Protokoll nichts
    // Neues mehr an. EIN letzter Block kann nach dieser Methode noch landen — bewusst
    // asynchron, denn `before-quit` läuft hier durch, und ein synchrones Schreiben auf
    // einen toten Mount hielte das Beenden der App an (s. SYNC_LOG_FLUSH_DELAY_MS).
    this.logClosed = true
    if (this.logFlushTimer) {
      clearTimeout(this.logFlushTimer)
      this.logFlushTimer = null
    }
    void this.writeLogBlock()
    console.log('[SyncEngine] Disconnected and destroyed — all file operations blocked')
  }

  getStatus(): {
    status: SyncStatus
    vaultId: string
    connected: boolean
    lastSyncTime: number | null
  } {
    return {
      status: this.status,
      vaultId: this.vaultId,
      connected: this.ws !== null && this.ws.readyState === WebSocket.OPEN,
      lastSyncTime: this.manifest?.lastSyncTime || null
    }
  }

  setExcludeConfig(config: { folders: string[]; extensions: string[] }): void {
    this.excludeConfig = config
  }

  async getDeletedFiles(): Promise<Array<{ path: string; originalPath: string; size: number; deletedAt: number }>> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected')
    }

    return new Promise((resolve, reject) => {
      const handler = (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString())
          if (msg.type === 'deleted-files') {
            this.ws?.removeListener('message', handler)
            resolve(msg.files || [])
          } else if (msg.type === 'error') {
            this.ws?.removeListener('message', handler)
            reject(new Error(msg.message || 'Failed to get deleted files'))
          }
        } catch (err) {
          this.ws?.removeListener('message', handler)
          reject(err)
        }
      }

      this.ws!.on('message', handler)
      this.wsSend({ type: 'get-deleted-files', vaultId: this.vaultId })

      setTimeout(() => {
        this.ws?.removeListener('message', handler)
        reject(new Error('Get deleted files timeout'))
      }, 15000)
    })
  }

  async restoreFile(filePath: string): Promise<boolean> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected')
    }

    return new Promise((resolve, reject) => {
      const handler = (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString())
          if (msg.type === 'file-restored') {
            this.ws?.removeListener('message', handler)
            resolve(true)
          } else if (msg.type === 'error') {
            this.ws?.removeListener('message', handler)
            resolve(false)
          }
        } catch (err) {
          this.ws?.removeListener('message', handler)
          reject(err)
        }
      }

      this.ws!.on('message', handler)
      this.wsSend({ type: 'restore-file', vaultId: this.vaultId, path: filePath })

      setTimeout(() => {
        this.ws?.removeListener('message', handler)
        reject(new Error('Restore file timeout'))
      }, 15000)
    })
  }

  isInitialized(): boolean {
    return this.key !== null && this.vaultId !== ''
  }

  private wsSend(data: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }
}
