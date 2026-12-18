import DOMPurify from 'dompurify'
import MarkdownIt from 'markdown-it'
import type { UpdateNotes } from '../../shared/updateFlow'

// Release-Notes im Update-Dialog. Der Text kommt von GitHub, also von außen — deshalb ein
// eigener, ENGER Filter und nicht der allgemeine der Notizen (`sanitizeHtml` lässt Bilder,
// Rahmen, SVG, Eingabefelder und `style` zu: ein Bild im Release-Text wäre ein ungefragter
// Abruf bei einem fremden Server, schon beim Öffnen des Dialogs).
//
// Erlaubt sind nur Überschriften, Absätze, Listen, fett/kursiv und Code, ohne ein einziges
// Attribut. Links bleiben als Text stehen; nach draußen führt allein der feste Knopf
// „Auf GitHub ansehen“ mit der Adresse, die der Main gebaut hat.

const ALLOWED_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'code', 'pre', 'br', 'blockquote']

const md = new MarkdownIt({ html: false, breaks: true, linkify: false })

export function releaseNotesHtml(notes: UpdateNotes | null): string {
  if (!notes || !notes.text.trim()) return ''
  const raw = notes.format === 'markdown' ? md.render(notes.text) : notes.text
  return DOMPurify.sanitize(raw, { ALLOWED_TAGS, ALLOWED_ATTR: [], ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false })
}
