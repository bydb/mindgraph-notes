import { describe, expect, it } from 'vitest'
import {
  chooseCloudOutputCap, CLOUD_OUTPUT_CAP_MAX, budgetOutputReserve, outputCapForCall, isCloudOutputCut, reasoningBudgetForCall,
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
  // llama.cpp mit vom Nutzer angehobenem Fenster (13.12.2026): vorher blieb der Lauf bei 32 768,
  // obwohl der Server ausdrücklich mit 65 536 gestartet war.
  it('Serverfenster zählt nach oben nur bis zur Einstellung des Nutzers', () => {
    expect(resolveContextWindow('lmstudio', undefined, null, 65_536)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'server' })
    expect(resolveContextWindow('lmstudio', undefined, null, 65_536, 65_536)).toEqual({ tokens: 65_536, source: 'server' })
    expect(resolveContextWindow('lmstudio', undefined, null, 65_536, 49_152)).toEqual({ tokens: 49_152, source: 'server' })
    // Eingestellt ist mehr, als der Server hat: es gilt der Server.
    expect(resolveContextWindow('lmstudio', undefined, null, 32_768, 65_536)).toEqual({ tokens: 32_768, source: 'server' })
    // Nach unten gilt der Server immer; eine unbrauchbare Einstellung ändert nichts.
    expect(resolveContextWindow('lmstudio', undefined, null, 8_192, 65_536)).toEqual({ tokens: 8_192, source: 'server' })
    expect(resolveContextWindow('lmstudio', undefined, null, 65_536, Number.NaN).tokens).toBe(ASSUMED_CONTEXT_WINDOW)
    expect(resolveContextWindow('lmstudio', undefined, null, 65_536, 1_000).tokens).toBe(ASSUMED_CONTEXT_WINDOW)
    // Ohne gemeldetes Fenster (LM Studio, PolyStrata) hilft die Einstellung nicht.
    expect(resolveContextWindow('lmstudio', undefined, null, null, 65_536)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' })
  })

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
// Fenster hier wie im echten Lauf über resolveContextWindow (agy F02: ein Test mit 400 000 Token
// Katalogfenster prüfte einen Wert, den es nie gibt).
describe('chooseCloudOutputCap (Ausgabegrenze je Cloud-Antwort)', () => {
  const big = resolveContextWindow('openrouter', undefined, 1_048_576)
  const mid = resolveContextWindow('openrouter', undefined, 80_000)

  it('hebt bei großem Fenster auf die Obergrenze an, nie auf den rohen Katalogwert', () => {
    expect(big).toEqual({ tokens: 128_000, source: 'catalog' })
    expect(chooseCloudOutputCap(943_718, big)).toBe(CLOUD_OUTPUT_CAP_MAX)
    expect(CLOUD_OUTPUT_CAP_MAX).toBe(32_000)
  })

  it('bleibt beim Katalogwert des Modells — auch wenn er unter der bisherigen Grenze liegt', () => {
    expect(chooseCloudOutputCap(16_384, big)).toBe(16_384)
    expect(chooseCloudOutputCap(4_096, big)).toBe(4_096)
  })

  it('reserviert höchstens ein Viertel des Fensters', () => {
    expect(mid).toEqual({ tokens: 60_000, source: 'catalog' })
    expect(chooseCloudOutputCap(128_000, mid)).toBe(15_000)
  })

  it('bleibt ohne Katalogwert oder ohne Katalogfenster bei der bisherigen Grenze', () => {
    expect(chooseCloudOutputCap(null, big)).toBe(8_192)
    expect(chooseCloudOutputCap(undefined, big)).toBe(8_192)
    expect(chooseCloudOutputCap(943_718, { tokens: 32_768, source: 'assumed' })).toBe(8_192)
    expect(chooseCloudOutputCap(943_718, { tokens: 65_536, source: 'num_ctx' })).toBe(8_192)
  })

  // agy F12: Modelle mit kleinem Katalogfenster bekommen nie ein Katalogfenster.
  it('hält die kleinere Ausgabegrenze auch bei angenommenem Fenster ein, hebt dort aber nie an', () => {
    const small = resolveContextWindow('openrouter', undefined, 16_384)
    expect(small.source).toBe('assumed')
    expect(chooseCloudOutputCap(4_096, small)).toBe(4_096)
    expect(chooseCloudOutputCap(16_384, small)).toBe(8_192)
  })

  it('behandelt unplausibel kleine oder kaputte Katalogwerte wie eine fehlende Angabe', () => {
    for (const bad of [1, 16, 0.5, 255, 0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(chooseCloudOutputCap(bad, big)).toBe(8_192)
    }
    expect(chooseCloudOutputCap(256, big)).toBe(256)
  })
})

// agy F10: Mit kleiner Reserve und großem max_tokens forderte die App „Lesestoff + Antwort“ über
// dem Fenster an.
describe('outputCapForCall (Antwortlänge je Aufruf)', () => {
  const budgetAt = (used: number) => {
    const budget = createContextBudget(128_000, budgetOutputReserve(32_000))
    recordServerPromptTokens(budget, used)
    return budget
  }

  it('lässt die volle Grenze, solange sie ins Fenster passt', () => {
    expect(outputCapForCall(budgetAt(50_000), 32_000)).toBe(32_000)
    expect(outputCapForCall(budgetAt(96_000), 32_000)).toBe(32_000)
  })

  it('kürzt auf den freien Platz — Lesestoff plus Antwort bleiben im Fenster', () => {
    for (const used of [100_000, 110_000, 119_000]) {
      const cap = outputCapForCall(budgetAt(used), 32_000)
      expect(cap).toBe(128_000 - used)
      expect(used + cap).toBeLessThanOrEqual(128_000)
    }
  })

  it('fällt nie unter die Reserve (Stand vor dem 07.12.) und nie über die Grenze des Laufs', () => {
    expect(outputCapForCall(budgetAt(125_000), 32_000)).toBe(8_192)
    expect(outputCapForCall(budgetAt(125_000), 4_096)).toBe(4_096)
    expect(outputCapForCall(budgetAt(10_000), 4_096)).toBe(4_096)
  })
})

// agy F04: Mit dem vollen max_tokens als Reserve verdichtete der Agent ab 64 000 statt 87 808 Token.
describe('budgetOutputReserve (Leseplatz hängt nicht an der Ausgabegrenze)', () => {
  it('reserviert nie mehr als die bisherigen 8 192 Token', () => {
    expect(budgetOutputReserve(32_000)).toBe(8_192)
    expect(budgetOutputReserve(8_192)).toBe(8_192)
    expect(budgetOutputReserve(undefined)).toBe(8_192)
    expect(budgetOutputReserve(4_096)).toBe(4_096)
  })

  it('lässt Verdichtungs- und Lesesperr-Schwelle eines 128k-Fensters, wo sie vor der Änderung lagen', () => {
    const budget = createContextBudget(128_000, budgetOutputReserve(32_000))
    recordServerPromptTokens(budget, 87_000)
    expect(remainingForInput(budget)).toBeGreaterThanOrEqual(Math.floor(128_000 * 0.25))
    recordServerPromptTokens(budget, 119_000)
    expect(isReadLocked(budget)).toBe(false)
  })
})

// 08.12.2026, deepseek-v4.1-flash: abgeschnittener write_html-Aufruf kam als normales Ende an.
describe('isCloudOutputCut (Abbruch auch ohne Meldung des Anbieters erkennen)', () => {
  it('erkennt den gemeldeten Abbruch', () => {
    expect(isCloudOutputCut('length', 100, 8_192)).toBe(true)
    expect(isCloudOutputCut('length', undefined, undefined)).toBe(true)
  })

  it('wertet eine Antwort, die die angeforderte Grenze ausschöpft, als abgeschnitten', () => {
    expect(isCloudOutputCut('tool_calls', 8_192, 8_192)).toBe(true)
    expect(isCloudOutputCut('stop', 32_001, 32_000)).toBe(true)
  })

  it('lässt normale Antworten und Aufrufe ohne Grenze oder ohne Token-Angabe in Ruhe', () => {
    expect(isCloudOutputCut('tool_calls', 8_191, 8_192)).toBe(false)
    expect(isCloudOutputCut('stop', 50_000, undefined)).toBe(false)
    expect(isCloudOutputCut('stop', undefined, 8_192)).toBe(false)
    expect(isCloudOutputCut(undefined, '8192', 8_192)).toBe(false)
  })
})

// F08: ohne Budget verbrauchten die Denkschritte bis zu 31 984 von 32 000 Token.
describe('reasoningBudgetForCall (Denkbudget je Antwort)', () => {
  it('ist ein Viertel der Antwortgrenze und bleibt damit immer darunter', () => {
    expect(reasoningBudgetForCall(32_000)).toBe(8_000)
    expect(reasoningBudgetForCall(8_192)).toBe(2_048)
    expect(reasoningBudgetForCall(9_367)).toBe(2_341)
  })

  it('schickt nichts, wenn das Budget unter dem Mindestwert läge oder keine Grenze gilt', () => {
    expect(reasoningBudgetForCall(4_096)).toBe(1_024)
    expect(reasoningBudgetForCall(4_095)).toBeUndefined()
    expect(reasoningBudgetForCall(undefined)).toBeUndefined()
  })
})
