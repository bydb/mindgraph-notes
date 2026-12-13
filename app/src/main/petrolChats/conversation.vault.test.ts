import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { PetrolConversations, checkSubjectText, parseSendRequest, type ChatRunInput, type RouteRunInput, type SendRequest, type TurnTap, type VaultRunInput, type VaultRunResult, type WebRunInput } from './conversation'
import { PetrolChatStorage, type ChatCrypto } from './storage'
import type { ChatImage } from '../../shared/chatImages'
import type { VaultChatResult } from '../../shared/petrolChat'
import type { WebChatResult } from '../../shared/webChat'

// Notiz-Wechsel im Petrol-Chat (docs/codex-collab/petrol-chat-vault-wissen.md). Geprüft wird die
// Trennregel an jedem Abfluss der Gesprächsführung: Notizinhalt erreicht ein Modell nur im
// Notiz-Wechsel selbst (Codex F01, F02, F06, F07).

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>(r => { resolve = r })
  return { promise, resolve }
}

const plainCrypto: ChatCrypto = {
  unavailableReason: () => null,
  encrypt: s => Buffer.from(`ENC${s}`),
  decrypt: b => { const t = b.toString(); if (!t.startsWith('ENC')) throw new Error('x'); return t.slice(3) }
}

function seg(marker: number, payload: number[]): number[] {
  const len = payload.length + 2
  return [0xff, marker, len >> 8, len & 0xff, ...payload]
}
const JPEG = Buffer.from([0xff, 0xd8, ...seg(0xc0, [8, 0, 10, 0, 20, 1, 1, 0x11, 0]), 0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0, 0x12, 0x34, 0xff, 0xd9])
const img = (id: string): ChatImage => ({ v: 1, id, name: `${id}.jpg`, mime: 'image/jpeg', width: 20, height: 10, byteLength: JPEG.length, dataBase64: JPEG.toString('base64') })

const VAULT = '/vault/a'
const SENDER = 7
/** Steht NUR in der Notiz — taucht es in einem anderen Aufruf auf, ist die Trennregel gebrochen. */
const SECRET = 'Inventarnummer ZX-4471 liegt bei Frau Beispiel'
const EXCERPT = 'AUSZUG-AUS-DER-NOTIZ mit ZX-4471'

let base: string
let clock: number
let seq: number
let chatCalls: ChatRunInput[]
let webCalls: WebRunInput[]
let routeCalls: RouteRunInput[]
let vaultCalls: VaultRunInput[]
let vaultImpl: (i: VaultRunInput, tap: TurnTap) => Promise<VaultRunResult>
let aborted: string[]
let storage: PetrolChatStorage
let convs: PetrolConversations

const REQ = (over: Partial<SendRequest> = {}): SendRequest => ({
  requestId: `r${++seq}`, question: 'Frage', kind: 'chat', model: 'qwen', backend: 'ollama', cloud: null, ...over
})

const vaultAnswer = (): VaultChatResult => ({
  kind: 'answer', answer: `${SECRET} [1].`,
  sources: [{ n: 1, fileRel: 'Inventar/Liste.md', heading: 'Geräte', sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64), sourceStart: 0, sourceEnd: 40, startLine: 3, score: 0.71, excerpt: EXCERPT }],
  report: { refs: [], sentences: [], usedSources: [1], summary: { sentences: 1, cited: 1, uncited: 0, low: 0, invalidRefs: 0, quotesNotFound: 0, unchecked: 0 } },
  route: 'local', routeLabel: 'qwen'
})

const webAnswer = (): WebChatResult => ({
  kind: 'answer', answer: 'Web [1].', sources: [{ n: 1, title: 'T', url: 'https://e.org', host: 'e.org', fetchedAt: 'x', excerpt: 'WEB', originalChars: 3, truncated: false }],
  report: { refs: [], sentences: [], usedSources: [1], summary: { sentences: 1, cited: 1, uncited: 0, low: 0, invalidRefs: 0, quotesNotFound: 0, unchecked: 0 } },
  failures: [], notFetched: 0, provenance: { searchProvider: 'x', searchOk: true, fetchAttempts: 1, fetchOk: 1, contactedHosts: ['e.org'], route: 'local', routeLabel: 'qwen' }
})

/** Alles, was in den aufgezeichneten Aufrufen an Text steht. */
const everythingSent = (calls: unknown[]) => JSON.stringify(calls)

