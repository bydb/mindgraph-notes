import React, { useEffect, useState } from 'react'
import { useNotesStore } from '../../stores/notesStore'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from '../../utils/translations'
import { openVaultNote } from '../../utils/openVaultNote'
import { isTaskPathExcluded } from '../../../shared/taskFolderFilter'
import { taskDisplayText } from '../../../shared/taskExtractor'
import type { TaskReply, TaskSource } from '../../../shared/taskReplies'
import { ReplyHint } from '../Shared/ReplyHint'
import { openTasksOfThread, type ThreadTask } from '../../../shared/threadTasks'

interface Props {
  inThread: (source: TaskSource) => boolean
  /** Datum der Mail, aus der die Aufgabe stammt; leer, wenn die Mail nicht mehr da ist. */
  mailDate: (emailId: string) => string
  replyTo: (source: TaskSource) => TaskReply | undefined
}

/** Was aus diesem Mailverlauf noch offen ist. NUR ANZEIGE; dieselbe Auswahl wie im Aufgabenfenster. */
export function ThreadTasks({ inThread, mailDate, replyTo }: Props): React.ReactElement | null {
  const { t, language } = useTranslation()
  const notes = useNotesStore(s => s.notes)
  const vaultPath = useNotesStore(s => s.vaultPath)
  const excluded = useUIStore(s => s.taskExcludedFolders)
  const included = useUIStore(s => s.taskIncludedFolders)
  const [tasks, setTasks] = useState<ThreadTask[] | 'error' | null>(null)

  useEffect(() => {
    if (!vaultPath) return
    // Eine verspätete Antwort darf die neuere Liste nicht ersetzen.
    let stale = false
    const load = async (): Promise<void> => {
      const candidates = notes.filter(n =>
        (n.content || (n.taskStats && n.taskStats.total > n.taskStats.completed)) && !isTaskPathExcluded(n.path, excluded, included))
      const missing = candidates.filter(n => !n.content).map(n => n.path)
      const loaded = missing.length > 0
        ? await window.electronAPI.readFilesBatch(vaultPath, missing) as Record<string, string | null>
        : {}
      if (stale) return
      const readable = candidates.flatMap(n => {
        const content = n.content || loaded[n.path]
        return content ? [{ path: n.path, content }] : []
      })
      setTasks(openTasksOfThread(readable, inThread))
    }
    load().catch(() => { if (!stale) setTasks('error') })
    return () => { stale = true }
  }, [notes, vaultPath, excluded, included, inThread])

  if (tasks === null) return null
  // Ein Lesefehler darf nicht wie „nichts offen“ aussehen.
  if (tasks === 'error') return <p className="inbox-thread-tasks">{t('inbox.thread.tasksFailed')}</p>
  if (tasks.length === 0) return <p className="inbox-thread-tasks">{t('inbox.thread.noTasks')}</p>

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const day = (date: Date): string => date.toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' })
  return (
    <div className="inbox-thread-tasks">
      <strong>{t(tasks.length === 1 ? 'inbox.thread.tasksOne' : 'inbox.thread.tasks', { count: tasks.length })}</strong>
      <ul>
        {tasks.map(task => {
          const from = mailDate(task.emailId)
          const reply = replyTo(task.source)
          return (
            <li key={`${task.notePath}-${task.line}`}>
              <button type="button" onClick={() => void openVaultNote(task.notePath)} title={t('inbox.thread.openNote')}>
                {taskDisplayText(task.text)}
                <small>
                  <span className={task.dueDate && task.dueDate < today ? 'is-overdue' : ''}>{task.dueDate ? t('inbox.thread.due', { when: day(task.dueDate) }) : t('inbox.thread.noDue')}</span>
                  {from && ` · ${t('inbox.thread.fromMail', { when: day(new Date(from)) })}`}
                </small>
              </button>
              {reply && <ReplyHint reply={reply} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
