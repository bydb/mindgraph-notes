import { extractTasks, type ExtractedTask } from './taskExtractor'
import { readTaskSource, type TaskSource } from './taskReplies'
import { looksRepeated } from './taskRepeats'

/** Eine offene Aufgabe aus einer Mail-Notiz, für die Anzeige im Mailverlauf. */
export interface ThreadTask extends ExtractedTask {
  notePath: string
  emailId: string
  source: TaskSource
}

const due = (task: ThreadTask): number => task.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER

/**
 * Offene Aufgaben aller Mail-Notizen EINES Verlaufs: früheste Frist zuerst, ähnlich klingende
 * direkt darunter. Nur Reihenfolge — ob es dieselbe Aufgabe ist, entscheidet der Mensch.
 */
export function openTasksOfThread(
  notes: { path: string; content: string }[], inThread: (source: TaskSource) => boolean
): ThreadTask[] {
  const tasks = notes.flatMap(note => {
    const source = readTaskSource(note.content)
    if (!source || !inThread(source)) return []
    return extractTasks(note.content).tasks.filter(t => !t.completed).map(t => ({ ...t, notePath: note.path, emailId: source.emailId, source }))
  }).sort((a, b) => due(a) - due(b) || a.notePath.localeCompare(b.notePath) || a.line - b.line)
  const groups: ThreadTask[][] = []
  for (const task of tasks) {
    const group = groups.find(g => looksRepeated(g[0], task))
    if (group) group.push(task)
    else groups.push([task])
  }
  return groups.flat()
}
