import { effectiveModuleModel } from '../../shared/localServer'
import { create } from 'zustand'
import type { EmailMessage, EmailFilter, EmailFetchResult, EmailFolder, ComposeEmail, EmailSendResult, ComposeAttachment } from '../../shared/types'
import { isSentMail } from '../../shared/emailRelevance'
import { applyEmailOps, decisionStamp, emailOpId, type EmailStoreOp } from '../../shared/emailStoreOps'
import { buildAnswers } from '../../shared/emailLabel'
import { visibleReason } from '../../shared/emailVisibility'
import { collectOwnAddresses, collectReplyAllRecipients, replyAllAddedAddresses, resolveReplyAccountId, resolveReplyTarget } from '../../shared/emailReply'
import { emailMatchesQuery } from '../../shared/emailSearch'
import { inlineTokensToPlainText, sendableAttachments, splitInlineAttachments } from '../../shared/emailInlineImages'
import { loadDrafts, saveDraft, removeDraft, draftHasContent, newDraftId, type EmailDraft } from '../utils/emailDrafts'
import { useUIStore } from './uiStore'
import { useNotesStore } from './notesStore'
import { createActiveMeasurement } from '../utils/activeTimeTracker'
import { redactForLog, mailRef } from '../../shared/logRedaction'
import { enforceSignoff } from '../../shared/emailSignoff'

// Speichern bündeln: Jeder Vorgang liest und schreibt im Main die KOMPLETTE Datei (real 38 MB).
// Schnelles Abhaken im „Zu beantworten“-Widget startete früher pro Klick einen eigenen; nach etwa
// 20 Klicks lief der Main-Prozess mit 3 GB in „heap out of memory“ (real, 25.09.2026). Deshalb:
// höchstens ein Vorgang läuft, höchstens einer wartet. Wer während eines Laufs speichern will, hängt
// sich an den wartenden an; der liest die offenen Änderungen erst beim Start und nimmt alle mit.
const saveInFlight = new Map<string, Promise<boolean>>()
const saveQueued = new Map<string, Promise<boolean>>()

function scheduleSave(vaultPath: string, run: () => Promise<boolean>): Promise<boolean> {
  const queued = saveQueued.get(vaultPath)
  if (queued) return queued
  const start = (): Promise<boolean> => {
    const p: Promise<boolean> = run().finally(() => {
      if (saveInFlight.get(vaultPath) === p) saveInFlight.delete(vaultPath)
    })
    saveInFlight.set(vaultPath, p)
    return p
  }
  const current = saveInFlight.get(vaultPath)
  if (!current) return start()
  // Auch nach einem Fehler des laufenden Vorgangs starten — sonst bliebe der wartende
  // (und jeder, der sich daran hängt) für immer stehen.
  const startQueued = (): Promise<boolean> => {
    saveQueued.delete(vaultPath)
    return start()
  }
  const next = current.then(startQueued, startQueued)
  saveQueued.set(vaultPath, next)
  return next
}

interface EmailState {
  emails: EmailMessage[]
  /** Vault, aus dem `emails` geladen wurde — nach einem Wechsel kann noch der alte Bestand liegen. */
  emailsVaultPath: string | null
  lastFetchedAt: Record<string, string>
  isFetching: boolean
  isAnalyzing: boolean
  fetchProgress: { current: number; total: number; status: string } | null
  analysisProgress: { current: number; total: number } | null
  analysisError: string | null
  // Unbekannte Mails, die beim letzten Abruf wegen `maxEmailsPerFetch` liegen
  // blieben. Sichtbar machen statt still lassen — genau daran fehlten Mails.
  pendingBacklog: number
  /** Inhalts-Hash der Datei, aus der die Liste geladen wurde. Dient nur dazu, einen neueren Stand auf
   *  der Platte zu bemerken und nachzuladen; `null` = nicht geladen. */
  storeRevision: string | null
  /** Gesetzt, wenn die Datei beschädigt ist: Sie wird nicht überschrieben. Nicht abgelegte Änderungen
   *  bleiben je Vault bis zum Beenden der App erhalten und werden nachgeholt, sobald sie lesbar ist. */
  storeConflict: { detectedAt: string; rejectedWrites: number; message: string } | null
  activeFilter: EmailFilter
  unreadRelevantCount: number
  selectedEmailId: string | null
  // Folders per account (transient, refreshed on panel open)
  folders: Record<string, EmailFolder[]>
  foldersLoading: Record<string, boolean>
  foldersError: Record<string, string>
  // Compose
  composeState: ComposeEmail | null
  isSending: boolean
  /** `localCopyPending`: Kennung der Kopie, die noch nicht in der Mailliste gespeichert ist.
   *  Ergebnis des letzten Versands — lebt AUSSERHALB des Compose-Fensters.
   *  Das Fenster wird nach Erfolg sofort abgebaut; eine Warnung („gesendet,
   *  aber nicht unter Gesendet abgelegt") hatte dort nie einen sichtbaren Ort. */
  lastSendResult: { at: string; subject: string; appendWarning?: string; localCopyPending?: string; transport?: 'smtp' | 'graph' } | null
  /** Konten, deren letzter Abruf fehlschlug (Passwort fehlt, Anmeldung
   *  abgelehnt, Zeitüberschreitung). Leer nach einem Abruf ohne Kontofehler. */
  lastFetchErrors: Array<{ accountId: string; folder: string; error: string }>
  /** Zeitpunkt des letzten erfolgreichen Abrufs je Konto (nur diese Sitzung). */
  lastSuccessfulFetchAt: Record<string, string>
  /** Gesicherte Entwürfe (localStorage pro Vault, siehe utils/emailDrafts.ts). */
  drafts: EmailDraft[]
  /** Letzter Fehler beim Sichern eines Entwurfs (Speicher voll/gesperrt).
   *  Wird angezeigt, statt eine Sicherung zu behaupten, die es nicht gibt. */
  draftSaveError: string | null
  // AI Chat
  aiChatMessages: Array<{ role: 'user' | 'assistant'; content: string }>
  aiChatEmailId: string | null
  isAiChatLoading: boolean
  // View
  currentView: 'list' | 'detail' | 'compose' | 'aiChat'

  // Actions
  /** Vault betreten: Bestand des vorigen Vaults sofort weg, auch wenn Mail im neuen ausgeschaltet ist. */
  enterVault: (vaultPath: string) => void
  loadEmails: (vaultPath: string, skipAutoActions?: boolean) => Promise<void>
  /** Beschädigte Datei noch einmal lesen; gelingt es, werden offene Änderungen nachgeholt. */
  reloadAfterStoreConflict: (vaultPath: string) => Promise<void>
  fetchEmails: (vaultPath: string, forceRefresh?: boolean) => Promise<EmailFetchResult>
  loadFolders: (accountId: string, force?: boolean) => Promise<void>
  setActiveFolder: (accountId: string, folder: string) => void
  moveEmail: (vaultPath: string, emailId: string, destinationFolder: string) => Promise<{ success: boolean; error?: string }>
  fetchAttachments: (emailId: string) => Promise<{ success: boolean; attachments?: Array<{ filename: string; contentType: string; size: number; contentBase64: string | null; tooLarge: boolean }>; error?: string }>
  analyzeEmails: (vaultPath: string, emailIds?: string[]) => Promise<void>
  reanalyzeEmail: (vaultPath: string, emailId: string) => Promise<void>
  clearAnalysisError: () => void
  setupEmail: (vaultPath: string) => Promise<boolean>
  createNotesForRelevantEmails: (vaultPath: string) => Promise<number>
  getFilteredEmails: () => EmailMessage[]
  setFilter: (filter: Partial<EmailFilter>) => void
  setSelectedEmail: (id: string | null) => void
  updateUnreadRelevantCount: () => void
  markReplyHandled: (vaultPath: string, emailId: string, handled: boolean) => Promise<boolean>
  markWorkflowRun: (vaultPath: string, emailId: string, workflowId: string, runId: string) => Promise<void>
  setEmailProject: (vaultPath: string, emailId: string, folderRel: string | null) => Promise<void>
  // Compose actions
  setComposeState: (state: ComposeEmail | null) => void
  setCurrentView: (view: 'list' | 'detail' | 'compose' | 'aiChat') => void
  sendEmail: (vaultPath: string) => Promise<EmailSendResult>
  clearLastSendResult: () => void
  clearFetchErrors: () => void
  /** `bodyOverride`: fertiger Antworttext (z.B. aus dem KI-Chat) über dem Zitat
   *  des Originals — Konto, Empfänger, Reply-To und Thread-Header laufen über
   *  denselben Weg wie eine normale Antwort. Das Zitat steht immer darunter. */
  startReply: (email: EmailMessage, bodyOverride?: string) => void
  startReplyAll: (email: EmailMessage, bodyOverride?: string) => void
  startForward: (email: EmailMessage) => void
  startNewEmail: () => void
  /** Compose schließen: angefasster Entwurf bleibt gesichert, unangefasster
   *  wird still verworfen. Kein Textverlust mehr durch X oder „Zurück". */
  closeCompose: () => void
  /** Entwurf ausdrücklich verwerfen (aus dem Compose-Fenster oder der Liste). */
  discardDraft: (draftId: string) => Promise<void>
  openDraft: (draftId: string) => void
  /** Gelesen/Ungelesen — lokal sofort, auf dem Server wenn die Mail eine UID hat.
   *  Schlägt der Server fehl, wird lokal zurückgenommen (kein Stand, der nur
   *  hier gilt und beim nächsten Abgleich wieder kippt). */
  setSeen: (vaultPath: string, emailId: string, seen: boolean) => Promise<{ success: boolean; error?: string }>
  /** Suche über ALLE Mails (alle Ordner, ohne Relevanz-/Ungelesen-Filter):
   *  Absender, Empfänger, Betreff, Text. */
  searchEmails: (query: string) => EmailMessage[]
  /** Lokale Kopien entfernen (Grabstein im Main-Prozess). Für Mails, die auf
   *  dem Server nicht mehr existieren oder nie dort lagen. Kein Server-Zugriff. */
  removeLocalEmails: (vaultPath: string, ids: string[]) => Promise<{ success: boolean; removed: number; error?: string }>
  // AI Chat actions
  setAiChatEmail: (emailId: string | null) => void
  addAiChatMessage: (msg: { role: 'user' | 'assistant'; content: string }) => void
  setAiChatLoading: (loading: boolean) => void
}

