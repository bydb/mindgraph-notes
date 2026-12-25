import { describe, it, expect } from 'vitest'
import { chatSearchWords, searchChat } from './petrolChatSearch'

const chat = (title: string, ...contents: string[]) => ({ title, messages: contents.map(content => ({ content })) })

describe('searchChat', () => {
  it('findet ein Wort aus der Antwort und zeigt die Stelle', () => {
    const r = searchChat(chat('Frage zum Beamer', 'Warum flackert er?', 'Oft liegt es am **HDMI-Kabel**.\nTausche es aus.'), 'hdmi')
    expect(r?.snippet).toBe('Oft liegt es am HDMI-Kabel . Tausche es aus.')
  })
  it('verlangt alle Wörter, auch über Nachrichten und Titel verteilt', () => {
    const c = chat('Beamer', 'Warum flackert er?', 'Das Kabel ist lose.')
    expect(searchChat(c, 'flackert kabel')).not.toBeNull()
    expect(searchChat(c, 'beamer kabel')).not.toBeNull()
    expect(searchChat(c, 'kabel drucker')).toBeNull()
  })
  it('bevorzugt die Stelle, an der die Eingabe am Stück steht', () => {
    expect(searchChat(chat('x', 'neue Lampe, altes Kabel', 'Kauf ein neue Kabel'), 'neue kabel')?.snippet).toContain('Kauf ein neue Kabel')
  })
  it('Groß/klein, Umlaute und zerlegte Zeichen sind gleich', () => {
    expect(searchChat(chat('x', 'U\u0308bung am Montag'), 'übung')?.snippet).toBe('Übung am Montag')
  })
  it('kürzt lange Texte rund um den Treffer', () => {
    const s = searchChat(chat('x', `${'wort '.repeat(80)}Zielwort ${'ende '.repeat(80)}`), 'zielwort')!.snippet
    expect(s.startsWith('… wort')).toBe(true)
    expect(s.endsWith(' …')).toBe(true)
    expect(s.length).toBeLessThan(150)
  })
  it('Treffer nur im Titel: leere Vorschau; Fehlermeldungen und zu kurze Eingaben zählen nicht', () => {
    expect(searchChat(chat('Beamer', 'Hallo'), 'beamer')).toEqual({ snippet: '' })
    expect(searchChat({ title: 'x', messages: [{ content: 'Ollama antwortet nicht', error: true }] }, 'ollama')).toBeNull()
    expect(chatSearchWords(' a ')).toEqual([])
    expect(searchChat(chat('a', 'a'), 'a')).toBeNull()
  })
  it('Sonderzeichen sind gewöhnlicher Text', () => {
    expect(searchChat(chat('x', 'Preis (netto) 5.00'), '(netto) 5.00')).not.toBeNull()
    expect(searchChat(chat('x', 'abc'), '.*')).toBeNull()
  })
})
