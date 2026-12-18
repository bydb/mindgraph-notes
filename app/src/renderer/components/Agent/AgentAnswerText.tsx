import React, { useMemo } from 'react'
import MarkdownIt from 'markdown-it'
import { sanitizeHtml } from '../../utils/sanitize'
import { splitPlanAnswer } from '../../../shared/agentAnswerSections'
import { useTranslation } from '../../utils/translations'

// Abschlussantwort des Agenten als formatierter Text statt als Rohtext mit sichtbaren Sternchen.
// Kein HTML aus der Antwort, keine Links, keine Bilder: der Text kommt von einem Modell, das fremde
// Inhalte gelesen haben kann — angezeigt wird nur Auszeichnung (fett, Listen, Überschriften, Code).
const md = new MarkdownIt({ html: false, linkify: false, breaks: true }).disable(['link', 'image', 'autolink'])

const render = (text: string): string => sanitizeHtml(md.render(text))

const Block: React.FC<{ text: string }> = ({ text }) => {
  const html = useMemo(() => render(text), [text])
  return <div className="agent-answer-md" dangerouslySetInnerHTML={{ __html: html }} />
}

/** `plan`: Antwort eines Durchgangs mit „Erst abstimmen“ — Entwurf und Fragen bekommen eigene Flächen. */
export const AgentAnswerText: React.FC<{ text: string; plan?: boolean }> = ({ text, plan }) => {
  const { t } = useTranslation()
  const sections = useMemo(() => (plan ? splitPlanAnswer(text) : null), [text, plan])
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
        <Block text={sections.questions} />
      </section>
    </div>
  )
}
