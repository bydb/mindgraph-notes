// Quellenabschnitt eines Artikels anhand der echten Blockstruktur finden (30.12.2026). Vorher schnitt ein
// Ausdruck ab „## Quellen“ alles weg: auch „## Quellen und Methoden“, alle Folgekapitel und den Rest nach
// einem Codebeispiel mit dieser Zeile. Der Markdown-Parser weiß, was Überschrift und was Code ist.

import MarkdownIt from 'markdown-it'

const parser = new MarkdownIt({ html: true })

const SOURCES_TITLE = /^quellen(?:angaben?|verzeichnis|nachweise?|liste)?(?:\s*(?:und|&|\/)\s*(?:links?|belege|literatur|nachweise|verweise))?\s*:?$/i
// Freiere Titel („Quellen (Auswahl)“, „Quellen und weiterführende Links“) zählen nur, wenn darunter nichts als
// eine Linkliste steht — „Quellen und Methoden“ mit Fließtext ist Inhalt.
const LOOSE_SOURCES_TITLE = /^quellen(?![\p{L}\p{N}-])/iu

/** Vom Modell geschriebene Quellenlisten (H2) entfernen, jeweils bis zum nächsten Kapitel. Alles andere bleibt. */
export function stripSourcesSections(markdown: string): string {
  const tokens = parser.parse(markdown, {})
  const chapters: Array<{ line: number; sources: boolean }> = []
  tokens.forEach((t, i) => {
    if (t.type !== 'heading_open' || t.level !== 0 || !t.map || (t.tag !== 'h1' && t.tag !== 'h2')) return
    const title = (tokens[i + 1]?.content ?? '').replace(/[*_]/g, '').trim()
    const next = tokens.findIndex((n, j) => j > i + 2 && n.type === 'heading_open' && n.level === 0 && (n.tag === 'h1' || n.tag === 'h2'))
    const body = tokens.slice(i + 3, next < 0 ? undefined : next)
    const linkList = body.some(b => /https?:\/\//i.test(b.content))
      && body.every(b => b.level > 0 || /^(?:bullet|ordered)_list_(?:open|close)$/.test(b.type))
    chapters.push({ line: t.map[0], sources: t.tag === 'h2' && (SOURCES_TITLE.test(title) || (LOOSE_SOURCES_TITLE.test(title) && linkList)) })
  })
  if (!chapters.some(c => c.sources)) return markdown
  const lines = markdown.split('\n')
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (chapters[i].sources) lines.splice(chapters[i].line, (chapters[i + 1]?.line ?? lines.length) - chapters[i].line)
  }
  return lines.join('\n')
}

/**
 * Offenen Codeblock schließen, bevor die App etwas anhängt — sonst erschiene der Quellenblock als Code.
 * Probe statt Zählen: Verschluckt ein Codeblock eine angehängte Überschrift, ist er offen. Blöcke in
 * Listen und Zitaten enden mit diesen von selbst.
 */
export function closeOpenCodeFence(markdown: string): string {
  const last = parser.parse(`${markdown}\n\n## Probe\n`, {}).at(-1)
  return last?.type === 'fence' ? `${markdown.trimEnd()}\n${last.markup}` : markdown
}