function make(withRoute = false) {
  let n = 0
  storage = new PetrolChatStorage(base, plainCrypto, () => clock, () => (++n).toString(16).padStart(32, '0'))
  convs = new PetrolConversations({
    storage,
    runChat: async i => { chatCalls.push(i); return { success: true, response: 'Antwort' } },
    runWeb: async i => { webCalls.push(i); return { success: true, result: webAnswer() } },
    runVault: (i, t) => { vaultCalls.push(i); return vaultImpl(i, t) },
    ...(withRoute ? { route: async (i: RouteRunInput) => { routeCalls.push(i); return { search: true, question: 'geprüft', via: 'forced' as const, check: true } } } : {}),
    abort: (_s, r) => { aborted.push(r) },
    dropSnapshots: () => undefined,
    now: () => ++clock
  })
}

function created() {
  const r = convs.create(SENDER, VAULT)
  if (!r.ok) throw new Error(r.error)
  return r
}

beforeEach(async () => {
  base = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-petrol-vault-'))
  clock = 1_000_000
  seq = 0
  chatCalls = []; webCalls = []; routeCalls = []; vaultCalls = []; aborted = []
  vaultImpl = async () => ({ success: true, result: vaultAnswer() })
  make()
})
afterEach(async () => { await fs.rm(base, { recursive: true, force: true }) })

describe('Notiz-Wechsel: eigener Zweig mit eigener Herkunft', () => {
  it('läuft über runVault — nie über Chat oder Web — und bekommt den Vault des Gesprächs', async () => {
    const { id } = created()
    const r = await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    expect(r.ok).toBe(true)
    expect(vaultCalls).toHaveLength(1)
    expect(vaultCalls[0].vault).toBe(VAULT)
    expect(chatCalls).toHaveLength(0)
    expect(webCalls).toHaveLength(0)
    if (!r.ok) return
    expect(r.messages.map(m => m.origin)).toEqual(['vault', 'vault'])
    expect(r.messages[1].vault?.kind).toBe('answer')
  })

  it('schickt dem Notiz-Wechsel keinen Verlauf mit', async () => {
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Normale Frage' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Notiz-Frage', kind: 'vault' }))
    expect(Object.keys(vaultCalls[0]).sort()).toEqual(['backend', 'cloud', 'history', 'lmStudioPort', 'model', 'question', 'requestId', 'senderId', 'vault'].sort())
    expect(vaultCalls[0].history).toEqual([])
    expect(everythingSent(vaultCalls)).not.toContain('Normale Frage')
  })

  it('lehnt Notiz-Fragen ohne Vault und mit Bild ab', async () => {
    const noVault = convs.create(SENDER, null)
    if (!noVault.ok) throw new Error('create')
    expect(await convs.send(SENDER, null, noVault.id, REQ({ kind: 'vault' }))).toMatchObject({ ok: false })
    const { id } = created()
    const withImage = await convs.send(SENDER, VAULT, id, REQ({ kind: 'vault', images: [img('bild1')] }))
    expect(withImage).toMatchObject({ ok: false })
    expect(vaultCalls).toHaveLength(0)
  })

  it('Meldungen ohne Antwort tragen die Herkunft und rufen kein Modell', async () => {
    const { id } = created()
    for (const kind of ['not-found', 'no-fresh-source', 'unavailable'] as const) {
      vaultImpl = async () => ({ success: true, result: { kind, sources: [], route: 'local', routeLabel: 'qwen' } })
      const r = await convs.send(SENDER, VAULT, id, REQ({ question: `Frage ${kind}`, kind: 'vault' }))
      if (!r.ok) throw new Error(r.error)
      const last = r.messages.at(-1)!
      expect(last).toMatchObject({ role: 'assistant', content: '', origin: 'vault' })
      expect(last.vault?.kind).toBe(kind)
      expect(last.error).toBeUndefined()
    }
    expect(chatCalls).toHaveLength(0)
  })

  it('ein Fehler behält die Herkunft', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: false, error: 'nicht freigegeben' })
    const r = await convs.send(SENDER, VAULT, id, REQ({ kind: 'vault' }))
    if (!r.ok) throw new Error(r.error)
    expect(r.messages.at(-1)).toMatchObject({ error: true, origin: 'vault', content: 'nicht freigegeben' })
  })

  it('eine Anfrage hat genau eine Art — Notizen und Web zugleich gibt es im Vertrag nicht', () => {
    const p = parseSendRequest({ requestId: 'x', question: 'q', kind: 'vault', model: 'm', web: { query: 'geheim', auto: true }, followUpSnapshotId: 'f'.repeat(32) })
    expect(p).toMatchObject({ kind: 'vault' })
    expect('web' in p ? p.web : undefined).toBeUndefined()
    expect('followUpSnapshotId' in p ? p.followUpSnapshotId : undefined).toBeUndefined()
  })
})

