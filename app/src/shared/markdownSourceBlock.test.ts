import { describe, it, expect } from 'vitest'
import { closeOpenCodeFence, stripSourcesSections } from './markdownSourceBlock'

describe('stripSourcesSections', () => {
  it('entfernt nur die Quellenliste und lässt Folgekapitel stehen', () => {
    expect(stripSourcesSections('A\n\n## Quellen\n\n- erfunden\n\n## Ergebnisse\n\nwichtig')).toBe('A\n\n## Ergebnisse\n\nwichtig')
    for (const h of ['## Quellen', '## Quellen:', '## **Quellen**', '## Quellenverzeichnis', '## Quellen und Links', 'Quellen\n---']) {
      expect(stripSourcesSections(`A\n\n${h}\n\n- erfunden`)).not.toContain('erfunden')
    }
  })
  it('erkennt freiere Titel nur über einer reinen Linkliste (Codex F23)', () => {
    for (const h of ['Quellen (Auswahl)', 'Quellen und weiterführende Links']) {
      expect(stripSourcesSections(`A\n\n## ${h}\n\n- [B](https://b.de/x)\n\n## Fazit\n\ny`)).toBe('A\n\n## Fazit\n\ny')
      const prose = `A\n\n## ${h}\n\nWir haben https://b.de/x geprüft.`
      expect(stripSourcesSections(prose)).toBe(prose)
    }
  })
  it('lässt Inhaltskapitel und Codebeispiele unverändert', () => {
    for (const md of ['A\n\n## Quellenkritik\n\nx', 'A\n\n## Quellen und Methoden\n\nx\n\n## Ergebnisse\n\ny', 'A\n\n```\n\n## Quellen\n```\n\n## Ergebnisse\n\ny']) {
      expect(stripSourcesSections(md)).toBe(md)
    }
  })
})

describe('closeOpenCodeFence', () => {
  it('schließt nur einen wirklich offenen Block, mit derselben Markierung', () => {
    expect(closeOpenCodeFence('a\n```js\nx')).toBe('a\n```js\nx\n```')
    expect(closeOpenCodeFence('~~~~\n```\nx')).toBe('~~~~\n```\nx\n~~~~')
    for (const md of ['a', '```\nx\n```', '```a``` im Text', '````\n```\n````', '- ```js\n  x\n  ```\n\nText', '- ```js\n  x', '> ```\n> x']) expect(closeOpenCodeFence(md)).toBe(md)
  })
})
