import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { packageMock } = vi.hoisted(() => ({ packageMock: vi.fn() }))
vi.mock('youtube-transcript', () => ({ YoutubeTranscript: { fetchTranscript: packageMock } }))

import { fetchTranscriptForVideo } from '@/lib/youtube'

const VIDEO_ID = 'dQw4w9WgXcQ'

/** YouTube nega sempre; Supadata risponde come indicato. */
function stubFetch(supadata: () => Response) {
  const mock = vi.fn(async (input: any, _init?: any) =>
    String(input).startsWith('https://api.supadata.ai/') ? supadata() : new Response('', { status: 429 }),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

const ok = () =>
  Response.json({
    lang: 'it-IT',
    content: [
      { text: 'benvenuti a tutti in questo video', offset: 1500, duration: 2000 },
      { text: 'oggi parliamo di fotosintesi', offset: 65000, duration: 4000 },
    ],
  })

beforeEach(() => {
  packageMock.mockReset().mockResolvedValue([])
  vi.stubEnv('SUPADATA_API_KEY', 'chiave-di-prova')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('trascrizione tramite Supadata', () => {
  it('se YouTube nega i sottotitoli usa Supadata, con i tempi in secondi', async () => {
    const mock = stubFetch(ok)
    expect(await fetchTranscriptForVideo(VIDEO_ID)).toEqual({
      language: 'it',
      transcript: [
        { text: 'benvenuti a tutti in questo video', time: 1.5, duration: 2 },
        { text: 'oggi parliamo di fotosintesi', time: 65, duration: 4 },
      ],
    })
    const [url, init] = mock.mock.calls.at(-1)!
    // Mai la modalità a pagamento al minuto; la chiave non finisce nell'indirizzo.
    expect(url).toContain('mode=native')
    expect(url).not.toContain('chiave-di-prova')
    expect(init.headers['x-api-key']).toBe('chiave-di-prova')
  })

  it('video senza sottotitoli (206) o crediti finiti (429): nessuna trascrizione', async () => {
    for (const status of [206, 429]) {
      stubFetch(() => Response.json({ error: 'x' }, { status }))
      expect(await fetchTranscriptForVideo(VIDEO_ID)).toBeNull()
    }
  })

  it('senza chiave non contatta Supadata', async () => {
    vi.stubEnv('SUPADATA_API_KEY', '')
    const mock = stubFetch(ok)
    expect(await fetchTranscriptForVideo(VIDEO_ID)).toBeNull()
    expect(mock.mock.calls.some(([u]) => String(u).includes('supadata'))).toBe(false)
    expect(packageMock).toHaveBeenCalled()
  })
})
