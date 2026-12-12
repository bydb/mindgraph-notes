import { useUIStore } from '../../stores/uiStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import { checkModelMixRamFit, checkSplitRuntimeRamFit } from '../../../shared/modelCompatibility'
import { agentOverrideCountsForRam, isLocalServerBackend, localServerName } from '../../../shared/localServer'
import { Note } from './SettingsUI'

// Warnt, wenn die Module zusammen verschiedene lokale Modelle nutzen, die gleichzeitig
// geladen nicht in den RAM passen. Einzeln prüft das ModelRamWarning am Picker.
// Anlass: zwei 27B-Modelle aus verschiedenen Modul-Einstellungen haben Ollama auf
// 32 GB ins Swap gedrückt, der Rechner fror ein (25.09.2026).
// Jedes Modell nennt die Funktionen, die es nutzen: ohne diese Angabe stand im Hinweis
// nur „qwen3.8:27b-mlx (~18 GB)“, und man musste raten, wo es eingestellt ist (29.11.2026).
// Das Analyse-Modell der Mail kommt aus den E-Mail-Einstellungen, nicht aus der Modul-Liste.
// Bei llama.cpp/PolyStrata/LM Studio teilen sich der Server und Ollama denselben Speicher —
// dann hilft OLLAMA_MAX_LOADED_MODELS=1 nicht. Das Servermodell zählt immer zusätzlich
// (`checkSplitRuntimeRamFit`), und der Text nennt beide Laufzeiten.
export function ModelMixRamNote() {
  const { t } = useTranslation()
  const ollama = useUIStore(s => s.ollama)
  const emailEnabled = useUIStore(s => s.email.enabled)
  const analysisModel = useUIStore(s => s.email.analysisModel)
  const totalRamGb = useUIStore(s => s.systemTotalRamGb)

  const viaLocalServer = isLocalServerBackend(ollama.backend)
  const serverName = localServerName(ollama.localServer)

  // Modelle, die Ollama lädt, mit den Funktionen, die sie nutzen.
  const usedBy = new Map<string, string[]>()
  const addUse = (model: string | null | undefined, label: string) => {
    const key = (model || '').trim()
    if (!key) return
    const list = usedBy.get(key) ?? []
    if (!list.includes(label)) list.push(label)
    usedBy.set(key, list)
  }
  // Bei einem lokalen Server gehört das Standardmodell dem Server, nicht Ollama.
  if (!viaLocalServer) addUse(ollama.selectedModel, t('settings.aiTab.defaultModel'))
  // Bei einem lokalen Server ist die Agent-Vorgabe kein zusätzliches Ollama-Modell.
  const countAgentOverride = agentOverrideCountsForRam(ollama.backend)
  for (const [moduleId, model] of Object.entries(ollama.moduleModelOverrides ?? {})) {
    if (moduleId === 'note-agent' && !countAgentOverride) continue
    addUse(model, t(`settings.integrations.compatibility.module.${moduleId}` as TranslationKey))
  }
  if (emailEnabled) addUse(analysisModel, t('settings.aiTab.modelMixRamEmail'))

  const describe = (m: { model: string; ramGb: number }, users: string[]) =>
    users.length > 0 ? `${m.model} (~${m.ramGb} GB: ${users.join(', ')})` : `${m.model} (~${m.ramGb} GB)`

  if (viaLocalServer) {
    const fit = checkSplitRuntimeRamFit(ollama.selectedModel, [...usedBy.keys()], totalRamGb)
    if (fit.fits) return null
    const parts = fit.ollama.map(m => describe(m, usedBy.get(m.model) ?? []))
    if (fit.server) parts.unshift(describe(fit.server, [`${t('settings.aiTab.defaultModel')}, ${serverName}`]))
    return (
      <Note tone="warn">
        {t(fit.ollamaAloneTooBig ? 'settings.aiTab.modelMixRamSplitOllama' : 'settings.aiTab.modelMixRamSplit', {
          server: serverName,
          models: parts.join(', '),
          sum: String(fit.ollamaAloneTooBig ? fit.ollamaSumGb : fit.sumGb),
          total: String(fit.totalRamGb)
        })}
      </Note>
    )
  }

  const fit = checkModelMixRamFit([...usedBy.keys()], totalRamGb)
  if (fit.fits) return null

  return (
    <Note tone="warn">
      {t('settings.aiTab.modelMixRam', {
        models: fit.models.map(m => describe(m, usedBy.get(m.model) ?? [])).join(', '),
        sum: String(fit.sumGb),
        total: String(fit.totalRamGb)
      })}
    </Note>
  )
}
