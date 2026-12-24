import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const create = vi.hoisted(() => vi.fn())
vi.mock('openai', () => ({
  default: class {
    chat = { completions: { create } }
  },
}))

import { generateChatCompletion, streamChatCompletion } from '@/lib/ai'

const busy = () => Object.assign(new Error('429 Concurrency limit reached'), { code: 'concurrency_limit_exceeded' })
const messages = [{ role: 'user' as const, content: 'ciao' }]
const answer = { choices: [{ message: { content: 'Risposta' } }] }

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('XKIRO_API_KEY', 'finta')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  create.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('coda per le richieste contemporanee', () => {
  it('aspetta un posto libero invece di dare errore', async () => {
    create.mockRejectedValueOnce(busy()).mockRejectedValueOnce(busy()).mockResolvedValue(answer)
    const result = generateChatCompletion(messages)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await result).toBe('Risposta')
    expect(create).toHaveBeenCalledTimes(3)
  })

  it('vale anche per lo streaming', async () => {
    create.mockRejectedValueOnce(busy()).mockResolvedValue(
      (async function* () {
        yield { choices: [{ delta: { content: 'Ciao' } }] }
      })(),
    )
    const first = streamChatCompletion(messages).next()
    await vi.advanceTimersByTimeAsync(10_000)
    expect((await first).value).toBe('Ciao')
  })

  it('dopo il tempo massimo si arrende', async () => {
    create.mockImplementation(async () => {
      throw busy()
    })
    const result = expect(generateChatCompletion(messages)).rejects.toThrow(/Concurrency/)
    await vi.advanceTimersByTimeAsync(120_000)
    await result
  })

  it('non aspetta per gli altri errori né quando la richiesta è facoltativa', async () => {
    create.mockRejectedValueOnce(Object.assign(new Error('429'), { code: 'free_token_quota_exceeded' }))
    await expect(generateChatCompletion(messages)).rejects.toThrow()
    create.mockRejectedValueOnce(busy())
    await expect(generateChatCompletion(messages, undefined, { noQueue: true })).rejects.toThrow()
    expect(create).toHaveBeenCalledTimes(2)
  })
})
