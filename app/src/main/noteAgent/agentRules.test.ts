import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { loadRunRules, readRulesFolder, writeRulesFolder, scanRulesFolder, rulesFolderStatus, recordRuleRead, rulesRunStatus, findRuleByPath, snapshotRuleReads } from './agentRules'

let vault: string
let outside: string
const F = 'Ressourcen/Regelwerk'
const put = async (rel: string, content: string) => {
  await fs.mkdir(path.dirname(path.join(vault, rel)), { recursive: true })
  await fs.writeFile(path.join(vault, rel), content, 'utf8')
}
const settings = async (data: unknown) => put('.mindgraph/vault-settings.json', typeof data === 'string' ? data : JSON.stringify(data))

beforeEach(async () => {
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mg-rules-')))
  outside = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mg-rules-out-')))
  await put(`${F}/Vorgabe Verleih.md`, '---\nstatus: gültig\n---\nDie Leihfrist beträgt höchstens 14 Kalendertage.')
  await put(`${F}/Vorgabe Cloud.md`, 'Personenbezogene Daten dürfen nicht in Google Tabellen liegen.')
  await put(`${F}/Archiv/Vorgabe Verleih 2023.md`, '---\nstatus: abgelöst\n---\nDie Leihfrist beträgt 21 Tage.')
})
afterEach(async () => {
  await fs.rm(vault, { recursive: true, force: true })
  await fs.rm(outside, { recursive: true, force: true })
})

describe('Opt-in: ohne gewählten Ordner gibt es kein Regelwerk', () => {
  it.each([
    ['keine Einstellungsdatei', null],
    ['Datei ohne agentRules', { schemaVersion: 1, features: {} }],
    ['leerer Ordner', { agentRules: { folder: '' } }],
    ['Ordner nur Leerzeichen', { agentRules: { folder: '  ' } }],
    ['falscher Typ', { agentRules: { folder: 7 } }],
    ['agentRules als Text', { agentRules: 'Ressourcen/Regelwerk' }],
    ['Ausbruch', { agentRules: { folder: '../anderswo' } }],
    ['App-Interna', { agentRules: { folder: '.mindgraph' } }],
    ['unlesbare Datei', '{ kaputt']
  ])('%s → loadRunRules liefert nichts', async (_name, data) => {
    if (data !== null) await settings(data)
    expect(await readRulesFolder(vault)).toBe('')
    expect(await loadRunRules(vault)).toEqual({})
    expect((await rulesFolderStatus(vault)).state).toBe('off')
  })
})

