import { describe, it, expect } from 'vitest'
import { carriesNoteContent, chatHistoryForModel, inModelHistory, webTopicQuestions } from './chatHistory'
import { isPetrolVaultCloudAllowed, cloudRoutesForFeature, type CloudProviderSettings } from './llmBackend'
import { parseStoredChat, toStoredMessage, restoreMessage, STORED_CHAT_VERSION } from './petrolChatStored'
import type { PetrolChatMessage } from './petrolChat'

// Notizen im Petrol-Chat: die geteilten Regeln (docs/codex-collab/petrol-chat-vault-wissen.md).

describe('zentrale Herkunftsprüfung', () => {
  it('Notizinhalt tragen der Notiz-Wechsel und der Vault-Modus des Notiz-Chats', () => {
    expect(carriesNoteContent({ origin: 'vault' })).toBe(true)
    expect(carriesNoteContent({ origin: 'vault-rag' })).toBe(true)
    expect(carriesNoteContent({ origin: 'web' })).toBe(false)
    expect(carriesNoteContent({})).toBe(false)
  })

  it('in den Modellverlauf gehen nur Nachrichten ohne Herkunft', () => {
    expect(inModelHistory({})).toBe(true)
    for (const origin of ['vault', 'vault-rag', 'web']) expect(inModelHistory({ origin })).toBe(false)
  })

  it('chatHistoryForModel lässt Notiz-Wechsel aus', () => {
    const h = chatHistoryForModel([
      { role: 'user', content: 'A' },
      { role: 'user', content: 'Notiz-Frage', origin: 'vault' },
      { role: 'assistant', content: 'Notiz-Antwort', origin: 'vault' },
      { role: 'assistant', content: 'B' }
    ])
    expect(h).toEqual([{ role: 'user', content: 'A' }, { role: 'assistant', content: 'B' }])
  })

  it('Themenfragen kommen nur aus Webwechseln, nie aus Notiz-Wechseln', () => {
    const topics = webTopicQuestions([
      { role: 'user', content: 'Notiz-Frage', origin: 'vault' },
      { role: 'assistant', content: 'Notiz-Antwort [1].', origin: 'vault', web: { kind: 'answer', report: { usedSources: [1] } } }
    ])
    expect(topics).toEqual([])
  })
})

describe('Cloud-Freigabe petrol-vault (Codex F09)', () => {
  const provider = (features: CloudProviderSettings['cloudFeatures'], model = 'anbieter/modell'): CloudProviderSettings => ({
    enabled: true, hasApiKey: true, model, cloudModules: [], cloudFeatures: features
  })
  const cloud = { model: 'anbieter/modell', provider: 'openrouter' }

  it('die Chat-Freigabe allein genügt nicht', () => {
    expect(isPetrolVaultCloudAllowed(cloud, { openrouter: provider(['notes-chat']) })).toBe(false)
    expect(cloudRoutesForFeature('notes-chat', { openrouter: provider(['notes-chat']) })).toHaveLength(1)
  })

  it('gilt nur für den freigegebenen Anbieter und genau dessen Modell', () => {
    const providers = { openrouter: provider(['notes-chat', 'petrol-vault']), llmbase: provider(['notes-chat']) }
    expect(isPetrolVaultCloudAllowed(cloud, providers)).toBe(true)
    expect(isPetrolVaultCloudAllowed({ ...cloud, model: 'anderes/modell' }, providers)).toBe(false)
    expect(isPetrolVaultCloudAllowed({ ...cloud, provider: 'llmbase' }, providers)).toBe(false)
  })

  it('ohne Schlüssel, ausgeschaltet oder ohne Angaben: nein', () => {
    expect(isPetrolVaultCloudAllowed(cloud, { openrouter: { ...provider(['petrol-vault']), hasApiKey: false } })).toBe(false)
    expect(isPetrolVaultCloudAllowed(cloud, { openrouter: { ...provider(['petrol-vault']), enabled: false } })).toBe(false)
    expect(isPetrolVaultCloudAllowed(null, { openrouter: provider(['petrol-vault']) })).toBe(false)
    expect(isPetrolVaultCloudAllowed(cloud, undefined)).toBe(false)
  })
})

