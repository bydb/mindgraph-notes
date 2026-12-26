import type { FileStatsResult } from '../shared/types'
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { isUpdateCheckDisabledByEnv } from '../shared/updateCheckPolicy'

contextBridge.exposeInMainWorld('electronAPI', {
  // Settings / Vault Persistenz
  getLastVault: () => ipcRenderer.invoke('get-last-vault'),
  setLastVault: (vaultPath: string) => ipcRenderer.invoke('set-last-vault', vaultPath),

  // UI-Settings Persistenz
  loadUISettings: () => ipcRenderer.invoke('load-ui-settings'),
  saveUISettings: (settings: object) => ipcRenderer.invoke('save-ui-settings', settings),
  uiSecretsStatus: () => ipcRenderer.invoke('ui-secrets-status'),
  clearUiSecret: (group: 'readwise' | 'languageTool') => ipcRenderer.invoke('ui-secret-clear', group),
  pruneUISettingsKeys: (keys: string[]) => ipcRenderer.invoke('prune-ui-settings-keys', keys),
  setMainLanguage: (lang: string) => ipcRenderer.invoke('set-main-language', lang),
  // Rückfragen mit Knöpfen in der App-Sprache (Electron beschriftet confirm() fest englisch)
  confirmSync: (message: string): boolean => ipcRenderer.sendSync('js-dialog-confirm', message) === true,
  alertSync: (message: string): void => { ipcRenderer.sendSync('js-dialog-alert', message) },

  // Clipboard über Electron, robuster als navigator.clipboard in separaten Fenstern
  clipboardWriteText: (text: string) => ipcRenderer.invoke('clipboard-write-text', text),
  clipboardReadText: () => ipcRenderer.invoke('clipboard-read-text'),

  // Display-/GPU-Diagnose (Beamer, AirPlay, Software-Rendering)
  getDisplayHealth: () => ipcRenderer.invoke('get-display-health'),
  onDisplayHealthChanged: (callback: (health: unknown) => void) => {
    const handler = (_e: unknown, health: unknown) => callback(health)
    ipcRenderer.on('display-health-changed', handler)
    return () => ipcRenderer.removeListener('display-health-changed', handler)
  },

  // Leistungsdaten der Modell-Läufe. `get` liest den Ringpuffer, `on…` bekommt
  // jeden neuen Lauf gepusht (einmal pro Anfrage, nicht pro Token).
  getLlmTelemetry: () => ipcRenderer.invoke('llm-telemetry-get'),
  // Logbuch auf Platte, nach Zeitraum. Nur lesend — Anhängen gibt es vom Renderer aus nicht.
  getLlmTelemetryRange: (range: { from: number; to: number }) => ipcRenderer.invoke('llm-telemetry-range', range),
  getLlmTelemetryOldestAt: () => ipcRenderer.invoke('llm-telemetry-oldest'),
  onLlmTelemetryRun: (callback: (run: unknown) => void) => {
    const handler = (_e: unknown, run: unknown) => callback(run)
    ipcRenderer.on('llm-telemetry-run', handler)
    return () => ipcRenderer.removeListener('llm-telemetry-run', handler)
  },

  openVault: () => ipcRenderer.invoke('open-vault'),
  selectFolderInVault: (vaultPath: string) => ipcRenderer.invoke('select-folder-in-vault', vaultPath),
  readDirectory: (dirPath: string) => ipcRenderer.invoke('read-directory', dirPath),
  readFile: (filePath: string) => ipcRenderer.invoke('read-file', filePath),
  readFileOptional: (filePath: string) => ipcRenderer.invoke('read-file-optional', filePath),
  readFilesBatch: (basePath: string, relativePaths: string[]) => ipcRenderer.invoke('read-files-batch', basePath, relativePaths),
  readFileBinary: (filePath: string) => ipcRenderer.invoke('read-file-binary', filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke('write-file', filePath, content),
  writeFileNew: (filePath: string, content: string) => ipcRenderer.invoke('write-file-new', filePath, content),
  appendAnnotation: (vaultPath: string, relPath: string, block: string, headerIfNew: string) =>
    ipcRenderer.invoke('append-annotation', vaultPath, relPath, block, headerIfNew),
  deleteAnnotation: (vaultPath: string, relPath: string, annoId: string) =>
    ipcRenderer.invoke('delete-annotation', vaultPath, relPath, annoId),
  deleteFile: (filePath: string) => ipcRenderer.invoke('delete-file', filePath),
  deleteFiles: (filePaths: string[]) => ipcRenderer.invoke('delete-files', filePaths),
  deleteDirectory: (dirPath: string) => ipcRenderer.invoke('delete-directory', dirPath),
  renameFile: (oldPath: string, newPath: string) => ipcRenderer.invoke('rename-file', oldPath, newPath),
  moveFile: (sourcePath: string, targetDir: string) => ipcRenderer.invoke('move-file', sourcePath, targetDir),
  duplicateFile: (filePath: string) => ipcRenderer.invoke('duplicate-file', filePath),
  showInFolder: (filePath: string) => ipcRenderer.invoke('show-in-folder', filePath),
  promptNewNote: () => ipcRenderer.invoke('prompt-new-note'),
  createNote: (filePath: string) => ipcRenderer.invoke('create-note', filePath),
  getFileStats: (filePath: string): Promise<FileStatsResult> => ipcRenderer.invoke('get-file-stats', filePath),
  createDirectory: (dirPath: string) => ipcRenderer.invoke('create-directory', dirPath),
  promptNewFolder: (basePath: string) => ipcRenderer.invoke('prompt-new-folder', basePath),
  ensureDir: (dirPath: string) => ipcRenderer.invoke('ensure-dir', dirPath),

  // Starter-Vault & Onboarding
  selectVaultDirectory: () => ipcRenderer.invoke('select-vault-directory'),
  checkDirectoryEmpty: (dirPath: string) => ipcRenderer.invoke('check-directory-empty', dirPath),
  createStarterVault: (targetPath: string, language: string) =>
    ipcRenderer.invoke('create-starter-vault', targetPath, language),
  createEmptyVault: (targetPath: string) =>
    ipcRenderer.invoke('create-empty-vault', targetPath),

  // Image Handling
  copyImageToAttachments: (vaultPath: string, sourcePath: string, imagesFolder?: string) =>
    ipcRenderer.invoke('copy-image-to-attachments', vaultPath, sourcePath, imagesFolder),
  writeImageFromBase64: (vaultPath: string, base64Data: string, suggestedName: string, imagesFolder?: string) =>
    ipcRenderer.invoke('write-image-from-base64', vaultPath, base64Data, suggestedName, imagesFolder),
  copyFileToVault: (vaultPath: string, sourcePath: string, targetRelDir: string) =>
    ipcRenderer.invoke('copy-file-to-vault', vaultPath, sourcePath, targetRelDir),
  // Dateien von außen (Finder-Drop): der Pfad kommt NUR aus einem echten File-Objekt
  // (webUtils.getPathForFile), nie als String aus der Seite — ein selbst gebautes File hat keinen
  // Pfad. Die *-dropped-*-Kanäle erlauben Quellen außerhalb des Vaults (Security-Audit 03.12.2026).
  copyDroppedFileToVault: (vaultPath: string, file: File, targetRelDir: string) => {
    const sourcePath = file instanceof File ? webUtils.getPathForFile(file) : ''
    if (!sourcePath) return Promise.resolve({ success: false, error: 'Keine Datei aus einem Drop' })
    return ipcRenderer.invoke('copy-dropped-file-to-vault', vaultPath, sourcePath, targetRelDir)
  },
  copyDroppedImageToAttachments: (vaultPath: string, file: File, imagesFolder?: string) => {
    const sourcePath = file instanceof File ? webUtils.getPathForFile(file) : ''
    if (!sourcePath) return Promise.resolve({ success: false, error: 'Keine Datei aus einem Drop' })
    return ipcRenderer.invoke('copy-dropped-image-to-attachments', vaultPath, sourcePath, imagesFolder)
  },
  readImageAsDataUrl: (imagePath: string) =>
    ipcRenderer.invoke('read-image-as-data-url', imagePath),
  findImageInVault: (vaultPath: string, imageName: string) =>
    ipcRenderer.invoke('find-image-in-vault', vaultPath, imageName),

  // PDF Companion Support
  ensurePdfCompanion: (pdfPath: string, vaultPath: string) =>
    ipcRenderer.invoke('ensure-pdf-companion', pdfPath, vaultPath),
  syncPdfCompanion: (oldCompanionPath: string, newPdfPath: string, vaultPath: string) =>
    ipcRenderer.invoke('sync-pdf-companion', oldCompanionPath, newPdfPath, vaultPath),

  // Graph-Daten Persistenz
  saveGraphData: (vaultPath: string, data: object) => ipcRenderer.invoke('save-graph-data', vaultPath, data),
  loadGraphData: (vaultPath: string) => ipcRenderer.invoke('load-graph-data', vaultPath),

  // Per-Vault Feature Toggles
  loadVaultSettings: (vaultPath: string) => ipcRenderer.invoke('vault-settings-load', vaultPath),
  saveVaultSettings: (vaultPath: string, settings: object) => ipcRenderer.invoke('vault-settings-save', vaultPath, settings),

  // E-Mail Markdown-Vorschau (exakt das gesendete HTML)
  emailRenderHtml: (body: string, inlineImages?: Array<{ inlineId: string; path: string; width?: number }>) => ipcRenderer.invoke('email-render-html', body, inlineImages),
  emailStageComposeFiles: (files: Array<{ name: string; data: Uint8Array }>) => ipcRenderer.invoke('email-stage-compose-files', files),

  // Workflow Canvas
  workflowLoad: (vaultPath: string) => ipcRenderer.invoke('workflow-load', vaultPath),
  workflowSave: (vaultPath: string, file: object) => ipcRenderer.invoke('workflow-save', vaultPath, file),
  workflowRun: (payload: object) => ipcRenderer.invoke('workflow-run', payload),
  workflowRunsList: (vaultPath: string, opts?: { workflowId?: string; limit?: number }) => ipcRenderer.invoke('workflow-runs-list', vaultPath, opts),
  workflowRunRecord: (vaultPath: string, runId: string) => ipcRenderer.invoke('workflow-run-record', vaultPath, runId),
  workflowPendingList: (vaultPath: string, opts?: { workflowId?: string }) => ipcRenderer.invoke('workflow-pending-list', vaultPath, opts),
  workflowPendingGet: (vaultPath: string, runId: string) => ipcRenderer.invoke('workflow-pending-get', vaultPath, runId),
  workflowResume: (req: object) => ipcRenderer.invoke('workflow-resume', req),
  webhookTargetsList: () => ipcRenderer.invoke('webhook-targets-list'),
  webhookTargetAdd: (input: object) => ipcRenderer.invoke('webhook-target-add', input),
  webhookTargetRemove: (id: string) => ipcRenderer.invoke('webhook-target-remove', id),

  // Plugin-Transport (ein generischer Kanal, nicht-generische Actions)
  pluginInvoke: (pluginId: string, actionId: string, payload?: unknown) =>
    ipcRenderer.invoke('plugin:invoke', pluginId, actionId, payload),
  pluginList: () => ipcRenderer.invoke('plugin:list'),
  pluginSetEnabled: (pluginId: string, enabled: boolean) =>
    ipcRenderer.invoke('plugin:setEnabled', pluginId, enabled),
  // Disk-installierte Plugins (A1 Runtime-Loader): Datei-Install / Deinstall / Fehlerliste
  pluginInstall: () => ipcRenderer.invoke('plugin:install'),
  pluginInstallFromGithub: (repo: string, tag?: string) => ipcRenderer.invoke('plugin:installFromGithub', repo, tag),
  pluginUninstall: (pluginId: string) => ipcRenderer.invoke('plugin:uninstall', pluginId),
  pluginInstallErrors: () => ipcRenderer.invoke('plugin:installErrors'),
  pluginInstalled: () => ipcRenderer.invoke('plugin:installed'),
  pluginCheckUpdates: () => ipcRenderer.invoke('plugin:checkUpdates'),
  // A3-Voll: zentraler Plugin-Katalog (Discovery, read-only)
  pluginCatalog: () => ipcRenderer.invoke('plugin:catalog'),
  pluginWidgets: () => ipcRenderer.invoke('plugin:widgets'),
  pluginWidgetData: (instanceId: string) => ipcRenderer.invoke('plugin:widgetData', instanceId),
  onPluginWidgetsChanged: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('plugin:widgets-changed', handler)
    return () => ipcRenderer.removeListener('plugin:widgets-changed', handler)
  },
  // Renderer-Plugin-Host (ADR plugin-renderer-host §5.3/§6): Liste aktiver Renderer-Plugins (byte-frei)
  // + Serve der verifizierten Bytes (utf8) für den Blob-URL-import; Push bei Lifecycle-Änderungen.
  pluginRenderers: () => ipcRenderer.invoke('plugin:renderers'),
  pluginRendererEntry: (pluginId: string) => ipcRenderer.invoke('plugin:rendererEntry', pluginId),
  // Capability-gated Vault-Bridge: der Renderer übergibt die instanceId (nie eine pluginId) + 'vault.<op>'.
  pluginHost: (rendererInstanceId: string, op: string, args: unknown[]) =>
    ipcRenderer.invoke('plugin:host', rendererInstanceId, op, args),
  onPluginRenderersChanged: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('plugin:renderers-changed', handler)
    return () => ipcRenderer.removeListener('plugin:renderers-changed', handler)
  },
  // Renderer→Main Aktivierungs-Ack (F06/§5.2): nach import(blob)+activate(host)+Staging meldet der
  // Renderer den Ausgang für die rendererInstanceId; Main committet active.json erst nach { ok:true }.
  pluginRendererActivated: (ack: unknown) => ipcRenderer.invoke('plugin:rendererActivated', ack),
  // Gerichteter Teardown (F15/F16/§5.2/§5.5): Main→Renderer Request EINER instanceId, Renderer→Main Ack des Ausgangs.
  onPluginRendererTeardown: (callback: (rendererInstanceId: string) => void) => {
    const handler = (_e: unknown, id: string) => callback(id)
    ipcRenderer.on('plugin:rendererTeardown', handler)
    return () => ipcRenderer.removeListener('plugin:rendererTeardown', handler)
  },
  pluginRendererTornDown: (ack: unknown) => ipcRenderer.invoke('plugin:rendererTornDown', ack),

  // Notes-Cache für schnelles Laden
  saveNotesCache: (vaultPath: string, cache: object) => ipcRenderer.invoke('save-notes-cache', vaultPath, cache),
  loadNotesCache: (vaultPath: string) => ipcRenderer.invoke('load-notes-cache', vaultPath),
  getFilesWithMtime: (vaultPath: string) => ipcRenderer.invoke('get-files-with-mtime', vaultPath),

  // Embeddings-Cache für Smart Connections
  saveEmbeddingsCache: (vaultPath: string, model: string, cache: object) =>
    ipcRenderer.invoke('save-embeddings-cache', vaultPath, model, cache),
  loadEmbeddingsCache: (vaultPath: string, model: string) =>
    ipcRenderer.invoke('load-embeddings-cache', vaultPath, model),

  // PDF Export
  exportPDF: (defaultFileName: string, htmlContent: string, title: string, vaultPath?: string, notePath?: string, pdfStyle?: 'standard' | 'remarkable-book', aiModel?: string) =>
    ipcRenderer.invoke('export-pdf', defaultFileName, htmlContent, title, vaultPath, notePath, pdfStyle, aiModel),

  // Notification API für Reminder-System
  showNotification: (title: string, body: string, noteId?: string) =>
    ipcRenderer.invoke('show-notification', title, body, noteId),

  // Zotero / Better BibTeX API
  zoteroCheck: () => ipcRenderer.invoke('zotero-check'),
  zoteroSearch: (query: string) => ipcRenderer.invoke('zotero-search', query),
  zoteroListCitationStyles: () => ipcRenderer.invoke('zotero-list-citation-styles'),
  zoteroFormatBibliography: (citekey: string, styleId: string, locale?: string) =>
    ipcRenderer.invoke('zotero-format-bibliography', citekey, styleId, locale),
  zoteroGetNotes: (citekey: string) => ipcRenderer.invoke('zotero-get-notes', citekey),

  // Semantic Scholar API
  semanticScholarSearch: (query: string, filters?: object) =>
    ipcRenderer.invoke('semantic-scholar-search', query, filters),
  semanticScholarGetPaper: (paperId: string) =>
    ipcRenderer.invoke('semantic-scholar-get-paper', paperId),
  openAlexSearch: (query: string, filters?: object) =>
    ipcRenderer.invoke('openalex-search', query, filters),
  openAlexSaveKey: (apiKey: string) => ipcRenderer.invoke('openalex-save-key', apiKey),
  openAlexLoadKey: () => ipcRenderer.invoke('openalex-load-key'),
  openAlexDeleteKey: () => ipcRenderer.invoke('openalex-delete-key'),
  openAlexSaveMailto: (mailto: string) => ipcRenderer.invoke('openalex-save-mailto', mailto),
  openAlexLoadMailto: () => ipcRenderer.invoke('openalex-load-mailto'),
  openAlexDeleteMailto: () => ipcRenderer.invoke('openalex-delete-mailto'),
  openAlexCheck: () => ipcRenderer.invoke('openalex-check'),

  // Bild-Generierung (image-generation-Modul, Google Nano Banana)
  imageGenSaveKey: (apiKey: string) => ipcRenderer.invoke('image-gen-save-key', apiKey),
  imageGenLoadKey: () => ipcRenderer.invoke('image-gen-load-key'),
  imageGenDeleteKey: () => ipcRenderer.invoke('image-gen-delete-key'),
  imageGenerate: (params: { prompt: string; aspectRatio?: '16:9' | '4:3' | '1:1' | '3:4' | '9:16' }) =>
    ipcRenderer.invoke('image-generate', params),

  // Notiz-Agent Phase 1: Kontext-Dateien für die Macher-Leiste (Attachment-IDs, Pfade bleiben Main-seitig)
  noteAgentAttachDialog: () => ipcRenderer.invoke('note-agent-attach-dialog'),
  noteAgentAttachFolderDialog: () => ipcRenderer.invoke('note-agent-attach-folder-dialog'),
  noteAgentAttachVaultFile: (vaultPath: string, relPath: string) =>
    ipcRenderer.invoke('note-agent-attach-vault-file', vaultPath, relPath),
  noteAgentDetach: (id: string) => ipcRenderer.invoke('note-agent-detach', id),
  // Notiz-Agent Phase 2: Agent-Loop (Modus B) — Run/Abbruch + Ergebnis-Handles
  noteAgentRun: (params: {
    vaultPath: string
    noteId: string
    noteContent: string
    instruction: string
    /** Chatverlauf aus „Im Auftrag weitermachen“ — nur Kontext, nie Auftrag. */
    chatContext?: string
    model: string
    attachmentIds: string[]
    targetFolderRel: string
    localBackend?: 'ollama' | 'lmstudio'
    lmStudioPort?: number
    cloud?: { model: string } | null
    webResearch?: { enabled: boolean } | null
    shellAccess?: boolean
    computerAccess?: boolean
    /** Gemessene aktive Zeit beim Formulieren des Auftrags (Wirkungsbilanz). */
    instructionMs?: number
    /** Vergleichsfall, zu dem dieser Lauf gehört (Vergleichsmodus, optional). */
    comparisonCaseId?: string
    /** Folgelauf: `instruction` ist die Antwort auf die letzte Nachricht dieses Laufs. */
    continueFromRunId?: string
    planFirst?: boolean
    officeOnly?: boolean
    /** Externe Werkzeuge (MCP): nur Server-Kennungen. */
    mcpServers?: string[]
  }) => ipcRenderer.invoke('note-agent-run', params),
  noteAgentRoutePreflight: (params: { model: string; localBackend?: 'ollama' | 'lmstudio'; lmStudioPort?: number; cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null }) =>
    ipcRenderer.invoke('note-agent-route-preflight', params),
  noteAgentContextInfo: (params: { model: string }) => ipcRenderer.invoke('note-agent-context-info', params),
  noteAgentMemoryPicture: (params: { model: string }) => ipcRenderer.invoke('note-agent-memory-picture', params),
  noteAgentMemoryReliefQuit: (params: { paths: string[]; en?: boolean }) => ipcRenderer.invoke('note-agent-memory-relief-quit', params),
  noteAgentMemoryReliefReopen: (params: { en?: boolean }) => ipcRenderer.invoke('note-agent-memory-relief-reopen', params),
  noteAgentCancel: (runId: string) => ipcRenderer.invoke('note-agent-cancel', runId),
  noteAgentInterject: (runId: string, text: string) => ipcRenderer.invoke('note-agent-interject', runId, text),
  // Rechner-Steuerung: Programm über den Systemdialog freigeben (liefert Bundle-Kennung).
  computerControlPickApp: () => ipcRenderer.invoke('computer-control-pick-app'),
  // Externe Werkzeuge (MCP) — Einstellungen. Der Main speichert nur nach eigenem Dialog.
  mcpList: () => ipcRenderer.invoke('mcp-list'),
  mcpPickPath: (kind: 'file' | 'folder') => ipcRenderer.invoke('mcp-pick-path', kind),
  mcpSaveStdio: (input: { id?: string; label: string; command: string; script?: string; args?: string[]; extraReadPaths?: string[]; vaultRead?: boolean; network?: boolean; fullAccess?: boolean }) => ipcRenderer.invoke('mcp-save-stdio', input),
  mcpSaveHttp: (input: { id?: string; label: string; url: string; headers?: Record<string, string>; secretHeaders?: Record<string, string>; profile?: 'business-central'; microsoft?: { clientId?: string; tenant?: string }; useOAuth?: boolean; template?: string }) => ipcRenderer.invoke('mcp-save-http', input),
  mcpAddCatalog: (catalogId: string) => ipcRenderer.invoke('mcp-add-catalog', catalogId),
  mcpOAuthLogin: (id: string) => ipcRenderer.invoke('mcp-oauth-login', id),
  mcpOAuthCancel: () => ipcRenderer.invoke('mcp-oauth-cancel'),
  mcpOAuthLogout: (id: string) => ipcRenderer.invoke('mcp-oauth-logout', id),
  mcpImportConfig: () => ipcRenderer.invoke('mcp-import-config'),
  mcpMsLogin: (id: string) => ipcRenderer.invoke('mcp-ms-login', id),
  mcpMsCancel: () => ipcRenderer.invoke('mcp-ms-cancel'),
  mcpMsLogout: (id: string) => ipcRenderer.invoke('mcp-ms-logout', id),
  mcpRemove: (id: string) => ipcRenderer.invoke('mcp-remove', id),
  mcpInspect: (id: string, vaultPath?: string) => ipcRenderer.invoke('mcp-inspect', id, vaultPath),
  mcpSetTool: (id: string, toolName: string, approved: boolean) => ipcRenderer.invoke('mcp-set-tool', id, toolName, approved),
  mcpConfirmReadOnly: (id: string, confirmed: boolean) => ipcRenderer.invoke('mcp-confirm-readonly', id, confirmed),
  mcpReapprove: (id: string) => ipcRenderer.invoke('mcp-reapprove', id),

  // Tätigkeitsprotokoll (Effizienzindex). Anhängen darf der Renderer nur
  // Sprachbefehl-Ereignisse — alles andere schreibt der Main selbst.
  activityAppend: (vaultPath: string, entry: unknown) => ipcRenderer.invoke('activity-append', vaultPath, entry),
  dayLogRead: (vaultPath: string, range?: { from: number; to: number }) =>
    ipcRenderer.invoke('day-log-read', vaultPath, range),
  activitySummary: (vaultPath: string, range?: { from: number; to: number }) =>
    ipcRenderer.invoke('activity-summary', vaultPath, range),
  // Rohereignisse (ohne Inhalte) für die Messgeschichte im Leistungsfenster.
  activityEvents: (vaultPath: string) => ipcRenderer.invoke('activity-events', vaultPath),
  // Vergleichsmodus: Der Renderer schickt Absichten, der Main zieht den Weg und prüft
  // die Übergänge (docs/comparison-mode-plan.md).
  comparisonLoad: (vaultPath: string) => ipcRenderer.invoke('comparison-load', vaultPath),
  comparisonCreateCampaign: (vaultPath: string, params: { taskClass: string; inclusionRules: string; acceptanceDefinition: string }) =>
    ipcRenderer.invoke('comparison-create-campaign', vaultPath, params),
  comparisonCreateCase: (vaultPath: string, campaignId: string, label: string) =>
    ipcRenderer.invoke('comparison-create-case', vaultPath, campaignId, label),
  comparisonUpdateCase: (vaultPath: string, caseId: string, action: unknown) =>
    ipcRenderer.invoke('comparison-update-case', vaultPath, caseId, action),
  comparisonEndCampaign: (vaultPath: string, campaignId: string) =>
    ipcRenderer.invoke('comparison-end-campaign', vaultPath, campaignId),
  comparisonReport: (vaultPath: string, campaignId: string) =>
    ipcRenderer.invoke('comparison-report', vaultPath, campaignId),
  comparisonExport: (vaultPath: string, campaignId: string, format: 'md' | 'csv', labels: unknown) =>
    ipcRenderer.invoke('comparison-export', vaultPath, campaignId, format, labels),

  /** Trägt NUR die Vordergrundzeit an einem vom Main geschriebenen Mail-Ereignis nach. */
  activityForeground: (vaultPath: string, id: string, foregroundMs: number) =>
    ipcRenderer.invoke('activity-foreground', vaultPath, id, foregroundMs),
  activityJobForeground: (vaultPath: string, jobId: string, jobType: string, activeMs: number) =>
    ipcRenderer.invoke('activity-job-foreground', vaultPath, jobId, jobType, activeMs),
  activityCorrectTime: (vaultPath: string, targetId: string, extraMs: number) =>
    ipcRenderer.invoke('activity-correct-time', vaultPath, targetId, extraMs),
  onActivityChanged: (callback: (payload: { vaultPath: string }) => void) => {
    const handler = (_e: unknown, payload: { vaultPath: string }) => callback(payload)
    ipcRenderer.on('activity-changed', handler)
    return () => ipcRenderer.removeListener('activity-changed', handler)
  },
  noteAgentRemember: (vaultPath: string, text: string) => ipcRenderer.invoke('note-agent-remember', vaultPath, text),
  noteAgentMemoryStatus: (vaultPath: string) => ipcRenderer.invoke('note-agent-memory-status', vaultPath),
  noteAgentRulesStatus: (vaultPath: string) => ipcRenderer.invoke('note-agent-rules-status', vaultPath),
  noteAgentRulesSetFolder: (vaultPath: string, folder: string) => ipcRenderer.invoke('note-agent-rules-set-folder', vaultPath, folder),
  imageGenHasKey: () => ipcRenderer.invoke('image-gen-has-key'),
  // Agent-Skills Stufe 1: Vault-Skills verwalten
  noteSkillsList: (vaultPath: string) => ipcRenderer.invoke('note-skills-list', vaultPath),
  // Hausdesign-Builder
  brandGet: (vaultPath: string) => ipcRenderer.invoke('brand-get', vaultPath),
  brandPickLogo: () => ipcRenderer.invoke('brand-pick-logo'),
  brandSave: (vaultPath: string, data: unknown, logoToken?: string) => ipcRenderer.invoke('brand-save', vaultPath, data, logoToken),
  brandSetEnabled: (vaultPath: string, enabled: boolean) => ipcRenderer.invoke('brand-set-enabled', vaultPath, enabled),
  brandRemove: (vaultPath: string) => ipcRenderer.invoke('brand-remove', vaultPath),
  noteSkillsSetEnabled: (vaultPath: string, folderName: string, enabled: boolean) =>
    ipcRenderer.invoke('note-skills-set-enabled', vaultPath, folderName, enabled),
  noteSkillsCreate: (vaultPath: string, name: string) => ipcRenderer.invoke('note-skills-create', vaultPath, name),
  noteSkillsInstallStarter: (vaultPath: string) => ipcRenderer.invoke('note-skills-install-starter', vaultPath),
  // Skill-Updater: neuere Fassungen mitgelieferter Skills
  noteSkillsUpdates: (vaultPath: string) => ipcRenderer.invoke('note-skills-updates', vaultPath),
  noteSkillsUpdatePreview: (vaultPath: string, folderName: string) => ipcRenderer.invoke('note-skills-update-preview', vaultPath, folderName),
  noteSkillsUpdateApply: (vaultPath: string, folderNames: string[], confirmedModified: string[]) =>
    ipcRenderer.invoke('note-skills-update-apply', vaultPath, folderNames, confirmedModified),
  // Agent-Skills Stufe 2: Katalog + Import
  noteSkillsCatalog: () => ipcRenderer.invoke('note-skills-catalog'),
  noteSkillsCatalogInstall: (vaultPath: string, id: string) => ipcRenderer.invoke('note-skills-catalog-install', vaultPath, id),
  noteSkillsImportDialog: (vaultPath: string) => ipcRenderer.invoke('note-skills-import-dialog', vaultPath),
  noteAgentAcceptResult: (runId: string, resultId: string, timings?: { reviewMs?: number; waitingMs?: number }) => ipcRenderer.invoke('note-agent-accept-result', runId, resultId, timings),
  noteAgentDiscardResult: (runId: string, resultId: string, timings?: { reviewMs?: number; waitingMs?: number }) => ipcRenderer.invoke('note-agent-discard-result', runId, resultId, timings),
  noteAgentPreviewResult: (runId: string, resultId: string) => ipcRenderer.invoke('note-agent-preview-result', runId, resultId),
  onNoteAgentProgress: (callback: (p: { runId: string; seq: number; skill: string; summary: string }) => void) => {
    ipcRenderer.removeAllListeners('note-agent-progress')
    ipcRenderer.on('note-agent-progress', (_event, p) => callback(p))
  },
  onNoteAgentContext: (callback: (p: { runId: string; context: { window: number; used: number; outputReserve: number; source: 'num_ctx' | 'catalog' | 'server' | 'assumed'; measured: boolean }; turns?: { used: number; max: number }; imageView?: { ok: true; model: string; budget: number } | { ok: false; reason: string } | null }) => void) => {
    ipcRenderer.removeAllListeners('note-agent-context')
    ipcRenderer.on('note-agent-context', (_event, p) => callback(p))
  },
  onNoteAgentDone: (callback: (p: {
    runId: string
    ok: boolean
    cancelled?: boolean
    error?: string
    text?: string
    hitMaxIterations?: boolean
    stoppedAtCostLimit?: boolean
    rules?: import('../shared/agentRules').AgentRulesRunStatus
    results: Array<{ resultId: string; suggestedName: string; kind: string; summary: string; sources: string[] }>
    web?: {
      queries: Array<{ query: string; status: string }>
      fetches: Array<{ url: string; title: string; status: string }>
      searchCount: number
      fetchCount: number
    }
    skills?: Array<{ id: string; label: string }>
    vaultKey?: string
    mcp?: {
      servers: Array<{ id: string; label: string; transport: 'stdio' | 'http'; sandboxed: boolean; network: boolean }>
      calls: Array<{ server: string; tool: string; ok: boolean; ms: number; chars: number; truncated: boolean; capped?: string[]; error?: string }>
      skipped: string[]
      blocked: Array<{ server: string; reason: string }>
    }
  }) => void) => {
    ipcRenderer.removeAllListeners('note-agent-done')
    ipcRenderer.on('note-agent-done', (_event, p) => callback(p))
  },
  onNoteAgentRunEvicted: (callback: (p: { runId: string }) => void) => {
    ipcRenderer.removeAllListeners('note-agent-run-evicted')
    ipcRenderer.on('note-agent-run-evicted', (_event, p) => callback(p))
  },
  onNoteAgentMemorySuggestion: (callback: (p: { runId: string; text: string }) => void) => {
    ipcRenderer.removeAllListeners('note-agent-memory-suggestion')
    ipcRenderer.on('note-agent-memory-suggestion', (_event, p) => callback(p))
  },

  // Ollama Local AI API
  ollamaCheck: () => ipcRenderer.invoke('ollama-check'),
  ollamaModels: () => ipcRenderer.invoke('ollama-models'),
  ollamaImageModels: () => ipcRenderer.invoke('ollama-image-models'),
  ollamaGenerate: (request: {
    model: string
    prompt: string
    action: 'translate' | 'summarize' | 'continue' | 'improve' | 'custom' | 'ocr-cleanup'
    targetLanguage?: string
    originalText: string
    customPrompt?: string
    cloud?: { model: string } | null
    contextAttachmentIds?: string[]
  }) => ipcRenderer.invoke('ollama-generate', request),
  ollamaGenerateImage: (request: {
    model: string
    prompt: string
    vaultPath: string
    width?: number
    height?: number
    steps?: number
  }) => ipcRenderer.invoke('ollama-generate-image', request),
  onOllamaImageProgress: (callback: (progress: { completed: number; total: number }) => void) => {
    ipcRenderer.removeAllListeners('ollama-image-progress')
    ipcRenderer.on('ollama-image-progress', (_event, progress) => callback(progress))
  },
  ollamaPullModel: (name: string) => ipcRenderer.invoke('ollama-pull-model', name),
  ollamaDeleteModel: (name: string) => ipcRenderer.invoke('ollama-delete-model', name),
  onOllamaPullProgress: (callback: (progress: { status: string; completed?: number; total?: number }) => void) => {
    ipcRenderer.removeAllListeners('ollama-pull-progress')
    ipcRenderer.on('ollama-pull-progress', (_event, progress) => callback(progress))
  },

  // Ollama Embeddings für Smart Connections
  ollamaEmbeddings: (model: string, text: string) =>
    ipcRenderer.invoke('ollama-embeddings', model, text),
  ollamaEmbeddingModels: () => ipcRenderer.invoke('ollama-embedding-models'),

  // LLM-as-Judge-Reranker (Ollama hat keinen nativen Reranker-Endpoint)
  ollamaRerankPair: (model: string, query: string, document: string) =>
    ipcRenderer.invoke('ollama-rerank-pair', model, query, document) as Promise<{ success: boolean; score?: number; error?: string }>,

  // Ollama Chat für Notes Chat
  ollamaChat: (model: string, messages: Array<{ role: string; content: string; imageIds?: string[] }>, context: string, chatMode: 'direct' | 'socratic' | 'grill' | 'email' | 'petrol' = 'direct', cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null, contextAttachmentIds?: string[], requestId?: string, webTopics?: Array<{ text: string; clipped: boolean }>, images?: Array<{ id: string; dataBase64: string }>) =>
    ipcRenderer.invoke('ollama-chat', model, messages, context, chatMode, cloud, contextAttachmentIds, requestId, webTopics, images),
  onOllamaChatChunk: (callback: (chunk: string) => void) => {
    ipcRenderer.removeAllListeners('ollama-chat-chunk')
    ipcRenderer.on('ollama-chat-chunk', (_event, chunk) => callback(chunk))
  },
  onOllamaChatDone: (callback: () => void) => {
    ipcRenderer.removeAllListeners('ollama-chat-done')
    ipcRenderer.on('ollama-chat-done', () => callback())
  },
  // Email-KI-Chat: eigene Streaming-Channels (Notes-Chat und Email-Chat können
  // gleichzeitig gemountet sein, removeAllListeners erlaubt nur einen Listener)
  onOllamaEmailChatChunk: (callback: (chunk: string) => void) => {
    ipcRenderer.removeAllListeners('ollama-email-chat-chunk')
    ipcRenderer.on('ollama-email-chat-chunk', (_event, chunk) => callback(chunk))
  },
  onOllamaEmailChatDone: (callback: () => void) => {
    ipcRenderer.removeAllListeners('ollama-email-chat-done')
    ipcRenderer.on('ollama-email-chat-done', () => callback())
  },
  // Petrol-Chat im Agent-Tab: eigener Kanal, sonst meldet er den Notiz-Chat still ab.
  // Das Ende erkennt der Renderer am aufgelösten invoke, nicht an einem done-Event.
  // Stücke tragen die Anfrage-Kennung (Codex F13); Abbruch beendet den Aufruf im Main (F14).
  onPetrolChatChunk: (callback: (chunk: { requestId: string; delta: string }) => void) => {
    ipcRenderer.removeAllListeners('petrol-chat-chunk')
    ipcRenderer.on('petrol-chat-chunk', (_event, chunk) => callback(chunk))
  },
  petrolChatAbort: (requestId: string) => ipcRenderer.invoke('petrol-chat-abort', requestId) as Promise<boolean>,
  // Websuche im Petrol-Chat (Stufe 1b): Suche, Abrufe und Modell in EINER Anfrage mit
  // derselben Kennung. Fortschritt auf eigenem Kanal, Textstücke auf petrol-chat-chunk.
  petrolChatWeb: (params: unknown) => ipcRenderer.invoke('petrol-chat-web', params),
  webFetchStatsGet: () => ipcRenderer.invoke('web-fetch-stats-get'),
  webFetchStatsClear: () => ipcRenderer.invoke('web-fetch-stats-clear') as Promise<boolean>,
  petrolChatSnapshotsDrop: (scopeId: string) => ipcRenderer.invoke('petrol-chat-snapshots-drop', scopeId) as Promise<boolean>,
  petrolChatSnapshotsAlive: (scopeId: string, ids: string[]) => ipcRenderer.invoke('petrol-chat-snapshots-alive', scopeId, ids) as Promise<string[]>,
  // Gespräch im Main (Teil 1): Verlauf, Datenbasis und Speichern liegen dort (Rev. 4 Punkt 12).
  petrolConvOpen: (vaultPath: string | null, id: string | null) => ipcRenderer.invoke('petrol-conv-open', vaultPath, id),
  petrolConvSend: (vaultPath: string | null, id: string, req: unknown) => ipcRenderer.invoke('petrol-conv-send', vaultPath, id, req),
  petrolConvStop: (vaultPath: string | null, id: string) => ipcRenderer.invoke('petrol-conv-stop', vaultPath, id),
  petrolConvFlashcards: (vaultPath: string | null, id: string, at: number, opts: unknown) => ipcRenderer.invoke('petrol-conv-flashcards', vaultPath, id, at, opts),
  petrolVaultReady: (vaultPath: string | null) => ipcRenderer.invoke('petrol-vault-ready', vaultPath) as Promise<boolean>,
  petrolConvClose: (id: string) => ipcRenderer.invoke('petrol-conv-close', id) as Promise<boolean>,
  petrolConvList: (vaultPath: string | null) => ipcRenderer.invoke('petrol-conv-list', vaultPath),
  petrolConvSearch: (vaultPath: string | null, query: string) => ipcRenderer.invoke('petrol-conv-search', vaultPath, query),
  petrolConvImage: (vaultPath: string | null, id: string, imageId: string) => ipcRenderer.invoke('petrol-conv-image', vaultPath, id, imageId) as Promise<string | null>,
  petrolConvUpdate: (vaultPath: string | null, id: string, patch: { title?: string; pinned?: boolean; archived?: boolean }) => ipcRenderer.invoke('petrol-conv-update', vaultPath, id, patch),
  petrolConvDelete: (vaultPath: string | null, id: string) => ipcRenderer.invoke('petrol-conv-delete', vaultPath, id),
  petrolConvDeleteAll: (vaultPath: string | null) => ipcRenderer.invoke('petrol-conv-delete-all', vaultPath),
  // Gesprächsliste hat sich geändert (Titel, Anheften, Archiv, Löschen) — neu laden (Design F26).
  onPetrolConvChanged: (callback: () => void) => {
    ipcRenderer.removeAllListeners('petrol-conv-changed')
    ipcRenderer.on('petrol-conv-changed', () => callback())
  },
  // Ein anderes Fenster hat das hier offene Gespräch gelöscht (F90).
  onPetrolConvClosed: (callback: (e: { id: string }) => void) => {
    ipcRenderer.removeAllListeners('petrol-conv-closed')
    ipcRenderer.on('petrol-conv-closed', (_event, e) => callback(e))
  },
  onPetrolChatProgress: (callback: (p: unknown) => void) => {
    ipcRenderer.removeAllListeners('petrol-chat-progress')
    ipcRenderer.on('petrol-chat-progress', (_event, p) => callback(p))
  },

  // Projekt-RAG: Projektordner semantisch befragen (lokal)
  projectRagStatus: (vaultPath: string, projectFolderRel: string, embedModel: string) =>
    ipcRenderer.invoke('project-rag-status', vaultPath, projectFolderRel, embedModel),
  projectRagIndex: (vaultPath: string, projectFolderRel: string, embedModel: string) =>
    ipcRenderer.invoke('project-rag-index', vaultPath, projectFolderRel, embedModel),
  onProjectRagIndexProgress: (callback: (progress: { done: number; total: number }) => void) => {
    ipcRenderer.removeAllListeners('project-rag-index-progress')
    ipcRenderer.on('project-rag-index-progress', (_event, progress) => callback(progress))
  },
  projectRagQuery: (vaultPath: string, projectFolderRel: string, query: string, embedModel: string, opts?: object) =>
    ipcRenderer.invoke('project-rag-query', vaultPath, projectFolderRel, query, embedModel, opts),
  projectRagAnswer: (vaultPath: string, projectFolderRel: string, query: string, embedModel: string, chatModel: string, language: 'de' | 'en' = 'de') =>
    ipcRenderer.invoke('project-rag-answer', vaultPath, projectFolderRel, query, embedModel, chatModel, language),
  onProjectRagAnswerChunk: (callback: (chunk: string) => void) => {
    ipcRenderer.removeAllListeners('project-rag-answer-chunk')
    ipcRenderer.on('project-rag-answer-chunk', (_event, chunk) => callback(chunk))
  },
  onProjectRagAnswerDone: (callback: () => void) => {
    ipcRenderer.removeAllListeners('project-rag-answer-done')
    ipcRenderer.on('project-rag-answer-done', () => callback())
  },
  onProjectRagAnswerSources: (callback: (sources: unknown[]) => void) => {
    ipcRenderer.removeAllListeners('project-rag-answer-sources')
    ipcRenderer.on('project-rag-answer-sources', (_event, sources) => callback(sources))
  },
  projectRagRerankCandidates: (vaultPath: string, queryText: string, candidateFolderRels: string[], embedModel: string) =>
    ipcRenderer.invoke('project-rag-rerank-candidates', vaultPath, queryText, candidateFolderRels, embedModel),

  // Vault-RAG (Phase 1): Abonnenten geben eine gezielte Abmeldung zurück statt
  // removeAllListeners — mehrere Flächen dürfen gleichzeitig zuhören (F17).
  vaultRagStatus: (vaultPath: string) => ipcRenderer.invoke('vault-rag-status', vaultPath),
  vaultRagConfigSet: (vaultPath: string, patch: { enabled?: boolean; excludeFolders?: string[] }) =>
    ipcRenderer.invoke('vault-rag-config-set', vaultPath, patch),
  vaultRagEstimate: (vaultPath: string) => ipcRenderer.invoke('vault-rag-estimate', vaultPath),
  vaultRagBuild: (vaultPath: string) => ipcRenderer.invoke('vault-rag-build', vaultPath),
  vaultRagBuildControl: (vaultPath: string, action: 'pause' | 'resume' | 'cancel') =>
    ipcRenderer.invoke('vault-rag-build-control', vaultPath, action),
  vaultRagQuery: (vaultPath: string, query: string, filters: object | undefined, opts: object | undefined, requestId: string) =>
    ipcRenderer.invoke('vault-rag-query', vaultPath, query, filters, opts, requestId),
  onVaultRagProgress: (callback: (progress: unknown) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: unknown) => callback(progress)
    ipcRenderer.on('vault-rag-progress', listener)
    return () => ipcRenderer.removeListener('vault-rag-progress', listener)
  },
  vaultRagAnswer: (vaultPath: string, query: string, requestId: string, language: 'de' | 'en' = 'de', options?: { ignoreTimeScope?: boolean }) =>
    ipcRenderer.invoke('vault-rag-answer', vaultPath, query, requestId, language, options?.ignoreTimeScope === true ? { ignoreTimeScope: true } : undefined),
  vaultRagAnswerCancel: (requestId: string) => ipcRenderer.invoke('vault-rag-answer-cancel', requestId),
  vaultRagLocateSource: (vaultPath: string, ref: object) => ipcRenderer.invoke('vault-rag-locate-source', vaultPath, ref),
  onVaultRagAnswerChunk: (callback: (payload: { requestId: string; chunk: string }) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { requestId: string; chunk: string }) => callback(payload)
    ipcRenderer.on('vault-rag-answer-chunk', listener)
    return () => ipcRenderer.removeListener('vault-rag-answer-chunk', listener)
  },
  onVaultRagAnswerDone: (callback: (payload: unknown) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => callback(payload)
    ipcRenderer.on('vault-rag-answer-done', listener)
    return () => ipcRenderer.removeListener('vault-rag-answer-done', listener)
  },

  // PolyStrata: geführte Einrichtung unter Windows
  llamacppProbe: () => ipcRenderer.invoke('llamacpp-probe'),
  llamacppAlive: () => ipcRenderer.invoke('llamacpp-alive'),
  ollamaReleaseModels: () => ipcRenderer.invoke('ollama-release-models'),
  llamacppSetup: (byUser?: boolean) => ipcRenderer.invoke('llamacpp-setup', byUser === true),
  llamacppRestart: () => ipcRenderer.invoke('llamacpp-restart'),
  polystrataProbe: () => ipcRenderer.invoke('polystrata-probe'),
  polystrataInstall: (byUser?: boolean) => ipcRenderer.invoke('polystrata-install', byUser === true),
  polystrataStart: (byUser?: boolean) => ipcRenderer.invoke('polystrata-start', byUser === true),
  polystrataStatus: (port: number) => ipcRenderer.invoke('polystrata-status', port),
  onPolystrataProgress: (callback: (progress: { phase: 'download' | 'extract' | 'launch'; receivedBytes?: number; totalBytes?: number }) => void) => {
    const listener = (_event: unknown, progress: { phase: 'download' | 'extract' | 'launch'; receivedBytes?: number; totalBytes?: number }) => callback(progress)
    ipcRenderer.on('polystrata-install-progress', listener)
    return () => ipcRenderer.removeListener('polystrata-install-progress', listener)
  },

  // LM Studio Local AI API (OpenAI-kompatibel)
  lmstudioCheck: (port?: number) => ipcRenderer.invoke('lmstudio-check', port),
  lmstudioModels: (port?: number) => ipcRenderer.invoke('lmstudio-models', port),
  lmstudioModelsState: (port?: number) => ipcRenderer.invoke('lmstudio-models-state', port),
  lmstudioGenerate: (request: {
    model: string
    prompt: string
    action: 'translate' | 'summarize' | 'continue' | 'improve' | 'custom' | 'ocr-cleanup'
    targetLanguage?: string
    originalText: string
    customPrompt?: string
    port?: number
    contextAttachmentIds?: string[]
  }) => ipcRenderer.invoke('lmstudio-generate', request),
  lmstudioChat: (model: string, messages: Array<{ role: string; content: string; imageIds?: string[] }>, context: string, chatMode: 'direct' | 'socratic' | 'grill' | 'petrol' = 'direct', port?: number, contextAttachmentIds?: string[], requestId?: string, webTopics?: Array<{ text: string; clipped: boolean }>, images?: Array<{ id: string; dataBase64: string }>) =>
    ipcRenderer.invoke('lmstudio-chat', model, messages, context, chatMode, port, contextAttachmentIds, requestId, webTopics, images),
  lmstudioEmbeddings: (model: string, text: string, port?: number) =>
    ipcRenderer.invoke('lmstudio-embeddings', model, text, port),
  lmstudioEmbeddingModels: (port?: number) => ipcRenderer.invoke('lmstudio-embedding-models', port),

  // Wikilink Stripping
  stripWikilinksInFolder: (folderPath: string, vaultPath: string) =>
    ipcRenderer.invoke('strip-wikilinks-in-folder', folderPath, vaultPath),

  // Voice / Whisper STT
  voiceCheckWhisper: (command: string): Promise<{ available: boolean; command: string | null; binary: string | null; error?: string }> =>
    ipcRenderer.invoke('voice-check-whisper', command),
  voiceTranscribe: (audio: ArrayBuffer, extension: string, opts: { command: string; model: string; language: string }): Promise<{ success: boolean; text?: string; error?: string }> =>
    ipcRenderer.invoke('voice-transcribe', audio, extension, opts),

  // Voice / ElevenLabs TTS
  elevenlabsSaveKey: (apiKey: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('elevenlabs-save-key', apiKey),
  elevenlabsLoadKey: (): Promise<string | null> =>
    ipcRenderer.invoke('elevenlabs-load-key'),
  elevenlabsDeleteKey: (): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('elevenlabs-delete-key'),
  elevenlabsListVoices: (): Promise<{ success: boolean; voices?: Array<{ voice_id: string; name: string; labels?: Record<string, string>; category?: string }>; error?: string }> =>
    ipcRenderer.invoke('elevenlabs-list-voices'),
  elevenlabsSynthesize: (params: { text: string; voiceId: string; modelId: string; stability: number; similarity: number }): Promise<{ success: boolean; audio?: ArrayBuffer; error?: string }> =>
    ipcRenderer.invoke('elevenlabs-synthesize', params),
  elevenlabsExportMp3: (params: { text: string; defaultFileName: string; voiceId: string; modelId: string; stability: number; similarity: number }): Promise<{ success: boolean; path?: string; chars?: number; canceled?: boolean; error?: string }> =>
    ipcRenderer.invoke('elevenlabs-export-mp3', params),

  // Docling PDF Extraction API
  doclingCheck: (baseUrl?: string) => ipcRenderer.invoke('docling-check', baseUrl),
  doclingConvertPdf: (pdfPath: string, baseUrl?: string, options?: { ocrEnabled?: boolean; ocrLanguages?: string[] }) =>
    ipcRenderer.invoke('docling-convert-pdf', pdfPath, baseUrl, options),

  // Vision OCR (Ollama Vision Models)
  visionOcrModels: () => ipcRenderer.invoke('vision-ocr-models'),
  visionOcrExtractPage: (base64Image: string, model: string, pageNum: number) =>
    ipcRenderer.invoke('vision-ocr-extract-page', base64Image, model, pageNum),
  petrolChatImageOcr: (requestId: string, images: Array<{ id: string; dataBase64: string }>) =>
    ipcRenderer.invoke('petrol-chat-image-ocr', requestId, images),
  petrolChatImageOcrAbort: (requestId: string) => ipcRenderer.invoke('petrol-chat-image-ocr-abort', requestId),

  // Readwise Integration API
  readwiseCheck: (apiKey: string) => ipcRenderer.invoke('readwise-check', apiKey),
  readwiseSync: (apiKey: string, syncFolder: string, vaultPath: string, lastSyncedAt?: string, syncCategories?: Record<string, boolean>) =>
    ipcRenderer.invoke('readwise-sync', apiKey, syncFolder, vaultPath, lastSyncedAt, syncCategories),
  onReadwiseSyncProgress: (callback: (progress: { current: number; total: number; status: string; title?: string }) => void) => {
    ipcRenderer.removeAllListeners('readwise-sync-progress')
    ipcRenderer.on('readwise-sync-progress', (_event, progress) => callback(progress))
  },

  // LanguageTool Grammar/Spell Check API
  languagetoolCheck: (mode?: 'local' | 'api', localUrl?: string, apiKey?: string) =>
    ipcRenderer.invoke('languagetool-check', mode || 'local', localUrl, apiKey),
  languagetoolAnalyze: (text: string, language?: string, mode?: 'local' | 'api', localUrl?: string, apiUsername?: string, apiKey?: string) =>
    ipcRenderer.invoke('languagetool-analyze', text, language, mode || 'local', localUrl, apiUsername, apiKey),

  onNotificationClicked: (callback: (noteId: string) => void) => {
    ipcRenderer.removeAllListeners('notification-clicked')
    ipcRenderer.on('notification-clicked', (_event, noteId) => callback(noteId))
  },

  watchDirectory: (dirPath: string, callback: (event: string, filePath: string) => void) => {
    ipcRenderer.send('watch-directory', dirPath)
    ipcRenderer.on('file-changed', (_event, eventName, filePath) => {
      callback(eventName, filePath)
    })
  },
  
  unwatchDirectory: () => {
    ipcRenderer.send('unwatch-directory')
    ipcRenderer.removeAllListeners('file-changed')
  },
  
  // Terminal API
  terminalCreate: (cwd: string) => ipcRenderer.send('terminal-create', cwd),
  terminalWrite: (data: string) => ipcRenderer.send('terminal-write', data),
  terminalResize: (cols: number, rows: number) => ipcRenderer.send('terminal-resize', cols, rows),
  terminalDestroy: () => ipcRenderer.send('terminal-destroy'),
  
  onTerminalData: (callback: (data: string) => void) => {
    console.log('[Preload] Setting up terminal-data listener')
    ipcRenderer.removeAllListeners('terminal-data')
    ipcRenderer.on('terminal-data', (_event, data) => {
      console.log('[Preload] Received terminal-data, length:', data?.length)
      callback(data)
    })
  },

  onTerminalExit: (callback: () => void) => {
    ipcRenderer.removeAllListeners('terminal-exit')
    ipcRenderer.on('terminal-exit', () => callback())
  },

  onTerminalError: (callback: (error: string) => void) => {
    ipcRenderer.removeAllListeners('terminal-error')
    ipcRenderer.on('terminal-error', (_event, error) => callback(error))
  },

  // Command existence check (for AI tool detection)
  checkCommandExists: (command: string, args?: string[]) => ipcRenderer.invoke('check-command-exists', command, args),

  // Custom Logo
  selectCustomLogo: () => ipcRenderer.invoke('select-custom-logo'),
  removeCustomLogo: () => ipcRenderer.invoke('remove-custom-logo'),

  // Update-Checker & What's New
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getSystemMemory: () => ipcRenderer.invoke('get-system-memory'),
  // Fester Wert beim Laden: die IT setzt die Variable vor dem Start (shared/updateCheckPolicy.ts).
  updateCheckDisabledByAdmin: isUpdateCheckDisabledByEnv(process.env),
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  getWhatsNewContent: (version: string) => ipcRenderer.invoke('get-whats-new-content', version),
  // Update auf Befehl (main/update/ipc.ts): der Zustand liegt im Main, das Fenster liest ihn
  // und bekommt jede Änderung über EIN Ereignis. Beide Abonnements geben ihre Abmeldung zurück.
  updateGetState: () => ipcRenderer.invoke('update-get-state'),
  updateCheck: (source: 'startup' | 'manual') => ipcRenderer.invoke('update-check', source),
  updateDownload: () => ipcRenderer.invoke('update-download'),
  updateInstall: () => ipcRenderer.invoke('update-install'),
  updateOpenAck: () => ipcRenderer.invoke('update-open-ack'),
  onUpdateState: (callback: (state: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: unknown): void => callback(state)
    ipcRenderer.on('update-state', handler)
    return () => { ipcRenderer.removeListener('update-state', handler) }
  },
  onUpdateOpen: (callback: () => void) => {
    const handler = (): void => callback()
    ipcRenderer.on('update-open', handler)
    return () => { ipcRenderer.removeListener('update-open', handler) }
  },
  // Testschalter, nur in der Entwicklungsfassung vorhanden (der Main meldet die Handler sonst nicht an).
  ...(process.env.NODE_ENV === 'development'
    ? {
        updateDevSimulate: (phase: string, patch?: Record<string, unknown>) =>
          ipcRenderer.invoke('update-dev-simulate', phase, patch),
        updateDevMenuClick: () => ipcRenderer.invoke('update-dev-menu-click')
      }
    : {}),

  // Quiz / Spaced Repetition
  quizGenerateQuestions: (model: string, content: string, count: number, sourcePath: string, cloud?: { model: string } | null) =>
    ipcRenderer.invoke('quiz-generate-questions', model, content, count, sourcePath, cloud),
  quizEvaluateAnswer: (model: string, question: string, expectedAnswer: string, userAnswer: string, cloud?: { model: string } | null) =>
    ipcRenderer.invoke('quiz-evaluate-answer', model, question, expectedAnswer, userAnswer, cloud),
  quizAnalyzeResults: (model: string, results: object[], questions: object[], cloud?: { model: string } | null) =>
    ipcRenderer.invoke('quiz-analyze-results', model, results, questions, cloud),
  flashcardsGenerate: (model: string, content: string, count: number, sourcePath: string, cloud?: { model: string } | null) =>
    ipcRenderer.invoke('flashcards-generate', model, content, count, sourcePath, cloud),
  onQuizProgress: (callback: (progress: { current: number; total: number; status: string }) => void) =>
    ipcRenderer.on('quiz-progress', (_event, progress) => callback(progress)),

  // Learning Progress Persistence
  saveLearningProgress: (vaultPath: string, progress: object) =>
    ipcRenderer.invoke('save-learning-progress', vaultPath, progress),
  loadLearningProgress: (vaultPath: string) =>
    ipcRenderer.invoke('load-learning-progress', vaultPath),

  // Flashcards Persistence
  flashcardsLoad: (vaultPath: string) =>
    ipcRenderer.invoke('flashcards-load', vaultPath),
  flashcardsSave: (vaultPath: string, flashcards: object[]) =>
    ipcRenderer.invoke('flashcards-save', vaultPath, flashcards),

  // Anki Import
  importAnki: (vaultPath: string) =>
    ipcRenderer.invoke('import-anki', vaultPath),

  // Study Statistics Persistence
  studyStatsLoad: (vaultPath: string) =>
    ipcRenderer.invoke('study-stats-load', vaultPath),
  studyStatsSave: (vaultPath: string, data: object) =>
    ipcRenderer.invoke('study-stats-save', vaultPath, data),

  // Sync
  syncSetup: (vaultPath: string, passphrase: string, relayUrl: string, autoSyncInterval?: number, activationCode?: string) =>
    ipcRenderer.invoke('sync-setup', vaultPath, passphrase, relayUrl, autoSyncInterval, activationCode),
  syncJoin: (vaultPath: string, vaultId: string, passphrase: string, relayUrl: string, autoSyncInterval?: number, activationCode?: string) =>
    ipcRenderer.invoke('sync-join', vaultPath, vaultId, passphrase, relayUrl, autoSyncInterval, activationCode),
  syncNow: (force?: boolean) => ipcRenderer.invoke('sync-now', force),
  syncDisable: () => ipcRenderer.invoke('sync-disable'),
  syncSetAutoSync: (intervalSeconds: number) => ipcRenderer.invoke('sync-set-auto-sync', intervalSeconds),
  syncStatus: () => ipcRenderer.invoke('sync-status'),
  syncSavePassphrase: (passphrase: string) =>
    ipcRenderer.invoke('sync-save-passphrase', passphrase),
  syncLoadPassphrase: () => ipcRenderer.invoke('sync-load-passphrase'),
  syncRestore: (vaultPath: string, vaultId: string, relayUrl: string, autoSyncInterval?: number) =>
    ipcRenderer.invoke('sync-restore', vaultPath, vaultId, relayUrl, autoSyncInterval),
  syncSetExcludeConfig: (config: { folders: string[]; extensions: string[] }) =>
    ipcRenderer.invoke('sync-set-exclude-config', config),
  syncGetDeletedFiles: () => ipcRenderer.invoke('sync-get-deleted-files'),
  syncRestoreFile: (filePath: string) => ipcRenderer.invoke('sync-restore-file', filePath),
  onSyncProgress: (callback: (data: { status: string; current: number; total: number; fileName?: string; error?: string }) => void) => {
    ipcRenderer.removeAllListeners('sync-progress')
    ipcRenderer.on('sync-progress', (_event, data) => callback(data))
  },
  onSyncLog: (callback: (entry: { type: string; message: string; fileName?: string }) => void) => {
    ipcRenderer.removeAllListeners('sync-log')
    ipcRenderer.on('sync-log', (_event, entry) => callback(entry))
  },

  // Email Integration
  emailConnect: (account: { id: string; host: string; port: number; user: string; tls: boolean }) =>
    ipcRenderer.invoke('email-connect', account),
  emailListFolders: (account: { id: string; host: string; port: number; user: string; tls: boolean }) =>
    ipcRenderer.invoke('email-list-folders', account),
  emailMove: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; sourceFolder: string; uid: number; destinationFolder: string }) =>
    ipcRenderer.invoke('email-move', payload),
  emailFetch: (vaultPath: string, accounts: object[], lastFetchedAt: Record<string, string>, maxPerAccount: number, mode?: 'incremental' | 'full') =>
    ipcRenderer.invoke('email-fetch', vaultPath, accounts, lastFetchedAt, maxPerAccount, mode),
  emailSetFlags: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; folder: string; uid: number; add?: string[]; remove?: string[] }) =>
    ipcRenderer.invoke('email-set-flags', payload),
  emailStageForwardAttachments: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; folder: string; uid: number }) =>
    ipcRenderer.invoke('email-stage-forward-attachments', payload),
  emailDiscardStagedAttachments: (paths: string[]) =>
    ipcRenderer.invoke('email-discard-staged-attachments', paths),
  emailDeleteLocal: (vaultPath: string, ids: string[]) =>
    ipcRenderer.invoke('email-delete-local', vaultPath, ids),
  emailAnalyze: (vaultPath: string, model: string, emailIds?: string[], lowPowerMode?: boolean, cloud?: { model: string } | null) =>
    ipcRenderer.invoke('email-analyze', vaultPath, model, emailIds, lowPowerMode, cloud),
  emailRelevanceConfigLoad: (vaultPath: string) =>
    ipcRenderer.invoke('email-relevance-config-load', vaultPath),
  emailRelevanceConfigSave: (vaultPath: string, config: unknown) =>
    ipcRenderer.invoke('email-relevance-config-save', vaultPath, config),
  emailLoad: (vaultPath: string) =>
    ipcRenderer.invoke('email-load', vaultPath),
  // `baseRevision` ist die Revision, auf der dieser Stand aufbaut (aus emailLoad).
  // Passt sie nicht mehr zur Datei, lehnt der Main-Prozess ab statt zu ueberschreiben.
  emailSave: (vaultPath: string, data: { emails: object[]; lastFetchedAt: Record<string, string> }, baseRevision?: string | null) =>
    ipcRenderer.invoke('email-save', vaultPath, data, baseRevision),
  emailContactsLoad: (vaultPath: string) =>
    ipcRenderer.invoke('email-contacts-load', vaultPath),
  emailSavePassword: (accountId: string, password: string) =>
    ipcRenderer.invoke('email-save-password', accountId, password),
  emailLoadPassword: (accountId: string) =>
    ipcRenderer.invoke('email-load-password', accountId),
  emailMicrosoftResetStorage: () =>
    ipcRenderer.invoke('email-microsoft-reset-storage'),
  emailMicrosoftLogin: (options?: { clientId?: string; tenant?: string; expectedAccountId?: string }) =>
    ipcRenderer.invoke('email-microsoft-login', options),
  emailMicrosoftCancelLogin: () =>
    ipcRenderer.invoke('email-microsoft-cancel-login'),
  emailMicrosoftStatus: (accountId: string) =>
    ipcRenderer.invoke('email-microsoft-status', accountId),
  emailMicrosoftLogout: (accountId: string) =>
    ipcRenderer.invoke('email-microsoft-logout', accountId),
  // OpenRouter Cloud-Backend
  openrouterSaveKey: (apiKey: string) =>
    ipcRenderer.invoke('openrouter-save-key', apiKey),
  openrouterHasKey: () =>
    ipcRenderer.invoke('openrouter-has-key'),
  openrouterClearKey: () =>
    ipcRenderer.invoke('openrouter-clear-key'),
  openrouterListModels: () =>
    ipcRenderer.invoke('openrouter-list-models'),
  openrouterTest: (model: string) =>
    ipcRenderer.invoke('openrouter-test', model),
  // LLMBase Cloud-Backend (EU/DSGVO)
  llmbaseSaveKey: (apiKey: string) =>
    ipcRenderer.invoke('llmbase-save-key', apiKey),
  llmbaseHasKey: () =>
    ipcRenderer.invoke('llmbase-has-key'),
  llmbaseClearKey: () =>
    ipcRenderer.invoke('llmbase-clear-key'),
  llmbaseListModels: () =>
    ipcRenderer.invoke('llmbase-list-models'),
  llmbaseTest: (model: string) =>
    ipcRenderer.invoke('llmbase-test', model),
  onEmailFetchProgress: (callback: (progress: { current: number; total: number; status: string }) => void) => {
    ipcRenderer.removeAllListeners('email-fetch-progress')
    ipcRenderer.on('email-fetch-progress', (_event, progress) => callback(progress))
  },
  onEmailAnalysisProgress: (callback: (progress: { current: number; total: number }) => void) => {
    ipcRenderer.removeAllListeners('email-analysis-progress')
    ipcRenderer.on('email-analysis-progress', (_event, progress) => callback(progress))
  },
  emailSetup: (vaultPath: string, inboxFolderName?: string) =>
    ipcRenderer.invoke('email-setup', vaultPath, inboxFolderName),
  emailCreateNote: (vaultPath: string, email: object, inboxFolderName?: string) =>
    ipcRenderer.invoke('email-create-note', vaultPath, email, inboxFolderName),
  emailSend: (composeData: object) =>
    ipcRenderer.invoke('email-send', composeData),
  emailSelectAttachments: () =>
    ipcRenderer.invoke('email-select-attachments'),
  emailFetchAttachments: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; folder: string; uid: number }) =>
    ipcRenderer.invoke('email-fetch-attachments', payload),
  emailSaveAttachment: (filename: string, contentBase64: string) =>
    ipcRenderer.invoke('email-save-attachment', filename, contentBase64),
  emailSelectSignatureImage: (vaultPath: string) =>
    ipcRenderer.invoke('email-select-signature-image', vaultPath),
  emailLoadSignatureImage: (imagePath: string) =>
    ipcRenderer.invoke('email-load-signature-image', imagePath),

  // Apple Reminders (macOS)
  platform: process.platform,
  createAppleReminder: (options: { title: string; notes?: string; dueDate?: string; dueTime?: string; list?: string }) =>
    ipcRenderer.invoke('create-apple-reminder', options),

  // Apple Calendar (macOS)
  calendarGetEvents: (startDate: string, endDate: string) =>
    ipcRenderer.invoke('calendar-get-events', startDate, endDate),
  calendarCreateEvent: (params: { title: string; startIso: string; durationMinutes: number; notes?: string; location?: string; url?: string; reminderMinutes?: number[] ; allDay?: boolean; endDate?: string }) =>
    ipcRenderer.invoke('calendar-create-event', params),
  // Termin als .ics speichern — plattformunabhaengig, im Gegensatz zum EventKit-Weg.
  calendarSaveIcs: (draft: unknown, reminderMinutes?: number[]) =>
    ipcRenderer.invoke('calendar-save-ics', draft, reminderMinutes),
  // Terminvorschlag aus einer Mail ziehen (eigener Modellaufruf, nur auf Klick).
  emailExtractEvent: (payload: { model: string; cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null; subject: string; body: string; from?: string; todayIso: string }) =>
    ipcRenderer.invoke('email-extract-event', payload),
  calendarRequestAccess: () =>
    ipcRenderer.invoke('calendar-request-access'),

  // reMarkable (USB)

  // edoobox Agent: vollständig nach src/plugins/edoobox/ migriert (plugin:invoke) — inkl.
  // Formular-Import + IQ-/Anwesenheitsliste-DOCX (Phase 2, via edooboxClient).

  // Antares CS: migriert nach src/plugins/antares/ — Aufruf via electronAPI.pluginInvoke('antares', …)

  // Marketing (WordPress + Imagen): nach src/plugins/edoobox/ migriert (plugin:invoke via
  // edooboxClient) — inkl. bytes-basiertem Bild-Flow (Phase 2b).

  // Office-Formate
  officeParseExcel: (filePath: string) =>
    ipcRenderer.invoke('office-parse-excel', filePath),
  officeExcelToMarkdown: (filePath: string, sheetName?: string) =>
    ipcRenderer.invoke('office-excel-to-markdown', filePath, sheetName),
  officeParseDocx: (filePath: string) =>
    ipcRenderer.invoke('office-parse-docx', filePath),
  officeImportDocx: (vaultPath: string, sourcePath: string, targetFolder?: string) =>
    ipcRenderer.invoke('office-import-docx', vaultPath, sourcePath, targetFolder),
  officeExportDocx: (markdownContent: string, suggestedName: string) =>
    ipcRenderer.invoke('office-export-docx', markdownContent, suggestedName),
  officeParsePptx: (filePath: string) =>
    ipcRenderer.invoke('office-parse-pptx', filePath),
  officeImportPptx: (vaultPath: string, sourcePath: string, targetFolder?: string) =>
    ipcRenderer.invoke('office-import-pptx', vaultPath, sourcePath, targetFolder),

  // Transport (Quick Capture)
  transportGetConfig: () =>
    ipcRenderer.invoke('transport-get-config'),
  transportListVaultSubdirs: () =>
    ipcRenderer.invoke('transport-list-vault-subdirs'),
  transportSaveNote: (data: { title: string; category: string; tags: string[]; content: string; destinationFolder: string }) =>
    ipcRenderer.invoke('transport-save-note', data),
  transportZettelContext: (preferredFolder?: string) =>
    ipcRenderer.invoke('transport-zettel-context', preferredFolder),
  zettelSuggestMeta: (request: { model: string; title?: string; quote?: string; thought?: string; candidateTags?: string[] }) =>
    ipcRenderer.invoke('zettel-suggest-meta', request),
  transportSaveZettel: (data: { title: string; emojis: string; quote: string; thought: string; source: string; tags: string[]; destinationFolder: string }) =>
    ipcRenderer.invoke('transport-save-zettel', data),
  transportOpenInMain: (relativePath: string) =>
    ipcRenderer.invoke('transport-open-in-main', relativePath),
  transportClose: () =>
    ipcRenderer.invoke('transport-close'),
  transportShow: () =>
    ipcRenderer.invoke('transport-show'),

  // In VS Code öffnen (vscode:// Protocol)
  openInVSCode: (absolutePath: string) =>
    ipcRenderer.invoke('open-in-vscode', absolutePath),

  // HTML-Vorschau (Code-Editor) als PDF/EPUB exportieren
  htmlPreviewExport: (vaultPath: string, relativePath: string, format: 'pdf' | 'epub') =>
    ipcRenderer.invoke('html-preview-export', { vaultPath, relativePath, format }),

  // Vault-Datei mit der System-Standard-App öffnen (z.B. EPUB)
  openPath: (absolutePath: string) =>
    ipcRenderer.invoke('open-path', absolutePath),

  // Task-Editing (Overdue-Panel / Aufgaben & Termine)
  tasksUpdateLine: (data: {
    vaultPath: string
    relativePath: string
    lineIndex: number
    expectedOldLine: string
    newLine: string
  }) => ipcRenderer.invoke('tasks-update-line', data),
  tasksCreate: (data: {
    vaultPath: string
    relativePath: string
    taskLine: string
  }) => ipcRenderer.invoke('tasks-create', data),
  tasksSuggestTags: (request: {
    model: string
    taskText: string
    noteTitle?: string
    candidateTags?: string[]
    existingTags?: string[]
  }) => ipcRenderer.invoke('tasks-suggest-tags', request),

  transportUpdateShortcut: (shortcut: string) =>
    ipcRenderer.invoke('transport-update-shortcut', shortcut),
  onTransportNoteCreated: (callback: (data: { relativePath: string }) => void) => {
    ipcRenderer.removeAllListeners('transport-note-created')
    ipcRenderer.on('transport-note-created', (_event, data) => callback(data))
  },
  onTransportOpenNote: (callback: (relativePath: string) => void) => {
    ipcRenderer.removeAllListeners('transport-open-note')
    ipcRenderer.on('transport-open-note', (_event, relativePath) => callback(relativePath))
  },
  onTransportWindowShown: (callback: () => void) => {
    ipcRenderer.removeAllListeners('transport-window-shown')
    ipcRenderer.on('transport-window-shown', () => callback())
  },

  // Fortschritt gechunkter KI-Aktionen (Übersetzen/OCR-Cleanup/Lektorat langer Texte)
  onAiActionProgress: (callback: (progress: { action: string; current: number; total: number }) => void) => {
    const listener = (_event: unknown, progress: { action: string; current: number; total: number }): void => callback(progress)
    ipcRenderer.on('ai-action-progress', listener)
    return () => ipcRenderer.removeListener('ai-action-progress', listener)
  },

  // Telegram Bot
  telegramSaveToken: (token: string) =>
    ipcRenderer.invoke('telegram-save-token', token),
  telegramHasToken: () =>
    ipcRenderer.invoke('telegram-has-token'),
  telegramUpdateConfig: (config: {
    ollamaModel?: string
    excludedFolders?: string[]
    includeEmails?: boolean
    includeOverdue?: boolean
    allowedChatIds?: string[]
    priorityFolders?: string[]
    agentEnabled?: boolean
    agentInboxFolder?: string
    agentMaxIterations?: number
    agentAllowedTools?: string[]
    agentConfirmTools?: string[]
    projectsRootFolder?: string
    projectRagEmbeddingModel?: string
  }) => ipcRenderer.invoke('telegram-update-config', config),
  telegramStart: () =>
    ipcRenderer.invoke('telegram-start'),
  telegramStop: () =>
    ipcRenderer.invoke('telegram-stop'),
  telegramStatus: () =>
    ipcRenderer.invoke('telegram-status'),

  // Agent Memory (persistente Fakten für den Telegram-Agenten)
  agentMemoryLoad: () =>
    ipcRenderer.invoke('agent-memory-load'),
  agentMemorySave: (store: { entries: Array<{ id: string; key: string; value: string }> }) =>
    ipcRenderer.invoke('agent-memory-save', store),

  // Scheduler (zeitgesteuerte Read-Only-Aktionen)
  schedulerLoad: () =>
    ipcRenderer.invoke('scheduler-load'),
  schedulerSave: (config: { enabled: boolean; rules: Array<{ id: string; enabled: boolean; action: string; hour: number; minute: number; weekdays: number[]; label?: string }> }) =>
    ipcRenderer.invoke('scheduler-save', config),
  schedulerStart: () =>
    ipcRenderer.invoke('scheduler-start'),
  schedulerStop: () =>
    ipcRenderer.invoke('scheduler-stop'),
  schedulerStatus: () =>
    ipcRenderer.invoke('scheduler-status'),

  // Brain (lokales Tagesgedächtnis — ausschließlich lokal via Ollama)
  brainConsolidateDay: (input: unknown) =>
    ipcRenderer.invoke('brain-consolidate-day', input),

  // Projekt-Status-Crystallizer
  projectStatusDiscover: (vaultPath: string, projectsFolderRel: string) =>
    ipcRenderer.invoke('project-status-discover', vaultPath, projectsFolderRel),
  projectStatusSuggestKeywords: (vaultPath: string, projectFolderRel: string) =>
    ipcRenderer.invoke('project-status-suggest-keywords', vaultPath, projectFolderRel),
  projectStatusMark: (vaultPath: string, projectFolderRel: string, keywords: string[], priority: string) =>
    ipcRenderer.invoke('project-status-mark', vaultPath, projectFolderRel, keywords, priority),
  projectStatusCrystallize: (input: unknown) =>
    ipcRenderer.invoke('project-status-crystallize', input),
  projectStatusCleanup: (vaultPath: string, filePath: string, refsToRemove: string[], language: string) =>
    ipcRenderer.invoke('project-status-cleanup', vaultPath, filePath, refsToRemove, language),
  projectStatusDeleteDraft: (vaultPath: string, filePath: string) =>
    ipcRenderer.invoke('project-status-delete-draft', vaultPath, filePath),
  projectStatusSetStatus: (vaultPath: string, projectFolderRel: string, status: 'active' | 'done') =>
    ipcRenderer.invoke('project-status-set-status', vaultPath, projectFolderRel, status),
  projectStatusGenerateSynonyms: (vaultPath: string, projectFolderRel: string, model: string) =>
    ipcRenderer.invoke('project-status-generate-synonyms', vaultPath, projectFolderRel, model),
  projectStatusLoadSynonyms: (vaultPath: string, projectFolderRel: string) =>
    ipcRenderer.invoke('project-status-load-synonyms', vaultPath, projectFolderRel),

  // Webrecherche (Opt-in): Provider-Config + API-Keys liegen Main-seitig (0d),
  // der Renderer verwaltet sie nur über diese Kanäle.
  webResearchLoadConfig: () => ipcRenderer.invoke('webresearch-load-config'),
  webResearchSaveConfig: (input: { provider?: 'tavily' | 'searxng' | 'linkup'; searxngUrl?: string }) =>
    ipcRenderer.invoke('webresearch-save-config', input),
  webResearchSaveKey: (provider: 'tavily' | 'linkup', apiKey: string) => ipcRenderer.invoke('webresearch-save-key', provider, apiKey),
  webResearchHasKey: (provider: 'tavily' | 'linkup') => ipcRenderer.invoke('webresearch-has-key', provider),
  webResearchClearKey: (provider: 'tavily' | 'linkup') => ipcRenderer.invoke('webresearch-clear-key', provider),
  webResearchTest: () => ipcRenderer.invoke('webresearch-test')
})
