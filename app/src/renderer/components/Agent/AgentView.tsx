// Agent-Tab: der Notiz-Agent ohne offene Notiz.
//
// Anlass: Ordner-Aufträge („werte die Rückmeldungen aller Schulen aus") haben keine
// Ausgangsnotiz. Bis hierher wohnte der Agent ausschließlich in der Macher-Leiste
// unter dem Editor — ohne geöffnete Datei war er nicht erreichbar.
//
// Zustand und IPC liegen im noteAgentStore (Bereich = Tab-ID), die Lauf-Anzeige ist
// dieselbe wie in der Macher-Leiste (AgentRunPanel).
//
// Auftragskarte (Redesign 09/2026, Entwurf „Agent Redesign“ Runde 2): jede
// Vorbedingung ist eine Zeile mit Zustand, der Startknopf nennt die erste Lücke.
// Ersetzt die bis zu vier gestapelten Hinweisbalken. Jede Aussage der Karte ist gegen
// den Code geprüft (docs/codex-collab/agent-auftragskarte-quellen.md) — deshalb kein
// „nur Vault“, kein „lokal“ als Garantie und die Sofortwirkung von Shell/Rechner
// direkt am Schalter.

import { EMPTY_AGENT_RULES_STATUS, type AgentRulesFolderStatus } from '../../../shared/agentRules'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useUIStore, flushUISettings } from '../../stores/uiStore'
import { ContextWindowRow } from './ContextWindowRow'
import { AgentStatusLogo } from './AgentStatusLogo'
import { useNotesStore, createNoteFromFile } from '../../stores/notesStore'
import { useComposeMeasurement } from '../../utils/activeTimeTracker'
import { useComparisonStore } from '../../stores/comparisonStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import { ContextAttachmentRow, FolderGlyph } from '../Shared/ContextAttachmentRow'
import { ModelPicker } from '../Shared/ModelPicker'
import { MindGraphLogo } from '../Shared/MindGraphLogo'
import { AgentRunPanel } from './AgentRunPanel'
import { McpServerPicker } from './McpServerPicker'
import { PetrolChat } from './PetrolChat'
import { usePetrolChatStore } from '../../stores/petrolChatStore'
import { useContextVaultFiles } from '../../utils/useContextVaultFiles'
import { measurePlacement, type PickerLayout } from '../../utils/pickerPlacement'
import { useIsModuleEnabled, isModuleAvailable } from '../../utils/modules'
import { useNoteAgentStore, EMPTY_AGENT_SCOPE, type AgentExampleNeed } from '../../stores/noteAgentStore'
import { cloudRoutesForFeature, cloudProviderForSentinel, defaultCloudRoute, hasAiRouteFor, CLOUD_PROVIDER_META, type CloudProviderId } from '../../../shared/llmBackend'
import { CloudSetup } from '../Onboarding/CloudSetup'
import '../Onboarding/Onboarding.css'
import { isCloudModel } from '../../../shared/modelCompatibility'
import { WEB_SEARCH_PROVIDER_META, isWebResearchConfigComplete } from '../../../shared/webResearch'
import { DEFAULT_COMPUTER_CONTROL, activeComputerVerbs, computerVerbLabel } from '../../../shared/computerControl'
import { NOTE_AGENT_CLOUD_CONSENT_VERSION, type AgentRoute } from '../../../shared/agentRoute'
import { asksForMindmap } from '../../../shared/mindmapIntent'
import { chatModelsOnly } from '../../../shared/chatModels'
import { localRuntimeName, localServerName, resolveAgentModel } from '../../../shared/localServer'
import { loadOllamaModels } from '../../utils/ollamaModels'

interface Props {
  /** Tab-ID — zugleich der Bereich im noteAgentStore. */
  tabId: string
}

// Shell und Rechner-Steuerung gibt es nur auf dem Mac (macOnly im Modul-Katalog).
const HAS_MAC_TOOLS = isModuleAvailable({ macOnly: true })
const SUBMIT_KEYS = HAS_MAC_TOOLS ? '\u2318\u21A9' : 'Ctrl+Enter'

// `need`: was der unveränderte Beispielauftrag zwingend braucht (Codex F25/F29/F30).
// Verwaltung: ein Ordner (collect_table gibt es nur mit Ordner-Anhang). Beschaffung: zwei
// Angebote. Arbeitsblatt: Web — die Arbeitsblatt-Skill bricht ohne web_search/web_fetch
// ab. Wissensrecherche und Überblick brauchen nichts außer dem Vault — beide tragen im
// Starter-Vault (Thema „Projekte“ kommt in allen vier vor, Codex F09). Mindmap ebenso: sie
// braucht nur Vault-Notizen; das Excalidraw-Plugin ist zum Ansehen nötig, nicht zum Erzeugen.
type ExampleIcon = 'table' | 'compare' | 'projects' | 'school' | 'links' | 'mindmap' | 'handout' | 'slides'

const EXAMPLES: Array<{ icon: ExampleIcon; title: TranslationKey; text: TranslationKey; docs: TranslationKey; result: TranslationKey; need: AgentExampleNeed }> = [
  { icon: 'table', title: 'agentCard.ex1Title', text: 'agentCard.ex1', docs: 'agentCard.ex1Docs', result: 'agentCard.ex1Result', need: 'folder' },
  { icon: 'compare', title: 'agentCard.ex2Title', text: 'agentCard.ex2', docs: 'agentCard.ex2Docs', result: 'agentCard.ex2Result', need: 'files2' },
  { icon: 'projects', title: 'agentCard.ex3Title', text: 'agentCard.ex3', docs: 'agentCard.ex3Docs', result: 'agentCard.ex3Result', need: 'none' },
  { icon: 'school', title: 'agentCard.ex4Title', text: 'agentCard.ex4', docs: 'agentCard.ex4Docs', result: 'agentCard.ex4Result', need: 'web' },
  { icon: 'links', title: 'agentCard.ex5Title', text: 'agentCard.ex5', docs: 'agentCard.ex5Docs', result: 'agentCard.ex5Result', need: 'none' },
  { icon: 'mindmap', title: 'agentCard.ex6Title', text: 'agentCard.ex6', docs: 'agentCard.ex6Docs', result: 'agentCard.ex6Result', need: 'none' },
  // Zwei mitgelieferte Skills beim Namen: sonst erfährt niemand, dass es sie gibt (Bedientest 12/2026).
  { icon: 'handout', title: 'agentCard.ex7Title', text: 'agentCard.ex7', docs: 'agentCard.ex7Docs', result: 'agentCard.ex7Result', need: 'none' },
  { icon: 'slides', title: 'agentCard.ex8Title', text: 'agentCard.ex8', docs: 'agentCard.ex8Docs', result: 'agentCard.ex8Result', need: 'none' }
]

/** Kleine Symbole der Beispielkarten — Strichzeichnung wie die übrigen App-Icons. */
function ExampleGlyph({ icon }: { icon: ExampleIcon }) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (icon) {
    case 'table': return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/></svg>
    case 'compare': return <svg {...common}><path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0z"/><path d="M19 7l-3 7a3 3 0 0 0 6 0z"/></svg>
    case 'projects': return <svg {...common}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 13h8M8 16h5"/></svg>
    case 'school': return <svg {...common}><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>
    case 'mindmap': return <svg {...common}><rect x="8.5" y="10" width="7" height="4" rx="1.5"/><rect x="2" y="3" width="5" height="3" rx="1"/><rect x="17" y="3" width="5" height="3" rx="1"/><rect x="17" y="18" width="5" height="3" rx="1"/><path d="M8.5 11L6 6M15.5 11L18 6M15.5 13l2.5 5"/></svg>
    case 'handout': return <svg {...common}><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h3M13 11h3M8 15h3M13 15h3"/></svg>
    case 'slides': return <svg {...common}><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M7 9h6M7 12h4"/></svg>
    case 'links': return <svg {...common}><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="10" cy="18" r="2.5"/><path d="M8.3 7l7.3.7M7 8.3l2.2 7.4M16.3 10l-4.6 6"/></svg>
  }
}

type PermState = 'on' | 'off' | 'locked' | 'modOff' | 'setup'

/** Wie useEffect, aber NICHT beim Einhängen — nur wenn sich eine Abhängigkeit wirklich
 *  ändert. Die Ansicht wird bei jedem Tab-Wechsel neu eingehängt; Zurücksetz-Regeln
 *  („Web aus bei Vault-Wechsel“) dürfen dabei nicht feuern. */
