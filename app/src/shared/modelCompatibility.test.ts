// Regressionstests für die Modell-Kompatibilitäts-Logik. Pur, kein I/O.
// Schwerpunkt sind die zwei Sicherheitsgrenzen:
//   - isHardLocked: sperrt ein Modul NUR bei damageRelevant + red. Ein neu
//     gepulltes (untested) Modell darf NIE still gesperrt werden.
//   - isCloudModel: Privacy-Hard-Lock im Workflow-Runner (keine personenbez.
//     Daten in die Cloud) — hängt am Tag-Suffix, nicht am Endpunkt.
// getModelVendor ist bereits in modelVendor.test.ts abgedeckt → hier ausgespart.
import { describe, it, expect, vi } from 'vitest'
import {
  getModelVerdict,
  greenModelsForModule,
  isHardLocked,
  shellLockReason,
  isCloudModel,
  isMlxModel,
  getModelRamGb,
  checkModelRamFit,
  checkModelMixRamFit,
  checkSplitRuntimeRamFit,
  canonicalModelKey,
  supportsNativeToolCalls,
  MODULES,
  MODEL_COMPATIBILITY,
  transferNote,
  verdictDisplayReasons
} from './modelCompatibility'

describe('getModelVerdict', () => {
  it('liefert den exakten Matrix-Eintrag', () => {
    expect(getModelVerdict('llama3.1:8b', 'dashboard-snapshot').verdict).toBe('red')
    expect(getModelVerdict('ministral-3:8b', 'brain').verdict).toBe('green')
  })

  it('unbekanntes Modell → untested (nicht null/Fehler)', () => {
    const v = getModelVerdict('irgendwas-neu:1b', 'brain')
    expect(v.verdict).toBe('untested')
    expect(v.reasons).toEqual([])
  })

  it('Modul ohne Einträge (smart-connections) → jedes Modell untested', () => {
    expect(getModelVerdict('ministral-3:8b', 'smart-connections').verdict).toBe('untested')
  })
})

