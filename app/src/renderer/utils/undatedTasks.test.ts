import { expect, it } from 'vitest'
import { compareUndatedTasks } from './taskBuckets'

it('kritische zuerst, dann die zuletzt geänderte Notiz, dann der Titel', () => {
  const t = (noteTitle: string, day: number, isCritical = false) => ({ noteTitle, isCritical, noteModifiedAt: new Date(2026, 11, day) })
  const sorted = [t('Alt', 1), t('B', 20), t('A', 20), t('Kritisch', 1, true), { noteTitle: 'Ohne', isCritical: false }].sort(compareUndatedTasks)
  expect(sorted.map(x => x.noteTitle)).toEqual(['Kritisch', 'A', 'B', 'Alt', 'Ohne'])
})
