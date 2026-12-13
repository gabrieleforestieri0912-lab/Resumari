import { describe, it, expect, vi, beforeEach } from 'vitest'

const { groqMock } = vi.hoisted(() => ({ groqMock: vi.fn() }))

vi.mock('youtube-transcript', () => ({ YoutubeTranscript: { fetchTranscript: groqMock } }))

import { clearVideoContextCache, getVideoContext } from '@/lib/youtube'

const VIDEO_ID = 'dQw4w9WgXcQ'

beforeEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  clearVideoContextCache()
})

/**
 * Fetch finto per il flusso InnerTube: il player restituisce una traccia di
 * sottotitoli, l'URL della traccia restituisce l'XML srv3.
 */
function youtubeFetch(text: string) {
  return vi.fn(async (input: any) => {
    const url = String(input)
    if (url.includes('/youtubei/v1/player')) {
      return new Response(
        JSON.stringify({
          captions: {
            playerCaptionsTracklistRenderer: {
              captionTracks: [{ baseUrl: 'https://www.youtube.com/api/timedtext?v=x&lang=it', languageCode: 'it', kind: 'asr' }],
            },
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url.includes('/api/timedtext')) {
      return new Response(`<timedtext><body><p t="0" d="2000">${text}</p></body></timedtext>`)
    }
    return new Response(JSON.stringify({}), { status: 200 })
  })
}

/** Richieste fatte per recuperare una trascrizione: elenco tracce + XML. */
const FETCHES_PER_TRANSCRIPT = 2

describe('getVideoContext', () => {
  it('non riscarica la trascrizione a ogni richiesta sullo stesso video', async () => {
    vi.stubGlobal('fetch', youtubeFetch('testo del video'))

    const first = await getVideoContext(VIDEO_ID)
    const second = await getVideoContext(VIDEO_ID)

    expect(first.transcript?.transcript[0]?.text).toBe('testo del video')
    expect(second).toBe(first)
    expect(globalThis.fetch).toHaveBeenCalledTimes(FETCHES_PER_TRANSCRIPT)
  })

  it('cache scaduta: la trascrizione viene ricaricata', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = youtubeFetch('testo del video')
      vi.stubGlobal('fetch', fetchMock)

      await getVideoContext(VIDEO_ID)
      vi.advanceTimersByTime(11 * 60 * 1000)
      await getVideoContext(VIDEO_ID)

      expect(fetchMock).toHaveBeenCalledTimes(2 * FETCHES_PER_TRANSCRIPT)
    } finally {
      vi.useRealTimers()
    }
  })

  it('video diversi non condividono la cache', async () => {
    const fetchMock = youtubeFetch('testo del video')
    vi.stubGlobal('fetch', fetchMock)

    await getVideoContext('aaaaaaaaaaa')
    await getVideoContext('bbbbbbbbbbb')

    expect(fetchMock).toHaveBeenCalledTimes(2 * FETCHES_PER_TRANSCRIPT)
  })

  it('clearVideoContextCache azzera tutto', async () => {
    const fetchMock = youtubeFetch('testo del video')
    vi.stubGlobal('fetch', fetchMock)

    await getVideoContext(VIDEO_ID)
    clearVideoContextCache()
    await getVideoContext(VIDEO_ID)

    expect(fetchMock).toHaveBeenCalledTimes(2 * FETCHES_PER_TRANSCRIPT)
  })

  it('un fallimento non resta in cache: la richiesta successiva riprova', async () => {
    let calls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any) => {
        calls++
        // Primo tentativo: YouTube non risponde.
        if (calls <= 1) return new Response('', { status: 429 })
        return youtubeFetch('testo del video')(input)
      }),
    )

    const first = await getVideoContext(VIDEO_ID)
    const second = await getVideoContext(VIDEO_ID)

    expect(first.transcript).toBeNull()
    expect(second.transcript?.transcript[0]?.text).toBe('testo del video')
  })
})
