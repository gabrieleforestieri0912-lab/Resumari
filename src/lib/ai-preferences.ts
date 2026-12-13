/**
 * Preferenze AI dell'utente: impegno della risposta e modello (Resumari o un
 * modello locale sul computer dell'utente).
 *
 * Modulo senza import server-only: la chat e le Impostazioni leggono e
 * salvano le preferenze nel browser, il server riceve solo l'impegno scelto
 * e lo valida con `parseEffort`. Indirizzo, nome e chiave del modello locale
 * restano nel browser: il server non li vede mai.
 */

export type AiEffort = 'rapido' | 'bilanciato' | 'approfondito'

export type EffortConfig = {
  label: string
  description: string
  /** Parametro `reasoning_effort` dei modelli compatibili con OpenAI. */
  reasoning: 'low' | 'medium' | 'high'
  /** Caratteri di trascrizione inviati per una domanda normale. */
  transcriptChars: number
  /** Caratteri di trascrizione per le domande "in che punto…?". */
  locateChars: number
  /** Istruzione aggiunta al prompt di sistema. */
  instruction: string
}

export const AI_EFFORTS: Record<AiEffort, EffortConfig> = {
  rapido: {
    label: 'Rapido',
    description: 'Risposte brevi e veloci',
    reasoning: 'low',
    transcriptChars: 20000,
    locateChars: 40000,
    instruction: '\nRispondi in modo conciso: vai dritto al punto, al massimo qualche elenco breve.',
  },
  bilanciato: {
    label: 'Bilanciato',
    description: 'Il giusto equilibrio tra velocità e dettaglio',
    reasoning: 'medium',
    transcriptChars: 40000,
    locateChars: 60000,
    instruction: '',
  },
  approfondito: {
    label: 'Approfondito',
    description: 'Analisi completa, più lenta',
    reasoning: 'high',
    transcriptChars: 60000,
    locateChars: 80000,
    instruction:
      '\nRispondi in modo approfondito: copri tutti i passaggi rilevanti, spiega il ragionamento e riporta esempi e dettagli dalla fonte.',
  },
}

export const AI_EFFORT_ORDER: AiEffort[] = ['rapido', 'bilanciato', 'approfondito']
export const DEFAULT_EFFORT: AiEffort = 'bilanciato'

/** Impegno valido, oppure quello predefinito (il valore arriva dal client). */
export function parseEffort(value: unknown): AiEffort {
  return typeof value === 'string' && value in AI_EFFORTS ? (value as AiEffort) : DEFAULT_EFFORT
}

export type AiProvider = 'cloud' | 'local'

export type LocalModelConfig = {
  /** Endpoint compatibile con OpenAI, es. `http://localhost:11434/v1` (Ollama). */
  baseUrl: string
  model: string
  /** Facoltativa: la maggior parte dei server locali non la richiede. */
  apiKey?: string
}

export type AiPreferences = {
  provider: AiProvider
  effort: AiEffort
  local: LocalModelConfig
}

/** Ollama in ascolto sulla porta predefinita. */
export const DEFAULT_LOCAL_MODEL: LocalModelConfig = { baseUrl: 'http://localhost:11434/v1', model: '' }

export const LOCAL_MODEL_PRESETS = [
  { label: 'Ollama', baseUrl: 'http://localhost:11434/v1' },
  { label: 'LM Studio', baseUrl: 'http://localhost:1234/v1' },
] as const

export const DEFAULT_AI_PREFERENCES: AiPreferences = {
  provider: 'cloud',
  effort: DEFAULT_EFFORT,
  local: DEFAULT_LOCAL_MODEL,
}

export const AI_PREFERENCES_KEY = 'resumari_ai_preferences'
/** Evento emesso quando le preferenze cambiano (chat e Impostazioni restano allineate). */
export const AI_PREFERENCES_EVENT = 'resumari:ai-preferences'

/** `http://localhost:11434/` → `http://localhost:11434/v1`; `null` se non è un URL http(s). */
export function normalizeBaseUrl(value: string): string | null {
  const trimmed = (value || '').trim().replace(/\/+$/, '')
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    // Ollama e LM Studio espongono l'API compatibile con OpenAI sotto /v1.
    const path = url.pathname.replace(/\/+$/, '')
    return `${url.origin}${path === '' ? '/v1' : path}`
  } catch {
    return null
  }
}

/** Preferenze lette da un valore salvato, con i default per ciò che manca o non è valido. */
export function parseAiPreferences(raw: string | null): AiPreferences {
  if (!raw) return DEFAULT_AI_PREFERENCES
  try {
    const value = JSON.parse(raw) as Partial<AiPreferences>
    const local = value.local || DEFAULT_LOCAL_MODEL
    return {
      provider: value.provider === 'local' ? 'local' : 'cloud',
      effort: parseEffort(value.effort),
      local: {
        baseUrl: normalizeBaseUrl(String(local.baseUrl || '')) || DEFAULT_LOCAL_MODEL.baseUrl,
        model: String(local.model || '').trim(),
        ...(local.apiKey ? { apiKey: String(local.apiKey) } : {}),
      },
    }
  } catch {
    return DEFAULT_AI_PREFERENCES
  }
}

export function readAiPreferences(): AiPreferences {
  if (typeof window === 'undefined') return DEFAULT_AI_PREFERENCES
  try {
    return parseAiPreferences(window.localStorage.getItem(AI_PREFERENCES_KEY))
  } catch {
    return DEFAULT_AI_PREFERENCES
  }
}

export function saveAiPreferences(prefs: AiPreferences): AiPreferences {
  const clean = parseAiPreferences(JSON.stringify(prefs))
  try {
    window.localStorage.setItem(AI_PREFERENCES_KEY, JSON.stringify(clean))
  } catch {
    // Archiviazione non disponibile: vale per questa pagina.
  }
  window.dispatchEvent(new CustomEvent<AiPreferences>(AI_PREFERENCES_EVENT, { detail: clean }))
  return clean
}

/** Il modello locale è utilizzabile solo con indirizzo e nome del modello. */
export function isLocalModelReady(prefs: AiPreferences): boolean {
  return prefs.provider === 'local' && Boolean(prefs.local.baseUrl && prefs.local.model)
}
