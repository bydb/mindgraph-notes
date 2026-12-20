// Pro Bearbeitung wird ein neues Eingabefeld bzw. Dialogobjekt angelegt.
// Seine Identität bleibt auch bei einem erneuten Rendern während des IPC
// erhalten. Vor dem Callback abschließen, da schon der Fokuswechsel beim
// Öffnen eines nativen Dialogs ein weiteres blur auslösen kann.
const completed = new WeakSet<object>()

export function finishOnce(session: object): boolean {
  if (completed.has(session)) return false
  completed.add(session)
  return true
}

export function inlineEditHandlers(save: () => void, cancel: () => void) {
  return {
    onBlur({ currentTarget }: { currentTarget: HTMLInputElement }) {
      if (finishOnce(currentTarget)) save()
    },
    onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
      if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return
      event.preventDefault()
      event.stopPropagation()
      if (event.repeat || !finishOnce(event.currentTarget)) return
      if (event.key === 'Escape') cancel()
      else save()
    }
  }
}