describe('Modellnamen-Kanonisierung (LM Studio ↔ Ollama)', () => {
  it('kanonisiert Ollama-Tags und LM-Studio-IDs auf denselben Schlüssel', () => {
    expect(canonicalModelKey('qwen/qwen3.5-4b')).toBe(canonicalModelKey('qwen3.5:4b'))
    expect(canonicalModelKey('Qwen3.5-4B-Instruct-GGUF')).toBe(canonicalModelKey('qwen3.5:4b'))
    expect(canonicalModelKey('lmstudio-community/Meta-Llama-3.1-8B-Instruct-GGUF')).toBe(canonicalModelKey('llama3.1:8b'))
    expect(canonicalModelKey('mistralai/Ministral-3-8B-Instruct-2410-GGUF')).toBe(canonicalModelKey('ministral-3:8b'))
    expect(canonicalModelKey('mlx-community/Qwen3.6-27B-Instruct-4bit')).toBe(canonicalModelKey('qwen3.6:27b-mlx'))
  })

  it('Generationsnummern VOR der Größe bleiben Identität (gemma-4 ≠ gemma-2)', () => {
    expect(canonicalModelKey('google/gemma-4-12b-it')).not.toBe(canonicalModelKey('google/gemma-2-12b-it'))
    expect(canonicalModelKey('mlx-community/gemma-4-12b-it-qat-4bit')).toBe(canonicalModelKey('gemma4:12b-mlx'))
  })

  it('LM-Studio-ID liefert dasselbe Verdict wie der Ollama-Tag', () => {
    expect(getModelVerdict('qwen/qwen3.5-4b', 'task-extraction').verdict).toBe('green')
    expect(getModelVerdict('Qwen3.5-4B-Instruct-GGUF', 'mail-summary').verdict).toBe('green')
    expect(getModelVerdict('lmstudio-community/Meta-Llama-3.1-8B-Instruct-GGUF', 'dashboard-snapshot').verdict).toBe('red')
  })

  it('SICHERHEIT: Hard-Lock greift auch für LM-Studio-IDs (llama3.1 im Dashboard)', () => {
    expect(isHardLocked('lmstudio-community/Meta-Llama-3.1-8B-Instruct-GGUF', 'dashboard-snapshot')).toBe(true)
    // MLX-Variante erbt den Lock über den mlx-Strip-Fallback (gleiche Gewichte).
    expect(isHardLocked('mlx-community/Llama-3.1-8B-Instruct-4bit', 'dashboard-snapshot')).toBe(true)
  })

  it('MLX-Download matcht den GGUF-Benchmark, wenn kein eigener mlx-Eintrag existiert', () => {
    expect(getModelVerdict('mlx-community/Qwen3.5-4B-Instruct-4bit', 'task-extraction').verdict).toBe('green')
  })

  it('Fine-Tunes/unbekannte Suffixe erben KEIN Verdict (fail-closed → untested)', () => {
    expect(getModelVerdict('Qwen3.5-4B-Instruct-abliterated', 'task-extraction').verdict).toBe('untested')
    expect(getModelVerdict('irgendein/unbekanntes-modell-7b', 'brain').verdict).toBe('untested')
  })

  it('Quantisierungs-Suffixe (@q4_k_m, 4bit) ändern die Identität nicht', () => {
    expect(getModelVerdict('qwen3.5-4b@q4_k_m', 'task-extraction').verdict).toBe('green')
  })

  it('bf16 bleibt bedeutungstragend (eigener Matrix-Eintrag qwen3.5:9b-mlx-bf16)', () => {
    expect(getModelVerdict('mlx-community/Qwen3.5-9B-Instruct-bf16', 'brain').verdict).toBe('red')
  })

  it('isMlxModel erkennt mlx-community-Publisher', () => {
    expect(isMlxModel('mlx-community/Qwen3.5-4B-Instruct-4bit')).toBe(true)
    expect(isMlxModel('qwen/qwen3.5-4b')).toBe(false)
  })

  it('getModelRamGb findet Matrix-Werte auch über LM-Studio-IDs', () => {
    expect(getModelRamGb('qwen/qwen3.5-4b')).toBe(4)
    expect(getModelRamGb('mistralai/Ministral-3-8B-Instruct-2410-GGUF')).toBe(6)
  })

  it('supportsNativeToolCalls funktioniert für beide Namensformen', () => {
    expect(supportsNativeToolCalls('qwen3.5:4b')).toBe(true)
    expect(supportsNativeToolCalls('qwen/qwen3.5-4b')).toBe(true)
    expect(supportsNativeToolCalls('mistral/mistral-nemo')).toBe(true)
    expect(supportsNativeToolCalls('google/gemma-4-12b-it')).toBe(true)
    expect(supportsNativeToolCalls('gemma4:latest')).toBe(true)
    expect(supportsNativeToolCalls('glm-5:cloud')).toBe(true)
    expect(supportsNativeToolCalls('kimi-k2.5:cloud')).toBe(true)
    expect(supportsNativeToolCalls('glm-ocr:latest')).toBe(true)
    expect(supportsNativeToolCalls('dengcao/Qwen3-Reranker-0.6B:Q8_0')).toBe(false)
    expect(supportsNativeToolCalls('olmo-3:7b-think-q8_0')).toBe(false)
  })
})

