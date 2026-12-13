import { describe, it, expect } from 'vitest'
import { RELEASES, CHANGE_KIND_ORDER, CHANGE_KIND_LABELS } from '../changelog'

describe('changelog', () => {
  it('ha date ISO valide e uniche (servono come ancore nella pagina)', () => {
    const dates = RELEASES.map((r) => r.date)
    for (const d of dates) {
      expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(Number.isNaN(new Date(`${d}T12:00:00Z`).getTime())).toBe(false)
    }
    expect(new Set(dates).size).toBe(dates.length)
  })

  it('elenca i rilasci dal più recente al più vecchio', () => {
    const dates = RELEASES.map((r) => r.date)
    expect([...dates].sort().reverse()).toEqual(dates)
  })

  it('ogni rilascio ha un titolo e almeno una modifica di tipo noto', () => {
    for (const r of RELEASES) {
      expect(r.title.trim()).not.toBe('')
      expect(r.changes.length).toBeGreaterThan(0)
      for (const c of r.changes) {
        expect(CHANGE_KIND_ORDER).toContain(c.kind)
        expect(CHANGE_KIND_LABELS[c.kind]).toBeTruthy()
      }
    }
  })

  it('i testi sono etichette brevi: niente punto finale né punti esclamativi', () => {
    for (const r of RELEASES) {
      for (const text of [r.title, ...r.changes.map((c) => c.text)]) {
        expect(text.endsWith('.')).toBe(false)
        expect(text).not.toContain('!')
      }
    }
  })
})
