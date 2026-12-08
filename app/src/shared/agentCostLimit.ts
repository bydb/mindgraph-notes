// Kostengrenze je Cloud-Lauf des Notiz-Agenten (Prüfbefund F08, docs/codex-collab/agent-ausgabegrenze.md).
//
// Seit der höheren Ausgabegrenze (bis 32 000 Token je Antwort, bis zu 30 Runden) kann ein
// entgleister Lauf mit einem teuren Modell mehrere Dollar kosten, ohne dass jemand eingreift.
// Die Grenze HÄLT den Lauf an, sie verbietet nichts: Der Verlauf bleibt erhalten, mit „Antworten
// und weitermachen“ geht es weiter, und die Grenze gilt für die Fortsetzung neu. Der Nutzer
// stellt den Betrag ein oder schaltet die Grenze ab (Einstellungen → KI).
//
// Geprüft wird VOR jedem Modellaufruf am bisher Verbrauchten — ein einzelner teurer Aufruf kann
// die Grenze deshalb überschreiten. Aufrufe ohne Kostenangabe (Anbieter meldet nichts und der
// Katalog nennt keinen Preis) zählen nicht mit: die Grenze greift dann später oder gar nicht.

import type { RunCost } from './llmCost'

/** Voreinstellung (Nutzerentscheidung 08.12.2026): lässt alle bis dahin gemessenen Läufe durch (0,02–1,14 USD). */
export const AGENT_COST_LIMIT_DEFAULT_USD = 2
/** Auswahl in den Einstellungen; 0 = aus. */
export const AGENT_COST_LIMIT_STEPS_USD = [0, 0.5, 1, 2, 5, 10] as const
const AGENT_COST_LIMIT_MAX_USD = 100

/**
 * Gespeicherter Wert → wirksame Grenze in USD (0 = aus). Fehlt der Wert oder ist er unbrauchbar,
 * gilt die Voreinstellung; nur eine ausdrückliche 0 schaltet ab.
 */
export function normalizeAgentCostLimit(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return AGENT_COST_LIMIT_DEFAULT_USD
  return Math.min(value, AGENT_COST_LIMIT_MAX_USD)
}

/** Bisher bekannte Kosten eines Laufs: vom Anbieter gemeldet plus aus Token und Preis gerechnet. */
export function knownRunCostUsd(cost: RunCost | undefined): number {
  return cost ? cost.reportedUsd + cost.computedUsd : 0
}

export function costLimitReached(cost: RunCost | undefined, limitUsd: number | undefined): boolean {
  return !!limitUsd && limitUsd > 0 && knownRunCostUsd(cost) >= limitUsd
}

const usd = (n: number): string => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Abschlusstext, wenn der Lauf an der Kostengrenze angehalten hat. `results` = Namen der
 * geschriebenen Dateien. `continuable: false` für Läufe, die sich nicht fortsetzen lassen
 * (Webrecherche) — dort darf der Text kein „Weitermachen“ versprechen (agy F22).
 */
export function costLimitMessage(spentUsd: number, limitUsd: number, results: string[], opts: { continuable?: boolean } = {}): string {
  const written = results.length > 0
    ? `Geschrieben ist bisher: ${results.map(r => `„${r}“`).join(', ')}.`
    : 'Geschrieben ist bisher nichts.'
  const head = `Er hat bisher ${usd(spentUsd)} USD gekostet und damit die Kostengrenze von ${usd(limitUsd)} USD je Lauf erreicht. ${written} `
  if (opts.continuable === false) {
    return (
      `Der Lauf endet hier: ${head}` +
      'Ein Lauf mit Webrecherche lässt sich nicht fortsetzen. Reicht das Ergebnis nicht, starte den Auftrag neu — ' +
      'enger gefasst oder mit höherer Grenze (Einstellungen → KI).'
    )
  }
  // Das Antwortfeld ist gesperrt, solange ein Ergebnis offen ist — das muss im Text stehen.
  const how = results.length > 0
    ? 'Übernimm oder verwirf zuerst das Geschriebene; danach setzt du den Lauf mit „Antworten und weitermachen“ (zum Beispiel „mach weiter“) fort'
    : 'Mit „Antworten und weitermachen“ (zum Beispiel „mach weiter“) setzt du ihn fort'
  return `Der Lauf hält an: ${head}${how}; die Grenze gilt dann neu. Den Betrag änderst du unter Einstellungen → KI.`
}
