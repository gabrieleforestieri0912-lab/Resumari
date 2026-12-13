import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  AI_EFFORTS,
  DEFAULT_AI_PREFERENCES,
  isLocalModelReady,
  normalizeBaseUrl,
  parseAiPreferences,
  parseEffort,
} from '../ai-preferences'
import { listLocalModels, parseOpenAiStreamChunk, streamLocalChat, LocalModelError } from '../local-model'

describe('impegno', () => {
  it('valori non validi → bilanciato', () => {
    expect(parseEffort('approfondito')).toBe('approfondito')
    expect(parseEffort('massimo')).toBe('bilanciato')
    expect(parseEffort(undefined)).toBe('bilanciato')
  })

  it('più impegno = più contesto', () => {
    expect(AI_EFFORTS.rapido.transcriptChars).toBeLessThan(AI_EFFORTS.bilanciato.transcriptChars)
    expect(AI_EFFORTS.bilanciato.transcriptChars).toBeLessThan(AI_EFFORTS.approfondito.transcriptChars)
  })
})

describe('preferenze salvate', () => {
  it('default se mancano o non sono valide', () => {
    expect(parseAiPreferences(null)).toEqual(DEFAULT_AI_PREFERENCES)
    expect(parseAiPreferences('{rotto')).toEqual(DEFAULT_AI_PREFERENCES)
  })

  it('normalizza il modello locale', () => {
    const prefs = parseAiPreferences(JSON.stringify({
      provider: 'local',
      effort: 'rapido',
      local: { baseUrl: 'http://localhost:11434/', model: ' llama3.1 ' },
    }))
    expect(prefs).toEqual({ provider: 'local', effort: 'rapido', local: { baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' } })
    expect(isLocalModelReady(prefs)).toBe(true)
    expect(isLocalModelReady({ ...prefs, local: { ...prefs.local, model: '' } })).toBe(false)
  })

  it('normalizeBaseUrl', () => {
    expect(normalizeBaseUrl('http://localhost:1234/v1/')).toBe('http://localhost:1234/v1')
    expect(normalizeBaseUrl('http://127.0.0.1:11434')).toBe('http://127.0.0.1:11434/v1')
    expect(normalizeBaseUrl('ftp://x')).toBeNull()
    expect(normalizeBaseUrl('non un url')).toBeNull()
  })
})

describe('modello locale', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('legge lo stream compatibile con OpenAI, anche spezzato a metà riga', () => {
    const first = parseOpenAiStreamChunk('data: {"choices":[{"delta":{"content":"Cia"}}]}\ndata: {"choices":[{"del')
    expect(first.deltas).toEqual(['Cia'])
    const second = parseOpenAiStreamChunk(`${first.rest}ta":{"content":"o"}}]}\ndata: [DONE]\n`)
    expect(second.deltas).toEqual(['o'])
    expect(second.done).toBe(true)
  })

  it('streamLocalChat invia modello e messaggi e restituisce il testo', async () => {
    const body = 'data: {"choices":[{"delta":{"content":"Il video "}}]}\n\ndata: {"choices":[{"delta":{"content":"parla di studio."}}]}\n\ndata: [DONE]\n\n'
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(JSON.parse(String(init.body))).toMatchObject({ model: 'llama3.1', stream: true })
      return new Response(body)
    })
    vi.stubGlobal('fetch', fetchMock)
    let text = ''
    for await (const d of streamLocalChat({ baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' }, [{ role: 'user', content: 'ciao' }])) text += d
    expect(text).toBe('Il video parla di studio.')
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:11434/v1/chat/completions')
  })

  it('server non raggiungibile → messaggio che spiega cosa controllare', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(listLocalModels({ baseUrl: 'http://localhost:11434/v1', model: '' })).rejects.toThrow(/OLLAMA_ORIGINS/)
    const gen = streamLocalChat({ baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' }, [])
    await expect(gen.next()).rejects.toBeInstanceOf(LocalModelError)
  })

  it('listLocalModels legge l’elenco dei modelli', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: [{ id: 'llama3.1' }, { id: 'qwen2.5' }] })))
    expect(await listLocalModels({ baseUrl: 'http://localhost:11434/v1', model: '' })).toEqual(['llama3.1', 'qwen2.5'])
  })
})
