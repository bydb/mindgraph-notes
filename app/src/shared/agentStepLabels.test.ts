import { describe, it, expect } from 'vitest'
import { agentStepLabel } from './agentStepLabels'

describe('agentStepLabel', () => {
  it('nennt bekannte Werkzeuge im Klartext', () => {
    expect(agentStepLabel('vault_search', 'de')).toBe('Notizen sinngemäß durchsucht')
    expect(agentStepLabel('write_note', 'en')).toBe('Wrote note')
  })
  it('gibt für Unbekanntes null zurück, damit der Name selbst gezeigt wird', () => {
    expect(agentStepLabel('mcp__server__tool', 'de')).toBeNull()
    expect(agentStepLabel('constructor', 'de')).toBeNull()
  })
})
