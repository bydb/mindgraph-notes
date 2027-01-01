import { expect, it } from 'vitest'
import { emailTriggerSignal } from './emailSignal'
import type { EmailMessage } from '../types'

const mail = (id: string, analysis?: object, sent = false): EmailMessage => ({ id, sent, analysis }) as unknown as EmailMessage

it('F08: eine als nicht relevant eingestufte Antwort ändert das Signal', () => {
  const before = [mail('a', { relevant: true }), mail('antwort')]
  const after = [before[0], mail('antwort', { relevant: false })]
  expect(emailTriggerSignal(after)).not.toBe(emailTriggerSignal(before))
})

it('ein vermerkter Lauf löst nicht erneut aus', () => {
  expect(emailTriggerSignal([mail('a', { relevant: true, workflowRuns: { w: 'r' } })])).toBe(emailTriggerSignal([mail('a', { relevant: true })]))
})

it('eine entfernte und eine neue Mail heben sich nicht auf', () => {
  expect(emailTriggerSignal([mail('a', { relevant: true })])).not.toBe(emailTriggerSignal([mail('b', { relevant: true })]))
})
