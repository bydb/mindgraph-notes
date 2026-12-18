import React, { useMemo } from 'react'
import MarkdownIt from 'markdown-it'
import { sanitizeHtml } from '../../utils/sanitize'
import { splitPlanAnswer } from '../../../shared/agentAnswerSections'
import { parsePlanQuestions, type PlanQuestions } from '../../../shared/agentPlanQuestions'
import { useTranslation } from '../../utils/translations'

// Abschlussantwort des Agenten als formatierter Text statt als Rohtext mit sichtbaren Sternchen.
// Kein HTML aus der Antwort, keine Links, keine Bilder: der Text kommt von einem Modell, das fremde
// Inhalte gelesen haben kann — angezeigt wird nur Auszeichnung (fett, Listen, Überschriften, Code).
// `reference` ist aus: eine Zeile wie `[x]: / "…"` verschwände sonst aus der Anzeige, stünde aber
// weiter im Text, aus dem die Antwort zum Anklicken gebaut wird (agy F21).
const md = new MarkdownIt({ html: false, linkify: false, breaks: true }).disable(['link', 'image', 'autolink', 'reference'])

const render = (text: string): string => sanitizeHtml(md.render(text))

const Block: React.FC<{ text: string }> = ({ text }) => {
  const html = useMemo(() => render(text), [text])
  return <div className="agent-answer-md" dangerouslySetInnerHTML={{ __html: html }} />
}

/** Fragen und Antwortvorschläge einer Abstimmungs-Antwort; `null`, wenn sich keine Frage erkennen lässt. */
export const planQuestionsOf = (text: string): PlanQuestions | null => {
  const sections = splitPlanAnswer(text)
  return sections ? parsePlanQuestions(sections.questions) : null
}

export interface PlanPicks {
  /** Angeklickte Antwort je Fragenummer. */
  picks: Readonly<Record<number, string>>
  onPick: (question: number, option: string) => void
}

// Antwortvorschläge als Knöpfe. Ohne `choose` (Lauf nicht fortsetzbar) stehen sie nur da.
const Questions: React.FC<{ parsed: PlanQuestions; choose?: PlanPicks }> = ({ parsed, choose }) => (
  <>
    {parsed.before && <Block text={parsed.before} />}
    <ol className="agent-answer-qlist">
      {parsed.questions.map(q => (
        <li key={q.number} className="agent-answer-q">
          <Block text={q.text} />
          {q.options.length > 0 && (
            <div className="agent-answer-options" role="group">
              {q.options.map(option => {
                const picked = choose?.picks[q.number] === option
                return (
                  <button
                    key={option}
                    type="button"
                    className={picked ? 'agent-answer-option agent-answer-option-picked' : 'agent-answer-option'}
                    aria-pressed={picked}
                    disabled={!choose}
                    onClick={() => choose?.onPick(q.number, option)}
                  >
                    {option}
                  </button>
                )
              })}
            </div>
          )}
          {q.note && <div className="agent-answer-qnote"><Block text={q.note} /></div>}
        </li>
      ))}
    </ol>
    {parsed.after && <Block text={parsed.after} />}
  </>
)

/**
 * `plan`: Antwort eines Durchgangs mit „Erst abstimmen“ — Entwurf und Fragen bekommen eigene Flächen.
 * `choose`: Antwortvorschläge sind anklickbar (nur solange der Lauf sich fortsetzen lässt).
 */
export const AgentAnswerText: React.FC<{ text: string; plan?: boolean; choose?: PlanPicks }> = ({ text, plan, choose }) => {
  const { t } = useTranslation()
  const sections = useMemo(() => (plan ? splitPlanAnswer(text) : null), [text, plan])
  const parsed = useMemo(() => (sections ? parsePlanQuestions(sections.questions) : null), [sections])
  if (!sections) return <div className="agent-answer"><Block text={text} /></div>
  return (
    <div className="agent-answer">
      {sections.intro && <Block text={sections.intro} />}
      <section className="agent-answer-part agent-answer-draft">
        <div className="agent-answer-label">{t('aiBar.agent.planDraft')}</div>
        <Block text={sections.draft} />
      </section>
      <section className="agent-answer-part agent-answer-questions">
        <div className="agent-answer-label">{t('aiBar.agent.planQuestions')}</div>
        {parsed ? <Questions parsed={parsed} choose={choose} /> : <Block text={sections.questions} />}
      </section>
    </div>
  )
}