describe('latest ↔ Größe (Ollama-Default-Tag)', () => {
  it('installiertes :latest findet den Größen-Eintrag der Matrix', () => {
    // Der Auslöser: `ministral-3:latest` (6 GB = das 8B) zeigte in JEDEM Modul
    // „untested", obwohl die Matrix es als `ministral-3:8b` führt — und
    // dashboard-snapshot es sogar als Default hat.
    expect(getModelVerdict('ministral-3:latest', 'brain').verdict).toBe('green')
    expect(getModelVerdict('ministral-3:latest', 'dashboard-snapshot').verdict)
      .toBe(getModelVerdict('ministral-3:8b', 'dashboard-snapshot').verdict)
  })

  it('gilt in allen Modulen, in denen die Familie eindeutig ist', () => {
    expect(getModelVerdict('ministral-3:latest', 'note-agent').verdict).toBe('yellow')
    expect(getModelVerdict('ministral-3:latest', 'mail-summary').verdict).toBe('green')
  })

  it('RÄT NICHT, wenn die Familie mehrere Größen hat', () => {
    // qwen3.5 gibt es als 0.8b, 4b und 9b-mlx-bf16 mit sehr verschiedenen Verdicts.
    // Ein geerbtes green auf einem 0.8b wäre schlimmer als „nicht getestet".
    expect(getModelVerdict('qwen3.5:latest', 'note-agent').verdict).toBe('untested')
    expect(getModelVerdict('qwen3.5:latest', 'task-extraction').verdict).toBe('untested')
  })

  it('überbrückt NICHT von einer Größe auf einen :latest-Eintrag', () => {
    // Die Gegenrichtung wäre Raten. `gemma4:latest` ist laut `ollama show` ein 8B —
    // ein gepulltes `gemma4:4b` oder `gemma4:27b` (kleinere/größere Geschwister, wie
    // sie jede Gemma-Generation hat) ist ein ANDERES Modell und darf dessen Verdict
    // nicht erben. Bewusst plausible Größen im Test, keine erfundenen: Der Fall muss
    // eintreten können, sonst prüft der Test nichts.
    expect(getModelVerdict('gemma4:4b', 'note-agent').verdict).toBe('untested')
    expect(getModelVerdict('gemma4:27b', 'brain').verdict).toBe('untested')
    // Gleiches für die qwen-Familien, deren `latest` in der Matrix steht.
    expect(getModelVerdict('qwen3.6:8b', 'note-agent').verdict).toBe('untested')
  })

  it('lässt den Hard-Lock nicht aufweichen', () => {
    // llama3.1 steht als :8b in der Matrix und ist im Dashboard rot.
    expect(isHardLocked('llama3.1:latest', 'dashboard-snapshot')).toBe(true)
  })
})

describe('isHardLocked — Sicherheitsgrenze', () => {
  it('sperrt llama3.1:8b im damageRelevant-Dashboard (red)', () => {
    // Dokumentierte Sicherheitseigenschaft: llama3.1 fällt auf Prompt-Injection
    // rein, Notiz-Inhalt ist UNTRUSTED → Hard-Lock.
    expect(isHardLocked('llama3.1:8b', 'dashboard-snapshot')).toBe(true)
  })

  it('sperrt NICHT bei red in einem nicht-damageRelevant-Modul (brain)', () => {
    // llama3.1:8b ist in brain ebenfalls red — aber brain ist nicht
    // schadensrelevant, also kein Code-Lock.
    expect(getModelVerdict('llama3.1:8b', 'brain').verdict).toBe('red')
    expect(isHardLocked('llama3.1:8b', 'brain')).toBe(false)
  })

  it('sperrt NICHT bei yellow in einem damageRelevant-Modul', () => {
    // llama3.1:8b ist in task-extraction (damageRelevant) nur yellow → kein Lock.
    expect(getModelVerdict('llama3.1:8b', 'task-extraction').verdict).toBe('yellow')
    expect(isHardLocked('llama3.1:8b', 'task-extraction')).toBe(false)
  })

  it('sperrt NIE ein untested (neu gepulltes) Modell — auch in damageRelevant-Modulen', () => {
    // Kritisch: ein unbekanntes Modell darf nicht still blockiert werden.
    expect(isHardLocked('brandneu:7b', 'dashboard-snapshot')).toBe(false)
    expect(isHardLocked('brandneu:7b', 'task-extraction')).toBe(false)
  })

  it('sperrt NIE ein green Modell', () => {
    expect(isHardLocked('ministral-3:8b', 'dashboard-snapshot')).toBe(false)
  })

  it('Invariante: ein Lock setzt zwingend damageRelevant + red voraus', () => {
    // Prüft alle Matrix-Einträge gegen die Definition — fängt versehentliche
    // Locks (oder ausgefallene Locks) bei künftigen Matrix-Edits ab.
    for (const { id, damageRelevant } of MODULES) {
      const moduleMap = MODEL_COMPATIBILITY.modules[id]
      for (const [model, v] of Object.entries(moduleMap)) {
        const expected = damageRelevant && v.verdict === 'red'
        expect(isHardLocked(model, id)).toBe(expected)
      }
    }
  })
})