describe('Ordner gewählt', () => {
  beforeEach(async () => { await settings({ schemaVersion: 1, features: { email: true }, agentRules: { folder: F } }) })

  it('lädt gültige Regeln, lässt Abgelöstes und Archiv weg', async () => {
    const { rules, notice } = await loadRunRules(vault)
    expect(notice).toBeUndefined()
    expect(rules!.entries.map(e => [e.id, e.path, e.read])).toEqual([
      ['R1', `${F}/Vorgabe Cloud.md`, 'none'],
      ['R2', `${F}/Vorgabe Verleih.md`, 'none']
    ])
    expect(await rulesFolderStatus(vault)).toEqual({ folder: F, state: 'ok', ruleCount: 2, cut: 0, inactive: 1, skipped: 0 })
  })

  it('fehlender Ordner und Ordner ohne gültige Regel: kein Regelwerk im Lauf, aber ein Hinweis', async () => {
    await settings({ agentRules: { folder: 'Gibt/Es/Nicht' } })
    expect(await loadRunRules(vault)).toEqual({ notice: { kind: 'folder-missing', folder: 'Gibt/Es/Nicht' } })
    await settings({ agentRules: { folder: `${F}/Archiv` } })
    expect(await loadRunRules(vault)).toEqual({ notice: { kind: 'no-rules', folder: `${F}/Archiv` } })
  })

  it('folgt keinen Symlinks — weder als Ordner noch als Datei', async () => {
    await fs.writeFile(path.join(outside, 'Geheim.md'), 'Geheimer Text von außerhalb des Vaults.')
    await fs.symlink(path.join(outside, 'Geheim.md'), path.join(vault, F, 'Link.md'))
    await fs.symlink(outside, path.join(vault, F, 'Außen'))
    const scan = await scanRulesFolder(vault, F)
    expect(scan.scanned.map(s => s.path).some(p => /Link|Außen|Geheim/.test(p))).toBe(false)
    await fs.symlink(outside, path.join(vault, 'RegelLink'))
    expect((await scanRulesFolder(vault, 'RegelLink')).state).toBe('folder-missing')
  })

  it('überspringt zu große Dateien und zu tiefe Ordner', async () => {
    await put(`${F}/Riesig.md`, 'x'.repeat(70 * 1024))
    await put(`${F}/a/b/c/d/Tief.md`, 'Zu tief verschachtelte Regel mit Text.')
    const scan = await scanRulesFolder(vault, F)
    expect(scan.scanned.map(s => s.path)).not.toContain(`${F}/Riesig.md`)
    expect(scan.scanned.map(s => s.path)).not.toContain(`${F}/a/b/c/d/Tief.md`)
    expect(scan.skipped).toBe(2)
  })

  it('Fortsetzung: Kennung und Lesestand bleiben, geänderte Regel gilt als ungelesen', async () => {
    const first = (await loadRunRules(vault)).rules!
    recordRuleRead(first, first.entries[0], 0, null)
    recordRuleRead(first, first.entries[1], 0, null)
    await put(`${F}/Vorgabe Verleih.md`, 'Die Leihfrist beträgt höchstens 10 Kalendertage.')
    await put(`${F}/Aaa neu.md`, 'Neue Regel mit etwas Inhalt.')
    const next = (await loadRunRules(vault, first)).rules!
    expect(next.entries.map(e => [e.id, e.path, e.read])).toEqual([
      ['R1', `${F}/Vorgabe Cloud.md`, 'full'],
      ['R2', `${F}/Vorgabe Verleih.md`, 'none'],
      ['R3', `${F}/Aaa neu.md`, 'none']
    ])
  })

  it('Fortsetzung nach Ordnerwechsel oder Abwahl übernimmt nichts', async () => {
    const first = (await loadRunRules(vault)).rules!
    recordRuleRead(first, first.entries[0], 0, null)
    await put('Andere/Regel.md', 'Eine ganz andere Regel mit Inhalt.')
    await settings({ agentRules: { folder: 'Andere' } })
    const next = (await loadRunRules(vault, first)).rules!
    expect(next.entries.map(e => [e.id, e.read])).toEqual([['R1', 'none']])
    await settings({ schemaVersion: 1 })
    expect(await loadRunRules(vault, first)).toEqual({})
  })
})

describe('Prüfrunde 5 (F19, F21)', () => {
  it('ein Symlink mitten im Pfad und versteckte Ordner sind kein Regelwerk', async () => {
    await put('.mindgraph/intern/Geheim.md', 'Interner Inhalt der App mit etwas Text.')
    await fs.symlink(path.join(vault, '.mindgraph'), path.join(vault, 'Verweis'))
    await expect(writeRulesFolder(vault, 'Verweis/intern')).rejects.toThrow()
    expect((await scanRulesFolder(vault, 'Verweis/intern')).state).toBe('folder-missing')
    await put('Ressourcen/.versteckt/Regel.md', 'Eine Regel in einem versteckten Ordner.')
    await expect(writeRulesFolder(vault, 'Ressourcen/.versteckt')).rejects.toThrow()
  })
  it('ein volles Archiv verdrängt die gültigen Regeln nicht', async () => {
    await settings({ agentRules: { folder: F } })
    await Promise.all(Array.from({ length: 320 }, (_, i) => put(`${F}/Archiv/Alt ${i}.md`, 'Alte Regel.')))
    const status = await rulesFolderStatus(vault)
    expect(status).toMatchObject({ state: 'ok', ruleCount: 2, skipped: 0 })
  })
  it('ein Lesestand lässt sich zurücknehmen, wenn das Ergebnis das Modell nie erreicht (F18)', async () => {
    await settings({ agentRules: { folder: F } })
    const rules = (await loadRunRules(vault)).rules!
    recordRuleRead(rules, rules.entries[0], 0, null)
    const undo = snapshotRuleReads(rules)
    recordRuleRead(rules, rules.entries[1], 0, 120)
    expect(rules.entries.map(e => e.read)).toEqual(['full', 'partial'])
    undo()
    expect(rules.entries.map(e => e.read)).toEqual(['full', 'none'])
    expect(rules.readUpTo.has(rules.entries[1].id)).toBe(false)
  })
  it('Fortsetzung behält den Verdichtungsschutz der Leseaufrufe des Vorgängers', async () => {
    await settings({ agentRules: { folder: F } })
    const first = (await loadRunRules(vault)).rules!
    first.protectedCallIds.add('call-1')
    expect([...(await loadRunRules(vault, first)).rules!.protectedCallIds]).toEqual(['call-1'])
  })
})