/** Gemeinsame Reply-Basis (Zitat, Betreff, Signatur, Thread-Header) für Antworten/Allen antworten. */
function buildReplyDraft(email: EmailMessage, bodyOverride?: string): Omit<ComposeEmail, 'to' | 'cc'> {
  const { email: emailSettings } = useUIStore.getState()
  const accountId = resolveReplyAccountId(email, emailSettings.accounts)
  const sig = emailSettings.signature ? `\n\n--\n${emailSettings.signature}` : ''
  const { redirect } = resolveReplyTarget(email)

  // Original-Email zitieren
  const date = email.date ? new Date(email.date).toLocaleString() : ''
  const sender = email.from.name ? `${email.from.name} <${email.from.address}>` : email.from.address
  const quotedHeader = `\n\nAm ${date} schrieb ${sender}:\n`
  const originalText = (email.bodyText || email.snippet || '').trim()
  const quotedBody = originalText.split('\n').map(line => `> ${line}`).join('\n')

  return {
    subject: email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`,
    // KI-Entwurf: Unter der Grußformel steht der Name des Absenderkontos, nie ein Name
    // aus dem Kontext (27.11.2026). Das Modell wird hier nicht beim Wort genommen.
    // Das Zitat steht IMMER darunter, auch unter einem KI-Entwurf. Vorher fiel es
    // bei „Als Antwort verwenden“ weg — der Empfänger sah den Verlauf nicht mehr (03.12.2026).
    body: (bodyOverride !== undefined
      ? enforceSignoff(bodyOverride, emailSettings.accounts.find(a => a.id === accountId)?.name, {
          // Fremde Namen stammen aus der Mail selbst — nur diese werden am Ende ersetzt.
          foreignNames: [email.from, ...(email.replyTo || []), ...(email.to || []), ...(email.cc || [])]
            .map(r => (r?.name || '').trim()).filter(Boolean),
          signature: emailSettings.signature
        }) + sig
      : sig) + quotedHeader + quotedBody,
    inReplyTo: email.id,
    references: email.id,
    accountId,
    replyRedirect: redirect
  }
}

// Vault, unter dem Entwürfe abgelegt werden — gesetzt beim Laden der Mailliste.
let draftVaultPath = ''
// Die ausstehende Sicherung trägt ihren Vault SELBST. Vorher las der Timer das
// globale draftVaultPath — ein Vault-Wechsel innerhalb der 400 ms schrieb den
// Entwurf aus Vault A unter Vault B.
let pendingDraftSave: { vault: string; draftId: string; timer: ReturnType<typeof setTimeout> } | null = null

// Zählt jeden tatsächlichen Vault-Wechsel. Der Pfad allein genügt nicht: Bei A → B → A passt er wieder,
// eine alte Antwort oder ein alter Timer gehört trotzdem nicht mehr hierher.
let vaultGeneration = 0
// Reihenfolge der Ladeaufträge: ein älteres Ergebnis verdrängt kein neueres.
let loadSeq = 0
let appliedLoadSeq = 0

/** Änderungen, die noch nicht auf der Platte stehen, je Vault und in der Reihenfolge der Bedienung. Sie
 *  hängen NICHT an der Liste im Speicher: Nachladen und Vault-Wechsel tauschen die aus, ohne dass hier
 *  etwas verloren geht. `ready: false` = der Mailserver hat noch nicht bestätigt, nur anzeigen. */
interface OpenChange { op: EmailStoreOp; ready: boolean; keepOnFailure: boolean }
const openChanges = new Map<string, OpenChange[]>()
// Wurde während eines laufenden Ladens etwas abgelegt, ist offen, ob dessen Antwort es schon kennt. `acked` ist
// die Revision danach; weicht die Antwort davon ab, wird neu gelesen statt geraten.
const runningLoads = new Set<{ vaultPath: string; acked: string | null }>()

function dropChanges(vaultPath: string, drop: (c: OpenChange) => boolean): void {
  const rest = (openChanges.get(vaultPath) || []).filter(c => !drop(c))
  if (rest.length > 0) openChanges.set(vaultPath, rest)
  else openChanges.delete(vaultPath)
}

function addChange(vaultPath: string, change: OpenChange): void {
  openChanges.set(vaultPath, [...(openChanges.get(vaultPath) || []), change])
  if (isCurrentVault(vaultPath)) useEmailStore.setState(state => ({ emails: applyEmailOps(state.emails, [change.op]) }))
}

/** Offene Änderungen dieses Vaults ablegen. `false`: nicht auf der Platte angekommen. */
function flushChanges(vaultPath: string): Promise<boolean> {
  return scheduleSave(vaultPath, async () => {
    const batch = (openChanges.get(vaultPath) || []).filter(c => c.ready)
    if (batch.length === 0) return true
    const ops = batch.map(c => c.op)
    let result
    try {
      result = await window.electronAPI.emailApply(vaultPath, ops)
    } catch (error) {
      result = { success: false, error: error instanceof Error ? error.message : String(error) }
    }
    const done = new Set(batch)
    if (!result?.success) {
      // Aufgehoben bis zum nächsten Laden oder Speichern, außer der Aufrufer nimmt seine Änderung selbst zurück.
      dropChanges(vaultPath, c => done.has(c) && !c.keepOnFailure)
      console.error('[EmailStore] Failed to save emails:', redactForLog(result?.error))
      if (result?.damaged && isCurrentVault(vaultPath)) reportDamaged(result.damaged, true)
      return false
    }
    dropChanges(vaultPath, c => done.has(c))
    for (const load of runningLoads) if (load.vaultPath === vaultPath) load.acked = result.revision ?? null

    const state = useEmailStore.getState()
    const pendingCopy = state.lastSendResult?.localCopyPending
    if (pendingCopy && ops.some(op => op.type === 'sent' && op.email.id === pendingCopy)) {
      useEmailStore.setState({ lastSendResult: { ...state.lastSendResult!, localCopyPending: undefined } })
    }
    if (state.emailsVaultPath !== vaultPath) return true
    if (!result.dropped && result.baseRevision === state.storeRevision) useEmailStore.setState({ storeRevision: result.revision ?? null, storeConflict: null })
    // Auf der Platte stand schon ein anderer Stand als hier geladen (Abruf, Analyse, zweites Gerät): nachladen.
    else await state.loadEmails(vaultPath, true)
    return true
  })
}

function reportDamaged(message: string, rejectedWrite: boolean): void {
  useEmailStore.setState(state => ({
    storeConflict: {
      detectedAt: new Date().toISOString(),
      rejectedWrites: (state.storeConflict?.rejectedWrites ?? 0) + (rejectedWrite ? 1 : 0),
      message
    }
  }))
}

/** Änderungen anzeigen und im Vault ablegen, aus dem sie stammen — auch wenn gerade ein anderer offen ist. */
function commitOps(vaultPath: string, ops: EmailStoreOp[], keepOnFailure = true): Promise<boolean> {
  for (const op of ops) addChange(vaultPath, { op, ready: true, keepOnFailure })
  return flushChanges(vaultPath)
}

// Automatische Folgeaktionen nach dem Laden: je Art höchstens eine geplant, und nur für diesen Vault-Besuch.
const autoTimers = new Map<string, ReturnType<typeof setTimeout>>()
function scheduleAuto(kind: 'analyze' | 'notes', ms: number, run: () => void): void {
  clearTimeout(autoTimers.get(kind))
  const generation = vaultGeneration
  autoTimers.set(kind, setTimeout(() => { if (generation === vaultGeneration) run() }, ms))
}

/** Gehört der Bestand im Speicher (noch) zu diesem Vault? Nach jedem `await` prüfen, bevor etwas
 *  angezeigt wird. Gespeichert wird immer über `commitOps`, nie eine ganze Liste (01.01.2027). */
function isCurrentVault(vaultPath: string): boolean {
  const loaded = useEmailStore.getState().emailsVaultPath
  return (!loaded || loaded === vaultPath) && (!draftVaultPath || draftVaultPath === vaultPath)
}

/** Nach einem langen Auftrag: Darf er die Anzeige dieses Vaults noch ändern? Ja im selben Besuch, oder wenn die
 *  Liste beim erneuten Betreten schon geladen wurde. Nein, wenn Mail dort inzwischen ausgeschaltet ist. */
function stillShown(vaultPath: string, startedIn: number): boolean {
  return isCurrentVault(vaultPath) && (startedIn === vaultGeneration || useEmailStore.getState().emailsVaultPath === vaultPath)
}

// Serveraufträge je Mail nacheinander, mit dem zuletzt BESTÄTIGTEN Ort und Gelesen-Stand. Ein wartender Klick
// ging sonst an die Nummer von vor dem Verschieben.
interface MailOnServer { tail: Promise<unknown> | null; waiting: number; folder: string; uid: number; uidPending: boolean; seen: boolean }
const serverQueues = new Map<string, MailOnServer>()
function onServer<T>(vaultPath: string, email: EmailMessage, task: (mail: MailOnServer) => Promise<T>): Promise<T> {
  const key = `${vaultPath}\n${email.id}`
  let mail = serverQueues.get(key)
  if (!mail) {
    mail = { tail: null, waiting: 0, folder: email.folder || 'INBOX', uid: email.uid, uidPending: !email.uid && !!email.uidPending, seen: (email.flags || []).includes('\\Seen') }
    serverQueues.set(key, mail)
  }
  const current = mail
  current.waiting++
  const run = current.tail ? current.tail.then(() => task(current)) : task(current)
  const settled = run.then(() => undefined, () => undefined)
  current.tail = settled
  void settled.then(() => { if (--current.waiting === 0) serverQueues.delete(key) })
  return run
}

/** Sicherung sofort schreiben (Vault-Wechsel, Schließen, Senden). */
function flushPendingDraftSave(): void {
  if (!pendingDraftSave) return
  const { vault, draftId, timer } = pendingDraftSave
  clearTimeout(timer)
  pendingDraftSave = null
  const current = useEmailStore.getState().composeState
  if (!current || current.draftId !== draftId || !draftHasContent(current)) return
  applyDraftWrite(vault, saveDraft(window.localStorage, vault, current))
}

function applyDraftWrite(vault: string, res: ReturnType<typeof saveDraft>): void {
  const patch: Partial<EmailState> = { draftSaveError: res.ok ? null : (res.error || 'Entwurf konnte nicht gesichert werden') }
  if (vault === draftVaultPath) patch.drafts = res.drafts
  useEmailStore.setState(patch)
}

function persistDraftSoon(compose: ComposeEmail): void {
  const vault = draftVaultPath
  if (!vault || !compose.draftId || !draftHasContent(compose)) return
  if (pendingDraftSave) clearTimeout(pendingDraftSave.timer)
  const draftId = compose.draftId
  pendingDraftSave = {
    vault,
    draftId,
    timer: setTimeout(() => {
      pendingDraftSave = null
      const current = useEmailStore.getState().composeState
      if (!current || current.draftId !== draftId) return
      applyDraftWrite(vault, saveDraft(window.localStorage, vault, current))
    }, 400)
  }
}

/** Offenes Schreibfenster sauber abschließen: mit Inhalt in die Entwurfsablage,
 *  unangefasst verwerfen. Läuft vor JEDEM neuen Entwurf (Neu, Antworten,
 *  Weiterleiten, Entwurf öffnen) — seit das Fenster die App nicht mehr sperrt, kann
 *  man bei offener Mail eine zweite starten. Vorher ersetzte der neue Entwurf den
 *  alten ungesichert; eine ausstehende 400-ms-Sicherung sah schon die neue draftId
 *  und sprang ab (Codex F04, 09.11.2026). Setzt composeState NICHT zurück. */
function retireOpenCompose(): void {
  const state = useEmailStore.getState()
  const open = state.composeState
  if (pendingDraftSave) { clearTimeout(pendingDraftSave.timer); pendingDraftSave = null }
  if (!open?.draftId || !draftVaultPath) return
  if (draftHasContent(open)) {
    const res = saveDraft(window.localStorage, draftVaultPath, open)
    useEmailStore.setState({ drafts: res.drafts, draftSaveError: res.ok ? null : (res.error || 'Entwurf konnte nicht gesichert werden') })
  } else {
    useEmailStore.setState({ drafts: removeDraft(window.localStorage, draftVaultPath, open.draftId), draftSaveError: null })
    void discardStagedAttachments(open)
  }
}

/** Entwurf anhängen/aktualisieren — im offenen Fenster ODER in der Ablage des
 *  Vaults, falls das Fenster inzwischen geschlossen wurde. Liefert false, wenn
 *  der Entwurf nirgends mehr existiert (verworfen oder unangefasst geschlossen). */
function updateDraftAnywhere(vault: string, draftId: string, mutate: (c: ComposeEmail) => ComposeEmail): boolean {
  const state = useEmailStore.getState()
  const open = state.composeState
  if (open && open.draftId === draftId && vault === draftVaultPath) {
    const next = mutate(open)
    useEmailStore.setState({ composeState: next })
    if (draftHasContent(next)) persistDraftSoon(next)
    return true
  }
  const stored = loadDrafts(window.localStorage, vault).find(d => d.id === draftId)
  if (!stored) return false
  applyDraftWrite(vault, saveDraft(window.localStorage, vault, mutate(stored.compose)))
  return true
}

/** Originalanhänge einer Weiterleitung vom Server holen und an den Entwurf
 *  hängen. Läuft auch weiter, wenn das Fenster zwischendurch geschlossen wird:
 *  dann landet das Ergebnis im gesicherten Entwurf. Wird beim Wiederöffnen
 *  eines Entwurfs mit Status „loading" erneut angestoßen. */
function runForwardStaging(vault: string, draftId: string, email: EmailMessage): void {
  const { email: emailSettings } = useUIStore.getState()
  const account = emailSettings.accounts.find(a => a.id === email.accountId)
  const finish = (fa: NonNullable<ComposeEmail['forwardAttachments']>, attachments?: ComposeAttachment[]) => {
    const kept = updateDraftAnywhere(vault, draftId, c => ({
      ...c,
      forwardAttachments: { ...fa, sourceEmailId: email.id },
      attachments: attachments && attachments.length > 0 ? [...(c.attachments || []), ...attachments] : c.attachments
    }))
    // Entwurf existiert nicht mehr (verworfen): geladene Dateien wieder wegräumen.
    if (!kept && attachments && attachments.length > 0) {
      void window.electronAPI.emailDiscardStagedAttachments(attachments.map(a => a.path))
    }
  }
  if (!account) { finish({ status: 'failed', error: 'Account nicht gefunden', skipped: email.attachmentNames }); return }
  if (!email.uid) { finish({ status: 'failed', error: 'Mail hat keine IMAP-UID', skipped: email.attachmentNames }); return }
  void window.electronAPI.emailStageForwardAttachments({
    accountId: account.id,
    host: account.host,
    port: account.port,
    user: account.user,
    tls: account.tls,
    folder: email.folder || 'INBOX',
    uid: email.uid
  }).then(res => {
    if (!res.success) { finish({ status: 'failed', error: res.error, skipped: email.attachmentNames }); return }
    finish({ status: 'done', names: (res.attachments || []).map(a => a.filename), skipped: res.skipped }, res.attachments)
  }).catch(err => {
    finish({ status: 'failed', error: err instanceof Error ? err.message : String(err), skipped: email.attachmentNames })
  })
}

/** Pfade zwischengespeicherter Weiterleitungs-Anhänge (unter userData) aufräumen. */
async function discardStagedAttachments(compose: ComposeEmail | null | undefined): Promise<void> {
  const paths = (compose?.attachments || []).map(a => a.path).filter(p => p.includes('forward-attachments'))
  if (paths.length === 0) return
  try { await window.electronAPI.emailDiscardStagedAttachments(paths) } catch { /* Aufräumen ist Kür */ }
}

export const useEmailStore = create<EmailState>()((set, get) => ({
  emails: [],
  emailsVaultPath: null,
  lastFetchedAt: {},
  isFetching: false,
  isAnalyzing: false,
  fetchProgress: null,
  analysisProgress: null,
  analysisError: null,
  pendingBacklog: 0,
  storeRevision: null,
  storeConflict: null,
  activeFilter: { onlyRelevant: true },
  unreadRelevantCount: 0,
  selectedEmailId: null,
  folders: {},
  foldersLoading: {},
  foldersError: {},
  composeState: null,
  isSending: false,
  lastSendResult: null,
  lastFetchErrors: [],
  lastSuccessfulFetchAt: {},
  drafts: [],
  draftSaveError: null,
  aiChatMessages: [],
  aiChatEmailId: null,
  isAiChatLoading: false,
  currentView: 'list' as const,

  enterVault: (vaultPath: string) => {
    if (draftVaultPath === vaultPath) return
    // Vault-Wechsel: erst den alten Vault abschließen — ausstehende Sicherung
    // schreiben und ein offenes Compose-Fenster dort ablegen (oder, wenn
    // unangefasst, verwerfen). Sonst wandert der Entwurf in den neuen Vault.
    const previous = draftVaultPath
    if (previous) {
      flushPendingDraftSave()
      const open = get().composeState
      if (open?.draftId) {
        if (draftHasContent(open)) saveDraft(window.localStorage, previous, open)
        else { removeDraft(window.localStorage, previous, open.draftId); void discardStagedAttachments(open) }
      }
      if (open) set({ composeState: null, currentView: 'list' })
    }
    draftVaultPath = vaultPath
    vaultGeneration++
    set({ drafts: loadDrafts(window.localStorage, vaultPath), draftSaveError: null })
    if (get().emailsVaultPath !== vaultPath) {
      set({
        emails: [], emailsVaultPath: null, lastFetchedAt: {}, storeRevision: null, storeConflict: null,
        selectedEmailId: null, currentView: 'list', unreadRelevantCount: 0, pendingBacklog: 0,
        aiChatMessages: [], aiChatEmailId: null
      })
    }
  },

  // Lädt den Vault, den der Nutzer offen hat. Abläufe, die nach einem `await` nachladen, prüfen
  // vorher `isCurrentVault` — sonst wechselte ein später Abruf den Bestand zurück.
  loadEmails: async (vaultPath: string, skipAutoActions?: boolean) => {
    get().enterVault(vaultPath)
    const generation = vaultGeneration
    const seq = ++loadSeq
    const running = { vaultPath, acked: null as string | null }
    runningLoads.add(running)
    try {
      let data: Awaited<ReturnType<typeof window.electronAPI.emailLoad>>
      do {
        running.acked = null
        data = await window.electronAPI.emailLoad(vaultPath)
        if (generation !== vaultGeneration || seq < appliedLoadSeq) return
      } while (running.acked && data && !data.damaged && data.revision !== running.acked)

      if (data?.damaged) {
        // Beschädigte Datei: Der Stand im Speicher bleibt, wie er ist, und der
        // Hinweis geht hoch. Ohne ihn stünde der Nutzer vor einer leeren Inbox
        // ohne jede Erklärung — das schlechteste aller Verhalten.
        appliedLoadSeq = seq
        reportDamaged(data.damaged, false)
        return
      }

      if (data) {
        appliedLoadSeq = seq
        // Was noch nicht abgelegt ist, kommt wieder über den geladenen Stand.
        const open = openChanges.get(vaultPath) || []
        set({
          emails: applyEmailOps(data.emails || [], open.map(c => c.op), data.deleted),
          emailsVaultPath: vaultPath,
          lastFetchedAt: data.lastFetchedAt || {},
          storeRevision: data.revision ?? null,
          storeConflict: null
        })
        get().updateUnreadRelevantCount()
        // Vorher gescheitertes Ablegen nachholen — die Datei ist jetzt lesbar.
        if (open.some(c => c.ready)) void flushChanges(vaultPath)

        // Wenn von analyzeEmails aufgerufen: keine Auto-Aktionen (verhindert Loop)
        if (skipAutoActions) return

        // Unanalysierte E-Mails automatisch analysieren (auch ohne IMAP-Fetch)
        const isCurrentlyAnalyzing = get().isAnalyzing
        const { email: emailSettings } = useUIStore.getState()
        // Gesendete Mails nicht auto-analysieren — Relevanz/needsReply ist für eigene Mails sinnlos.
        // isSentMail erkennt auch IMAP-gefetchte Sent-Mails (folder=Gesendet ohne sent-Flag).
        const unanalyzed = (data.emails || []).filter((e: EmailMessage) => !e.analysis && !isSentMail(e))
        if (!isCurrentlyAnalyzing && emailSettings.autoAnalyze && unanalyzed.length > 0) {
          scheduleAuto('analyze', 1000, () => void get().analyzeEmails(vaultPath))
        }

        // Notizen nur für analysierte relevante E-Mails erstellen, die noch keine Notiz haben
        const needsNote = (data.emails || []).filter((e: { analysis?: { relevanceScore?: number }; noteCreated?: boolean }) =>
          e.analysis && !e.noteCreated && (e.analysis.relevanceScore || 0) >= emailSettings.relevanceThreshold
        )
        if (needsNote.length > 0) {
          scheduleAuto('notes', 500, () => void get().createNotesForRelevantEmails(vaultPath))
        }
      }
    } catch (error) {
      console.error('[EmailStore] Failed to load emails:', redactForLog(error))
    } finally {
      runningLoads.delete(running)
    }
  },

  reloadAfterStoreConflict: async (vaultPath: string) => {
    if (!isCurrentVault(vaultPath)) return
    await get().loadEmails(vaultPath, true)
  },

  fetchEmails: async (vaultPath: string, forceRefresh?: boolean) => {
    const { email } = useUIStore.getState()
    if (!email.enabled || email.accounts.length === 0) {
      return { success: false, newCount: 0, totalCount: 0, error: 'Nicht konfiguriert' }
    }
    if (!isCurrentVault(vaultPath)) {
      return { success: false, newCount: 0, totalCount: 0, error: 'Inzwischen ist ein anderer Vault geöffnet' }
    }

    const startedIn = vaultGeneration
    set({ isFetching: true, fetchProgress: { current: 0, total: 0, status: 'Starte Abruf...' } })

    // Progress-Listener
    window.electronAPI.onEmailFetchProgress((progress) => {
      set({ fetchProgress: progress })
    })

    try {
      // Manuell (forceRefresh) = ganzes Aufbewahrungsfenster: Abgleich bekannter
      // Mails (Flags/Ordner/verschwunden) und ältere unbekannte Mails im Rahmen
      // des Kontingents. Automatik = ab dem Abruf-Merker, den der Main selbst aus
      // der Datei dieses Vaults liest.
      const mode = forceRefresh ? 'full' : 'incremental'
      // Jeder Account fetchet seinen aktiven Folder (Default INBOX).
      const accountsWithFolder = email.accounts.map(a => ({
        ...a,
        folder: email.activeFolders?.[a.id] || 'INBOX'
      }))
      const result = await window.electronAPI.emailFetch(
        vaultPath,
        accountsWithFolder,
        email.maxEmailsPerFetch,
        mode
      )

      // Teilfehler sichtbar machen — unabhängig davon, ob der Gesamtabruf
      // als Erfolg gilt. Ein Konto mit abgelaufenem Passwort darf nicht hinter
      // „0 neu" verschwinden.
      const perAccount = result.accountResults || []
      const nowIso = new Date().toISOString()
      const successes: Record<string, string> = { ...get().lastSuccessfulFetchAt }
      for (const r of perAccount) if (r.ok) successes[r.accountId] = nowIso
      const errors = perAccount
        .filter(r => !r.ok)
        .map(r => ({ accountId: r.accountId, folder: r.folder, error: r.error || 'Abruf fehlgeschlagen' }))
      if (!result.success && result.error && errors.length === 0) {
        errors.push({ accountId: '', folder: '', error: result.error })
      }
      if (stillShown(vaultPath, startedIn)) set({ lastFetchErrors: errors, lastSuccessfulFetchAt: successes })

      if (result.success && stillShown(vaultPath, startedIn)) {
        set({ pendingBacklog: result.skippedCount || 0 })
        // Neu laden nach Fetch (skipAutoActions: fetchEmails steuert Analyse selbst)
        await get().loadEmails(vaultPath, true)

        // Auto-Analyse wenn aktiviert
        if (stillShown(vaultPath, startedIn) && email.autoAnalyze && (result.newCount > 0 || forceRefresh)) {
          // Verzögert starten damit UI aktualisiert
          scheduleAuto('analyze', 500, () => void get().analyzeEmails(vaultPath))
        }
      }

      return result
    } catch (error) {
      console.error('[EmailStore] Fetch failed:', redactForLog(error))
      if (stillShown(vaultPath, startedIn)) set({ lastFetchErrors: [{ accountId: '', folder: '', error: 'Abruf fehlgeschlagen' }] })
      return { success: false, newCount: 0, totalCount: 0, error: 'Abruf fehlgeschlagen' }
    } finally {
      set({ isFetching: false, fetchProgress: null })
    }
  },

  analyzeEmails: async (vaultPath: string, emailIds?: string[]) => {
    // Guard: Verhindere parallele Analyse-Durchläufe
    if (get().isAnalyzing || !isCurrentVault(vaultPath)) return
    const startedIn = vaultGeneration

    const { email, ollama } = useUIStore.getState()
    const { cloudProviderForSentinel, isCloudProviderReady, CLOUD_PROVIDER_META } = await import('../../shared/llmBackend')

    // Das Analyse-Modell wird an EINER Stelle gewählt (Email-Tab → Analyse-Modell):
    // entweder ein lokales Ollama-Modell ODER ein Cloud-Sentinel („OpenRouter"/„LLMBase").
    // DIESER Wert ist allein autoritativ fürs Routing — kein zweites `cloudModules`-Gate
    // mehr (das lief mit analysisModel auseinander → Rückfall aufs alte Modell). Das
    // ⚠️-Opt-in passiert einmalig beim Auswählen im Picker (Settings). isCloudProviderReady
    // = gemeinsame Basis-Verfügbarkeitsprüfung (enabled + Key + Modell), wie Feature-Gates.
    const analysisChoice = email.analysisModel
    const sentinelProvider = cloudProviderForSentinel(analysisChoice)
    const providerSettings = sentinelProvider ? ollama[sentinelProvider] : undefined
    const useCloud = !!sentinelProvider && isCloudProviderReady(providerSettings)

    // Lokales Modell (Sentinel zählt NICHT als lokaler Name): Tab-Wahl → Modul-Override → global.
    const moduleOverride = ollama.moduleModelOverrides?.['task-extraction'] || ''
    const localChoice = analysisChoice && !sentinelProvider ? analysisChoice : ''
    // Bei einem lokalen Server (llama.cpp, PolyStrata, LM Studio) ruhen Tab-Wahl und Modul-Vorgabe:
    // die Analyse läuft über dessen Standardmodell (der Main entscheidet genauso).
    const model = effectiveModuleModel({ backend: ollama.backend, tabModel: localChoice, override: moduleOverride, selected: ollama.selectedModel })

    const cloud = useCloud && sentinelProvider && providerSettings
      ? {
          model: providerSettings.moduleModelOverrides?.['task-extraction']?.trim() || providerSettings.model.trim(),
          provider: sentinelProvider
        }
      : null
    // Modellname für Fehler-/Status-Texte: bei Cloud das echte Provider-Modell.
    const displayModel = cloud ? `${cloud.provider}/${cloud.model}` : model

    // Lokales Modell ist nur Pflicht, wenn NICHT in die Cloud geroutet wird.
    if (!useCloud) {
      if (!model) {
        // Häufig: User stand auf einem Cloud-Sentinel, hat den Provider aber deaktiviert
        // → Sentinel ohne lokales Fallback-Modell. Nicht still scheitern — sichtbarer Hinweis.
        const msg = sentinelProvider
          ? `${CLOUD_PROVIDER_META[sentinelProvider].label} ist deaktiviert, aber als Analyse-Modell gewählt. Bitte im Email-Tab ein lokales Modell oder wieder einen Cloud-Provider wählen.`
          : 'Kein Analyse-Modell konfiguriert. Bitte in den Einstellungen ein Modell wählen.'
        console.warn(`[EmailStore] ${msg}`)
        set({ analysisError: msg })
        return
      }
      const { isHardLocked } = await import('../../shared/modelCompatibility')
      if (isHardLocked(model, 'task-extraction')) {
        const msg = `Modell „${model}" ist für die Mail-Analyse gesperrt (Prompt-Injection-Schutz). Bitte ein geeignetes Modell wählen.`
        console.warn(`[EmailStore] ${msg}`)
        set({ analysisError: msg })
        return
      }
    }

    // Die Importe oben warten kurz — inzwischen kann gewechselt oder schon eine Analyse gestartet sein.
    if (get().isAnalyzing || !stillShown(vaultPath, startedIn)) return
    set({ isAnalyzing: true, analysisProgress: { current: 0, total: 0 }, analysisError: null })

    window.electronAPI.onEmailAnalysisProgress((progress) => {
      set({ analysisProgress: progress })
    })

    // Wartezeit am Bildschirm während der Analyse — nur solange das Fenster vorn ist.
    // Genau hier wird der Modellunterschied sichtbar: Ein schnelles Cloud-Modell kostet
    // Sekunden, ein großes lokales Modell hält den Nutzer minutenlang fest.
    const warten = createActiveMeasurement()
    warten.begin()
    try {
      const result = await window.electronAPI.emailAnalyze(vaultPath, model, emailIds, email.lowPowerMode, cloud) as
        | {
            success: boolean; analyzed?: number; failed?: number; total?: number
            lastError?: string | null; error?: string
            impact?: { id: string }
          }
        | undefined
      const vordergrundMs = warten.end()
      // Der Eintrag selbst stammt aus dem Main-Prozess — hier wird ausschließlich die
      // Zeit nachgetragen, die nur das Fenster kennen kann.
      if (result?.success && result.impact?.id) {
        void window.electronAPI.activityForeground(vaultPath, result.impact.id, vordergrundMs).catch(() => undefined)
      }
      // Vault gewechselt: Die Ergebnisse stehen schon auf der Platte; Notizen entstehen beim nächsten Öffnen.
      if (!stillShown(vaultPath, startedIn)) return
      // Neu laden nach Analyse (skipAutoActions: verhindert erneuten analyzeEmails-Aufruf)
      await get().loadEmails(vaultPath, true)
      if (!stillShown(vaultPath, startedIn)) return

      // Stilles Scheitern (OOM, fehlendes Modell, Timeout) sichtbar machen — sonst behält
      // die Mail still ein evtl. gesyncten Fremd-Modell-Datensatz und der Nutzer merkt nichts.
      if (result && result.success === false) {
        set({ analysisError: result.error || `Analyse mit „${displayModel}" fehlgeschlagen.` })
      } else if (result && typeof result.failed === 'number' && result.failed > 0) {
        const total = result.total ?? (result.failed + (result.analyzed || 0))
        const detail = result.lastError ? ` ${result.lastError}` : ''
        set({ analysisError: `${result.failed} von ${total} Mails konnten mit „${displayModel}" nicht analysiert werden.${detail}` })
      }

      // Notizen für relevante Emails erstellen
      const created = await get().createNotesForRelevantEmails(vaultPath)
      if (created > 0) {
        console.log(`[EmailStore] ${created} notes created from relevant emails`)
      }
    } catch (error) {
      console.error('[EmailStore] Analysis failed:', redactForLog(error))
      set({ analysisError: error instanceof Error ? error.message : 'Analyse fehlgeschlagen.' })
    } finally {
      warten.cancel()
      set({ isAnalyzing: false, analysisProgress: null })
      // Der neue Vault konnte beim Laden nicht prüfen lassen, weil diese Analyse noch lief.
      if (!isCurrentVault(vaultPath) && useUIStore.getState().email.autoAnalyze &&
        get().emailsVaultPath === draftVaultPath && get().emails.some(e => !e.analysis && !isSentMail(e))) {
        void get().analyzeEmails(draftVaultPath)
      }
    }
  },

  clearAnalysisError: () => set({ analysisError: null }),

  reanalyzeEmail: async (vaultPath: string, emailId: string) => {
    // Forciert eine Neu-Analyse einer einzelnen Mail mit dem aktuellen Modell-State.
    // Der email-analyze-Handler überschreibt analysis bei expliziter emailId, auch wenn schon vorhanden.
    // Vor der Analyse einen evtl. vorhandenen manuellen Projekt-Override löschen, damit
    // das frische Auto-Match (matchEmailToProjects) wieder greift. Wer „Neu analysieren"
    // klickt, will explizit alles neu berechnen lassen — inkl. Projekt-Zuordnung.
    const { emails } = get()
    const overridden = emails.find(e => e.id === emailId && e.userProject !== undefined)
    if (overridden) await commitOps(vaultPath, [{ type: 'project', id: emailId, changedAt: decisionStamp(overridden.userProjectChangedAt) }])
    await get().analyzeEmails(vaultPath, [emailId])
  },

  setupEmail: async (vaultPath: string) => {
    try {
      const { email: emailSettings } = useUIStore.getState()
      const result = await window.electronAPI.emailSetup(vaultPath, emailSettings.inboxFolderName)
      if (result.success) {
        if (result.instructionPath) {
          // Instruktions-Notiz Pfad in Settings setzen
          const { setEmail } = useUIStore.getState()
          setEmail({ instructionNotePath: result.instructionPath })
        }
        // FileTree aktualisieren (neuer Ordner + Instruktions-Notiz)
        const tree = await window.electronAPI.readDirectory(vaultPath)
        if (isCurrentVault(vaultPath)) useNotesStore.getState().setFileTree(tree)
      }
      return result.success
    } catch (error) {
      console.error('[EmailStore] Setup failed:', redactForLog(error))
      return false
    }
  },

  createNotesForRelevantEmails: async (vaultPath: string) => {
    // Verzögert gestartet: Die Liste im Speicher kann inzwischen einem anderen Vault gehören.
    if (!isCurrentVault(vaultPath)) return 0
    const { emails } = get()
    const { email: emailSettings } = useUIStore.getState()
    let created = 0

    // Nur Emails ohne noteCreated-Flag verarbeiten
    const relevantEmails = emails.filter(e =>
      e.analysis &&
      !e.noteCreated &&
      e.analysis.relevanceScore >= emailSettings.relevanceThreshold
    )

    if (relevantEmails.length === 0) return 0

    const generation = vaultGeneration
    const marks: EmailStoreOp[] = []

    for (const email of relevantEmails) {
      // Gewechselt: aufhören. Was schon angelegt ist, wird unten noch in seinem Vault markiert.
      if (generation !== vaultGeneration) break
      try {
        const result = await window.electronAPI.emailCreateNote(vaultPath, email, emailSettings.inboxFolderName)
        if (result.success) {
          // noteCreated-Flag setzen (verhindert erneute Notiz-Erstellung)
          marks.push({ type: 'noteCreated', id: email.id, notePath: result.path })
          if (!result.alreadyExists) {
            created++
          }
        }
      } catch (error) {
        console.error('[EmailStore] Failed to create note for email:', mailRef(email.id), redactForLog(error))
      }
    }

    if (marks.length > 0) await commitOps(vaultPath, marks)

    // FileTree aktualisieren wenn Notizen erstellt wurden
    if (created > 0) {
      try {
        const tree = await window.electronAPI.readDirectory(vaultPath)
        if (isCurrentVault(vaultPath)) useNotesStore.getState().setFileTree(tree)
      } catch (error) {
        console.error('[EmailStore] Failed to refresh file tree:', redactForLog(error))
      }
    }

    return created
  },

  getFilteredEmails: () => {
    const { emails, activeFilter } = get()
    const { email: emailSettings } = useUIStore.getState()
    const activeFolders = emailSettings.activeFolders || {}

    // Aufbewahrungsfenster wirkt nur noch auf die ANZEIGE. Früher kürzte der
    // Ladevorgang damit die Datei und schrieb sie zurück — ein Gerät mit 30 Tagen
    // löschte so die 60-Tage-Historie des anderen, still und ohne Abruf.
    // Eine Anzeigeeinstellung darf keine Daten löschen.
    const retainDays = emailSettings.retainDays || 0
    const displayCutoff = retainDays > 0
      ? new Date(Date.now() - retainDays * 24 * 60 * 60 * 1000).toISOString()
      : null

    const now = new Date()
    const answers = activeFilter.onlyRelevant ? buildAnswers(emails, collectOwnAddresses(emailSettings.accounts)) : null
    const answered = answers && ((mail: EmailMessage): boolean => answers.of(mail) === 'me')

    return emails.filter((email) => {
      if (displayCutoff && email.date && email.date < displayCutoff) {
        return false
      }

      // Folder-Scope: nur Mails aus dem aktuell gewählten Folder des jeweiligen Accounts.
      // Legacy-Mails ohne folder-Feld werden 'INBOX' zugeordnet.
      // Gesendete Mails ohne folder-Feld (vor dem Folder-Patch) bleiben sichtbar, sobald
      // ein Sent-Folder aktiv ist — sonst nur in INBOX, damit sie nicht durch alle Folder leaken.
      const expected = activeFolders[email.accountId] || 'INBOX'
      const actual = email.folder || (email.sent ? '__sent_unknown__' : 'INBOX')
      if (actual === '__sent_unknown__') {
        // Heuristik für Legacy-sent ohne folder: nur INBOX zeigen (damit sie nicht überall auftauchen).
        if (expected !== 'INBOX') return false
      } else if (actual !== expected) {
        return false
      }

      // Nur relevante — rein über die User-Schwelle, NICHT über analysis.relevant:
      // das Flag ist mit der Scorer-Default-Schwelle (30) eingefroren und würde eine
      // höher gestellte Schwelle überstimmen (Liste ≠ Badge/Notiz-Erstellung).
      // Darunter bleibt sichtbar, was ungeprüft ist, eine Antwort braucht oder eine laufende Frist hat.
      if (answered && !visibleReason(email, emailSettings.relevanceThreshold, answered, now)) {
        return false
      }

      // Nur ungelesene
      if (activeFilter.onlyUnread && email.flags.includes('\\Seen')) {
        return false
      }

      // Absender-Filter
      if (activeFilter.sender) {
        const q = activeFilter.sender.toLowerCase()
        if (!email.from.name.toLowerCase().includes(q) && !email.from.address.toLowerCase().includes(q)) {
          return false
        }
      }

      // Betreff-Filter
      if (activeFilter.subject && !email.subject.toLowerCase().includes(activeFilter.subject.toLowerCase())) {
        return false
      }

      // Inhalt-Filter
      if (activeFilter.content && !email.bodyText.toLowerCase().includes(activeFilter.content.toLowerCase())) {
        return false
      }

      // Sentiment-Filter
      if (activeFilter.sentiment && email.analysis?.sentiment !== activeFilter.sentiment) {
        return false
      }

      return true
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  },

  setFilter: (filter: Partial<EmailFilter>) => {
    set((state) => ({
      activeFilter: { ...state.activeFilter, ...filter }
    }))
  },

  setSelectedEmail: (id: string | null) => {
    set({ selectedEmailId: id })
  },

  loadFolders: async (accountId: string, force?: boolean) => {
    const state = get()
    if (state.foldersLoading[accountId]) return
    if (!force && state.folders[accountId]?.length) return

    const { email } = useUIStore.getState()
    const account = email.accounts.find(a => a.id === accountId)
    if (!account) return

    set(s => ({
      foldersLoading: { ...s.foldersLoading, [accountId]: true },
      foldersError: { ...s.foldersError, [accountId]: '' }
    }))

    try {
      const result = await window.electronAPI.emailListFolders(account)
      if (result.success) {
        set(s => ({
          folders: { ...s.folders, [accountId]: result.folders },
          foldersLoading: { ...s.foldersLoading, [accountId]: false }
        }))
      } else {
        set(s => ({
          foldersLoading: { ...s.foldersLoading, [accountId]: false },
          foldersError: { ...s.foldersError, [accountId]: result.error || 'Unbekannter Fehler' }
        }))
      }
    } catch (error) {
      console.error('[EmailStore] loadFolders failed:', redactForLog(error))
      set(s => ({
        foldersLoading: { ...s.foldersLoading, [accountId]: false },
        foldersError: { ...s.foldersError, [accountId]: error instanceof Error ? error.message : 'Fehler' }
      }))
    }
  },

  setActiveFolder: (accountId: string, folder: string) => {
    const { setEmail, email } = useUIStore.getState()
    setEmail({
      activeFolders: { ...(email.activeFolders || {}), [accountId]: folder }
    })
    // Auswahl/Detail zurücksetzen, damit Detail-View keine Mail aus altem Folder zeigt.
    set({ selectedEmailId: null, currentView: 'list' })
  },

  moveEmail: async (vaultPath: string, emailId: string, destinationFolder: string) => {
    const { emails } = get()
    const email = emails.find(e => e.id === emailId)
    if (!email) return { success: false, error: 'Mail nicht gefunden' }
    if (!email.uid) return { success: false, error: 'Mail hat keine IMAP-UID' }

    const { email: emailSettings } = useUIStore.getState()
    const account = emailSettings.accounts.find(a => a.id === email.accountId)
    if (!account) return { success: false, error: 'Account nicht gefunden' }

    const sourceFolder = email.folder || 'INBOX'
    if (sourceFolder === destinationFolder) {
      return { success: false, error: 'Quell- und Zielordner identisch' }
    }

    try {
      const result = await onServer(vaultPath, email, async mail => {
        if (!mail.uid) return { success: false, error: 'Mail hat keine IMAP-UID' }
        if (mail.folder === destinationFolder) return { success: false, error: 'Quell- und Zielordner identisch' }
        const from = { folder: mail.folder, uid: mail.uid }
        const res = await window.electronAPI.emailMove({
          accountId: account.id,
          host: account.host,
          port: account.port,
          user: account.user,
          tls: account.tls,
          sourceFolder: from.folder,
          uid: from.uid,
          destinationFolder,
          messageId: email.id
        })
        if (!res.success) return res
        // Neue Nummer unbekannt: 0, nie die alte. Der nächste Abruf des Zielordners trägt sie nach.
        mail.folder = destinationFolder
        mail.uid = res.newUid ?? 0
        mail.uidPending = !mail.uid
        addChange(vaultPath, { op: { type: 'moved', id: emailId, fromFolder: from.folder, fromUid: from.uid, folder: mail.folder, uid: mail.uid }, ready: true, keepOnFailure: true })
        return res
      })
      if (!result.success) return { success: false, error: result.error }

      // Lokal: folder + uid aktualisieren, Selektion zurücksetzen wenn nötig.
      // Wenn die verschobene Mail gerade selektiert war und der Zielordner nicht aktiv ist:
      // Selektion droppen + zurück zur Liste.
      const activeFolders = useUIStore.getState().email.activeFolders || {}
      const currentActive = activeFolders[account.id] || 'INBOX'
      if (isCurrentVault(vaultPath) && get().selectedEmailId === emailId && currentActive !== destinationFolder) {
        set({ selectedEmailId: null, currentView: 'list' })
      }
      await flushChanges(vaultPath)
      return { success: true }
    } catch (error) {
      console.error('[EmailStore] moveEmail failed:', redactForLog(error))
      return { success: false, error: error instanceof Error ? error.message : 'Move fehlgeschlagen' }
    }
  },

  fetchAttachments: async (emailId: string) => {
    const { emails } = get()
    const email = emails.find(e => e.id === emailId)
    if (!email) return { success: false, error: 'Mail nicht gefunden' }
    if (!email.uid) return { success: false, error: 'Mail hat keine IMAP-UID' }

    const { email: emailSettings } = useUIStore.getState()
    const account = emailSettings.accounts.find(a => a.id === email.accountId)
    if (!account) return { success: false, error: 'Account nicht gefunden' }

    try {
      return await window.electronAPI.emailFetchAttachments({
        accountId: account.id,
        host: account.host,
        port: account.port,
        user: account.user,
        tls: account.tls,
        folder: email.folder || 'INBOX',
        uid: email.uid
      })
    } catch (error) {
      console.error('[EmailStore] fetchAttachments failed:', redactForLog(error))
      return { success: false, error: error instanceof Error ? error.message : 'Anhänge konnten nicht geladen werden' }
    }
  },

  updateUnreadRelevantCount: () => {
    const { emails } = get()
    const { email: emailSettings } = useUIStore.getState()

    const answers = buildAnswers(emails, collectOwnAddresses(emailSettings.accounts))
    const answered = (mail: EmailMessage): boolean => answers.of(mail) === 'me'
    const now = new Date()

    // Ungeprüfte zählen noch nicht mit: sonst spränge der Zähler bei jedem Abruf hoch und wieder herunter.
    const count = emails.filter((e) =>
      !e.flags.includes('\\Seen') &&
      e.analysis &&
      visibleReason(e, emailSettings.relevanceThreshold, answered, now)
    ).length

    set({ unreadRelevantCount: count })
  },

  markReplyHandled: async (vaultPath: string, emailId: string, handled: boolean) => {
    const { emails, emailsVaultPath } = get()
    // Dieselbe Mail kann in zwei Vaults liegen: eine späte Aktion aus dem alten trifft den neuen nicht.
    if (emailsVaultPath && emailsVaultPath !== vaultPath) return false
    const before = emails.find(e => e.id === emailId)?.analysis
    const changedAt = decisionStamp(before?.replyHandledChangedAt)
    if (await commitOps(vaultPath, [{ type: 'replyHandled', id: emailId, handled, changedAt }], false)) return true
    // Nicht gespeichert: Haken zurück, sonst verschwände die Mail aus der Liste und käme nach dem
    // Neustart wieder. Nur das eigene Zeichen, nicht ein inzwischen neu gesetztes.
    if (before && get().emailsVaultPath === emailsVaultPath) {
      const { replyHandled, replyHandledAt, replyHandledChangedAt } = before
      set({ emails: get().emails.map(e => e.id === emailId && e.analysis?.replyHandledChangedAt === changedAt && e.analysis.replyHandled === handled
        ? { ...e, analysis: { ...e.analysis, replyHandled, replyHandledAt, replyHandledChangedAt } } : e) })
    }
    return false
  },

  // Exactly-once-Marker für Workflow-Auslösung (Decision #5).
  markWorkflowRun: async (vaultPath: string, emailId: string, workflowId: string, runId: string) => {
    await commitOps(vaultPath, [{ type: 'workflowRun', id: emailId, workflowId, runId }])
  },

  setEmailProject: async (vaultPath: string, emailId: string, folderRel: string | null) => {
    // Jede Entscheidung bekommt einen Zeitstempel — auch das Zurücksetzen auf
    // automatische Zuordnung. Sonst lässt sich beim Zusammenführen zweier Geräte
    // nicht sagen, welche Wahl die spätere war, und der Wert pendelt.
    const changedAt = decisionStamp(get().emails.find(e => e.id === emailId)?.userProjectChangedAt)
    await commitOps(vaultPath, [{ type: 'project', id: emailId, folderRel, changedAt }])
  },

  // Compose actions
  setComposeState: (state: ComposeEmail | null) => {
    if (!state) { set({ composeState: null }); return }
    // Jede Änderung über diesen Weg ist eine Nutzeränderung: Entwurf gilt als angefasst.
    const next = state.pristine ? { ...state, pristine: false } : state
    set({ composeState: next })
    persistDraftSoon(next)
  },

  setCurrentView: (view) => set({ currentView: view }),

  sendEmail: async (vaultPath: string) => {
    const { composeState } = get()
    if (!composeState) return { success: false, error: 'Kein Entwurf' }
    // Solange Originalanhänge noch geladen werden, geht nichts raus — sonst
    // ginge die Weiterleitung ohne die Dateien, die sie ankündigt.
    if (composeState.forwardAttachments?.status === 'loading') {
      return { success: false, error: 'Anhänge werden noch geladen' }
    }

    const { email: emailSettings } = useUIStore.getState()
    const account = emailSettings.accounts.find(a => a.id === composeState.accountId)
    if (!account) return { success: false, error: 'Account nicht gefunden' }

    set({ isSending: true })
    // Zeitpunkt VOR dem Versand: Löscht jemand die Kopie, bevor die Antwort da ist, gilt das Löschen.
    const sentAt = new Date().toISOString()
    try {
      const result = await window.electronAPI.emailSend({
        ...composeState,
        // Bilder, deren Platzhalter nicht mehr im Text steht, gehen nicht mit.
        attachments: sendableAttachments(composeState.body, composeState.attachments),
        account: {
          id: account.id,
          smtpHost: account.smtpHost,
          smtpPort: account.smtpPort,
          smtpTls: account.smtpTls,
          imapHost: account.host,
          imapPort: account.port,
          imapTls: account.tls,
          user: account.user,
          name: account.name,
          fromAddress: account.fromAddress
        },
        signatureImagePath: emailSettings.signatureImagePath || undefined
      })
      if (result.success) {
        // Gesendete Email tracken. folder = wo die Mail per IMAP-Append abgelegt wurde
        // (Sent/Gesendet). Damit erscheint sie nur im Sent-Folder, nicht in jedem.
        const sentParts = splitInlineAttachments(composeState.body, composeState.attachments)
        const sentAttachmentNames = sentParts.regular.map(a => a.filename)
        // Lokale Kopie ohne Platzhalter: lesbarer Hinweis, wie im Reintext-Teil der Mail.
        const sentBodyText = inlineTokensToPlainText(composeState.body, sentParts.inline.map(a => a.inlineId as string))
        const sentEmail: EmailMessage = {
          id: result.messageId || `sent-${Date.now()}`,
          uid: result.sentUid || 0,
          accountId: composeState.accountId,
          folder: result.sentMailbox || 'Sent',
          from: { name: '', address: account.user },
          to: composeState.to,
          cc: composeState.cc && composeState.cc.length > 0 ? composeState.cc : undefined,
          subject: composeState.subject,
          date: new Date().toISOString(),
          snippet: sentBodyText.substring(0, 200),
          bodyText: sentBodyText,
          flags: ['\\Seen'],
          fetchedAt: sentAt,
          sent: true,
          // Ohne den Bezug hinge die eigene Antwort nicht am Verlauf, und er zerfiele dahinter.
          inReplyTo: composeState.inReplyTo,
          references: composeState.references ? composeState.references.split(/\s+/).filter(Boolean) : undefined,
          // Eigene Anhänge in der lokalen Kopie festhalten — die Anhang-Anzeige
          // prüft diese Felder; APPENDUID allein macht sie nicht sichtbar.
          // Bilder im Text zählen nicht als Anhang (wie beim Empfang eingebettete Bilder).
          hasAttachments: sentAttachmentNames.length > 0 || undefined,
          attachmentNames: sentAttachmentNames.length > 0 ? sentAttachmentNames : undefined
        }
        // Nur den gesendeten Entwurf abschließen. Inzwischen kann ein anderer offen sein.
        if (pendingDraftSave && pendingDraftSave.draftId === composeState.draftId) {
          clearTimeout(pendingDraftSave.timer)
          pendingDraftSave = null
        }
        if (composeState.draftId) {
          const drafts = removeDraft(window.localStorage, vaultPath, composeState.draftId)
          if (isCurrentVault(vaultPath)) set({ drafts })
        }
        const open = get().composeState
        if (open && (open === composeState || (!!open.draftId && open.draftId === composeState.draftId))) {
          set({ composeState: null, currentView: 'list' })
        }
        const sendResult = { at: new Date().toISOString(), subject: composeState.subject, appendWarning: result.appendWarning, transport: result.transport }
        set({ lastSendResult: sendResult })
        void discardStagedAttachments(composeState)
        // Gesendet ist gesendet. Dass die Kopie nicht abgelegt ist, steht getrennt davon im Hinweis.
        if (!await commitOps(vaultPath, [{ type: 'sent', email: sentEmail }])) set({ lastSendResult: { ...sendResult, localCopyPending: sentEmail.id } })
      }
      return result
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Senden fehlgeschlagen' }
    } finally {
      set({ isSending: false })
    }
  },

  clearLastSendResult: () => set({ lastSendResult: null }),
  clearFetchErrors: () => set({ lastFetchErrors: [] }),

  startReply: (email: EmailMessage, bodyOverride?: string) => {
    retireOpenCompose()
    set({
      composeState: {
        ...buildReplyDraft(email, bodyOverride),
        to: resolveReplyTarget(email).to.map(r => ({ name: r.name, address: r.address })),
        replyMode: 'reply',
        draftId: newDraftId(),
        // Ein KI-Entwurf ist bereits Inhalt, der verloren gehen könnte.
        pristine: bodyOverride === undefined
      },
      currentView: 'compose'
    })
  },

  startReplyAll: (email: EmailMessage, bodyOverride?: string) => {
    retireOpenCompose()
    const { email: emailSettings } = useUIStore.getState()
    const own = collectOwnAddresses(emailSettings.accounts)
    const { to, cc } = collectReplyAllRecipients(email, own)
    set({
      composeState: {
        ...buildReplyDraft(email, bodyOverride),
        to,
        cc: cc.length > 0 ? cc : undefined,
        replyMode: 'all',
        replyAllAdded: replyAllAddedAddresses(email, own),
        draftId: newDraftId(),
        pristine: bodyOverride === undefined
      },
      currentView: 'compose'
    })
  },

  startForward: (email: EmailMessage) => {
    retireOpenCompose()
    const { email: emailSettings } = useUIStore.getState()
    const accountId = resolveReplyAccountId(email, emailSettings.accounts)
    const sig = emailSettings.signature ? `\n\n--\n${emailSettings.signature}` : ''

    const date = email.date ? new Date(email.date).toLocaleString() : ''
    const sender = email.from.name ? `${email.from.name} <${email.from.address}>` : email.from.address
    const toLine = (email.to || []).map(r => r.name ? `${r.name} <${r.address}>` : r.address).join(', ')
    const header = `\n\n---------- Weitergeleitete Nachricht ----------\nVon: ${sender}\nDatum: ${date}\nBetreff: ${email.subject}\nAn: ${toLine}\n\n`
    const originalText = (email.bodyText || email.snippet || '').trim()
    const subject = /^fwd?:\s/i.test(email.subject) ? email.subject : `Fwd: ${email.subject}`
    const draftId = newDraftId()
    const hasAttachments = !!(email.hasAttachments || (email.attachmentNames && email.attachmentNames.length > 0))

    set({
      composeState: {
        to: [],
        subject,
        body: sig + header + originalText,
        accountId,
        draftId,
        pristine: true,
        // Originalanhänge werden vom Server geholt und als Dateien angehängt.
        // Vorher standen nur ihre Namen im Text — die Mail behauptete Anhänge,
        // die nicht mitgingen. Ohne Anhänge gibt es nichts zu laden.
        forwardAttachments: hasAttachments ? { status: 'loading', sourceEmailId: email.id } : undefined
      },
      currentView: 'compose'
    })

    if (!hasAttachments) return
    runForwardStaging(draftVaultPath, draftId, email)
  },

  startNewEmail: () => {
    retireOpenCompose()
    const { email: emailSettings } = useUIStore.getState()
    const account = emailSettings.accounts[0]
    const sig = emailSettings.signature ? `\n\n--\n${emailSettings.signature}` : ''
    set({
      composeState: {
        to: [],
        subject: '',
        body: sig,
        accountId: account?.id || '',
        draftId: newDraftId(),
        pristine: true
      },
      currentView: 'compose'
    })
  },

  closeCompose: () => {
    const { selectedEmailId } = get()
    retireOpenCompose()
    set({ composeState: null, currentView: selectedEmailId ? 'detail' : 'list' })
  },

  discardDraft: async (draftId: string) => {
    const { composeState, drafts, selectedEmailId } = get()
    const stored = drafts.find(d => d.id === draftId)?.compose
    if (pendingDraftSave?.draftId === draftId) { clearTimeout(pendingDraftSave.timer); pendingDraftSave = null }
    const next = draftVaultPath ? removeDraft(window.localStorage, draftVaultPath, draftId) : drafts.filter(d => d.id !== draftId)
    const closing = composeState?.draftId === draftId
    set(closing
      ? { drafts: next, composeState: null, currentView: selectedEmailId ? 'detail' : 'list' }
      : { drafts: next })
    await discardStagedAttachments(closing ? composeState : stored)
  },

  openDraft: (draftId: string) => {
    if (get().composeState?.draftId === draftId) return // schon offen
    if (get().composeState) retireOpenCompose()
    const draft = get().drafts.find(d => d.id === draftId)
    if (!draft) return
    set({ composeState: { ...draft.compose, draftId, pristine: false }, currentView: 'compose' })
    // Unterbrochener Anhang-Download (Fenster/App geschlossen): fortsetzen.
    const fa = draft.compose.forwardAttachments
    if (fa?.status === 'loading') {
      const source = fa.sourceEmailId ? get().emails.find(e => e.id === fa.sourceEmailId) : undefined
      if (source) runForwardStaging(draftVaultPath, draftId, source)
      else set({ composeState: { ...get().composeState!, forwardAttachments: { ...fa, status: 'failed', error: 'Quellmail nicht mehr vorhanden' } } })
    }
  },

  setSeen: async (vaultPath: string, emailId: string, seen: boolean) => {
    const { emails } = get()
    const email = emails.find(e => e.id === emailId)
    if (!email) return { success: false, error: 'Mail nicht gefunden' }
    const hasSeen = email.flags.includes('\\Seen')
    if (hasSeen === seen) return { success: true }
    const change: OpenChange = { op: { type: 'seen', id: emailId, seen }, ready: false, keepOnFailure: true }
    addChange(vaultPath, change)
    get().updateUnreadRelevantCount()

    const account = useUIStore.getState().email.accounts.find(a => a.id === email.accountId)
    let confirmedSeen = !seen
    const res = await onServer(vaultPath, email, async (mail): Promise<{ success: boolean; error?: string }> => {
      if (mail.uidPending) {
        confirmedSeen = mail.seen
        return { success: false, error: `Die Mail wurde gerade verschoben. Bitte erst den Ordner „${mail.folder}“ abrufen.` }
      }
      if (account && mail.uid > 0) {
        try {
          const answer = await window.electronAPI.emailSetFlags({
            accountId: account.id,
            host: account.host,
            port: account.port,
            user: account.user,
            tls: account.tls,
            folder: mail.folder,
            uid: mail.uid,
            add: seen ? ['\\Seen'] : undefined,
            remove: seen ? undefined : ['\\Seen']
          })
          if (!answer.success) { confirmedSeen = mail.seen; return answer }
        } catch (error) {
          confirmedSeen = mail.seen
          return { success: false, error: error instanceof Error ? error.message : 'Markierung fehlgeschlagen' }
        }
      }
      mail.seen = seen
      return { success: true }
    })

    if (!res.success) {
      dropChanges(vaultPath, c => c === change)
      // Nur dieses Zeichen, andere Flags bleiben. Gültig ist der letzte noch offene Klick, sonst der Stand,
      // den der Server zuletzt bestätigt hat — nicht der ebenfalls gescheiterte davor.
      const open = (openChanges.get(vaultPath) || []).flatMap(c => c.op.type === 'seen' && c.op.id === emailId ? [c.op.seen] : [])
      const shown = open.length > 0 ? open[open.length - 1] : confirmedSeen
      if (isCurrentVault(vaultPath)) set({ emails: applyEmailOps(get().emails, [{ type: 'seen', id: emailId, seen: shown }]) })
      get().updateUnreadRelevantCount()
      return { success: false, error: res.error }
    }
    change.ready = true
    await flushChanges(vaultPath)
    return { success: true }
  },

  removeLocalEmails: async (vaultPath: string, ids: string[]) => {
    if (ids.length === 0) return { success: true, removed: 0 }
    const startedIn = vaultGeneration
    try {
      const res = await window.electronAPI.emailDeleteLocal(vaultPath, ids)
      if (!res.success) return { success: false, removed: 0, error: res.error }
      const gone = new Set(ids)
      dropChanges(vaultPath, c => gone.has(emailOpId(c.op)))
      if (!stillShown(vaultPath, startedIn)) return { success: true, removed: res.removed }
      const { selectedEmailId } = get()
      set({
        emails: get().emails.filter(e => !gone.has(e.id)),
        ...(selectedEmailId && gone.has(selectedEmailId) ? { selectedEmailId: null, currentView: 'list' as const } : {})
      })
      get().updateUnreadRelevantCount()
      // Der Main hat auf dem frischen Stand gelöscht, der mehr Mails kennen kann als die Liste hier.
      await get().loadEmails(vaultPath, true)
      return { success: true, removed: res.removed }
    } catch (error) {
      console.error('[EmailStore] removeLocalEmails failed:', redactForLog(error))
      return { success: false, removed: 0, error: error instanceof Error ? error.message : 'Entfernen fehlgeschlagen' }
    }
  },

  searchEmails: (query: string) => {
    const q = query.trim()
    if (!q) return []
    return get().emails
      .filter(e => emailMatchesQuery(e, q))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  },

  // AI Chat actions
  setAiChatEmail: (emailId) => set({ aiChatEmailId: emailId, aiChatMessages: [], currentView: 'aiChat' }),

  addAiChatMessage: (msg) => set((state) => ({
    aiChatMessages: [...state.aiChatMessages, msg]
  })),

  setAiChatLoading: (loading) => set({ isAiChatLoading: loading })
}))