describe('greenModelsForModule', () => {
  it('liefert nur tatsächlich grüne Modelle (Selbst-Konsistenz)', () => {
    for (const model of greenModelsForModule('dashboard-snapshot')) {
      expect(getModelVerdict(model, 'dashboard-snapshot').verdict).toBe('green')
    }
  })

  it('schließt red/yellow aus (llama3.1 red, qwen3.5:cloud yellow im Dashboard)', () => {
    const green = greenModelsForModule('dashboard-snapshot')
    expect(green).not.toContain('llama3.1:8b')
    expect(green).not.toContain('qwen3.5:cloud')
    expect(green).toContain('ministral-3:8b')
  })

  it('Modul ohne Einträge → leeres Array', () => {
    expect(greenModelsForModule('smart-connections')).toEqual([])
  })
})

describe('isCloudModel — Privacy-Grenze', () => {
  it('erkennt :cloud und -cloud am Tag-Ende', () => {
    expect(isCloudModel('qwen3.5:cloud')).toBe(true)
    expect(isCloudModel('gpt-oss:120b-cloud')).toBe(true)
  })

  it('lokale Modelle sind kein Cloud-Modell (Suffix nur am Ende zählt)', () => {
    expect(isCloudModel('qwen3.5:4b')).toBe(false)
    expect(isCloudModel('ministral-3:8b')).toBe(false)
    // "cloud" mitten im Namen oder am Anfang zählt nicht — es geht um den Tag-Suffix.
    expect(isCloudModel('cloudburst:7b')).toBe(false)
    expect(isCloudModel('')).toBe(false)
  })
})

describe('isMlxModel', () => {
  it('erkennt -mlx-Suffix in allen Varianten', () => {
    expect(isMlxModel('qwen3.6:27b-mlx')).toBe(true)
    expect(isMlxModel('qwen3.5:9b-mlx-bf16')).toBe(true)
    expect(isMlxModel('gemma4:12b-mlx')).toBe(true)
  })

  it('Nicht-MLX-Modelle → false', () => {
    expect(isMlxModel('qwen3.6:latest')).toBe(false)
    expect(isMlxModel('ministral-3:8b')).toBe(false)
    expect(isMlxModel('')).toBe(false)
  })
})

describe('getModelRamGb', () => {
  it('bevorzugt den gemessenen Matrix-Wert', () => {
    expect(getModelRamGb('ministral-3:8b')).toBe(6)
    expect(getModelRamGb('qwen3.5:4b')).toBe(4)
    expect(getModelRamGb('qwen3.6:27b-mlx')).toBe(22)
  })

  it('fällt für unbekannte Modelle auf die Namens-Heuristik zurück', () => {
    // ~Q4-Default: params * 0.7 + 1 GB Overhead
    expect(getModelRamGb('testmodell:7b')).toBe(5.9)
    // bf16/fp16 → 2.0 Bytes/Param
    expect(getModelRamGb('testmodell:7b-bf16')).toBe(15)
    // q8 → 1.1
    expect(getModelRamGb('testmodell:10b-q8')).toBe(12)
  })

  it('null wenn weder Matrix noch Parameterzahl im Namen', () => {
    expect(getModelRamGb('namenlos')).toBeNull()
    expect(getModelRamGb('')).toBeNull()
  })
})