describe('Ordner setzen und entfernen', () => {
  it('schreibt nur das eigene Feld und entfernt es wieder', async () => {
    await settings({ schemaVersion: 1, features: { email: true }, vaultRag: { enabled: true }, skillsDisabled: ['x'] })
    expect(await writeRulesFolder(vault, ` ${F}/ `)).toBe(F)
    const read = async () => JSON.parse(await fs.readFile(path.join(vault, '.mindgraph/vault-settings.json'), 'utf8'))
    expect(await read()).toEqual({ schemaVersion: 1, features: { email: true }, vaultRag: { enabled: true }, skillsDisabled: ['x'], agentRules: { folder: F } })
    await writeRulesFolder(vault, '')
    expect(await read()).toEqual({ schemaVersion: 1, features: { email: true }, vaultRag: { enabled: true }, skillsDisabled: ['x'] })
  })
  it('lehnt fehlende Ordner, Interna und Symlinks ab', async () => {
    await expect(writeRulesFolder(vault, 'Gibt/Es/Nicht')).rejects.toThrow()
    await expect(writeRulesFolder(vault, '.mindgraph')).rejects.toThrow()
    await fs.symlink(outside, path.join(vault, 'RegelLink'))
    await expect(writeRulesFolder(vault, 'RegelLink')).rejects.toThrow()
    expect(await readRulesFolder(vault)).toBe('')
  })
})

describe('Lesestand und Status', () => {
  it('Stücke ergeben erst lückenlos bis zum Ende „ganz gelesen“', async () => {
    await settings({ agentRules: { folder: F } })
    const rules = (await loadRunRules(vault)).rules!
    const [a, b] = rules.entries
    recordRuleRead(rules, a, 0, 4000)
    expect(a.read).toBe('partial')
    recordRuleRead(rules, a, 4000, null)
    expect(a.read).toBe('full')
    recordRuleRead(rules, b, 9000, null) // nur das Ende gelesen
    expect(b.read).toBe('partial')
    expect(findRuleByPath(rules, `${F}/vorgabe cloud.md`.toUpperCase())?.id).toBe('R1')
    expect(findRuleByPath(rules, 'Anderes/Notiz.md')).toBeUndefined()
  })
  it('Status: ohne Ergebnis keine Zeile, ohne Bericht „ungeprüft“', async () => {
    await settings({ agentRules: { folder: F } })
    const rules = (await loadRunRules(vault)).rules!
    expect(rulesRunStatus(undefined, undefined, true)).toBeUndefined()
    expect(rulesRunStatus(rules, undefined, false)).toBeUndefined()
    expect(rulesRunStatus(rules, undefined, true)).toEqual({ kind: 'unchecked', folder: F, ruleCount: 2 })
    expect(rulesRunStatus(undefined, { kind: 'folder-missing', folder: 'X' }, true)).toEqual({ kind: 'folder-missing', folder: 'X' })
  })
})
