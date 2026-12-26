import { daysUntilDue } from '../../shared/taskExtractor'
import type { TaskLeadTime } from '../stores/uiStore'

export type TaskBucket = 'overdue' | 'today' | 'soon' | 'later'

interface BucketableTask {
  dueDate?: Date
  isCritical?: boolean
}

/**
 * Ordnet eine Aufgabe einem Anzeige-Bucket zu, basierend auf Vorlauf-Settings.
 * Aufgaben ohne dueDate werden immer als 'later' eingeordnet.
 *
 * Mapping Priority:
 *   isCritical → leadTime.critical
 *   sonst      → leadTime.normal
 *   (leadTime.high ist als Reserve für künftige Differenzierung vorgesehen)
 */
export function bucketForTask(
  task: BucketableTask,
  leadTime: TaskLeadTime,
  now: Date = new Date()
): TaskBucket {
  if (!task.dueDate) return 'later'
  const days = daysUntilDue(task.dueDate, now)
  if (days < 0) return 'overdue'
  if (days === 0) return 'today'
  const lead = task.isCritical ? leadTime.critical : leadTime.normal
  if (days <= lead) return 'soon'
  return 'later'
}

interface UndatedTask {
  noteTitle: string
  isCritical?: boolean
  noteModifiedAt?: Date
}

/**
 * Reihenfolge der Aufgaben ohne Frist, gleich in Aufgabenfenster und Dashboard: kritische zuerst,
 * dann die zuletzt geänderte Notiz. Sonst verdrängen alte Checklisten neue Mail-Aufgaben aus der Vorschau.
 */
export function compareUndatedTasks(a: UndatedTask, b: UndatedTask): number {
  const time = (t: UndatedTask): number => (t.noteModifiedAt ? new Date(t.noteModifiedAt).getTime() : 0) || 0
  return Number(b.isCritical ?? false) - Number(a.isCritical ?? false) || time(b) - time(a) || a.noteTitle.localeCompare(b.noteTitle)
}

export interface TaskSections<T> {
  overdue: T[]
  today: T[]
  thisWeek: T[]
  nextWeek: T[]
  later: T[]
  undated: T[]
}

/**
 * Abschnitte des Aufgabenfensters. Grenzen sind Kalendertage in Ortszeit, nicht „+ 24 Stunden“:
 * an der Zeitumstellung lag „morgen 00:00“ sonst noch unter „Heute“. Die Woche beginnt montags.
 */
export function splitTaskSections<T extends UndatedTask & { dueDate?: Date }>(tasks: T[], now: Date): TaskSections<T> {
  const day = (offset: number): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
  const untilMonday = ((8 - now.getDay()) % 7) || 7
  const [today, tomorrow, nextWeek, weekAfter] = [day(0), day(1), day(untilMonday), day(untilMonday + 7)]
  const out: TaskSections<T> = { overdue: [], today: [], thisWeek: [], nextWeek: [], later: [], undated: [] }
  for (const task of tasks) {
    const due = task.dueDate
    if (!due) out.undated.push(task)
    else if (due < today) out.overdue.push(task)
    else if (due < tomorrow) out.today.push(task)
    else if (due < nextWeek) out.thisWeek.push(task)
    else if (due < weekAfter) out.nextWeek.push(task)
    else out.later.push(task)
  }
  out.undated.sort(compareUndatedTasks)
  return out
}