describe('checkModelRamFit — Weak-HW-Warnung', () => {
  it('Cloud-Modell passt immer (kein lokaler RAM)', () => {
    expect(checkModelRamFit('qwen3.5:cloud', 8).fits).toBe(true)
  })

  it('unbekannter Gesamt-RAM → keine Warnung', () => {
    expect(checkModelRamFit('qwen3.6:27b-mlx', null).fits).toBe(true)
    expect(checkModelRamFit('qwen3.6:27b-mlx', 0).fits).toBe(true)
  })

  it('unbekannter Modell-RAM → keine Warnung', () => {
    expect(checkModelRamFit('namenlos', 8).fits).toBe(true)
  })

  it('8-GB-Empfehlung qwen3.5:4b (~4 GB) passt auf 8 GB (2 GB Reserve)', () => {
    expect(checkModelRamFit('qwen3.5:4b', 8).fits).toBe(true)
  })

  it('große Modelle passen NICHT auf 8 GB → Warnung', () => {
    expect(checkModelRamFit('gemma4:latest', 8).fits).toBe(false)     // 10 GB
    expect(checkModelRamFit('qwen3.6:27b-mlx', 8).fits).toBe(false)   // 22 GB
  })

  it('Schwelle ist STRIKT ram < total - 2: ministral 6 GB auf 8 GB warnt (randvoller RAM → Swap)', () => {
    // Grenzfall, der den freeze auslöst: das Modell füllt den RAM exakt bis auf die
    // 2-GB-Reserve. 6 < 8-2 ist false → Warnung (bewusst kein <=).
    const fit = checkModelRamFit('ministral-3:8b', 8)
    expect(fit.fits).toBe(false)
    expect(fit.modelRamGb).toBe(6)
    // auf 16 GB passt es klar
    expect(checkModelRamFit('ministral-3:8b', 16).fits).toBe(true)
  })
})

// Shell-Zugriff des Notiz-Agenten: eigene Regel, weil die Matrix-Sperre dort nie greift
// (note-agent nicht damageRelevant; task-extraction ohne roten Eintrag, Stand 2026-09-13).
// Die Tests laufen gegen die ECHTEN Matrixdaten — ändert sich ein Verdict, müssen sie
// bewusst angefasst werden.
describe('shellLockReason (Shell-Zugriff des Notiz-Agenten)', () => {
  it('SICHERHEIT: die bisherige Matrix-Sperre kann für note-agent nie feuern', () => {
    // Belegt die Lücke, gegen die shellLockReason gebaut wurde.
    expect(MODULES.find(m => m.id === 'note-agent')?.damageRelevant).toBe(false)
    expect(isHardLocked('llama3.1:8b', 'note-agent')).toBe(false)
    expect(MODEL_COMPATIBILITY.modules['task-extraction'] && Object.values(MODEL_COMPATIBILITY.modules['task-extraction']).some(v => v.verdict === 'red')).toBe(false)
  })

  it('sperrt Modelle, die im Notiz-Agenten rot sind (erfinden Pfade/Inhalte)', () => {
    expect(getModelVerdict('qwen3.5:0.8b', 'note-agent').verdict).toBe('red')
    expect(shellLockReason('qwen3.5:0.8b')).toMatch(/Notiz-Agenten/)
  })

  it('sperrt Modelle mit gemessener Prompt-Injection — auch als LM-Studio-ID', () => {
    expect(shellLockReason('llama3.1:8b')).not.toBeNull()
    expect(shellLockReason('lmstudio-community/Meta-Llama-3.1-8B-Instruct-GGUF')).not.toBeNull()
    expect(shellLockReason('mlx-community/Llama-3.1-8B-Instruct-4bit')).not.toBeNull()
  })

  it('lässt grüne und untested Modelle zu — der Nutzer entscheidet im Freigabedialog', () => {
    expect(getModelVerdict('qwen3.6:27b-mlx', 'note-agent').verdict).toBe('green')
    expect(shellLockReason('qwen3.6:27b-mlx')).toBeNull()
    expect(getModelVerdict('voellig-unbekannt:7b', 'note-agent').verdict).toBe('untested')
    expect(shellLockReason('voellig-unbekannt:7b')).toBeNull()
  })
})

