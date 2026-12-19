/**
 * Bremse für die Fehler-Schleife: Derselbe abgelehnte Werkzeugaufruf, wortgleich wiederholt.
 *
 * Real am 19.12.2026: Ein Cloud-Modell rief elfmal hintereinander das Zeichenwerkzeug nur mit
 * Dateiname, diagram, layout und style auf. Jede Ablehnung war richtig, das Modell schickte
 * denselben Aufruf wieder — bis alle Runden verbraucht waren. Allein kommt ein Modell aus
 * dieser Lage nicht heraus; der Lauf endet deshalb nach dem dritten Mal mit dem Grund.
 *
 * Gezählt werden nur gescheiterte Aufrufe in UNMITTELBAR aufeinanderfolgenden Runden mit demselben Werkzeug,
 * denselben Argumenten und demselben Fehlertext — auch unbekannte Werkzeuge, abgestürzte Werkzeuge
 * und verworfene Leseergebnisse. Auch die Lesesperre bei vollem Kontext zählt: Ihre eigene
 * Umschaltung auf „nur noch schreiben“ greift nur, solange noch kein Ergebnis da ist.
 * Eine Runde ohne diesen Aufruf setzt ihn zurück — ein Modell, das nach einer Ablehnung etwas
 * ändert, wird nie gebremst.
 */
export const MAX_SAME_FAILED_CALLS = 3

/** Schlüssel eines Aufrufs; die Reihenfolge der Felder spielt keine Rolle. */
export function sameCallKey(name: string, args: unknown): string {
  const stable = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(stable)
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      return Object.fromEntries(Object.keys(o).sort().map(k => [k, stable(o[k])]))
    }
    return v
  }
  return `${name}\u0000${JSON.stringify(stable(args ?? {}))}`
}

export class RepeatedFailedCalls {
  private readonly seen = new Map<string, { count: number; round: number; error: string }>()
  private worst: { count: number; error: string } = { count: 0, error: '' }

  /**
   * Meldet einen abgeschlossenen Aufruf. `error` ist der Fehlertext eines Fehlschlags (leer = Erfolg);
   * er gehört zum Schlüssel — antwortet ein Dienst erst mit „zu viele Anfragen“ und dann mit etwas
   * anderem, ist das keine wortgleiche Wiederholung. `round` ist die Runde des Modells: Derselbe
   * Fehlaufruf mehrfach in EINER Antwort zählt einmal, denn das Modell hat die Ablehnung noch nicht
   * gesehen. Gezählt wird je Aufruf über aufeinanderfolgende Runden — andere Aufrufe daneben ändern
   * nichts, eine Runde OHNE diesen Aufruf setzt ihn zurück. Gibt den Stand dieses Aufrufs zurück.
   */
  record(name: string, args: unknown, error: string, round: number): number {
    for (const [k, v] of this.seen) if (v.round < round - 1) this.seen.delete(k)
    if (!error) return 0
    const key = `${sameCallKey(name, args)}\u0000${error}`
    const prev = this.seen.get(key)
    if (prev?.round === round) return prev.count
    const count = prev ? prev.count + 1 : 1
    this.seen.set(key, { count, round, error })
    if (count >= this.worst.count) this.worst = { count, error }
    return count
  }

  /** Wahr, sobald ein Aufruf die Grenze erreicht hat. Erst NACH allen Aufrufen einer Runde prüfen. */
  get stuck(): boolean { return this.worst.count >= MAX_SAME_FAILED_CALLS }

  /** Der Fehlertext des hängenden Aufrufs. */
  get error(): string { return this.worst.error }
}

/** Abschlusssatz, wenn die Bremse greift. Schon Geschriebenes bleibt erhalten und wird genannt. */
export function stuckMessage(error: string, hasResults: boolean): string {
  return `Das Modell hat denselben abgelehnten Aufruf ${MAX_SAME_FAILED_CALLS}-mal wortgleich wiederholt (${error}). Der Lauf wurde beendet, statt alle Runden zu verbrauchen. ` +
    (hasResults
      ? 'Was bis dahin geschrieben wurde, steht unten und bleibt erhalten; für den Rest starte einen neuen Auftrag oder wähle ein anderes Modell.'
      : 'Starte den Auftrag erneut oder wähle ein anderes Modell.')
}
