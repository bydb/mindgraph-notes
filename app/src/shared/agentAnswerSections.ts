// Abschlussantwort nach „Erst abstimmen“ in ihre zwei Teile zerlegen, damit die Oberfläche Entwurf
// und Fragen getrennt zeigen kann (Nutzerwunsch 18.12.2026: der Entwurf stand als roher Text mit
// sichtbaren Sternchen da).
//
// Das Modell soll mit „ENTWURF“ und „FRAGEN“ gliedern (agentPlanFirst.ts), schreibt die Marken aber
// mal fett, mal als Überschrift, mal mit Nummer oder Doppelpunkt. Erkannt wird nur eine Zeile, die
// AUSSER der Marke nichts enthält — ein Satz, in dem „Fragen“ vorkommt, trennt nichts. Fehlt eine
// der beiden Marken oder stehen sie verkehrt herum, gibt es keine Zerlegung: dann zeigt die
// Oberfläche den ganzen Text, statt etwas zu verschlucken.

export interface PlanAnswerSections {
  /** Text vor dem Entwurf (kann leer sein). */
  intro: string
  draft: string
  /** Die Fragen samt allem, was das Modell danach noch schreibt. */
  questions: string
}

const marker = (word: string): RegExp =>
  new RegExp(`^\\s*(?:#{1,6}\\s*)?(?:\\d+[.)]\\s*)?(?:\\*\\*|__)?\\s*${word}\\s*:?\\s*(?:\\*\\*|__)?\\s*:?\\s*$`, 'i')

const DRAFT = marker('entwurf')
const QUESTIONS = marker('fragen')

export function splitPlanAnswer(text: string): PlanAnswerSections | null {
  const lines = text.split('\n')
  const draftAt = lines.findIndex(l => DRAFT.test(l))
  if (draftAt < 0) return null
  const questionsAt = lines.findIndex((l, i) => i > draftAt && QUESTIONS.test(l))
  if (questionsAt < 0) return null
  const draft = lines.slice(draftAt + 1, questionsAt).join('\n').trim()
  const questions = lines.slice(questionsAt + 1).join('\n').trim()
  if (!draft || !questions) return null
  return { intro: lines.slice(0, draftAt).join('\n').trim(), draft, questions }
}