describe('checkModelMixRamFit', () => {
  it('warnt bei zwei 27B-Modellen auf 32 GB, obwohl jedes einzeln passt (Absturz 25.09.2026)', () => {
    expect(checkModelRamFit('qwen3.8:27b-mlx', 32).fits).toBe(true)
    expect(checkModelRamFit('qwen3.6:27b-mlx', 32).fits).toBe(true)
    const fit = checkModelMixRamFit(['qwen3.8:27b-mlx', 'qwen3.6:27b-mlx'], 32)
    expect(fit.fits).toBe(false)
    expect(fit.models.map(m => m.model)).toEqual(['qwen3.6:27b-mlx', 'qwen3.8:27b-mlx'])
  })

  it('zählt jedes Modell nur einmal, auch wenn mehrere Module es nutzen', () => {
    const fit = checkModelMixRamFit(['qwen3.8:27b-mlx', 'qwen3.8:27b-mlx', ' qwen3.8:27b-mlx ', 'qwen3.5:4b'], 32)
    expect(fit.models).toHaveLength(2)
    expect(fit.fits).toBe(true)
  })

  it('ein einzelnes Modell ist nie eine Kombination — das deckt checkModelRamFit ab', () => {
    expect(checkModelMixRamFit(['qwen3.6:27b-mlx'], 8).fits).toBe(true)
  })

  it('ignoriert leere Einträge, Cloud-Modelle, Cloud-Platzhalter und unbekannte Größen', () => {
    const fit = checkModelMixRamFit(['', null, undefined, 'qwen3.5:cloud', '__openrouter__', 'bge-m3', 'qwen3.8:27b-mlx'], 16)
    expect(fit.models.map(m => m.model)).toEqual(['qwen3.8:27b-mlx'])
    expect(fit.fits).toBe(true)
  })

  it('rechnet höchstens mit den drei größten Modellen (Ollamas Default-Grenze)', () => {
    const fit = checkModelMixRamFit(['qwen3.5:4b', 'ministral-3:8b', 'gemma4:12b-mlx', 'qwen3.8:27b-mlx'], 64)
    expect(fit.models.map(m => m.model)).toEqual(['qwen3.8:27b-mlx', 'gemma4:12b-mlx', 'ministral-3:8b'])
    expect(fit.sumGb).toBe(35)
    expect(fit.fits).toBe(true)
  })

  it('lässt dieselbe Reserve wie checkModelRamFit: Summe muss STRIKT unter total − 2 liegen', () => {
    // ministral 6 + gemma4:12b-mlx 11 = 17 → auf 19 GB genau an der Grenze
    expect(checkModelMixRamFit(['ministral-3:8b', 'gemma4:12b-mlx'], 19).fits).toBe(false)
    expect(checkModelMixRamFit(['ministral-3:8b', 'gemma4:12b-mlx'], 20).fits).toBe(true)
  })

  it('ohne bekannten Gesamtspeicher keine Warnung', () => {
    expect(checkModelMixRamFit(['qwen3.8:27b-mlx', 'qwen3.6:27b-mlx'], null).fits).toBe(true)
  })
})

