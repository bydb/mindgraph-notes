import { useUIStore } from '../../stores/uiStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import { checkModelMixRamFit } from '../../../shared/modelCompatibility'
import { Note } from './SettingsUI'

// Warnt, wenn die Module zusammen verschiedene lokale Modelle nutzen, die gleichzeitig
// geladen nicht in den RAM passen. Einzeln prüft das ModelRamWarning am Picker.
// Anlass: zwei 27B-Modelle aus verschiedenen Modul-Einstellungen haben Ollama auf
// 32 GB ins Swap gedrückt, der Rechner fror ein (25.09.2026).
// Jedes Modell nennt die Funktionen, die es nutzen: ohne diese Angabe stand im Hinweis
// nur „qwen3.8:27b-mlx (~18 GB)“, und man musste raten, wo es eingestellt ist (29.11.2026).
// Das Analyse-Modell der Mail kommt aus den E-Mail-Einstellungen, nicht aus der Modul-Liste.
export function ModelMixRamNote() {
  const { t } = useTranslation()
  const ollama = useUIStore(s => s.ollama)
  const emailEnabled = useUIStore(s => s.email.enabled)
  const analysisModel = useUIStore(s => s.email.analysisModel)
  const totalRamGb = useUIStore(s => s.systemTotalRamGb)

  const usedBy = new Map<string, string[]>()
  const addUse = (model: string | null | undefined, label: string) => {
    const key = (model || '').trim()
    if (!key) return
    const list = usedBy.get(key) ?? []
    if (!list.includes(label)) list.push(label)
    usedBy.set(key, list)
  }
  addUse(ollama.selectedModel, t('settings.aiTab.defaultModel'))
  for (const [moduleId, model] of Object.entries(ollama.moduleModelOverrides ?? {})) {
    addUse(model, t(`settings.integrations.compatibility.module.${moduleId}` as TranslationKey))
  }
  if (emailEnabled) addUse(analysisModel, t('settings.aiTab.modelMixRamEmail'))

  const fit = checkModelMixRamFit([...usedBy.keys()], totalRamGb)
  if (fit.fits) return null

  return (
    <Note tone="warn">
      {t('settings.aiTab.modelMixRam', {
        models: fit.models
          .map(m => {
            const users = usedBy.get(m.model) ?? []
            return users.length > 0
              ? `${m.model} (~${m.ramGb} GB: ${users.join(', ')})`
              : `${m.model} (~${m.ramGb} GB)`
          })
          .join(', '),
        sum: String(fit.sumGb),
        total: String(fit.totalRamGb)
      })}
    </Note>
  )
}
