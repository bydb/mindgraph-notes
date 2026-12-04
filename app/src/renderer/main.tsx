import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ensureRendererPlugins } from './plugins/slots'
import { ensurePluginWorkflowActions } from './plugins/workflowActions'
import { initExternalRenderers } from './plugins/external/rendererHostClient'

// Renderer-Plugins eager initialisieren: lädt alle `renderer/index.tsx` und damit deren
// Modul-Seiteneffekte (z.B. edoobox-Bridge-Provider), bevor Core-Konsumenten sie abfragen.
ensureRendererPlugins()
// Plugin-Workflow-Bausteine in die Registry einspielen, bevor die Palette zum ersten Mal rendert.
ensurePluginWorkflowActions()
// Externe (disk-installierte, signierte) Renderer-Plugins eager laden/aktivieren (ADR plugin-renderer-host
// §6, F06): initial syncen + auf Lifecycle-Pushes abonnieren. Mount der Editoren bleibt lazy (Tab-Öffnen).
initExternalRenderers()

// Rückfragen über den Main: Electron beschriftet window.confirm fest mit „OK“/„Cancel“, auch in der
// deutschen Oberfläche. Der Main zeigt dieselbe Rückfrage mit „Abbrechen“ (shared/jsDialogLabels.ts).
// Fehlt die Brücke (Tests, altes Preload), bleibt das eingebaute Verhalten.
if (typeof window.electronAPI?.confirmSync === 'function') {
  window.confirm = (message?: string) => window.electronAPI.confirmSync(message === undefined ? '' : String(message))
  window.alert = (message?: unknown) => { window.electronAPI.alertSync(message === undefined ? '' : String(message)) }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