describe('Trennregel: Notizinhalt verlässt den Notiz-Wechsel nicht', () => {
  it('fehlt im Textverlauf eines normalen Wechsels (F02)', async () => {
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Und jetzt etwas anderes' }))
    expect(chatCalls).toHaveLength(1)
    expect(chatCalls[0].messages).toEqual([{ role: 'user', content: 'Und jetzt etwas anderes' }])
    expect(everythingSent(chatCalls)).not.toContain('ZX-4471')
    expect(everythingSent(chatCalls)).not.toContain('Wo liegt das Inventar?')
  })

  it('fehlt im Bildverlauf — der zweite Filter (F02)', async () => {
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Was zeigt das Bild?', images: [img('bild1')], cloud: { model: 'anbieter/modell', provider: 'openrouter' } }))
    expect(chatCalls).toHaveLength(1)
    expect(chatCalls[0].messages.map(m => m.content)).toEqual(['Was zeigt das Bild?'])
    expect(everythingSent(chatCalls)).not.toContain('ZX-4471')
  })

  it('fehlt im Weblauf: Verlauf, Themenfragen und Prüfgegenstand (F01)', async () => {
    make(true)
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wie hoch ist der Eiffelturm?' }))
    // „Im Web prüfen“ unter der SPÄTEREN normalen Antwort: der Prüfgegenstand sammelt die letzten
    // Antworten — die Notiz-Antwort darf nicht darunter sein.
    const r = await convs.send(SENDER, VAULT, id, REQ({ question: 'Prüfe das', kind: 'web', web: { query: 'Prüfe das', deep: true, verify: true } }))
    expect(r.ok).toBe(true)
    expect(webCalls).toHaveLength(1)
    expect(webCalls[0].checked).toBe('Antwort')
    expect(everythingSent(webCalls)).not.toContain('ZX-4471')
    expect(everythingSent(routeCalls)).not.toContain('ZX-4471')
    expect(everythingSent(routeCalls)).not.toContain('Wo liegt das Inventar?')
    expect(webCalls[0].webTopics).toEqual([])
  })

  it('„Im Web prüfen“ direkt nach einer Notiz-Antwort wird abgelehnt, nicht umgelenkt (F01)', async () => {
    make(true)
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Normale Frage' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    const r = await convs.send(SENDER, VAULT, id, REQ({ question: 'Prüfe das', kind: 'web', web: { query: 'Prüfe das', deep: true, verify: true } }))
    expect(r).toMatchObject({ ok: false })
    expect(webCalls).toHaveLength(0)
    expect(routeCalls).toHaveLength(0)
  })

  it('checkSubjectText nimmt Web- und Chat-Antworten, nie Notiz-Antworten', () => {
    const text = checkSubjectText([
      { role: 'assistant', content: 'Chat-Antwort', at: 1 },
      { role: 'assistant', content: SECRET, origin: 'vault', at: 2 },
      { role: 'assistant', content: 'Web-Antwort', origin: 'web', at: 3 }
    ])
    expect(text).toBe('Chat-Antwort\n\nWeb-Antwort')
  })
})

