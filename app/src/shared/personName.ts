// Absendernamen für die Anzeige: „Nachname, Vorname (eMail)“ → „Vorname Nachname“. Nur Umstellung, nie geraten.
const COMPANY = /\b(?:gmbh|ag|kg|ohg|ug|e\.? ?v|mbh|inc|ltd|llc|corp|co|s\.?a|b\.?v)\b\.?/i
const WORDS = /^[\p{L}][\p{L}.'’ -]*$/u
const capital = (word: string): string => word.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-')

export function personName(name: string | undefined, address: string): string {
  const plain = (name ?? '').replace(/^["'\s]+|["'\s]+$/g, '').replace(/\s*[([]\s*e-?mail\s*[)\]]\s*$/i, '').replace(/\s+/g, ' ').trim()
  if (plain && !plain.includes('@')) {
    const parts = plain.split(',').map(part => part.trim())
    const flip = parts.length === 2 && !COMPANY.test(plain) && parts.every(part => WORDS.test(part) && part.split(' ').length <= 3)
    return flip ? `${parts[1]} ${parts[0]}` : plain
  }
  // Nur die Form vorname.nachname@… ist sicher ein Name; info@… und a.b@… bleiben als Adresse stehen.
  const source = (plain || address).trim()
  const local = /^(\p{L}{2,}(?:-\p{L}+)*)\.(\p{L}{2,}(?:-\p{L}+)*)@/u.exec(source)
  return local ? `${capital(local[1])} ${capital(local[2])}` : source
}