function useOnChange(deps: unknown[], fn: () => void) {
  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    fn()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/** „300 – Ressourcen/398 – Arbeitsblätter“ → Name vorn, nur der direkte Elternordner dahinter. */
function splitTargetPath(rel: string): { name: string; parent: string; deeper: boolean } {
  const parts = rel.split('/').filter(Boolean)
  const name = parts.pop() ?? rel
  return { name, parent: parts[parts.length - 1] ?? '', deeper: parts.length > 1 }
}

function openSettingsAt(tab: 'ai' | 'modules', anchor: string) {
  window.dispatchEvent(new CustomEvent('mindgraph:openSettings', { detail: { tab, anchor } }))
}
// Modul aus → Modul-Tab (die KI-Karten dieser Module gibt es erst, wenn das Modul an ist),
// nicht eingerichtet → die Karte im KI-Tab.
function openPermSetup(state: PermState, moduleId: string, aiAnchor: string) {
  if (state === 'modOff') openSettingsAt('modules', `module-${moduleId}`)
  else openSettingsAt('ai', aiAnchor)
}

/** Einzelschalter der Befugnis-Zeile. Nicht verfügbare Schalter nennen den nächsten Schritt. */
function PermToggle({ label, state, reasonId, disabled, onToggle, onSetup }: {
  label: string
  state: PermState
  reasonId?: string
  disabled: boolean
  onToggle: () => void
  onSetup: () => void
}) {
  const { t } = useTranslation()
  if (state === 'modOff' || state === 'setup') {
    return (
      <button type="button" className="agent-card-perm is-setup" onClick={onSetup} disabled={disabled}>
        {label} · {t(state === 'modOff' ? 'agentCard.permModuleOff' : 'agentCard.permNotSetup')}
        <span className="agent-card-link">{t(state === 'modOff' ? 'agentCard.permEnable' : 'agentCard.permSetup')}</span>
      </button>
    )
  }
  const on = state === 'on'
  return (
    <button
      type="button"
      className={`agent-card-perm ${on ? 'is-on' : ''} ${state === 'locked' ? 'is-locked' : ''}`}
      onClick={state === 'locked' ? undefined : onToggle}
      disabled={disabled}
      aria-pressed={on}
      aria-disabled={state === 'locked'}
      aria-describedby={state === 'locked' ? reasonId : undefined}
    >
      <span className="agent-card-switch" aria-hidden="true"><span /></span>
      {label}
    </button>
  )
}


const MenuChevron = () => (
  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M4 6l4 4 4-4" /></svg>
)
export function AgentView({ tabId }: Props) {
  const { t, language } = useTranslation()
  const en = language === 'en'
  const vaultPath = useNotesStore(s => s.vaultPath)
  const ollama = useUIStore(s => s.ollama)
  const customLogo = useUIStore(s => s.customLogo)
  const webResearchModule = useIsModuleEnabled('web-research')
  const shellModule = useIsModuleEnabled('agent-shell')
  const computerModule = useIsModuleEnabled('agent-computer')
  const mcpModule = useIsModuleEnabled('agent-mcp')
  // „KI nur auf diesem Rechner“ sperrt die Bildgenerierung über Google im Main — die Karte
  // darf sie dann nicht als möglichen Datenweg ankündigen.
  const localOnly = useUIStore(s => s.ollama.localOnly)
  const imageModule = useIsModuleEnabled('image-generation') && !localOnly
  const computerSettings = useUIStore(s => s.agentComputer) ?? DEFAULT_COMPUTER_CONTROL
  const shellNetwork = useUIStore(s => s.agentShell?.network === true)
  const webResearchConfig = useUIStore(s => s.webResearchConfig)
  const setWebResearchConfig = useUIStore(s => s.setWebResearchConfig)

  const scope = useNoteAgentStore(s => s.scopes[tabId] ?? EMPTY_AGENT_SCOPE)
  const run = scope.run
  // Chat | Auftrag (docs/codex-collab/chat-und-agent.md, Stufe 1). Ohne gemerkte Wahl
  // gilt die Einstellung „Agent-Tab öffnet mit“.
  const defaultTabMode = useUIStore(s => s.agentTabDefaultMode)
  const tabMode = usePetrolChatStore(s => s.scopes[tabId]?.mode) ?? defaultTabMode
  const setTabMode = (mode: 'chat' | 'task') => usePetrolChatStore.getState().setMode(tabId, mode)
  // Die Startansicht beim ersten Öffnen festhalten: eine spätere Änderung der Einstellung
  // gilt für neue Tabs, ein offener Tab springt nicht um.
  useEffect(() => {
    if (!usePetrolChatStore.getState().scopes[tabId]) usePetrolChatStore.getState().setMode(tabId, useUIStore.getState().agentTabDefaultMode)
  }, [tabId])

  // Auftragsentwurf und gewähltes Beispiel liegen im Store (überleben den Tab-Wechsel).
  // Solange der Text dem Beispiel entspricht, gelten dessen Voraussetzungen; wer
  // umschreibt, formuliert einen eigenen Auftrag.
  const instruction = scope.draft ?? ''
  const setInstruction = (text: string) => useNoteAgentStore.getState().setDraft(tabId, text)
  const pickedExample = scope.pickedExample ?? null
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [models, setModels] = useState<Array<{ name: string }>>([])
  // Modellwahl und Web-Schalter liegen im Scope (überleben den Tab-Wechsel, wie der Entwurf).
  const prefs = scope.prefs ?? {}
  const setPrefs = (patch: Parameters<ReturnType<typeof useNoteAgentStore.getState>['setPrefs']>[1]) =>
    useNoteAgentStore.getState().setPrefs(tabId, patch)
  const localModel = prefs.localModel ?? ''
  const setLocalModel = (v: string) => setPrefs({ localModel: v })
  const webArmed = prefs.webArmed ?? false
  const setWebArmed = (v: boolean) => setPrefs({ webArmed: v })
  const [shellArmed, setShellArmed] = useState(false)
  const [computerArmed, setComputerArmed] = useState(false)
  const [starting, setStarting] = useState(false)
  const [consentSaveFailed, setConsentSaveFailed] = useState(false)
  useOnChange([vaultPath, shellModule], () => setShellArmed(false))
  useOnChange([vaultPath, computerModule], () => setComputerArmed(false))
  useOnChange([vaultPath, webResearchModule], () => setWebArmed(false))

  // Cloud-Routing: hier zählt ausschließlich das 'note-agent'-Opt-in — der Tab kann
  // nichts anderes als Agent-Läufe starten.
  const agentRoutes = useMemo(() => cloudRoutesForFeature('note-agent', ollama), [ollama])
  const cloudProvider = prefs.cloudProvider ?? null
  const setCloudProvider = (v: CloudProviderId | null) => setPrefs({ cloudProvider: v })
  // Modell-Präzedenz wie in der Macher-Leiste (CLAUDE.md): Auswahl im Tab →
  // Modul-Override → globales Modell.
  // Die Liste gehört zu genau einem Backend (Ollama bzw. LM Studio + Port). Wechselt es,
  // wird neu geladen und die Tab-Auswahl verworfen — sonst setzt „Lokales Modell wählen“
  // ein Modell, das es im aktiven Programm nicht gibt (Codex F15).
  const modelsSource = `${ollama.backend}:${ollama.lmStudioPort}`
  const [loadedSource, setLoadedSource] = useState('')
  // Ladefehler ist nicht „keine Modelle“: gemerkt, angezeigt, bei Fensterfokus neu versucht.
  const [modelsFailed, setModelsFailed] = useState(false)
  const [modelsRetry, setModelsRetry] = useState(0)
  const modelsLoaded = loadedSource === modelsSource
  // Eine Modul-Vorgabe, die der laufende lokale Server nicht anbietet, wird übersprungen (agy F07).
  const modelNames = useMemo(() => models.map(m => m.name), [models])
  const agentModel = resolveAgentModel({
    tabModel: localModel, override: ollama.moduleModelOverrides?.['note-agent'], selected: ollama.selectedModel,
    // Erst urteilen, wenn die Liste zum aktiven Backend gehört — nicht mit der des vorherigen (agy F21).
    backend: ollama.backend, available: modelsLoaded ? modelNames : null
  })
  const effectiveModel = agentModel.model
  // Im Tab gewählter Anbieter gewinnt; sonst der Standardweg. `cloudProvider === null` heißt
  // „im Tab ausdrücklich lokal gewählt“ (Picker, „Lokales Modell wählen“), `undefined` heißt
  // „noch nichts gewählt“ — nur dann greift der Standardweg (Codex F04 bleibt gewahrt).
  const chosenCloudRoute = cloudProvider ? (agentRoutes.find(r => r.provider === cloudProvider) ?? null) : null
  const activeCloudRoute = chosenCloudRoute ?? defaultCloudRoute(agentRoutes, {
    preferred: ollama.defaultCloudProvider,
    localChosen: prefs.cloudProvider === null || !!localModel,
    hasLocalModel: !!effectiveModel?.trim()
  })
  const pickerValue = activeCloudRoute ? activeCloudRoute.sentinel : effectiveModel
  // Ollama-Modelle mit Cloud-Anteil (`…:cloud`) erkennt die App nur am Namen — sie
  // bekommen das Cloud-Etikett, nicht das Rechner-Etikett.
  // LM Studio kennt keine Ollama-Cloud — dort sagt ein Suffix nichts über den Weg.
  const ollamaCloudModel = !activeCloudRoute && ollama.backend !== 'lm-studio' && isCloudModel(effectiveModel)
  const runtimeLabel = localRuntimeName(ollama.backend, ollama.localServer)

  // Modellweg aus dem Main (Codex F15/F26): lokal nur nach Prüfung der Ollama-Metadaten,
  // Cloud auch bei neutral benannten Modellen mit remote_host, LM Studio „nicht geprüft“.
  // Bis die Antwort da ist, gilt nur die Namensregel als vorläufiger Hinweis.
  const consentVersion = useUIStore(s => s.noteAgentCloudConsentVersion)
  const setConsentVersion = useUIStore(s => s.setNoteAgentCloudConsentVersion)
  const routeKey = `${ollama.backend}|${ollama.lmStudioPort ?? ''}|${effectiveModel}|${activeCloudRoute ? `${activeCloudRoute.provider}:${activeCloudRoute.model}` : ''}`
  type Preflight = { key: string; route?: AgentRoute; gate?: { ok: true } | { ok: false; code: 'optin' | 'consent'; error: string }; imageView?: { ok: true; model: string; budget: number } | { ok: false; reason: string } }
  const [preflight, setPreflight] = useState<Preflight | null>(null)
  const preflightReq = useRef(0)
  const runPreflight = useCallback(() => {
    const req = ++preflightReq.current
    if (!effectiveModel && !activeCloudRoute) { setPreflight(null); return }
    setPreflight(p => (p && p.key === routeKey ? p : null))
    window.electronAPI.noteAgentRoutePreflight({
      model: effectiveModel,
      localBackend: ollama.backend === 'lm-studio' ? 'lmstudio' : 'ollama',
      lmStudioPort: ollama.lmStudioPort,
      cloud: activeCloudRoute ? { model: activeCloudRoute.model, provider: activeCloudRoute.provider } : null
    }).then(r => {
      if (req === preflightReq.current && r.success) setPreflight({ key: routeKey, route: r.route, gate: r.gate, imageView: r.imageView })
    }).catch(() => { /* bleibt „wird geprüft“ */ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, consentVersion])
  useEffect(() => { runPreflight() }, [runPreflight])
  useEffect(() => {
    window.addEventListener('focus', runPreflight)
    window.addEventListener('mindgraph:settingsClosed', runPreflight)
    return () => {
      window.removeEventListener('focus', runPreflight)
      window.removeEventListener('mindgraph:settingsClosed', runPreflight)
    }
  }, [runPreflight])
  const preRoute = preflight?.key === routeKey ? preflight.route : undefined
  const preGate = preflight?.key === routeKey ? preflight.gate : undefined
  // Bilder im Anhang (oder ein Ordner, der welche enthalten kann): Die Karte sagt vor dem Start,
  // ob das Modell sie ansieht oder nur erkannten Text bekommt (Codex F20). Befund aus dem Main.
  const preImageView = preflight?.key === routeKey ? preflight.imageView : undefined
  // Während des Laufs gilt nur, was der Lauf selbst beim Start festgestellt hat (Codex F25) —
  // nicht die Vorabprüfung des gerade gewählten Modells. `null` = der Lauf hat keine Bilder geprüft.
  const shownImageView = run.phase === 'running' ? run.imageView : preImageView
  const cloudSelected = preRoute ? preRoute.kind === 'cloud' : (!!activeCloudRoute || ollamaCloudModel)
  const cloudProviderLabel = preRoute?.providerLabel ?? (activeCloudRoute ? CLOUD_PROVIDER_META[activeCloudRoute.provider].label : 'ollama.com')

  // Die Auswahl nur verwerfen, wenn das Backend WIRKLICH gewechselt hat — nicht beim
  // Neu-Einhängen der Ansicht (dann ist die Liste nur leer, die Wahl gilt weiter).
  const prevSource = useRef<string | null>(null)
  useEffect(() => {
    // KI ausgeschaltet: auch der Neuversuch endet, sonst liefe der Zeitgeber weiter (agy F06).
    if (!ollama.enabled) { setModelsFailed(false); return }
    if (modelsLoaded) return
    let cancelled = false
    // Nur beim echten Wechsel zurücksetzen, nicht bei jedem Neuversuch: sonst blinkte der Hinweis
    // alle 10 s und der Zeitgeber wurde jedes Mal neu aufgebaut (agy F22).
    if (prevSource.current !== modelsSource) {
      setModels([])
      setModelsFailed(false)
      if (prevSource.current) setLocalModel('')
    }
    prevSource.current = modelsSource
    ;(async () => {
      try {
        // Ein lokaler Server (LM Studio, PolyStrata, llama.cpp), der nicht läuft oder sein Modell
        // noch lädt (HTTP 503), ist „noch nicht bereit“, nicht „keine Modelle“: sonst blieb der
        // Agent-Tab bis zum Neustart ohne lokales Modell, wenn der Server erst nach der App fertig
        // wurde (1.4.26 mit Mitstarten). Ein laufender Server ohne geladenes Modell (`empty`) gilt
        // dagegen als geladen — dort wird nicht alle 10 s nachgefragt (agy F06).
        let list: Array<{ name: string }> | undefined
        let notReady = false
        if (ollama.backend === 'lm-studio') {
          const result = await window.electronAPI.lmstudioModelsState(ollama.lmStudioPort)
          notReady = result.state === 'unreachable'
          list = result.models
        } else {
          list = await loadOllamaModels()
        }
        if (cancelled) return
        if (Array.isArray(list) && !notReady) { setModels(chatModelsOnly(list)); setLoadedSource(modelsSource); setModelsFailed(false); setNoLocalModel(n => (n === 'notLoaded' ? false : n)) }
        else setModelsFailed(true)
      } catch (e) {
        console.error('[Agent-Tab] Modell-Liste laden fehlgeschlagen:', e)
        if (!cancelled) setModelsFailed(true)
      }
    })()
    return () => { cancelled = true }
  }, [ollama.enabled, ollama.backend, ollama.lmStudioPort, modelsSource, modelsLoaded, modelsRetry])
  useEffect(() => {
    if (!modelsFailed) return
    const retry = () => setModelsRetry(n => n + 1)
    window.addEventListener('focus', retry)
    // Nicht nur bei Fensterfokus: ein großes Modell lädt eine Minute, der Nutzer bleibt im Fenster.
    const timer = setInterval(retry, 10_000)
    return () => { window.removeEventListener('focus', retry); clearInterval(timer) }
  }, [modelsFailed])

  useEffect(() => {
    if (webResearchModule && !webResearchConfig) {
      window.electronAPI.webResearchLoadConfig()
        .then(c => setWebResearchConfig({ provider: c.provider, searxngUrl: c.searxngUrl, hasTavilyKey: c.hasTavilyKey, hasLinkupKey: c.hasLinkupKey }))
        .catch(() => { /* ignorieren */ })
    }
  }, [webResearchModule, webResearchConfig, setWebResearchConfig])

  const webConfigured = !!webResearchConfig && (
    webResearchConfig.provider === 'tavily' ? webResearchConfig.hasTavilyKey :
    webResearchConfig.provider === 'linkup' ? webResearchConfig.hasLinkupKey :
    isWebResearchConfigComplete({ provider: 'searxng', searxngUrl: webResearchConfig.searxngUrl })
  )
  const webProviderLabel = webResearchConfig ? WEB_SEARCH_PROVIDER_META[webResearchConfig.provider].label : ''

  // Bilder: nur „möglich“, wenn Modul an UND Schlüssel hinterlegt — dieselbe Bedingung
  // wie beim Laufstart im Main. Der Schlüssel selbst kommt nie in den Renderer.
  const [imageKey, setImageKey] = useState<'yes' | 'no' | 'unknown' | 'checking'>('no')
  const imageReq = useRef(0)
  // `recheck`: nach dem Schließen der Einstellungen (dort wird der Schlüssel geändert)
  // gilt die alte Zusage nicht mehr, bis die neue Antwort da ist.
  const refreshImageKey = useCallback((recheck = false) => {
    const req = ++imageReq.current
    if (!imageModule) { setImageKey('no'); return }
    if (recheck) setImageKey('checking')
    // Ladefehler heißt „unbekannt“ — weder die alte Zusage noch „kein Schlüssel“.
    window.electronAPI.imageGenHasKey()
      .then(v => { if (req === imageReq.current) setImageKey(v ? 'yes' : 'no') })
      .catch(() => { if (req === imageReq.current) setImageKey('unknown') })
  }, [imageModule])
  const imagesPossible = imageModule && imageKey === 'yes'
  const imageViewRelevant = scope.attachments.some(a => a.kind === 'image' || a.kind === 'folder')
  const imagesUnknown = imageModule && imageKey === 'unknown'
  const imagesChecking = imageModule && imageKey === 'checking'

  // Gedächtnis: leer / gefüllt / wird gekürzt. Neu lesen nach jedem Lauf — „Merken“
  // schreibt in genau diese Notiz.
  type MemoryState = 'empty' | 'filled' | 'long' | 'checking' | 'unknown'
  type MemoryRule = { raw: string; text: string; date?: string }
  const [memory, setMemory] = useState<{ state: MemoryState; relPath: string; vault: string; rules?: MemoryRule[]; rulesHidden?: number; rulesNotInRun?: number; freeLines?: number }>({ state: 'checking', relPath: '', vault: '' })
  const memoryReq = useRef(0)
  const refreshMemory = useCallback(() => {
    const req = ++memoryReq.current
    if (!vaultPath) { setMemory({ state: 'empty', relPath: '', vault: '' }); return }
    // Anderer Vault: sofort „wird geprüft“ statt des alten Stands. Nur die jüngste
    // Antwort zählt, ein Fehler heißt „unbekannt“, nie die alte Zusage.
    setMemory(m => (m.vault === vaultPath ? m : { state: 'checking', relPath: '', vault: vaultPath }))
    window.electronAPI.noteAgentMemoryStatus(vaultPath)
      .then(m => { if (req === memoryReq.current) setMemory({ ...m, vault: vaultPath }) })
      .catch(() => { if (req === memoryReq.current) setMemory({ state: 'unknown', relPath: '', vault: vaultPath }) })
  }, [vaultPath])
  useEffect(() => { refreshMemory() }, [refreshMemory, run.phase])
  // Regelwerk-Ordner des Vaults (Opt-in): nur wenn gewählt, zeigt die Karte eine Zeile.
  const [rulesStatus, setRulesStatus] = useState<{ vault: string; status: AgentRulesFolderStatus }>({ vault: '', status: EMPTY_AGENT_RULES_STATUS })
  const rulesReq = useRef(0)
  const refreshRules = useCallback(() => {
    const req = ++rulesReq.current
    if (!vaultPath) { setRulesStatus({ vault: '', status: EMPTY_AGENT_RULES_STATUS }); return }
    window.electronAPI.noteAgentRulesStatus(vaultPath)
      .then(status => { if (req === rulesReq.current) setRulesStatus({ vault: vaultPath, status }) })
      .catch(() => { if (req === rulesReq.current) setRulesStatus({ vault: vaultPath, status: EMPTY_AGENT_RULES_STATUS }) })
  }, [vaultPath])
  useEffect(() => { refreshRules() }, [refreshRules, run.phase])
  const rules = rulesStatus.vault === (vaultPath ?? '') ? rulesStatus.status : EMPTY_AGENT_RULES_STATUS
  useEffect(() => { refreshImageKey() }, [refreshImageKey, run.phase])
  // Gedächtnis-Anzeige nur für den aktuellen Vault — auch im ersten Render nach einem
  // Wechsel, bevor der Effekt „wird geprüft“ setzt (Codex F18).
  const memoryState: MemoryState = memory.vault === (vaultPath ?? '') ? memory.state : 'checking'
  useEffect(() => {
    const onFocus = () => { refreshMemory(); refreshImageKey(); refreshRules() }
    const onSettingsClosed = () => { refreshMemory(); refreshImageKey(true); refreshRules() }
    const onImageKeyChanged = () => refreshImageKey(true)
    window.addEventListener('focus', onFocus)
    window.addEventListener('mindgraph:settingsClosed', onSettingsClosed)
    window.addEventListener('mindgraph:imageKeyChanged', onImageKeyChanged)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('mindgraph:settingsClosed', onSettingsClosed)
      window.removeEventListener('mindgraph:imageKeyChanged', onImageKeyChanged)
    }
  }, [refreshMemory, refreshImageKey, refreshRules])
  const openMemoryNote = async () => {
    const vp = useNotesStore.getState().vaultPath
    if (!vp || !memory.relPath || memory.vault !== vp) return
    try {
      let note = useNotesStore.getState().getNoteByPath(memory.relPath)
      if (!note) {
        const abs = `${vp}/${memory.relPath}`
        const content = await window.electronAPI.readFile(abs)
        note = await createNoteFromFile(abs, memory.relPath, content)
        useNotesStore.getState().addNote(note)
      }
      useNotesStore.getState().selectNote(note.id)
    } catch (e) {
      console.warn('[Agent-Tab] Gedächtnis-Notiz konnte nicht geöffnet werden:', e)
    }
  }

  // Zielordner-Picker
  const vaultEntries = useContextVaultFiles({ images: true })
  const [targetPickerOpen, setTargetPickerOpen] = useState(false)
  const [targetQuery, setTargetQuery] = useState('')
  const targetWrapRef = useRef<HTMLDivElement>(null)
  const [targetLayout, setTargetLayout] = useState<PickerLayout>({ placement: 'below', maxHeight: 300 })
  const targetMatches = useMemo(() => {
    const q = targetQuery.trim().toLowerCase()
    const folders = vaultEntries.filter(f => f.isFolder)
    const pool = q ? folders.filter(f => f.name.toLowerCase().includes(q) || f.relPath.toLowerCase().includes(q)) : folders
    return pool.slice(0, 8)
  }, [targetQuery, vaultEntries])
  const closeTargetPicker = () => {
    setTargetPickerOpen(false)
    setTargetQuery('')
  }
  const openTargetPicker = () => {
    // Die Zielordner-Zeile steht unter der Karte: nach unten öffnen, solange dort Platz ist —
    // nach oben verdeckte die Auswahl das Eingabefeld.
    const measured = measurePlacement(targetWrapRef.current)
    const rect = targetWrapRef.current?.getBoundingClientRect()
    const below = rect ? window.innerHeight - rect.bottom - 24 : 0
    setTargetLayout(below >= 220 ? { placement: 'below', maxHeight: Math.min(360, below) } : measured)
    setTargetPickerOpen(true)
  }

  const store = useNoteAgentStore.getState
  // Aktive Zeit am Auftrag: läuft ab dem ersten Tastendruck, pausiert, sobald das
  // Fenster in den Hintergrund geht. Grundlage der Wirkungsbilanz.
  const compose = useComposeMeasurement(tabId)
  const [exampleMenuOpen, setExampleMenuOpen] = useState(false)
  const exampleMenuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!exampleMenuOpen) return
    const onDown = (e: MouseEvent) => { if (!exampleMenuRef.current?.contains(e.target as Node)) setExampleMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [exampleMenuOpen])
  const pickExample = (ex: typeof EXAMPLES[number]) => {
    compose.noteTyping()
    setInstruction(t(ex.text))
    useNoteAgentStore.getState().setPickedExample(tabId, { text: t(ex.text), need: ex.need })
    setExampleMenuOpen(false)
    inputRef.current?.focus()
  }
  // Läuft eine Vergleichskampagne und ist ein Fall zugerechnet, wandern die gemessenen
  // Zeiten dieses Laufs zusätzlich als Arbeitssitzungen in den Fall.
  const comparisonCaseId = useComparisonStore(s => s.activeCaseId)
  const busy = run.phase === 'running' || starting
  const hasTask = !!instruction.trim()
  const hasTarget = !!scope.targetFolder

  // Befugnisse: Web schließt Shell und Rechner aus (Main sperrt die Kombination),
  // Shell + Rechner sind kombinierbar.
  // Anzeige UND Start lesen denselben wirksamen Zustand: ein angefragter Schalter zählt
  // nur, solange Modul, Einrichtung und Plattform ihn tragen (Codex F02).
  const computerVerbs = activeComputerVerbs(computerSettings)
  // Fällt die Einrichtung weg, verfällt auch die Anfrage — kommt sie zurück, braucht es
  // einen neuen, bewussten Klick (Codex F12). Bei Web erst, wenn die Konfiguration
  // geladen ist: vorher ist „nicht eingerichtet“ nur „noch nicht gelesen“.
  useEffect(() => { if (webResearchConfig && !webConfigured) setWebArmed(false) }, [webResearchConfig, webConfigured])
  useEffect(() => { if (computerVerbs.length === 0) setComputerArmed(false) }, [computerVerbs.length])
  const webOn = webArmed && webResearchModule && webConfigured
  const shellOn = shellArmed && shellModule && HAS_MAC_TOOLS
  const computerOn = computerArmed && computerModule && computerVerbs.length > 0 && HAS_MAC_TOOLS
  // Externe Werkzeuge (MCP) schließen Web, Shell und Rechner-Steuerung im selben Lauf aus —
  // der Main sperrt die Kombination (docs/codex-collab/mcp-anbindung.md, E9′); die Karte zeigt
  // es vorher, statt den Start scheitern zu lassen.
  const mcpSelected = scope.prefs?.mcpServers ?? []
  const mcpOn = mcpModule && mcpSelected.length > 0
  const setMcpSelected = (ids: string[]) => {
    store().setPrefs(tabId, { mcpServers: ids })
    if (ids.length > 0) { setWebArmed(false); setShellArmed(false); setComputerArmed(false) }
  }
  const webState: PermState = !webResearchModule ? 'modOff' : !webConfigured ? 'setup'
    : webOn && !mcpOn ? 'on' : (shellOn || computerOn || mcpOn) ? 'locked' : 'off'
  const shellState: PermState = !shellModule ? 'modOff' : shellOn && !mcpOn ? 'on' : (webOn || mcpOn) ? 'locked' : 'off'
  const computerState: PermState = !computerModule ? 'modOff' : computerVerbs.length === 0 ? 'setup'
    : computerOn && !mcpOn ? 'on' : (webOn || mcpOn) ? 'locked' : 'off'
  const webLockedBy = [shellOn ? t('aiBar.shell.label') : '', computerOn ? t('aiBar.computer.label') : ''].filter(Boolean).join(' / ')
  // Während ein Lauf arbeitet, zeigt die Karte SEINE Einstellungen — nicht die für den
  // nächsten Lauf. Sonst steht neben „Agent arbeitet“ ein anderes Modell und Web aus.
  const running = run.phase === 'running'
  const runWeb = !!run.webResearch, runShell = !!run.shellAccess, runComputer = !!run.computerAccess
  const shownWebState: PermState = running ? (runWeb ? 'on' : 'off') : webState
  const shownShellState: PermState = running ? (runShell ? 'on' : 'off') : shellState
  const shownComputerState: PermState = running ? (runComputer ? 'on' : 'off') : computerState
  const actsNow = running ? runShell || runComputer : shellOn || computerOn
  const mcpLockReason = mcpOn && !running
    ? (en ? 'External tools exclude web, shell and computer control in the same run — data from another system must not trigger anything else.' : 'Externe Werkzeuge schließen Web, Shell und Rechner-Steuerung im selben Lauf aus — Daten aus einem fremden System sollen nichts anderes auslösen können.')
    : ''
  const lockedReason = mcpLockReason ? mcpLockReason : webState === 'locked'
    ? t('agentCard.permLocked', { a: webLockedBy, b: t('aiBar.web.label') })
    : (shellState === 'locked' || computerState === 'locked')
      ? t('agentCard.permLocked', { a: t('aiBar.web.label'), b: [shellState === 'locked' ? t('aiBar.shell.label') : '', computerState === 'locked' ? t('aiBar.computer.label') : ''].filter(Boolean).join(' / ') })
      : ''
  const lockedReasonId = `agent-card-locked-${tabId}`

  // Voraussetzungen des gewählten Beispiels — gelten nur, solange sein Text unverändert ist.
  const exampleNeed: AgentExampleNeed = pickedExample && pickedExample.text === instruction ? pickedExample.need : 'none'
  const hasFolder = scope.attachments.some(a => a.kind === 'folder')
  // Als Angebot zählen nur PDF und Word; ein Ordner wird zugelassen, sein Inhalt aber nicht geprüft.
  const offerCount = scope.attachments.filter(a => a.kind === 'pdf' || a.kind === 'docx').length
  const docsMissing = (exampleNeed === 'folder' && !hasFolder) || (exampleNeed === 'files2' && !hasFolder && offerCount < 2)
  const docsHint: TranslationKey = exampleNeed === 'folder' ? 'agentCard.docsNeededFolder' : 'agentCard.docsNeededFiles'
  const webMissing = exampleNeed === 'web' && !webOn
  const webHint: TranslationKey = webState === 'modOff' ? 'agentCard.webNeededModule' : webState === 'setup' ? 'agentCard.webNeededSetup' : 'agentCard.webNeeded'
  // Mindmap + Web geht nicht (write_excalidraw fehlt im Web-Lauf) — vor dem Start sagen,
  // nicht erst nach einem verbrauchten Lauf (real 21.10.2026). Nur Hinweis, keine Sperre.
  const mindmapWithWeb = !busy && webOn && asksForMindmap(instruction)
  const webButton: TranslationKey = webState === 'modOff' ? 'agentCard.btnWebModule' : webState === 'setup' ? 'agentCard.btnWebSetup' : 'agentCard.btnWeb'
  // Offene Ergebnis-Karten zuerst entscheiden: ein neuer Lauf ersetzt die Karten, die
  // Dateien blieben ohne Knopf zum Übernehmen im Zwischenspeicher (Codex F35).
  const resultsPending = run.phase === 'review' && [...run.results, ...(run.earlier ?? [])].some(r => r.state === 'pending')
  const gateBlock = preGate && !preGate.ok ? preGate.code : scope.startGate?.code ?? null
  // Frische Installation: KI an, aber kein Modell gewählt — ohne diese Zeile sah die Karte
  // startklar aus, und der Lauf scheiterte erst im Main (Codex F29).
  const modelMissing = !activeCloudRoute && !effectiveModel.trim()
  const canRun = !!vaultPath && !modelMissing && hasTarget && hasTask && !docsMissing && !webMissing && !resultsPending && !gateBlock && !busy

  // Erste Lücke in derselben Reihenfolge wie der Knopftext. Nur sie wird als Fläche
  // hervorgehoben; weitere Lücken tragen nur den Punkt am Label — zwei orange Flächen
  // untereinander lasen sich wie ein Formular voller Fehler (Design-Runde F02).
  type Gap = 'vault' | 'model' | 'pending' | 'consent' | 'optin' | 'task' | 'docs' | 'web' | 'target' | null
  const firstGap: Gap = busy ? null : !vaultPath ? 'vault' : modelMissing ? 'model' : resultsPending ? 'pending'
    : gateBlock === 'consent' ? 'consent' : gateBlock === 'optin' ? 'optin'
    : !hasTask ? 'task' : docsMissing ? 'docs' : webMissing ? 'web' : !hasTarget ? 'target' : null
  // Steht die Lücke sichtbar in der Karte (markierte Zeile mit eigener Handlung), heißt
  // der Knopf schlicht „Starten“ — ein zweiter Knopf „Unterlagen anhängen“ neben „+ Kontext“
  // war doppelt (Nutzer, 04.10.2026). Lücken ohne eigene Zeile nennt weiter der Knopf.

  // Übergabe aus dem Chat (docs/codex-collab/chat-daraus-erstellen.md, F04): Befugnisse
  // wirken sofort und dürfen nicht still aus einem früheren Auftrag mitlaufen — bei jeder
  // neuen Übergabe aus. Ablage und Unterlagen bleiben, werden aber im Hinweis genannt.
  const handover = scope.chatHandover ?? null
  const chatContext = scope.chatContext ?? null
  const [showChatContext, setShowChatContext] = useState(false)
  // Auftragskarte (Entwurf „Petrol Agent Auftrag v2“, 24.11.2026): Einstellungen zugeklappt, als eine
  // Zeile zusammengefasst. null = der Nutzer hat nicht selbst gewählt, dann entscheidet `autoOpen`.
  const [menu, setMenu] = useState<'perms' | 'model' | null>(null)
  // Lücken erst nach einem Startversuch in Warnfarbe zeigen, nicht schon auf der leeren Karte.
  const [tried, setTried] = useState(false)
  // „Erst abstimmen“: Entwurf und Fragen vor dem Bauen. Nicht mit Webrecherche (nicht fortsetzbar).
  const [planFirst, setPlanFirst] = useState(false)
  // Ergebnisformat: „Notiz, Word, Excel“ lässt die übrigen Werkzeugbeschreibungen weg (schnellerer Start).
  const [officeOnly, setOfficeOnly] = useState(false)
  const settingsWrapRef = useRef<HTMLDivElement>(null)
  // Beispiele nur auf Wunsch: offen wirkte die leere Karte überfrachtet (Nutzerbefund 24.11.2026).
  const [showExamples, setShowExamples] = useState(false)
  const localContextTokens = useUIStore(s => s.noteAgentLocalContextTokens)
  useEffect(() => {
    if (!handover) return
    setShellArmed(false)
    setComputerArmed(false)
  }, [handover?.at])

  const submit = async () => {
    if (!canRun || !vaultPath) return
    store().setChatHandover(tabId, null)
    let cloud: { model: string; provider: CloudProviderId } | null = null
    let cloudLabel: string | null = null
    if (activeCloudRoute) {
      cloud = { model: activeCloudRoute.model, provider: activeCloudRoute.provider }
      cloudLabel = activeCloudRoute.label
    }
    setStarting(true)
    // Mit externen Werkzeugen nie zusammen (siehe mcpOn) — auch nicht aus einem gemerkten Schalter.
    const shellAccess = shellOn && !mcpOn
    const computerAccess = computerOn && !mcpOn
    setShellArmed(false)
    setComputerArmed(false)
    const context = chatContext ?? undefined
    try { const ok = await store().startRun(tabId, {
      vaultPath,
      // Der Lauf hat keine Ausgangsnotiz — die Tab-ID ist die Kennung, der Inhalt leer.
      noteId: tabId,
      noteContent: '',
      instruction: instruction.trim(),
      ...(context ? { chatContext: context } : {}),
      model: effectiveModel,
      localBackend: ollama.backend === 'lm-studio' ? 'lmstudio' : 'ollama',
      lmStudioPort: ollama.lmStudioPort,
      cloud,
      cloudLabel,
      webResearch: webOn && !mcpOn,
      planFirst: planFirst && !(webOn && !mcpOn),
      officeOnly: officeOnly && !(webOn && !mcpOn),
      shellAccess,
      computerAccess,
      instructionMs: compose.take(),
      comparisonCaseId: comparisonCaseId ?? undefined
    })
    // Der Verlauf gehört zu genau diesem Start; ein späterer, neu getippter Auftrag startet ohne.
    if (ok && context) { store().setChatContext(tabId, null); setShowChatContext(false) }
    } finally { setStarting(false) }
  }

  // Wechselt nur, wenn es wirklich ein Modell ohne Cloud-Kennung gibt — sonst sagt die
  // Karte das, statt still bei der Cloud zu bleiben (Codex F04).
  const [noLocalModel, setNoLocalModel] = useState<false | 'none' | 'notLoaded'>(false)
  useEffect(() => { if (!cloudSelected) setNoLocalModel(false) }, [cloudSelected])
  const pickLocalModel = () => {
    // Nur Modelle, die das aktive Backend gerade meldet — ein Override, den es dort
    // nicht gibt, ist kein Ziel.
    const available = new Set(models.map(m => m.name))
    const firstLocal = models.find(m => !isCloudModel(m.name))
    const current = effectiveModel
    const currentUsable = !!current && !isCloudModel(current) && available.has(current)
    if (!modelsLoaded) { setNoLocalModel('notLoaded'); setModelsRetry(n => n + 1); return }
    if (!currentUsable && !firstLocal) { setNoLocalModel('none'); return }
    setCloudProvider(null)
    if (!currentUsable && firstLocal) setLocalModel(firstLocal.name)
  }

  // Noch gar kein Weg zur KI: ausgeschaltet, oder eingeschaltet ohne lokales Modell und ohne
  // freigegebenen Anbieter. Dann steht die Einrichtung direkt hier, wo der Nutzer arbeiten
  // wollte — nicht hinter einem Knopf (Nutzerwunsch 13.11.2026). Nach bestandener Einrichtung
  // ändert sich der Store, und der Tab zeigt von selbst Chat und Auftrag.
  // Bei eingeschalteter KI erst urteilen, wenn die lokale Modellliste da ist (kein Aufblitzen).
  const noAiRoute = !hasAiRouteFor('note-agent', ollama) && !hasAiRouteFor('notes-chat', ollama)
  const needsAiSetup = !ollama.enabled || (noAiRoute && (modelsLoaded || modelsFailed) && models.length === 0)
  // Die Ansicht bleibt nach bestandener Einrichtung stehen, bis der Nutzer „Loslegen“ wählt:
  // sonst verschwände die Bestätigung im selben Augenblick, und die Websuche ließe sich hier
  // nicht mehr dazunehmen.
  const [inAiSetup, setInAiSetup] = useState(false)
  useEffect(() => { if (needsAiSetup) setInAiSetup(true) }, [needsAiSetup])
  if (needsAiSetup || inAiSetup) {
    return (
      <div className="agent-view">
        <div className="agent-view-inner">
          <div className="agent-view-setup">
            <h2 className="onboarding-step-title">{t('cloudSetup.inlineTitle')}</h2>
            <p className="onboarding-step-desc">{t('cloudSetup.inlineIntro')}</p>
            <CloudSetup />
            {!needsAiSetup && (
              <div className="onboarding-nav">
                <span />
                <button type="button" className="onboarding-btn-primary" onClick={() => setInAiSetup(false)}>{t('cloudSetup.start')}</button>
              </div>
            )}
            <p className="agent-view-setup-alt">
              {t('cloudSetup.localInstead')}{' '}
              <button type="button" className="cloud-setup-link" onClick={() => openSettingsAt('ai', 'ai-backend')}>
                {t('cloudSetup.localInsteadLink')}
              </button>
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Zusammenfassung der zugeklappten Einstellungen. Was den Rechner verlässt oder vor dem Start
  // gesehen werden muss (Cloud-Weg, Zustimmung, ungeprüfter Weg, fehlende Angabe in den
  // Einstellungen), klappt sie von selbst auf — der Hinweis darf nicht hinter „Ändern“ liegen.
  const summaryRoute = running ? run.route : preRoute
  const summaryOut = summaryRoute ? summaryRoute.kind === 'cloud' : cloudSelected
  const autoOpen = summaryOut || summaryRoute?.kind === 'unverified' || modelMissing || !!gateBlock
  // Während des Laufs zählt, was DIESER Lauf darf — nicht die Schalter für den nächsten: nach dem
  // Start setzt die Karte Shell und Rechner zurück, die Zeile zeigte dann „keine“ neben einem Lauf
  // mit Shell-Zugriff (Codex F07).
  const summaryPerms = [
    (running ? runWeb : webOn) ? t('aiBar.web.label') : '',
    (running ? runShell : shellOn) ? t('aiBar.shell.label') : '',
    (running ? runComputer : computerOn) ? t('aiBar.computer.label') : '',
    ...(running ? (run.mcpServers ?? []) : mcpOn ? mcpSelected : [])
  ].filter(Boolean)
  // Bildinhalt in Suchanfragen stünde bei lokalem Modell sonst nur im zugeklappten Modell-Menü
  // (Codex F05) — daran hängt die Freigabe von describe_image in Web-Läufen, deshalb zusätzlich
  // unter der Karte, aber nur wenn Websuche UND Bilder im Anhang zusammenkommen. Der allgemeine
  // Hinweis zum Bild-Prompt an Google (F06) stand kurz ebenfalls dort und ist wieder entfernt:
  // er erschien bei jedem Auftrag, lenkte ab und war für neue Nutzer unverständlich (Nutzer,
  // 24.11.2026). Er bleibt im Modell-Menü („Bilder“) und unter „Welche Daten wohin gehen“.
  const noteImageViewWeb = imageViewRelevant && !!shownImageView?.ok && (running ? runWeb : webOn)

  const permsText = summaryPerms.length ? summaryPerms.join(', ') : t('agentCard.sumNoPerms')
  const modelText = [
    summaryOut
      ? t('agentCard.sumCloud', { provider: summaryRoute?.providerLabel ?? cloudProviderLabel })
      : summaryRoute?.kind === 'unverified' ? t('agentCard.sumUnverified') : t('agentCard.sumLocal'),
    (running ? run.model : (activeCloudRoute?.model ?? effectiveModel)) || t('agentCard.modelMissing'),
    !summaryOut && summaryRoute?.kind === 'local' && summaryRoute.provider === 'ollama' && localContextTokens > 32_768 ? t('agentCard.sumContext', { n: localContextTokens.toLocaleString(en ? 'en-US' : 'de-DE') }) : '',
    imageViewRelevant && shownImageView ? t(shownImageView.ok ? 'agentCard.sumImagesView' : 'agentCard.sumImagesText') : ''
  ].filter(Boolean).join(' · ')
  // Zwei kleine Menüs unter der Karte (Befugnisse, Modell) statt einer großen Einstellungskarte.
  // Klick daneben oder Escape schließt. Muss beim Modellweg etwas vor dem Start gesehen werden
  // (`autoOpen`), steht der Modell-Block stattdessen fest als Karte da.
  const modelFixed = autoOpen
  const modelOpen = modelFixed || menu === 'model'
  const popoverOpen = menu === 'perms' || (menu === 'model' && !modelFixed)
  useEffect(() => {
    if (!popoverOpen) return
    const onDown = (e: MouseEvent): void => {
      // Außerhalb = weder im Menü noch auf einem der beiden Menüknöpfe. Die fest stehende Modell-Karte
      // (Cloud-Weg) zählt als außerhalb — vorher blieb das Befugnisse-Menü bei einem Klick dorthin offen.
      if (e.target instanceof Element && !e.target.closest('.agent-card.is-details.is-popover, .agent-card-menu-btn')) setMenu(null)
    }
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setMenu(null) }
    // Einfangphase: Die Modellauswahl im Menü entfernt ihren Listeneintrag schon beim Drücken — in der
    // Blasenphase hing das Ziel dann nicht mehr im Menü, und es schloss sich bei jedem Modellwechsel.
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown, true); document.removeEventListener('keydown', onKey) }
  }, [popoverOpen])
  const tryStart = (): void => {
    if (canRun) { setTried(false); void submit(); return }
    setTried(true)
    // Fehlt nur noch der Zielordner, öffnet der Startknopf gleich die Auswahl — der Hinweis
    // darunter wurde übersehen, der Knopf wirkte wie tot (Bedientest 12/2026). Vorbelegt wird
    // weiterhin nichts (Codex F11: Ablage nicht mit der Quelle verwechseln).
    if (buttonLabel === t('agentCard.btnTarget') && !targetPickerOpen) {
      targetWrapRef.current?.scrollIntoView({ block: 'nearest' })
      openTargetPicker()
    }
  }

  // Startknopf: erste Lücke in fester Reihenfolge — Auftrag, dann Zielordner.
  const buttonLabel = busy ? t('aiBar.agent.working')
    : !vaultPath ? t('agentCard.btnNoVault')
    : modelMissing ? t('agentCard.modelMissing')
    : resultsPending ? t('agentCard.btnPending')
    : gateBlock === 'consent' ? t('agentCard.btnConsent')
    : gateBlock === 'optin' ? t('agentCard.btnOptin')
    : !hasTask ? t('agentCard.btnTask')
    : docsMissing ? t('agentCard.btnDocs')
    : webMissing ? t(webButton)
    : !hasTarget ? t('agentCard.btnTarget')
    : t('agentCard.btnStart')

  const ops: string[] = []
  if (shellOn) ops.push(t('agentCard.opShell'))
  if (computerOn) {
    ops.push(t('agentCard.opComputer', { verbs: computerVerbs.map(v => computerVerbLabel(v, en ? 'en' : 'de')).join(', ') }))
    ops.push(t('agentCard.opComputerNote'))
    if (computerVerbs.includes('mail_draft')) ops.push(t('agentCard.opMailDraft'))
  }

  const head = (
    <div className="agent-card-head">
      {/* Im Auftrag ist das Logo die Statusanzeige des Laufs (AgentStatusLogo): Mitte = Agent,
          oben = Auftrag, unten links = Unterlagen, unten rechts = Ergebnis. Ein eigenes Logo des
          Nutzers und der Chat bleiben beim stillen Zeichen. */}
      {customLogo || tabMode === 'chat' ? (
        <span className="agent-card-logo" aria-hidden="true">
          {customLogo
            ? <img src={customLogo} width="30" height="30" alt="" />
            : <MindGraphLogo size={30} />}
        </span>
      ) : (
        <span className="agent-card-logo">
          <AgentStatusLogo
            size={30}
            phase={starting ? 'running' : run.phase}
            steps={run.steps}
            hasTask={hasTask}
            hasDocs={scope.attachments.length > 0}
            hasTarget={hasTarget}
            hasResult={run.results.length > 0}
            labels={{
              idle: t('agentLogo.idle'), read: t('agentLogo.read'), write: t('agentLogo.write'),
              think: t('agentLogo.think'), done: t('agentLogo.done')
            }}
          />
        </span>
      )}
      <div className="agent-card-head-text">
        {/* Ein Titel für beide Ansichten, der Modus steht im Umschalter; der Untertitel ist
            einzeilig, damit der Kopf beim Umschalten nicht springt (Optikprüfung F01/F02). */}
        <h2 className="agent-view-title">{t(tabMode === 'chat' ? 'agentTab.titleChat' : 'agentTab.title')}</h2>
        <p className="agent-card-tagline" title={t(tabMode === 'chat' ? 'petrolChat.tagline' : 'agentCard.tagline')}>
          {t(tabMode === 'chat' ? 'petrolChat.tagline' : 'agentCard.tagline')}
        </p>
      </div>
      <div className="agent-mode-switch" role="radiogroup" aria-label={t('petrolChat.modeLabel')}>
        {(['chat', 'task'] as const).map(m => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={tabMode === m}
            className={tabMode === m ? 'is-on' : ''}
            data-label={t(m === 'chat' ? 'petrolChat.modeChat' : 'petrolChat.modeTask')}
            onClick={() => setTabMode(m)}
          >
            {t(m === 'chat' ? 'petrolChat.modeChat' : 'petrolChat.modeTask')}
          </button>
        ))}
      </div>
    </div>
  )

  if (tabMode === 'chat') {
    return (
      <div className="agent-view is-chat">
        <div className="agent-view-inner is-chat">
          {head}
          <PetrolChat tabId={tabId} onSwitchToTask={() => setTabMode('task')} />
        </div>
      </div>
    )
  }

  return (
    <div className="agent-view">
      <div className={`agent-view-inner ${run.phase === 'idle' && !starting ? 'is-idle' : ''}`}>
        {head}

        <div className="agent-card">
          {/* Zwei Spalten auf breiten Fenstern: links Auftrag + Beispiele, rechts die
              Bedingungen des Laufs. Schmal liegen beide untereinander. */}
          <div className="agent-card-main">
          {/* Übergabe aus dem Chat: was jetzt zu tun ist und was übernommen wurde (F02/F04/F05). */}
          {handover && run.phase === 'idle' && (
            <div className="agent-card-handover" role="status">
              <div className="agent-card-handover-text">
                <strong>{t('petrolChat.handoverTitle')}</strong>
                <span>{t(handover.kind === 'research' ? 'petrolChat.handoverResearchSteps' : 'petrolChat.handoverSteps')}</span>
                {scope.targetFolder && <span>{t('petrolChat.handoverTarget', { folder: scope.targetFolder })}</span>}
                {scope.attachments.length > 0 && <span>{t('petrolChat.handoverDocs', { n: scope.attachments.length })}</span>}
                <span>{t(handover.kind === 'research' || handover.web ? 'petrolChat.handoverResearchReset' : 'petrolChat.handoverReset')}</span>
                {handover.clipped && <span>{t('petrolChat.handoverClipped')}</span>}
              </div>
              <button type="button" className="agent-card-link-btn" onClick={() => store().setChatHandover(tabId, null)}>{t('petrolChat.handoverDismiss')}</button>
            </div>
          )}
          {/* Chatverlauf als Kontext (chat-uebergabe-kontext.md, A/F09): sichtbar, abwählbar, mit
              Empfänger beim Cloud-Weg — bleibt auch nach „Hinweis schließen“, bis gestartet. */}
          {chatContext && run.phase === 'idle' && (
            <div className="agent-card-chatcontext">
              <span>{t('petrolChat.contextAttached')}</span>
              {cloudSelected && <span className="is-out">{t('petrolChat.contextCloud', { provider: cloudProviderLabel })}</span>}
              <div className="agent-card-chatcontext-actions">
                <button type="button" className="agent-card-link-btn" aria-expanded={showChatContext} onClick={() => setShowChatContext(v => !v)}>{t(showChatContext ? 'petrolChat.contextHide' : 'petrolChat.contextShow')}</button>
                <button type="button" className="agent-card-link-btn" onClick={() => { store().setChatContext(tabId, null); setShowChatContext(false) }}>{t('petrolChat.contextRemove')}</button>
              </div>
              {showChatContext && <pre className="agent-card-chatcontext-text">{chatContext}</pre>}
            </div>
          )}
          {/* Auftrag */}
          <div className={`agent-card-task ${hasTask ? '' : 'is-missing'}`}>
            <div className="agent-card-task-top">
              <textarea
                ref={inputRef}
                className="agent-card-input"
                placeholder={t('agentCard.inputPlaceholder')}
                aria-label={t('agentCard.inputLabel')}
                value={instruction}
                onChange={e => { compose.noteTyping(); setInstruction(e.target.value) }}
                rows={3}
                disabled={busy}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); tryStart() }
                }}
              />
            </div>
            <div className="agent-card-task-foot">
              <span className="agent-card-help">{t(planFirst && !(webOn && !mcpOn) ? 'agentCard.inputHelpPlan' : 'agentCard.inputHelp')}</span>
              {!hasTask && !busy && (
                <button type="button" className="agent-card-link-btn" aria-expanded={showExamples} onClick={() => setShowExamples(v => !v)}>
                  {t(showExamples ? 'agentCard.examplesHide' : 'agentCard.examplesShow')}
                </button>
              )}
              {/* Rückweg zu den Beispielen — nur solange der Text ein unverändertes Beispiel
                  ist; einen eigenen Entwurf ersetzt ein Klick nicht (Design-Runde F04). */}
              {hasTask && !busy && pickedExample?.text === instruction && (
                <div className="agent-card-example-switch" ref={exampleMenuRef}>
                  <button
                    type="button"
                    className="agent-card-link-btn"
                    aria-expanded={exampleMenuOpen}
                    onClick={() => setExampleMenuOpen(v => !v)}
                  >
                    {t('agentCard.otherExample')}
                  </button>
                  {exampleMenuOpen && (
                    <div className="agent-card-example-menu" role="menu" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setExampleMenuOpen(false) } }}>
                      {EXAMPLES.map(ex => (
                        <button key={ex.text} type="button" role="menuitem" className="agent-card-example-menu-item" onClick={() => pickExample(ex)}>
                          <span className="agent-card-example-icon is-small" aria-hidden="true"><ExampleGlyph icon={ex.icon} /></span>
                          {t(ex.title)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          </div>

          {/* Leiste: die zwei Pflichtangaben stehen dort, wo gestartet wird. Der Zielordner ist die
              Ablage, nicht die Datenquelle (Codex F11) — kein automatischer Vorschlag. */}
          <div className="agent-card-bar">
            <div className="agent-card-bar-docs">
              <ContextAttachmentRow
                attachments={scope.attachments}
                onAttachDialog={() => void store().attachFromDialog(tabId)}
                onAttachFolderDialog={() => void store().attachFolderFromDialog(tabId)}
                onAttachVaultFile={rel => { if (vaultPath) void store().attachVaultPath(tabId, vaultPath, rel) }}
                onDetach={id => void store().detach(tabId, id)}
                disabled={busy}
                attachError={scope.attachError}
                cloudSelected={false}
                allowImages
                label={t('agentCard.barDocs')}
                addTitle={t('agentCard.barDocsTitle')}
                iconOnly
              />
            </div>
            <label className={`agent-card-result-format ${webOn && !mcpOn ? 'is-off' : ''}`} title={t(webOn && !mcpOn ? 'agentCard.resultFormatWebTitle' : 'agentCard.resultFormatTitle')}>
              {t('agentCard.resultFormat')}
              <select value={officeOnly && !(webOn && !mcpOn) ? 'office' : 'all'} disabled={busy || (webOn && !mcpOn)} onChange={e => setOfficeOnly(e.target.value === 'office')}>
                <option value="all">{t('agentCard.resultFormatAll')}</option>
                <option value="office">{t('agentCard.resultFormatOffice')}</option>
              </select>
            </label>
            <label className={`agent-card-plan-first ${webOn && !mcpOn ? 'is-off' : ''}`} title={t(webOn && !mcpOn ? 'agentCard.planFirstWebTitle' : 'agentCard.planFirstTitle')}>
              <input type="checkbox" checked={planFirst && !(webOn && !mcpOn)} disabled={busy || (webOn && !mcpOn)} onChange={e => setPlanFirst(e.target.checked)} />
              {t('agentCard.planFirst')}
            </label>
            <button type="button" className={`agent-card-start ${busy ? '' : 'is-ready'}`} onClick={tryStart} disabled={busy}>
              {busy ? t('aiBar.agent.working') : t('agentCard.btnStart')}{canRun && <span className="agent-card-kbd"> {SUBMIT_KEYS}</span>}
            </button>
          </div>
          {tried && !canRun && !busy && <p className="agent-card-bar-error" role="alert">{buttonLabel}</p>}

          {docsMissing && !busy && <p className={tried ? 'agent-card-bar-error' : 'agent-card-bar-hint'}>{t(docsHint)}</p>}
        </div>

        {/* Unter der Karte, leise: wohin das Ergebnis geht (links) und womit der Lauf arbeitet (rechts).
            Der Zielordner ist die Ablage, nicht die Datenquelle (Codex F11) — deshalb ausdrücklich
            beschriftet und getrennt vom „+ Unterlagen“ in der Karte. */}
        <div className="agent-card-under-wrap" ref={settingsWrapRef}>
        <div className="agent-card-under">
          <div className="agent-card-under-target">
            <span className={`agent-card-under-label ${tried && !hasTarget ? 'is-missing' : ''}`}>{t('agentCard.underTarget')}</span>
            <div className="ai-bar-context-picker-wrap" ref={targetWrapRef}>
              {hasTarget && (() => {
                const p = splitTargetPath(scope.targetFolder ?? '')
                return (
                  <span className="agent-card-target" title={scope.targetFolder ?? ''}>
                    <FolderGlyph size={13} />
                    <span className="agent-card-target-name">{p.name}</span>
                    {p.parent && <span className="agent-card-target-parent">in {p.deeper ? '… / ' : ''}{p.parent}</span>}
                  </span>
                )
              })()}
              <button
                type="button"
                className={hasTarget ? 'agent-card-link-btn' : `agent-card-under-pick ${tried ? 'is-missing' : ''}`}
                onClick={() => (targetPickerOpen ? closeTargetPicker() : openTargetPicker())}
                disabled={busy}
                aria-expanded={targetPickerOpen}
                title={hasTarget ? undefined : t('agentCard.targetHelp')}
              >
                {hasTarget ? t('agentCard.targetChange') : <><FolderGlyph size={13} /> {t('agentCard.targetPick')} <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg></>}
              </button>
              {targetPickerOpen && (
                <div
                  className={`ai-bar-context-picker agent-card-picker ${targetLayout.placement === 'below' ? 'is-below' : ''}`}
                  style={{ ['--picker-max-height' as string]: `${targetLayout.maxHeight}px` }}
                >
                  <input
                    autoFocus
                    className="ai-bar-context-search"
                    placeholder={t('aiBar.target.searchPlaceholder')}
                    value={targetQuery}
                    onChange={e => setTargetQuery(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); closeTargetPicker() } }}
                  />
                  <div className="ai-bar-context-results">
                    {targetMatches.map(f => (
                      <button
                        key={f.relPath}
                        type="button"
                        className="ai-bar-context-result"
                        onClick={() => { store().setTargetFolder(tabId, f.relPath); closeTargetPicker() }}
                        title={f.relPath}
                      >
                        <span className="ai-bar-context-result-name">{f.name}</span>
                        <span className="ai-bar-context-result-path">{f.relPath}</span>
                      </button>
                    ))}
                    {targetMatches.length === 0 && (
                      <div className="ai-bar-context-empty">{t('aiBar.context.noResults')}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="agent-card-under-menus">
            <div className="agent-card-menu">
              <button type="button" className={`agent-card-menu-btn ${webMissing ? 'is-missing' : ''}`} aria-expanded={menu === 'perms'} onClick={() => setMenu(m => (m === 'perms' ? null : 'perms'))}>
                <span className="agent-card-menu-btn-kind">{t('agentCard.rowPerms')}</span>
                <span className="agent-card-menu-btn-text">{permsText}</span>
                <MenuChevron />
              </button>
              <div className="agent-card is-details is-popover is-perms" hidden={menu !== 'perms'}>
                <div className="agent-card-side">
                {/* Befugnisse */}
                <div className={`agent-card-row is-two-col ${firstGap === 'web' ? 'is-missing' : webMissing ? 'is-gap' : ''}`}>
                  <span className="agent-card-label">{t('agentCard.rowPerms')}{webMissing && <> &#9679;</>}</span>
                  <div className="agent-card-value">
                    <div className="agent-card-perms is-grouped">
                      <div className="agent-card-perm-group">
                        <span className="agent-card-perm-kind">{t('agentCard.permsRead')}</span>
                      <PermToggle
                        label={t('aiBar.web.label')}
                        state={shownWebState}
                        reasonId={lockedReasonId}
                        disabled={busy}
                        onToggle={() => { setWebArmed(!webArmed); setShellArmed(false); setComputerArmed(false) }}
                        onSetup={() => openPermSetup(webState, 'web-research', 'ai-webresearch')}
                      />
                      {mcpModule && (
                        <McpServerPicker
                          selected={mcpSelected}
                          onChange={setMcpSelected}
                          disabled={busy}
                          en={en}
                          onOpenSettings={() => openSettingsAt('ai', 'ai-mcp')}
                          runningServers={running ? (run.mcpServers ?? []) : undefined}
                        />
                      )}
                      </div>
                      {HAS_MAC_TOOLS && (
                        <div className="agent-card-perm-group is-act">
                          <span className="agent-card-perm-kind">{t('agentCard.permsAct')}</span>
                          <PermToggle
                            label={t('aiBar.shell.label')}
                            state={shownShellState}
                            reasonId={lockedReasonId}
                            disabled={busy}
                            onToggle={() => { setShellArmed(v => !v); setWebArmed(false) }}
                            onSetup={() => openPermSetup(shellState, 'agent-shell', 'ai-agentshell')}
                          />
                          <PermToggle
                            label={t('aiBar.computer.label')}
                            state={shownComputerState}
                            reasonId={lockedReasonId}
                            disabled={busy}
                            onToggle={() => { setComputerArmed(v => !v); setWebArmed(false) }}
                            onSetup={() => openPermSetup(computerState, 'agent-computer', 'ai-agentcomputer')}
                          />
                                          </div>
                      )}
                    </div>
                    {webMissing && <span className={firstGap === 'web' ? 'agent-card-missing-title' : 'agent-card-help'}>{t(webHint)}</span>}
                    {mindmapWithWeb && <span className="agent-card-help">{t('agentCard.mindmapNoWeb')}</span>}
                    {lockedReason && <span id={lockedReasonId} className="agent-card-muted">{lockedReason}</span>}
                    {/* Die Warnung „handelt sofort“ steht einmal, unter der Karte. Im Menü stand sie als roter
                        Kasten ein zweites Mal — doppelt und überladen (Nutzer, 24.11.2026). Hier bleibt nur,
                        was dort fehlt: dass die App beim Start einmal fragt; die Vorgänge im Einzelnen als Tooltip. */}
                    {actsNow && <span className="agent-card-muted" title={ops.join('\n')}>{t('agentCard.askAtStart')}</span>}
                  </div>
                </div>

                </div>
              </div>
            </div>
            <button type="button" className="agent-card-menu-btn" aria-expanded={modelOpen} disabled={modelFixed} onClick={() => setMenu(m => (m === 'model' ? null : 'model'))}>
              <span className={`agent-card-menu-btn-text ${summaryOut ? 'is-out' : ''}`}>{modelText}</span>
              {!modelFixed && <MenuChevron />}
            </button>
          </div>
        </div>

        <div className={`agent-card is-details ${modelFixed ? '' : 'is-popover'}`} hidden={!modelOpen}>
          <div className="agent-card-side">
          {/* Modell + Datenwege nach Weg, nicht nach Hersteller. Vor dem Lauf zeigt die Karte die
              Vorabprüfung, während des Laufs ausschließlich den beim Start gespeicherten Befund. */}
          <div className={`agent-card-row is-two-col ${modelMissing && !running ? 'is-missing' : ''}`}>
            <span className="agent-card-label">{t('agentCard.rowModel')}{modelMissing && !running && <> &#9679;</>}</span>
            <div className="agent-card-value">
              {running
                ? <span className="agent-card-running-model">{run.model}</span>
                : (
                  <ModelPicker
                    value={pickerValue}
                    models={[...agentRoutes.map(r => ({ name: r.sentinel })), ...models]}
                    onChange={name => {
                      const provider = cloudProviderForSentinel(name)
                      if (provider) setCloudProvider(provider)
                      else { setCloudProvider(null); setLocalModel(name) }
                    }}
                    getLabel={name => agentRoutes.find(r => r.sentinel === name)?.label ?? name}
                    ariaLabel={t('aiBar.model')}
                    disabled={busy}
                    maxWidth={360}
                  />
                )}
              {!running && modelsFailed && <span className="agent-card-help">{t('agentCard.modelsNotLoaded', { runtime: runtimeLabel })}</span>}
              {!running && agentModel.skippedOverride && !!effectiveModel && !activeCloudRoute && (
                <span className="agent-card-help">{t('agentCard.overrideSkipped', { override: agentModel.skippedOverride, runtime: runtimeLabel, model: effectiveModel })}</span>
              )}
              {!running && modelMissing && (
                <span className="agent-card-missing-line">
                  <span className="agent-card-missing-title">{t('agentCard.modelMissing')}</span>
                  <button type="button" className="agent-card-link-btn is-strong" onClick={() => openSettingsAt('ai', 'ai-default-model')}>
                    {t('agentCard.setupAi')}
                  </button>
                  <button type="button" className="agent-card-link-btn is-strong" onClick={() => useUIStore.getState().setCloudSetupOpen(true)}>
                    {t('cloudSetup.entry')}
                  </button>
                </span>
              )}
              {/* Ohne Modell gibt es keinen Weg zu prüfen — sonst bliebe „wird geprüft …“ stehen. */}
              {(running || !modelMissing) && (() => {
                const route = running ? run.route : preRoute
                const webShown = running ? runWeb : webOn
                return (
                  <>
                    <div className="agent-card-tags">
                      {!route
                        ? <span className="agent-card-route is-muted">{t('agentCard.routeChecking')}</span>
                        : route.kind === 'local'
                          ? <span className="agent-card-route">{t('agentCard.routeVerified', { runtime: route.providerLabel })}</span>
                          : route.kind === 'cloud'
                            ? <span className="agent-card-route is-out">{t('agentCard.routeCloud', { provider: route.providerLabel })}</span>
                            : <span className="agent-card-route is-muted">{route.provider === 'lmstudio' ? t('agentCard.routeLmStudio', { runtime: localServerName(ollama.localServer) }) : t('agentCard.routeLocal', { runtime: route.providerLabel })}</span>}
                      {webShown && webProviderLabel && (
                        <span className="agent-card-route is-out">{t('agentCard.routeWeb', { provider: webProviderLabel })}</span>
                      )}
                    </div>
                    {route?.kind === 'cloud' && (
                      <div className="agent-card-cloud-note">
                        <span>{t('agentCard.cloudShort', { provider: route.providerLabel })}</span>
                        {!running && (
                          <button type="button" className="agent-card-link-btn is-strong" onClick={pickLocalModel} disabled={busy}>
                            {t('agentCard.pickLocal')}
                          </button>
                        )}
                        {!running && noLocalModel && <span className="agent-card-no-local">{t(noLocalModel === 'notLoaded' ? 'agentCard.modelsNotLoaded' : 'agentCard.noLocalModel', { runtime: runtimeLabel })}</span>}
                      </div>
                    )}
                    {route?.kind === 'unverified' && <span className="agent-card-help">{t('agentCard.unverifiedShort')}</span>}
                    {!running && gateBlock === 'consent' && route?.kind === 'cloud' && (
                      <div className="agent-card-consent">
                        <strong>{t('agentCard.consentTitle')}</strong>
                        <span>{t('agentCard.consentBody', { provider: route.providerLabel })}</span>
                        <button
                          type="button"
                          className="agent-card-btn"
                          onClick={async () => {
                            const vorher = useUIStore.getState().noteAgentCloudConsentVersion
                            setConsentVersion(NOTE_AGENT_CLOUD_CONSENT_VERSION)
                            setConsentSaveFailed(false)
                            // Der Main liest die Zustimmung aus ui-settings.json — erst schreiben, dann neu prüfen.
                            // Scheitert das Schreiben, Store zurück und Sperre stehen lassen (Codex F21).
                            const ok = await flushUISettings()
                            if (!ok) {
                              setConsentVersion(vorher)
                              setConsentSaveFailed(true)
                              return
                            }
                            useNoteAgentStore.setState(st => {
                              const sc = st.scopes[tabId]
                              return sc ? { scopes: { ...st.scopes, [tabId]: { ...sc, startGate: null } } } : {}
                            })
                            runPreflight()
                          }}
                        >
                          {t('agentCard.consentButton')}
                        </button>
                        {consentSaveFailed && <span className="agent-card-no-local">{t('agentCard.consentSaveFailed')}</span>}
                      </div>
                    )}
                    {!running && gateBlock === 'optin' && (
                      <div className="agent-card-consent">
                        <span>{t('agentCard.optinMissing', { provider: route?.providerLabel ?? cloudProviderLabel })}</span>
                        <button type="button" className="agent-card-link-btn is-strong" onClick={() => openSettingsAt('ai', 'ai-openrouter')}>
                          {t('agentCard.optinLink')}
                        </button>
                      </div>
                    )}
                    {/* Welche Daten wohin gehen — nach Empfänger, nur die in diesem Lauf möglichen
                        Wege (Codex F23–F25, F29–F31). Standardmäßig zu; die Kurzzeile oben bleibt. */}
                    <details className="agent-card-flows">
                      <summary>{t('agentCard.flowsTitle')}</summary>
                      <dl>
                        <dt>{t(
                          !route || route.kind === 'unverified' ? 'agentCard.flowModelUnverified'
                          : route.kind === 'cloud' ? 'agentCard.flowModelCloud' : 'agentCard.flowModelLocal',
                          { provider: route?.provider === 'lmstudio' && route.kind !== 'local' ? localServerName(ollama.localServer) : route?.providerLabel ?? runtimeLabel }
                        )}</dt>
                        <dd>{t('agentCard.flowModelBody')}</dd>
                        {webShown && (<>
                          <dt>{t('agentCard.flowWebHead')}</dt>
                          <dd>{t('agentCard.flowWebBody', { provider: webProviderLabel || '—' })}</dd>
                        </>)}
                        {imageViewRelevant && shownImageView?.ok && (<>
                          <dt>{t('agentCard.flowImageViewHead')}</dt>
                          <dd>{t('agentCard.flowImageViewBody')}</dd>
                        </>)}
                        {imagesPossible && (<>
                          <dt>{t('agentCard.flowImagesHead')}</dt>
                          <dd>{t('agentCard.flowImagesBody')}</dd>
                        </>)}
                        {(running ? runShell : shellOn) && (<>
                          <dt>{t('agentCard.flowShellHead')}</dt>
                          <dd>{t(shellNetwork ? 'agentCard.flowShellNet' : 'agentCard.flowShellNoNet')}</dd>
                        </>)}
                        {(running ? runComputer : computerOn) && computerVerbs.includes('mail_draft') && (<>
                          <dt>{t('agentCard.flowMailHead')}</dt>
                          <dd>{t('agentCard.flowMailBody')}</dd>
                        </>)}
                        {(running ? (run.mcpServers?.length ?? 0) > 0 : mcpOn) && (<>
                          <dt>{en ? 'External tools (MCP)' : 'Externe Werkzeuge (MCP)'}</dt>
                          <dd>{en
                            ? 'Search terms and filters the agent passes to the selected tools go to those systems; their answers go to the model like everything else the agent reads. A local program runs in a sandbox (no network unless allowed); a network server receives the requests at its address.'
                            : 'Suchbegriffe und Filter, die der Agent an die gewählten Werkzeuge gibt, gehen an diese Systeme; deren Antworten gehen wie alles Gelesene an das Modell. Ein lokales Programm läuft in einer Sandbox (ohne Netz, sofern nicht erlaubt); ein Server über das Netz bekommt die Anfragen an seiner Adresse.'}</dd>
                        </>)}
                        <dt>{t('agentCard.flowLocalHead')}</dt>
                        <dd>{t('agentCard.flowLocalBody')}</dd>
                      </dl>
                    </details>
                  </>
                )
              })()}
            </div>
          </div>

          {/* Kontextfenster: nur für lokale Ollama-Modelle, dort setzt die App es selbst. */}
          {!running && summaryRoute?.kind === 'local' && !activeCloudRoute && ollama.backend !== 'lm-studio' && (
            <ContextWindowRow model={effectiveModel} disabled={busy} />
          )}

          {imageViewRelevant && shownImageView !== null && (
            <div className="agent-card-row is-two-col">
              <span className="agent-card-label">{t('agentCard.rowImageView')}</span>
              <span className={`agent-card-value ${shownImageView?.ok ? '' : 'agent-card-muted'}`}>
                {!shownImageView
                  ? t('agentCard.imageViewChecking')
                  : shownImageView.ok
                    ? <>{t('agentCard.imageViewYes', { n: shownImageView.budget })}{(running ? runWeb : webOn) && <> <span className="agent-card-out-text">{t('agentCard.imageViewWeb')}</span></>}</>
                    : <>{t('agentCard.imageViewNo')} <span className="agent-card-help">{shownImageView.reason}</span></>}
              </span>
            </div>
          )}
          {imagesChecking && (
            <div className="agent-card-row is-two-col">
              <span className="agent-card-label">{t('agentCard.rowImages')}</span>
              <span className="agent-card-value agent-card-muted">{t('agentCard.imagesChecking')}</span>
            </div>
          )}
          {imagesUnknown && (
            <div className="agent-card-row is-two-col">
              <span className="agent-card-label">{t('agentCard.rowImages')}</span>
              <span className="agent-card-value agent-card-muted">{t('agentCard.imagesUnknown')}</span>
            </div>
          )}
          {imagesPossible && (
            <div className="agent-card-row is-two-col">
              <span className="agent-card-label">{t('agentCard.rowImages')}</span>
              <span className="agent-card-value agent-card-out-text">{t('agentCard.images')}</span>
            </div>
          )}

          {/* Gedächtnis: nur „wird berücksichtigt“, wenn es Inhalt gibt — eine leere Notiz
              erzeugt keinen Gedächtnisblock im Lauf. Leer (und während der Prüfung) entfällt
              die Zeile: sie hätte nichts zu tun (Design-Runde F08). „Unbekannt“ bleibt sichtbar. */}
          {rules.state !== 'off' && (
          <div className="agent-card-row is-two-col">
            <span className="agent-card-label">{t('agentCard.rowRules')}</span>
            <div className="agent-card-value">
              {rules.state === 'ok' && <span>{t('agentCard.rulesOk', { folder: rules.folder, n: rules.ruleCount })}</span>}
              {rules.state === 'ok' && <span className="agent-card-help">{t('agentCard.rulesWeb')}</span>}
              {rules.state === 'ok' && rules.cut > 0 && <span className="agent-card-warn-text">{t('agentCard.rulesCut', { n: rules.cut })}</span>}
              {rules.state === 'folder-missing' && <span className="agent-card-warn-text">{t('agentCard.rulesFolderMissing', { folder: rules.folder })}</span>}
              {rules.state === 'no-rules' && <span className="agent-card-warn-text">{t('agentCard.rulesNoRules', { folder: rules.folder })}</span>}
            </div>
          </div>
          )}
          {memoryState !== 'empty' && memoryState !== 'checking' && (
          <div className="agent-card-row is-two-col">
            <span className="agent-card-label">{t('agentCard.rowMemory')}</span>
            <div className="agent-card-value">
              {memoryState === 'unknown' && <span className="agent-card-muted">{t('agentCard.memUnknown')}</span>}
              {/* Die Regeln selbst zeigen: „wird berücksichtigt“ sagte nicht, was jeder Lauf mitbekommt. */}
              {(memory.rules?.length ?? 0) > 0 && (
                <ul className="agent-card-mem-rules">
                  {memory.rules!.map(rule => (
                    <li key={rule.raw} className="agent-card-mem-rule">{rule.text}</li>
                  ))}
                </ul>
              )}
              {(memory.freeLines ?? 0) > 0 && <span className="agent-card-help">{t('agentCard.memFreeText', { n: memory.freeLines ?? 0 })}</span>}
              {memoryState === 'long' && <span className="agent-card-warn-text">{t('agentCard.memLong')}</span>}
              {(memory.rulesHidden ?? 0) > 0 && <span className="agent-card-help">{t('agentCard.memMore', { n: memory.rulesHidden ?? 0 })}</span>}
              {(memory.rulesNotInRun ?? 0) > 0 && <span className="agent-card-warn-text">{t('agentCard.memNotInRun', { n: memory.rulesNotInRun ?? 0 })}</span>}
              {(memoryState === 'filled' || memoryState === 'long') && (
                <span className="agent-card-help">
                  {t('agentCard.memApplies')}{' '}
                  <button type="button" className="agent-card-link-btn" onClick={() => void openMemoryNote()}>{t('agentCard.memView')}</button>
                </span>
              )}
            </div>
          </div>
          )}
          </div>
        </div>

        </div>

        <div className="agent-card-footer">
          <div className="agent-card-footer-text">
            <span className="agent-card-promise">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>
              </svg>
              {t('agentCard.footer')}
            </span>
            {actsNow && <span className="agent-card-acts-title">{t('agentCard.footerActsNow')}</span>}
            {noteImageViewWeb && <span className="agent-card-out-text">{t('agentCard.rowImageView')}: {t('agentCard.imageViewWeb')}</span>}
            {!cloudSelected && <span>{t('agentCard.duration')}</span>}
          </div>
        </div>

        {/* Beispiele nur im leeren Zustand: ein Klick füllt den Text, Unterlagen hängt
            der Nutzer selbst an — ein Beispiel kennt seine Dateien nicht. */}
        {!hasTask && !busy && showExamples && (
          <div className="agent-card-examples">
            <span className="agent-card-eyebrow">{t('agentCard.examplesTitle')}</span>
            <div className="agent-card-examples-grid">
              {EXAMPLES.map(ex => (
                <button
                  key={ex.text}
                  type="button"
                  className="agent-card-example"
                  onClick={() => pickExample(ex)}
                >
                  <span className="agent-card-example-icon" aria-hidden="true"><ExampleGlyph icon={ex.icon} /></span>
                  <span className="agent-card-example-body">
                    <span className="agent-card-example-title">{t(ex.title)}</span>
                    <span className="agent-card-example-meta">
                      {t(ex.docs)} <span aria-hidden="true">&rarr;</span> <span className="is-accent">{t(ex.result)}</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}


        <AgentRunPanel
          run={run}
          onCancel={() => store().cancelRun(tabId)}
          onAccept={(id, openAfter) => void store().acceptResult(tabId, id, openAfter)}
          onDiscard={id => void store().discardResult(tabId, id)}
          onPreview={id => store().previewResult(tabId, id)}
          onDismiss={() => store().dismissRun(tabId)}
          onContinue={answer => store().continueRun(tabId, answer)}
          onInterject={text => store().interjectRun(tabId, text)}
          onRemember={async text => {
            if (!vaultPath) return { success: false, error: 'Kein Vault geöffnet' }
            const res = await window.electronAPI.noteAgentRemember(vaultPath, text)
            refreshMemory()
            return res
          }}
        />
      </div>
    </div>
  )
}