describe('Stopp und spätes Ergebnis (F06)', () => {
  it('Stopp vor dem ersten Wort: die Frage bleibt eine gestoppte Notiz-Frage', async () => {
    const { id } = created()
    const gate = deferred<VaultRunResult>()
    vaultImpl = () => gate.promise
    const sending = convs.send(SENDER, VAULT, id, REQ({ question: 'Notiz-Frage', kind: 'vault' }))
    await Promise.resolve()
    const stopped = await convs.stop(SENDER, VAULT, id)
    if (!stopped.ok) throw new Error(stopped.error)
    expect(stopped.messages).toHaveLength(1)
    expect(stopped.messages[0]).toMatchObject({ role: 'user', origin: 'vault', stopped: true })
    expect(aborted).toHaveLength(1)
    // Spätes Ergebnis: ersetzt nichts.
    gate.resolve({ success: true, result: vaultAnswer() })
    const late = await sending
    if (!late.ok) throw new Error(late.error)
    expect(late.storage).toBe('unchanged')
    expect(late.messages).toHaveLength(1)
    expect(JSON.stringify(late.messages)).not.toContain('ZX-4471')
  })

  it('Stopp mit Teiltext: Nachdenk-Marken stehen nicht im gespeicherten Bruchstück (agy H01)', async () => {
    const { id } = created()
    const gate = deferred<VaultRunResult>()
    vaultImpl = (_i, tap) => { tap.chunk('<think>intern</think>'); tap.chunk('Die Nummer lautet'); return gate.promise }
    const sending = convs.send(SENDER, VAULT, id, REQ({ question: 'Notiz-Frage', kind: 'vault' }))
    await Promise.resolve()
    const stopped = await convs.stop(SENDER, VAULT, id)
    if (!stopped.ok) throw new Error(stopped.error)
    expect(stopped.messages.at(-1)).toMatchObject({ role: 'assistant', content: 'Die Nummer lautet', stopped: true, origin: 'vault' })
    gate.resolve({ success: true, result: vaultAnswer() })
    await sending
  })

  it('die Antwort nennt das Modell, das der Main lokal genutzt hat — nicht das der Anfrage (agy H05)', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: true, result: { ...vaultAnswer(), route: 'local', routeLabel: 'qwen4-35b-a3b · llama.cpp' } })
    const r = await convs.send(SENDER, VAULT, id, REQ({ question: 'Notiz-Frage', kind: 'vault', model: 'altes-tab-modell', backend: 'lm-studio' }))
    if (!r.ok) throw new Error(r.error)
    expect(r.messages.at(-1)).toMatchObject({ role: 'assistant', origin: 'vault', model: 'qwen4-35b-a3b · llama.cpp' })
  })

  it('Stopp mit Teiltext: das Bruchstück trägt origin vault, nicht web', async () => {
    const { id } = created()
    const gate = deferred<VaultRunResult>()
    vaultImpl = (_i, tap) => { tap.chunk('Die Inventarnummer '); tap.chunk('lautet'); return gate.promise }
    const sending = convs.send(SENDER, VAULT, id, REQ({ question: 'Notiz-Frage', kind: 'vault' }))
    await Promise.resolve()
    const stopped = await convs.stop(SENDER, VAULT, id)
    if (!stopped.ok) throw new Error(stopped.error)
    const frag = stopped.messages.at(-1)!
    expect(frag).toMatchObject({ role: 'assistant', content: 'Die Inventarnummer lautet', stopped: true, origin: 'vault' })
    expect(frag.webPartial).toBeUndefined()
    gate.resolve({ success: true, result: vaultAnswer() })
    await sending
    // Das Bruchstück geht in keinen späteren Verlauf.
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Weiter' }))
    expect(everythingSent(chatCalls)).not.toContain('Inventarnummer')
  })
})

describe('Speichern und Wiederöffnen (F07)', () => {
  it('die Herkunft überlebt, der Auszug wird nicht gespeichert', async () => {
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    await convs.close(SENDER, id)

    // Auf der Platte: kein Auszugstext (die Antwort selbst steht verschlüsselt da).
    const files: string[] = []
    const walk = async (dir: string) => { for (const e of await fs.readdir(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) await walk(p); else files.push(p) } }
    await walk(base)
    const all = (await Promise.all(files.map(f => fs.readFile(f, 'utf8')))).join('\n')
    expect(all).toContain('ZX-4471')
    expect(all).not.toContain('AUSZUG-AUS-DER-NOTIZ')

    const opened = await convs.open(SENDER, VAULT, id)
    if (!opened.ok) throw new Error(opened.error)
    expect(opened.messages.map(m => m.origin)).toEqual(['vault', 'vault'])
    expect(opened.messages[1].vault?.sources[0]).toMatchObject({ fileRel: 'Inventar/Liste.md', excerpt: '' })
    expect(opened.messages[1].restored).toBe(true)

    // Nach dem Wiederöffnen gilt die Trennregel weiter.
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Normale Frage danach' }))
    expect(chatCalls.at(-1)!.messages).toEqual([{ role: 'user', content: 'Normale Frage danach' }])
  })

  it('auch Meldungen ohne Antwort lassen sich speichern und laden', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: true, result: { kind: 'no-fresh-source', sources: [], route: 'cloud', routeLabel: 'OpenRouter · x', staleFiles: 2, excludeMismatch: true } })
    const r = await convs.send(SENDER, VAULT, id, REQ({ kind: 'vault' }))
    expect(r).toMatchObject({ ok: true, storage: 'saved' })
    await convs.close(SENDER, id)
    const opened = await convs.open(SENDER, VAULT, id)
    if (!opened.ok) throw new Error(opened.error)
    expect(opened.messages[1].vault).toMatchObject({ kind: 'no-fresh-source', staleFiles: 2, route: 'cloud', excludeMismatch: true })
  })
})