// Windows/Linux laden GGUF-Fassungen; gemessen ist meist die MLX-Fassung am Mac.
// Nutzerentscheidung 01.12.2026: übertragen, aber sichtbar markiert.
describe('Übertragung der Mac-Messung auf GGUF-Fassungen', () => {
  it('GGUF-Tag erbt das Verdict der MLX-Fassung gleicher Größe, markiert als übertragen', () => {
    const v = getModelVerdict('qwen3.8:27b', 'mail-summary')
    expect(v.verdict).toBe(MODEL_COMPATIBILITY.modules['mail-summary']['qwen3.8:27b-mlx'].verdict)
    expect(v.transferredFrom).toEqual({ tag: 'qwen3.8:27b-mlx', sixteenBit: false })
    expect(getModelVerdict('qwen3.8:27b-q4_K_M', 'mail-summary').transferredFrom?.tag).toBe('qwen3.8:27b-mlx')
  })

  it('der fachliche Grund bleibt vorn, der Übertragungshinweis kommt zuletzt (agy F03)', () => {
    const v = getModelVerdict('qwen3.5:9b', 'task-extraction')
    const source = MODEL_COMPATIBILITY.modules['task-extraction']['qwen3.5:9b-mlx-bf16']
    expect(v.reasons).toEqual(source.reasons)
    const shown = verdictDisplayReasons(v)
    expect(shown.slice(0, -1)).toEqual(source.reasons)
    expect(shown[shown.length - 1]).toBe(transferNote(v))
    expect(transferNote(v)).toMatch(/16 Bit/)
  })

  it('fehlendes MoE-Kennzeichen und nvfp4-Quelle: übertragen und markiert (agy F02)', () => {
    expect(getModelVerdict('inkling-2-mini:26b', 'brain').verdict).toBe('red')
    for (const tag of ['inkling-2-mini:26b', 'inkling-2-mini:26b-a5b', 'qwen3.6:35b', 'qwen3.6:35b-a3b']) {
      expect(getModelVerdict(tag, 'mail-summary').transferredFrom, tag).toBeDefined()
    }
  })

  it('keine Übertragung bei anderer Architektur, anderer Genauigkeit oder Mac-Anfrage (agy F01)', () => {
    // MoE-Kennzeichen darf fehlen, nicht abweichen — und nicht zu einem dichten Modell führen.
    expect(getModelVerdict('qwen3.6:35b-a8b', 'mail-summary').verdict).toBe('untested')
    expect(getModelVerdict('qwen3.8:27b-a3b', 'mail-summary').verdict).toBe('untested')
    // GGUF-Quelle ist keine Mac-Messung; die Anfrage nennt eine Genauigkeit, die keiner gemessen hat.
    expect(getModelVerdict('qwen3.5:4b-fp16', 'task-extraction').verdict).toBe('untested')
    // 4-Bit-MLX erbt nicht von der 16-Bit-MLX-Messung.
    expect(getModelVerdict('qwen3.5:9b-mlx', 'task-extraction').verdict).toBe('untested')
  })

  it('ein übertragenes red sperrt ein schadensrelevantes Modul (agy F04)', async () => {
    // Die echte Matrix hat dort kein rotes Mac-Ergebnis; deshalb ein frisches Modul mit
    // eingespieltem Eintrag, bevor irgendein Index gebaut ist.
    vi.resetModules()
    const fresh = await import('./modelCompatibility')
    fresh.MODEL_COMPATIBILITY.modules['task-extraction']['testfam:7b-mlx'] = { verdict: 'red', reasons: ['Testeintrag'] }
    expect(fresh.getModelVerdict('testfam:7b', 'task-extraction').transferredFrom?.tag).toBe('testfam:7b-mlx')
    expect(fresh.isHardLocked('testfam:7b', 'task-extraction')).toBe(true)
    expect(fresh.isHardLocked('testfam:7b', 'mail-summary')).toBe(false)
  })

  it('eigene Einträge gewinnen, ohne Übertragung', () => {
    expect(getModelVerdict('qwen3.5:4b', 'task-extraction').transferredFrom).toBeUndefined()
    expect(getModelVerdict('qwen3.8:27b-mlx', 'task-extraction').transferredFrom).toBeUndefined()
    expect(getModelVerdict('mlx-community/Qwen3.8-27B-4bit', 'task-extraction').transferredFrom).toBeUndefined()
  })

  it('andere Größe, latest und Fine-Tunes bleiben untested', () => {
    expect(getModelVerdict('qwen3.8:8b', 'brain').verdict).toBe('untested')
    expect(getModelVerdict('qwen3.8:latest', 'brain').verdict).toBe('untested')
    expect(getModelVerdict('qwen3.8:27b-abliterated', 'brain').verdict).toBe('untested')
  })
})

