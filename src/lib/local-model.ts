import { normalizeBaseUrl, type AiEffort, type LocalModelConfig } from './ai-preferences'

/**
 * Modello AI locale (Ollama, LM Studio o qualsiasi server compatibile con
 * OpenAI) chiamato **direttamente dal browser**.
 *
 * Il server di Resumari non può raggiungere il computer dell'utente: prepara
 * il contesto (trascrizione e istruzioni) e il browser lo invia al modello
 * locale. La conversazione resta tra il browser e il computer dell'utente.
 */

export type LocalChatMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string | { type: string; [key: string]: unknown }[]
}

export class LocalModelError extends Error {}

function headers(config: LocalModelConfig): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
  }
}

function baseUrlOf(config: LocalModelConfig): string {
  const base = normalizeBaseUrl(config.baseUrl)
  if (!base) throw new LocalModelError('Indirizzo del modello locale non valido. Esempio: http://localhost:11434/v1')
  return base
}

/** Messaggio comprensibile quando il browser non riesce a raggiungere il server locale. */
export function unreachableMessage(baseUrl: string): string {
  return (
    `Non riesco a raggiungere il modello locale su ${baseUrl}. Controlla che sia avviato e che accetti ` +
    'richieste da questo sito: con Ollama avvialo con OLLAMA_ORIGINS impostata sull’indirizzo di Resumari, ' +
    'con LM Studio attiva "Enable CORS" nel server locale.'
  )
}

/** Modelli disponibili sul server locale: serve per provare la connessione dalle Impostazioni. */
export async function listLocalModels(config: LocalModelConfig, signal?: AbortSignal): Promise<string[]> {
  const base = baseUrlOf(config)
  let res: Response
  try {
    res = await fetch(`${base}/models`, { headers: headers(config), signal })
  } catch {
    throw new LocalModelError(unreachableMessage(base))
  }
  if (!res.ok) throw new LocalModelError(`Il server locale ha risposto ${res.status} su ${base}/models.`)
  const data = await res.json().catch(() => null)
  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : []
  return list
    .map((m: { id?: string; name?: string; model?: string }) => m?.id || m?.name || m?.model)
    .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
}

/**
 * Righe `data: {...}` di uno stream compatibile con OpenAI → pezzi di testo.
 * Restituisce anche il resto non ancora completo da riprendere al pezzo dopo.
 */
export function parseOpenAiStreamChunk(buffer: string): { deltas: string[]; rest: string; done: boolean } {
  const lines = buffer.split('\n')
  const rest = lines.pop() ?? ''
  const deltas: string[] = []
  let done = false
  for (const raw of lines) {
    const line = raw.trim()
    if (!line.startsWith('data:')) continue
    const payload = line.slice(5).trim()
    if (payload === '[DONE]') {
      done = true
      continue
    }
    try {
      const json = JSON.parse(payload)
      const delta = json?.choices?.[0]?.delta?.content ?? json?.message?.content
      if (typeof delta === 'string' && delta) deltas.push(delta)
    } catch {
      // Riga incompleta o non JSON: si ignora.
    }
  }
  return { deltas, rest, done }
}

/** Genera la risposta con il modello locale, un pezzo di testo alla volta. */
export async function* streamLocalChat(
  config: LocalModelConfig,
  messages: LocalChatMessage[],
  options: { effort?: AiEffort; signal?: AbortSignal } = {},
): AsyncGenerator<string> {
  const base = baseUrlOf(config)
  if (!config.model) throw new LocalModelError('Scegli il modello locale da usare nelle Impostazioni.')

  let res: Response
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: headers(config),
      body: JSON.stringify({
        model: config.model,
        messages,
        stream: true,
        temperature: options.effort === 'rapido' ? 0.5 : 0.7,
      }),
      signal: options.signal,
    })
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error
    throw new LocalModelError(unreachableMessage(base))
  }

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '')
    if (res.status === 404 && /model/i.test(detail)) {
      throw new LocalModelError(`Il modello "${config.model}" non è installato sul server locale.`)
    }
    throw new LocalModelError(`Il modello locale ha risposto con un errore (${res.status}).`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parsed = parseOpenAiStreamChunk(buffer)
    buffer = parsed.rest
    for (const delta of parsed.deltas) yield delta
    if (parsed.done) return
  }
  const tail = parseOpenAiStreamChunk(`${buffer}\n`)
  for (const delta of tail.deltas) yield delta
}
