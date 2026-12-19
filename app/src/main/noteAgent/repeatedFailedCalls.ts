/**
 * Bremse für die Fehler-Schleife: Derselbe abgelehnte Werkzeugaufruf, wortgleich wiederholt.
 *
 * Real am 19.12.2026: Ein Cloud-Modell rief elfmal hintereinander das Zeichenwerkzeug nur mit
 * Dateiname, diagram, layout und style auf. Jede Ablehnung war richtig, das Modell schickte
 * denselben Aufruf wieder — bis alle Runden verbraucht waren. Allein kommt ein Modell aus
 * dieser Lage nicht heraus; der Lauf endet deshalb nach dem dritten Mal mit dem Grund.
 *
 * Gezählt werden nur UNMITTELBAR aufeinanderfolgende, abgelehnte Aufrufe mit demselben Werkzeug
 * und denselben Argumenten. Ein Erfolg oder ein anderer Aufruf dazwischen setzt zurück — ein
 * Modell, das nach einer Ablehnung etwas ändert, wird nie gebremst.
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
  private last = ''
  private count = 0

  /** Meldet einen ausgeführten Aufruf; gibt zurück, wie oft er jetzt wortgleich in Folge scheiterte. */
  record(name: string, args: unknown, ok: boolean): number {
    const key = ok ? '' : sameCallKey(name, args)
    this.count = key && key === this.last ? this.count + 1 : key ? 1 : 0
    this.last = key
    return this.count
  }

  /** Wahr, sobald die Grenze erreicht ist. */
  get stuck(): boolean { return this.count >= MAX_SAME_FAILED_CALLS }
}
