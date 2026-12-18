// Dazwischenreden: Der Nutzer gibt dem Notiz-Agenten WÄHREND des Laufs einen Hinweis mit.
//
// Anlass (18.12.2026): Ein Lauf dauert lokal zehn Minuten und mehr. Wer im Protokoll sah, dass der
// Agent in die falsche Richtung arbeitet, konnte nur abbrechen oder das fertige Ergebnis abwarten —
// und saß danach so lange an der Nacharbeit, als hätte er es selbst gebaut.
//
// Der Hinweis wartet am Lauf und kommt VOR dem nächsten Modellaufruf als Nachricht des Nutzers in
// den Verlauf — unmittelbar vor dem Aufruf, nach Kostengrenze, Verdichten und Platzprüfung, damit
// „angekommen“ nur heißt, was das Modell wirklich sieht (agy F05). Steht schon ein Ergebnis, das
// sich noch ersetzen lässt, sagt die Nachricht das dazu. Lässt sich nichts mehr ersetzen (oder im
// Recherche-Lauf nach dem Ergebnis), wird nichts mehr zugestellt und auch nichts mehr angenommen.
// Was nicht zugestellt wurde, zeigt die Oberfläche nach dem Lauf und legt es ins Antwortfeld.

export const INTERJECTION_MAX_CHARS = 4000
export const INTERJECTION_MAX_PENDING = 5
/** Protokollschritt je zugestelltem Hinweis — die Oberfläche hakt daran den ältesten wartenden ab. */
export const INTERJECTION_STEP = 'nutzer'

/** Bereinigt einen Hinweis; leer oder kein Text → null. Zu Langes wird abgewiesen, nie still gekürzt. */
export function normalizeInterjection(text: unknown): { ok: true; text: string } | { ok: false; reason: 'empty' | 'too-long' } {
  if (typeof text !== 'string') return { ok: false, reason: 'empty' }
  const clean = text.replace(/\r\n?/g, '\n').trim()
  if (!clean) return { ok: false, reason: 'empty' }
  if (clean.length > INTERJECTION_MAX_CHARS) return { ok: false, reason: 'too-long' }
  return { ok: true, text: clean }
}

/** Die Nachricht, die das Modell bekommt. Mehrere wartende Hinweise in der Reihenfolge des Eingangs. */
export function interjectionMessage(texts: string[], opts: { resultExists?: boolean } = {}): string {
  const body = texts.length === 1 ? texts[0] : texts.map((t, i) => `${i + 1}. ${t}`).join('\n')
  return `Der Nutzer schaut dir zu und gibt dir WÄHREND der Arbeit ${texts.length === 1 ? 'diesen Hinweis' : 'diese Hinweise'} mit:\n\n${body}\n\n` +
    'Das ergänzt den Auftrag und hat Vorrang vor deinem bisherigen Plan. Richte die weitere Arbeit danach aus und arbeite weiter — stelle dazu keine Rückfrage.' +
    (opts.resultExists ? ' Es gibt schon ein Ergebnis: Betrifft der Hinweis diese Datei, schreibe sie EINMAL vollständig neu (die neue Fassung ersetzt die vorige). Betrifft er sie nicht, ändere nichts und sage das in der Abschlussantwort.' : '')
}

/** Kurzform für den Protokollschritt. */
export function interjectionStepSummary(text: string): string {
  const flat = text.replace(/\s+/g, ' ')
  return flat.length > 200 ? `${flat.slice(0, 197)}…` : flat
}
