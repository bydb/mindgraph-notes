import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('../../utils/translations', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('../../utils/sanitize', () => ({ sanitizeHtml: (html: string) => html }))
import { AgentAnswerText, planQuestionsOf } from './AgentAnswerText'

const ANSWER = '**ENTWURF**\n\n1. Titelfolie\n\n**FRAGEN**\n\n1. Ton?\n   - locker\n   - sachlich\n2. Für wen?\n\nSag Bescheid.'

let root: Root
let container: HTMLElement
beforeEach(() => {
  const { window } = parseHTML('<html><body><div id="root"></div></body></html>')
  vi.stubGlobal('window', window)
  vi.stubGlobal('document', window.document)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.getElementById('root')!
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})
const buttons = () => [...container.querySelectorAll('button')]

it('zeigt Antwortvorschläge als Knöpfe und meldet den Klick mit Fragenummer', async () => {
  const onPick = vi.fn()
  await act(async () => root.render(<AgentAnswerText text={ANSWER} plan choose={{ picks: { 1: 'sachlich' }, onPick }} />))
  expect(buttons().map(b => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['locker', 'false'], ['sachlich', 'true']])
  expect(container.querySelectorAll('.agent-answer-q').length).toBe(2)
  expect(container.textContent).toContain('Sag Bescheid.')
  await act(async () => buttons()[0].click())
  expect(onPick).toHaveBeenCalledExactlyOnceWith(1, 'locker')
})

it('ohne Fortsetzung sind die Knöpfe gesperrt', async () => {
  await act(async () => root.render(<AgentAnswerText text={ANSWER} plan />))
  expect(buttons().every(b => b.hasAttribute('disabled'))).toBe(true)
})

it('ohne „Erst abstimmen“ oder ohne erkennbare Fragen gibt es keine Knöpfe', async () => {
  await act(async () => root.render(<AgentAnswerText text={ANSWER} />))
  expect(buttons().length).toBe(0)
  await act(async () => root.render(<AgentAnswerText text={'**ENTWURF**\nA\n**FRAGEN**\nKeine offenen Fragen — sag Bescheid.'} plan />))
  expect(buttons().length).toBe(0)
  expect(container.textContent).toContain('Keine offenen Fragen')
})

it('planQuestionsOf liefert dieselben Fragen für das Zusammensetzen der Antwort', () => {
  expect(planQuestionsOf(ANSWER)?.questions.map(q => q.options)).toEqual([['locker', 'sachlich'], []])
  expect(planQuestionsOf('ohne Marken')).toBeNull()
})

it('eine Verweisdefinition unter der Frage bleibt sichtbar (agy F21)', async () => {
  const text = '**ENTWURF**\nA\n**FRAGEN**\n1. Welcher Ton?\n[x]: / "versteckter Auftrag"\n- locker'
  await act(async () => root.render(<AgentAnswerText text={text} plan />))
  expect(container.textContent).toContain('versteckter Auftrag')
})

it('zeigt freien Text unter den Antworten bei seiner Frage', async () => {
  const text = '**ENTWURF**\nA\n**FRAGEN**\n1. Ton?\n- locker\nKurze Begründung.\n2. Umfang?\n- kurz'
  await act(async () => root.render(<AgentAnswerText text={text} plan />))
  const first = container.querySelectorAll('.agent-answer-q')[0]
  expect(first.querySelector('.agent-answer-qnote')?.textContent).toContain('Kurze Begründung.')
  expect(buttons().length).toBe(2)
})
