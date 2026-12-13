/**
 * Consenso ai cookie e agli strumenti di misurazione.
 *
 * Senza consenso il sito usa solo l'archiviazione tecnica del browser
 * (sessione, tema, lingua, preferenze): non serve chiedere il permesso. La
 * misurazione di visite e prestazioni (Vercel Web Analytics e Speed
 * Insights) parte solo dopo un "Accetta" esplicito.
 *
 * La scelta resta valida `CONSENT_MAX_AGE_DAYS` giorni; cambia la versione
 * quando cambiano gli strumenti usati, così il banner viene riproposto.
 */

export const CONSENT_STORAGE_KEY = 'resumari_consent'
export const CONSENT_VERSION = 1
export const CONSENT_MAX_AGE_DAYS = 365

/** Evento emesso quando l'utente salva una scelta. */
export const CONSENT_CHANGE_EVENT = 'resumari:consent-change'
/** Evento per riaprire il banner (link "Preferenze cookie" nel footer). */
export const OPEN_CONSENT_EVENT = 'resumari:open-cookie-preferences'

export type Consent = {
  version: number
  analytics: boolean
  /** ISO 8601. */
  decidedAt: string
}

/** Scelta salvata, oppure `null` se manca, è di una versione vecchia o è scaduta. */
export function parseConsent(raw: string | null, now: Date = new Date()): Consent | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<Consent>
    if (value.version !== CONSENT_VERSION || typeof value.analytics !== 'boolean') return null
    const decided = new Date(String(value.decidedAt)).getTime()
    if (!Number.isFinite(decided)) return null
    if (now.getTime() - decided > CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) return null
    return { version: CONSENT_VERSION, analytics: value.analytics, decidedAt: String(value.decidedAt) }
  } catch {
    return null
  }
}

export function readConsent(): Consent | null {
  if (typeof window === 'undefined') return null
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY))
  } catch {
    return null
  }
}

export function saveConsent(analytics: boolean): Consent {
  const consent: Consent = { version: CONSENT_VERSION, analytics, decidedAt: new Date().toISOString() }
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent))
  } catch {
    // Archiviazione non disponibile (navigazione privata): vale per questa pagina.
  }
  window.dispatchEvent(new CustomEvent<Consent>(CONSENT_CHANGE_EVENT, { detail: consent }))
  return consent
}

export function openConsentPreferences() {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))
}
