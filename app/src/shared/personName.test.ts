import { describe, expect, it } from 'vitest'
import { personName } from './personName'

describe('personName', () => {
  it.each([
    ['Beispiel, Maria', 'x@a.example', 'Maria Beispiel'],
    ['"Beispiel, Maria (eMail)"', 'x@a.example', 'Maria Beispiel'],
    ['Jens Muster (eMail)', 'x@a.example', 'Jens Muster'],
    ['Jens Muster (Schule Nord)', 'x@a.example', 'Jens Muster (Schule Nord)'],
    ['Webdienst, GmbH', 'x@a.example', 'Webdienst, GmbH'],
    ['Amt 3, Raum 7', 'x@a.example', 'Amt 3, Raum 7'],
    ['', 'karin.probe-test@amt.example', 'Karin Probe-Test'],
    ['Karin.Probe@amt.example', 'Karin.Probe@amt.example', 'Karin Probe'],
    [undefined, 'info@amt.example', 'info@amt.example'],
    ['', 'k.probe@amt.example', 'k.probe@amt.example']
  ])('%s <%s>', (name, address, expected) => expect(personName(name, address)).toBe(expected))
})
