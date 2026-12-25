// Volltextsuche in gespeicherten Petrol-Gesprächen (25.12.2026). Rein und getestet; das Lesen und
// Entschlüsseln liegt in main/petrolChats/storage.ts. Es gibt bewusst keinen Suchindex auf der
// Platte: der wäre eine zweite, unverschlüsselte Fassung der Gespräche.

/** Kürzere Eingaben passen fast überall — bis dahin zählt nur der Titel. */
export const CHAT_SEARCH_MIN_CHARS = 2
export const CHAT_SEARCH_MAX_CHARS = 200
const SNIPPET_BEFORE = 30
const SNIPPET_AFTER = 90

export interface ChatSearchHit {
  id: string
  /** Textstelle rund um den Treffer; leer, wenn nur der Titel passt. */
  snippet: string
}

export type PetrolConvSearchResult =
  | { ok: true; hits: ChatSearchHit[] }
  | { ok: false; error: string }

const fold = (s: string): string => s.normalize('NFC').toLowerCase()

export function chatSearchWords(query: string): string[] {
  const q = fold(query).trim().slice(0, CHAT_SEARCH_MAX_CHARS)
  return q.length < CHAT_SEARCH_MIN_CHARS ? [] : [...new Set(q.split(/\s+/))]
}

/** Markdown-Zeichen und Umbrüche stören in einer einzeiligen Vorschau. */
const plain = (s: string): string => s.normalize('NFC').replace(/[*#`>|]+/g, ' ').replace(/\s+/g, ' ').trim()

function snippetAt(text: string, at: number, length: number): string {
  let from = Math.max(0, at - SNIPPET_BEFORE)
  // Am Wortanfang beginnen, sofern einer vor dem Treffer liegt.
  if (from > 0) {
    const space = text.indexOf(' ', from)
    if (space >= 0 && space < at) from = space + 1
  }
  const to = Math.min(text.length, at + length + SNIPPET_AFTER)
  return `${from > 0 ? '… ' : ''}${text.slice(from, to).trim()}${to < text.length ? ' …' : ''}`
}

/**
 * Passt das Gespräch? Jedes Suchwort muss in Titel, Fragen oder Antworten vorkommen, nicht
 * unbedingt in derselben Nachricht. Fehlermeldungen zählen nicht. null = kein Treffer.
 */
export function searchChat(
  chat: { title: string; messages: ReadonlyArray<{ content: string; error?: boolean }> },
  query: string
): { snippet: string } | null {
  const words = chatSearchWords(query)
  if (words.length === 0) return null
  const texts = chat.messages.filter(m => !m.error).map(m => plain(m.content))
  const folded = texts.map(t => t.toLowerCase())
  const title = fold(chat.title)
  if (!words.every(w => title.includes(w) || folded.some(t => t.includes(w)))) return null
  // Vorschau: am liebsten die ganze Eingabe am Stück, sonst die Nachricht mit den meisten Wörtern.
  const phrase = words.join(' ')
  let best = folded.findIndex(t => t.includes(phrase))
  let needle = phrase
  if (best < 0) {
    let most = 0
    folded.forEach((t, i) => {
      const found = words.filter(w => t.includes(w))
      if (found.length > most) { most = found.length; best = i; needle = found[0] }
    })
  }
  return { snippet: best < 0 ? '' : snippetAt(texts[best], folded[best].indexOf(needle), needle.length) }
}