describe('Lernkarten: der Main kennt die Herkunft der Antwort (F04)', () => {
  it('liefert Frage und Antwort aus dem Gespräch und markiert Notizinhalt', async () => {
    const { id } = created()
    const v = await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    const c = await convs.send(SENDER, VAULT, id, REQ({ question: 'Normale Frage' }))
    if (!v.ok || !c.ok) throw new Error('send')
    const noteAnswer = v.messages[1]
    const chatAnswer = c.messages[3]
    expect(convs.answerForCards(SENDER, VAULT, id, noteAnswer.at)).toEqual({ question: 'Wo liegt das Inventar?', answer: `${SECRET} [1].`, noteContent: true, localOnly: false })
    expect(convs.answerForCards(SENDER, VAULT, id, chatAnswer.at)).toEqual({ question: 'Normale Frage', answer: 'Antwort', noteContent: false, localOnly: false })
  })

  it('eine Zusammenfassung eines Zeitraums ist als nur-lokal markiert (agy F35)', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: true, result: { kind: 'answer', answer: 'Der Termin wurde verlegt [1].', sources: [], route: 'local', routeLabel: 'qwen', overviewRead: { read: 1, total: 1 } } })
    const r = await convs.send(SENDER, VAULT, id, REQ({ question: 'Was ist gestern alles vorgefallen?', kind: 'vault' }))
    if (!r.ok) throw new Error('send')
    expect(convs.answerForCards(SENDER, VAULT, id, r.messages[1].at)).toMatchObject({ noteContent: true, localOnly: true })
  })

  it('keine Karten zu Meldungen, Fehlern, fremden Gesprächen oder unbekannten Antworten', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: true, result: { kind: 'not-found', sources: [], route: 'local', routeLabel: 'qwen' } })
    const r = await convs.send(SENDER, VAULT, id, REQ({ kind: 'vault' }))
    if (!r.ok) throw new Error('send')
    expect(convs.answerForCards(SENDER, VAULT, id, r.messages[1].at)).toHaveProperty('error')
    expect(convs.answerForCards(SENDER, VAULT, id, 123)).toHaveProperty('error')
    expect(convs.answerForCards(SENDER, '/vault/b', id, r.messages[1].at)).toHaveProperty('error')
    expect(convs.answerForCards(SENDER + 1, VAULT, id, r.messages[1].at)).toHaveProperty('error')
  })
})

describe('Folgefragen (Stufe 3): Bezug nur aus früheren Notiz-Wechseln', () => {
  it('die zweite Notiz-Frage bekommt die erste FRAGE — keine Antwort, nichts aus dem übrigen Chat', async () => {
    make(true)
    const { id } = created()
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Geheimes aus dem normalen Chat' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Webfrage', kind: 'web', web: { query: 'Webfrage' } }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Wo liegt das Inventar?', kind: 'vault' }))
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Und bei wem?', kind: 'vault' }))
    // Nur die frühere Frage — die Antwort (Notizinhalt) geht nicht mit (Codex F18).
    expect(vaultCalls[1].history).toEqual([{ question: 'Wo liegt das Inventar?' }])
    expect(JSON.stringify(vaultCalls[1].history)).not.toContain('ZX-4471')
    expect(everythingSent(vaultCalls)).not.toContain('Geheimes aus dem normalen Chat')
    expect(everythingSent(vaultCalls)).not.toContain('Webfrage')
    expect(everythingSent(vaultCalls)).not.toContain('Web [1].')
  })

  it('Gestopptes, Fehler und „nichts gefunden“ tragen keinen Bezug', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: true, result: { kind: 'not-found', sources: [], route: 'local', routeLabel: 'qwen' } })
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Ohne Treffer', kind: 'vault' }))
    vaultImpl = async () => ({ success: false, error: 'kaputt' })
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Mit Fehler', kind: 'vault' }))
    vaultImpl = async () => ({ success: true, result: vaultAnswer() })
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Dritte', kind: 'vault' }))
    expect(vaultCalls[2].history).toEqual([])
  })

  it('die umgeschriebene Frage steht am Ergebnis und überlebt das Speichern', async () => {
    const { id } = created()
    vaultImpl = async () => ({ success: true, result: { ...vaultAnswer(), query: 'Bei wem liegt das Inventar?' } })
    await convs.send(SENDER, VAULT, id, REQ({ question: 'Und bei wem?', kind: 'vault' }))
    await convs.close(SENDER, id)
    const opened = await convs.open(SENDER, VAULT, id)
    if (!opened.ok) throw new Error(opened.error)
    expect(opened.messages[0].content).toBe('Und bei wem?')
    expect(opened.messages[1].vault?.query).toBe('Bei wem liegt das Inventar?')
  })
})
