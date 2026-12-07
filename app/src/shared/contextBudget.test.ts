import { describe, expect, it } from 'vitest'
import {
  chooseCloudOutputCap, CLOUD_OUTPUT_CAP_MAX,
  addToBudget, createContextBudget, estimateTokens, hasRoomForNextCall, isReadLocked, linesFittingTokens,
  maxToolResultTokens, recordServerPromptTokens, remainingForInput, resolveContextWindow, upgradeContextWindow, usedTokens,
  ASSUMED_CONTEXT_WINDOW, CATALOG_WINDOW_MAX, contextGauge, snapshotBudget
} from './contextBudget'

// Messwerte vom 05.10.2026 (Ollama prompt_eval_count, qwen3.6/qwen3.8/gemma4) — die Schätzung
// muss für jede Inhaltsart MINDESTENS so hoch liegen wie die Messung.
describe('estimateTokens', () => {
  const paths = Array.from({ length: 84 }, (_, i) => `- 2026/${String((i % 12) + 1).padStart(2, '0')}/2026-01-${String((i % 28) + 1).padStart(2, '0')}.md (md, 2 KB, geändert 2026-01-01)`).join('\n')
  const table = Array.from({ length: 300 }, (_, i) => `| ${i} | Grundschule Musterstadt ${i} | 06${String(i).padStart(4, '0')} | 12,${i % 10} | ja |`).join('\n')

  it('schätzt Pfadlisten nicht zu niedrig (gemessen 1,33 Zeichen/Token)', () => {
    expect(estimateTokens(paths)).toBeGreaterThanOrEqual(Math.ceil(paths.length / 1.33))
  })

  it('schätzt Tabellen nicht zu niedrig (gemessen 1,86 Zeichen/Token)', () => {
    expect(estimateTokens(table)).toBeGreaterThanOrEqual(Math.ceil(table.length / 1.86))
  })

  it('schätzt Fließtext nicht zu niedrig (gemessen ~3,4 Zeichen/Token), aber auch nicht wie eine Tabelle', () => {
    const prose = 'Die Robotik-AG gewinnt den zweiten Platz beim Regionalwettbewerb. Der Linienfolger fährt zum ersten Mal die ganze Strecke, und alle sieben Schüler sind dabei. '.repeat(40)
    const est = estimateTokens(prose)
    expect(est).toBeGreaterThanOrEqual(Math.ceil(prose.length / 3.4))
    expect(est).toBeLessThan(prose.length / 2)
  })

  it('leerer Text kostet nichts', () => {
    expect(estimateTokens('')).toBe(0)
  })
})

