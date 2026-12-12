import { useUIStore } from '../../stores/uiStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import { checkModelMixRamFit } from '../../../shared/modelCompatibility'
import { isLocalServerBackend } from '../../../shared/localServer'
import { Note } from './SettingsUI'

// Warnt, wenn die Module zusammen verschiedene lokale Modelle nutzen, die gleichzeitig
// geladen nicht in den RAM passen. Einzeln prüft das ModelRamWarning am Picker.
// Anlass: zwei 27B-Modelle aus verschiedenen Modul-Einstellungen haben Ollama auf
// 32 GB ins Swap gedrückt, der Rechner fror ein (25.09.2026).
// Jedes Modell nennt die Funktionen, die es nutzen: ohne diese Angabe stand im Hinweis
// nur „qwen3.8:27b-mlx (~18 GB)“, und man musste raten, wo es eingestellt ist (29.11.2026).
// Das Analyse-Modell der Mail kommt aus den E-Mail-Einstellungen, nicht aus der Modul-Liste.
// Bei llama.cpp/PolyStrata/LM Studio läuft seit 12/2026 jede Funktion über das Standardmodell
// des Servers (gewählte Laufzeit macht alles) — es gibt dann nur ein Chat-Modell im Speicher,
// und die Vorgaben je Modul ruhen. Der Hinweis entfällt dort.
export function ModelMixRamNote() {
  const { t } = useTranslation()
  const ollama = useUIStore(s => s.ollama)
  const emailEnabled = useUIStore(s => s.email.enabled)
  const analysisModel = useUIStore(s => s.email.analysisModel)
  const totalRamGb = useUIStore(s => s.systemTotalRamGb)

  if (isLocalServerBackend(ollama.backend)) return null

  // Modelle, die Ollama lädt, mit den Funktionen, die sie nutzen.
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

  const describe = (m: { model: string; ramGb: number }, users: string[]) =>
    users.length > 0 ? `${m.model} (~${m.ramGb} GB: ${users.join(', ')})` : `${m.model} (~${m.ramGb} GB)`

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
