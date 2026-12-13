import { describe, it, expect } from 'vitest'
import { parseConsent, CONSENT_VERSION, CONSENT_MAX_AGE_DAYS } from '../consent'

const now = new Date('2026-12-13T10:00:00Z')
const DAY = 24 * 60 * 60 * 1000

describe('parseConsent', () => {
  it('legge una scelta valida', () => {
    const raw = JSON.stringify({ version: CONSENT_VERSION, analytics: true, decidedAt: '2026-12-01T10:00:00Z' })
    expect(parseConsent(raw, now)).toEqual({ version: CONSENT_VERSION, analytics: true, decidedAt: '2026-12-01T10:00:00Z' })
  })

  it('anche il rifiuto è una scelta: il banner non va riproposto', () => {
    const raw = JSON.stringify({ version: CONSENT_VERSION, analytics: false, decidedAt: '2026-12-01T10:00:00Z' })
    expect(parseConsent(raw, now)?.analytics).toBe(false)
  })

  it('scelta scaduta: il banner torna', () => {
    const old = new Date(now.getTime() - (CONSENT_MAX_AGE_DAYS + 1) * DAY).toISOString()
    expect(parseConsent(JSON.stringify({ version: CONSENT_VERSION, analytics: true, decidedAt: old }), now)).toBeNull()
  })

  it('versione diversa (strumenti cambiati): il banner torna', () => {
    const raw = JSON.stringify({ version: CONSENT_VERSION - 1, analytics: true, decidedAt: '2026-12-01T10:00:00Z' })
    expect(parseConsent(raw, now)).toBeNull()
  })

  it('valori mancanti o non validi → nessuna scelta', () => {
    expect(parseConsent(null, now)).toBeNull()
    expect(parseConsent('non json', now)).toBeNull()
    expect(parseConsent(JSON.stringify({ version: CONSENT_VERSION, analytics: 'sì', decidedAt: '2026-12-01' }), now)).toBeNull()
    expect(parseConsent(JSON.stringify({ version: CONSENT_VERSION, analytics: true, decidedAt: 'ieri' }), now)).toBeNull()
  })
})