describe('Speicherformat (Codex F07)', () => {
  const answer: PetrolChatMessage = {
    role: 'assistant', content: 'Antwort [1].', model: 'qwen', origin: 'vault', at: 2,
    vault: {
      kind: 'answer', answer: 'Antwort [1].', route: 'local', routeLabel: 'qwen',
      sources: [{ n: 1, fileRel: 'A/B.md', heading: 'H', sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64), sourceStart: 0, sourceEnd: 9, startLine: 1, score: 0.6, excerpt: 'GEHEIMER AUSZUG' }]
    }
  }

  it('die Herkunft wird gespeichert, der Auszug nicht', () => {
    const stored = toStoredMessage(answer)
    expect(stored.origin).toBe('vault')
    expect(JSON.stringify(stored)).not.toContain('GEHEIMER AUSZUG')
    expect(stored.vault?.sources[0]).toEqual({ n: 1, fileRel: 'A/B.md', heading: 'H', sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64), sourceStart: 0, sourceEnd: 9, startLine: 1, score: 0.6 })
  })

  it('ein Gespräch mit Notiz-Wechsel lädt wieder, mit Herkunft und leerem Auszug', () => {
    const chat = {
      version: STORED_CHAT_VERSION, id: 'a'.repeat(32), title: 'T', createdAt: 1, updatedAt: 2,
      messages: [toStoredMessage({ role: 'user', content: 'Frage', origin: 'vault', at: 1 }), toStoredMessage(answer)]
    }
    const parsed = parseStoredChat(JSON.parse(JSON.stringify(chat)))
    expect(parsed).not.toBeNull()
    const back = restoreMessage(parsed!.messages[1], () => null)
    expect(back.origin).toBe('vault')
    expect(back.vault?.sources[0].excerpt).toBe('')
  })

  it('ein unbekanntes Feld im Notiz-Ergebnis macht das Gespräch nicht lesbar (strenges Laden)', () => {
    const stored = toStoredMessage(answer) as unknown as Record<string, unknown>
    const chat = {
      version: STORED_CHAT_VERSION, id: 'a'.repeat(32), title: 'T', createdAt: 1, updatedAt: 2,
      messages: [{ role: 'user', content: 'Frage', origin: 'vault', at: 1 }, { ...stored, vault: { ...(stored.vault as object), excerptDump: 'x' } }]
    }
    expect(parseStoredChat(chat)).toBeNull()
  })
})

describe('Speicherformat — Zeitbezug (notizen-chat-zeitbezug.md)', () => {
  const scoped: PetrolChatMessage = {
    role: 'assistant', content: 'Antwort [1].', model: 'qwen', origin: 'vault', at: 2,
    vault: {
      kind: 'answer', answer: 'Antwort [1].', route: 'local', routeLabel: 'qwen',
      timeScope: { from: 1000, to: 2000, label: '30.11.–05.12.2026', dayLog: 'ok', loggedSince: 1500, gaps: true },
      changeNote: true, policyOutdated: true,
      sources: [{ n: 1, fileRel: 'A/B.md', heading: 'H', sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64), sourceStart: 0, sourceEnd: 9, startLine: 1, score: 0.6, excerpt: 'AUSZUG', scopeReason: 'edited', scopeAt: 1700 }]
    }
  }
  const chatWith = (m: PetrolChatMessage) => ({
    version: STORED_CHAT_VERSION, id: 'a'.repeat(32), title: 'T', createdAt: 1, updatedAt: 2,
    messages: [toStoredMessage({ role: 'user', content: 'Frage', origin: 'vault', at: 1 }), toStoredMessage(m)]
  })

  it('Zeitraum, Grund je Quelle und Hinweise überleben Speichern und Laden', () => {
    const parsed = parseStoredChat(JSON.parse(JSON.stringify(chatWith(scoped))))
    expect(parsed).not.toBeNull()
    const back = restoreMessage(parsed!.messages[1], () => null)
    expect(back.vault).toMatchObject({ timeScope: scoped.vault!.timeScope, changeNote: true, policyOutdated: true })
    expect(back.vault!.sources[0]).toMatchObject({ scopeReason: 'edited', scopeAt: 1700, excerpt: '' })
  })

  it('„nichts gefunden“ mit Zeitraum und Grund', () => {
    const m: PetrolChatMessage = { role: 'assistant', content: '', origin: 'vault', at: 2, vault: { kind: 'not-found', sources: [], route: 'local', routeLabel: 'qwen', reason: 'needs-topic', timeScope: { from: 1, to: 2, label: 'x', dayLog: 'missing' } } }
    const parsed = parseStoredChat(JSON.parse(JSON.stringify(chatWith(m))))
    expect(restoreMessage(parsed!.messages[1], () => null).vault).toMatchObject({ kind: 'not-found', reason: 'needs-topic', timeScope: { dayLog: 'missing' } })
  })

  it('ein unbekannter Protokollzustand macht das Gespräch nicht lesbar', () => {
    const chat = chatWith(scoped)
    const broken = JSON.parse(JSON.stringify(chat))
    broken.messages[1].vault.timeScope.dayLog = 'vielleicht'
    expect(parseStoredChat(broken)).toBeNull()
  })
})