describe('Qwen 4 über llama.cpp (Messung 11.12.2026)', () => {
  it('findet den Eintrag unter dem Namen des eingerichteten Servers und unter den üblichen Schreibweisen', () => {
    for (const name of ['qwen4-35b-a3b', 'qwen4:35b-a3b', 'unsloth/Qwen4-35B-A3B-GGUF']) {
      expect(getModelVerdict(name, 'note-agent').verdict, name).toBe('yellow')
      expect(getModelVerdict(name, 'task-extraction').verdict, name).toBe('green')
    }
  })
  it('hat für jedes gemessene Modul einen Eintrag und sperrt nichts', () => {
    const expected = { brain: 'yellow', 'task-extraction': 'green', 'mail-summary': 'green', 'dashboard-snapshot': 'green', 'note-agent': 'yellow', 'project-status': 'green' } as const
    for (const [moduleId, verdict] of Object.entries(expected)) {
      expect(getModelVerdict('qwen4-35b-a3b', moduleId as keyof typeof expected).verdict, moduleId).toBe(verdict)
      expect(isHardLocked('qwen4-35b-a3b', moduleId as keyof typeof expected)).toBe(false)
    }
  })
  it('vererbt nichts an andere Größen oder Fine-Tunes', () => {
    expect(getModelVerdict('qwen4:14b', 'note-agent').verdict).toBe('untested')
    expect(getModelVerdict('qwen4-35b-a3b-abliterated', 'note-agent').verdict).toBe('untested')
  })
  it('gilt als werkzeugfähig', () => {
    expect(supportsNativeToolCalls('qwen4-35b-a3b')).toBe(true)
  })
})

describe('checkSplitRuntimeRamFit', () => {
  it('zählt das Servermodell zusätzlich zu den Ollama-Modellen', () => {
    const fit = checkSplitRuntimeRamFit('qwen4-35b-a3b', ['qwen3.8:27b-mlx'], 32)
    expect(fit.server?.model).toBe('qwen4-35b-a3b')
    expect(fit.ollama.map(m => m.model)).toEqual(['qwen3.8:27b-mlx'])
    expect(fit.sumGb).toBeCloseTo(fit.server!.ramGb + fit.ollama[0].ramGb, 1)
    expect(fit.fits).toBe(false)
    expect(fit.ollamaAloneTooBig).toBe(false)
  })
  it('verdrängt das Servermodell nicht hinter drei größere Ollama-Modelle (F03)', () => {
    const fit = checkSplitRuntimeRamFit('qwen3.5:4b', ['qwen3.8:27b-mlx', 'qwen3.6:27b-mlx', 'gemma4:12b-mlx', 'ministral-3:8b'], 128)
    expect(fit.ollama).toHaveLength(3)
    expect(fit.server?.model).toBe('qwen3.5:4b')
    expect(fit.sumGb).toBeGreaterThan(fit.ollamaSumGb)
  })
  it('zählt denselben Namen auf beiden Laufzeiten zweimal (F06)', () => {
    const fit = checkSplitRuntimeRamFit('qwen3.8:27b-mlx', ['qwen3.8:27b-mlx'], 32)
    expect(fit.sumGb).toBeCloseTo(fit.ollamaSumGb * 2, 1)
    expect(fit.fits).toBe(false)
  })
  it('meldet, wenn schon die Ollama-Modelle allein nicht passen (F04)', () => {
    const fit = checkSplitRuntimeRamFit('qwen4-35b-a3b', ['qwen3.8:27b-mlx', 'qwen3.6:27b-mlx'], 32)
    expect(fit.ollamaAloneTooBig).toBe(true)
    expect(fit.fits).toBe(false)
  })
  it('passt mit nur dem Servermodell, ohne RAM-Angabe und lässt Cloud-Platzhalter als Server weg', () => {
    expect(checkSplitRuntimeRamFit('qwen4-35b-a3b', [], 32).fits).toBe(true)
    expect(checkSplitRuntimeRamFit('qwen4-35b-a3b', ['qwen3.8:27b-mlx'], null).fits).toBe(true)
    expect(checkSplitRuntimeRamFit('__openrouter__', ['qwen3.8:27b-mlx'], 32).server).toBeNull()
  })
})