describe('resolveContextWindow', () => {
  it('Ollama: das selbst gesetzte num_ctx', () => {
    expect(resolveContextWindow('ollama', 65_536)).toEqual({ tokens: 65_536, source: 'num_ctx' })
    expect(resolveContextWindow(undefined, 32_768)).toEqual({ tokens: 32_768, source: 'num_ctx' })
  })

  it('LM Studio und Cloud: vorsichtig angenommen — num_ctx wirkt dort nicht', () => {
    for (const backend of ['lmstudio', 'openrouter', 'llmbase']) {
      expect(resolveContextWindow(backend, 131_072)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' })
    }
  })

  it('OpenRouter mit Katalogwert: 75 % davon, gedeckelt', () => {
    expect(resolveContextWindow('openrouter', undefined, 200_000)).toEqual({ tokens: 128_000, source: 'catalog' })
    expect(resolveContextWindow('openrouter', undefined, 131_072)).toEqual({ tokens: 98_304, source: 'catalog' })
    expect(resolveContextWindow('openrouter', undefined, 1_000_000).tokens).toBe(CATALOG_WINDOW_MAX)
  })

  it('LLMBase mit Katalogwert: wie OpenRouter (Überlauf am Endpunkt als lauter Fehler geprüft)', () => {
    expect(resolveContextWindow('llmbase', undefined, 1_048_576)).toEqual({ tokens: CATALOG_WINDOW_MAX, source: 'catalog' })
    expect(resolveContextWindow('llmbase', undefined, 131_072)).toEqual({ tokens: 98_304, source: 'catalog' })
    expect(resolveContextWindow('llmbase', undefined, null).source).toBe('assumed')
  })

  it('kleiner Katalogwert senkt das Budget nicht unter die Annahme', () => {
    expect(resolveContextWindow('openrouter', undefined, 8_192)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' })
    expect(resolveContextWindow('openrouter', undefined, 40_000)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' })
  })

  it('ohne oder mit unbrauchbarem Katalogwert, und nie für LM Studio/Ollama', () => {
    expect(resolveContextWindow('openrouter', undefined, null).source).toBe('assumed')
    expect(resolveContextWindow('openrouter', undefined, Number.NaN).source).toBe('assumed')
    expect(resolveContextWindow('lmstudio', undefined, 200_000).source).toBe('assumed')
    expect(resolveContextWindow('ollama', 32_768, 200_000)).toEqual({ tokens: 32_768, source: 'num_ctx' })
  })
})

describe('Budget-Verlauf', () => {
  it('ersetzt Schätzungen durch die Server-Meldung und rechnet danach weiter', () => {
    const b = createContextBudget(32_768, 8_192)
    addToBudget(b, 'x'.repeat(2900)) // ~1000 Token geschätzt
    expect(usedTokens(b)).toBe(1000)
    recordServerPromptTokens(b, 1500)
    expect(usedTokens(b)).toBe(1500)
    addToBudget(b, 'x'.repeat(290))
    expect(usedTokens(b)).toBe(1600)
    recordServerPromptTokens(b, undefined) // Backend meldet nichts: Schätzung bleibt
    expect(usedTokens(b)).toBe(1600)
  })

  it('sperrt Lesen, sobald nur noch die Ausgabe-Reserve frei ist', () => {
    const b = createContextBudget(32_768, 8_192)
    recordServerPromptTokens(b, 24_000)
    expect(isReadLocked(b)).toBe(false)
    expect(remainingForInput(b)).toBe(576)
    expect(maxToolResultTokens(b)).toBe(576)
    recordServerPromptTokens(b, 24_576)
    expect(isReadLocked(b)).toBe(true)
    expect(maxToolResultTokens(b)).toBe(0)
  })

  it('deckelt ein einzelnes Werkzeugergebnis auf ein Viertel des Fensters', () => {
    const b = createContextBudget(32_768, 8_192)
    recordServerPromptTokens(b, 2_000)
    expect(maxToolResultTokens(b)).toBe(8_192)
  })

  it('stoppt vor dem Senden, wenn keine Antwort mehr hineinpasst', () => {
    const b = createContextBudget(32_768, 8_192)
    recordServerPromptTokens(b, 30_000)
    expect(hasRoomForNextCall(b)).toBe(true)
    recordServerPromptTokens(b, 31_500)
    expect(hasRoomForNextCall(b)).toBe(false)
  })

  it('Ausgabe-Reserve höchstens das halbe Fenster', () => {
    expect(createContextBudget(4_096, 8_192).outputReserve).toBe(2_048)
  })
})

describe('linesFittingTokens', () => {
  it('übernimmt Zeilen von vorne, solange sie passen', () => {
    const lines = Array.from({ length: 10 }, () => 'x'.repeat(29)) // je 10 Token + 1
    expect(linesFittingTokens(lines, 33)).toBe(3)
    expect(linesFittingTokens(lines, 1_000)).toBe(10)
    expect(linesFittingTokens(lines, 0)).toBe(0)
  })
})

describe('contextGauge (Anzeige)', () => {
  const snap = (used: number) => ({ window: 32_000, used, outputReserve: 8_000, source: 'num_ctx' as const, measured: true })

  it('ok, solange ein Leseergebnis in voller Größe (ein Viertel des Fensters) noch passt', () => {
    const g = contextGauge(snap(16_000))
    expect(g.level).toBe('ok')
    expect(g.usedShare).toBe(0.5)
    expect(g.reserveShare).toBe(0.25)
    expect(g.readable).toBe(8_000)
  })

  it('eng, sobald Leseergebnisse nur noch verkleinert passen', () => {
    expect(contextGauge(snap(16_001)).level).toBe('tight')
  })

  it('voll genau dort, wo der Lauf das Lesen sperrt', () => {
    const budget = createContextBudget(32_000, 8_000)
    recordServerPromptTokens(budget, 24_000)
    expect(isReadLocked(budget)).toBe(true)
    const g = contextGauge(snapshotBudget(budget, 'num_ctx'))
    expect(g.level).toBe('full')
    expect(g.readable).toBe(0)
    recordServerPromptTokens(budget, 23_999)
    expect(isReadLocked(budget)).toBe(false)
    expect(contextGauge(snapshotBudget(budget, 'num_ctx')).level).toBe('tight')
  })

  it('Balken läuft nie über: belegt + Reserve höchstens das ganze Fenster', () => {
    const g = contextGauge(snap(40_000))
    expect(g.usedShare).toBe(1)
    expect(g.reserveShare).toBe(0)
    const h = contextGauge(snap(30_000))
    expect(h.usedShare + h.reserveShare).toBeLessThanOrEqual(1)
  })

  it('snapshotBudget: vor der ersten Server-Meldung als Schätzung gekennzeichnet', () => {
    const budget = createContextBudget(32_000, 8_000)
    addToBudget(budget, 'Ein kurzer Auftrag.')
    expect(snapshotBudget(budget, 'assumed')).toMatchObject({ measured: false, source: 'assumed', window: 32_000 })
    recordServerPromptTokens(budget, 500)
    expect(snapshotBudget(budget, 'assumed')).toMatchObject({ measured: true, used: 500 })
  })
})

describe('upgradeContextWindow (Katalog kommt nach dem Start)', () => {
  it('vergrößert ein angenommenes Fenster auf den Katalogwert, Verbrauch bleibt', () => {
    const budget = createContextBudget(ASSUMED_CONTEXT_WINDOW, 8_192)
    budget.reportedPromptTokens = 23_000
    const before = usedTokens(budget)
    const next = upgradeContextWindow(budget, { tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' }, 'llmbase', 1_048_576, 8_192)
    expect(next).toEqual({ tokens: CATALOG_WINDOW_MAX, source: 'catalog' })
    expect(budget.window).toBe(CATALOG_WINDOW_MAX)
    expect(budget.outputReserve).toBe(8_192)
    expect(usedTokens(budget)).toBe(before)
  })

  it('ändert nichts ohne Katalogwert, bei bekanntem Fenster oder ohne Katalog-Anbieter', () => {
    const budget = createContextBudget(ASSUMED_CONTEXT_WINDOW)
    expect(upgradeContextWindow(budget, { tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' }, 'llmbase', null)).toBeNull()
    expect(upgradeContextWindow(budget, { tokens: 98_304, source: 'catalog' }, 'llmbase', 1_048_576)).toBeNull()
    expect(upgradeContextWindow(budget, { tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' }, 'lmstudio', 1_048_576)).toBeNull()
    // Kleines Modell im Katalog verkleinert nie.
    expect(upgradeContextWindow(budget, { tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' }, 'openrouter', 16_000)).toBeNull()
    expect(budget.window).toBe(ASSUMED_CONTEXT_WINDOW)
  })
})

// 07.12.2026: feste 8 192 Token schnitten einen Lehrgang zweimal ab, das Modell erlaubte 943 718.
describe('chooseCloudOutputCap (Ausgabegrenze je Cloud-Antwort)', () => {
  const catalog = (tokens: number) => ({ tokens, source: 'catalog' as const })

  it('hebt bei großem Fenster auf die Obergrenze an, nie auf den rohen Katalogwert', () => {
    expect(chooseCloudOutputCap(943_718, catalog(400_000))).toBe(CLOUD_OUTPUT_CAP_MAX)
  })

  it('bleibt unter dem Katalogwert des Modells', () => {
    expect(chooseCloudOutputCap(16_384, catalog(400_000))).toBe(16_384)
  })

  it('reserviert höchstens ein Viertel des Fensters', () => {
    expect(chooseCloudOutputCap(128_000, catalog(60_000))).toBe(15_000)
  })

  it('fällt nie unter die bisherige Grenze', () => {
    expect(chooseCloudOutputCap(4_096, catalog(400_000))).toBe(8_192)
  })

  it('bleibt ohne Katalogwert oder ohne Katalogfenster bei der bisherigen Grenze', () => {
    expect(chooseCloudOutputCap(null, catalog(400_000))).toBe(8_192)
    expect(chooseCloudOutputCap(undefined, catalog(400_000))).toBe(8_192)
    expect(chooseCloudOutputCap(943_718, { tokens: 32_768, source: 'assumed' })).toBe(8_192)
    expect(chooseCloudOutputCap(943_718, { tokens: 65_536, source: 'num_ctx' })).toBe(8_192)
  })
})
