import { describe, it, expect, vi, beforeEach } from 'vitest'

const { state } = vi.hoisted(() => ({
  state: {
    user: null as null | { id: string },
    upserts: [] as any[],
    deletes: [] as any[][],
  },
}))

vi.mock('@/lib/auth', () => ({ getAuthenticatedUser: async () => state.user }))

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>()
  const builder = () => {
    const filters: any[] = []
    const b: any = {
      upsert: vi.fn(async (rows: any) => {
        state.upserts.push(rows)
        return { error: null }
      }),
      select: vi.fn(() => b),
      eq: vi.fn((...args: any[]) => {
        filters.push(args)
        return b
      }),
      order: vi.fn(async () => ({ data: [], error: null })),
      delete: vi.fn(() => {
        state.deletes.push(filters)
        return b
      }),
      then: (res: any, rej: any) => Promise.resolve({ error: null }).then(res, rej),
    }
    return b
  }
  return { ...actual, getServiceClient: () => ({ from: () => builder() }) }
})

vi.stubEnv('JWT_SECRET', 'test-secret-x'.padEnd(32, 'x'))
vi.stubEnv('GOOGLE_CLIENT_ID', 'client-id')
vi.stubEnv('GOOGLE_CLIENT_SECRET', 'client-secret')

const { POST: connectPOST } = await import('@/app/api/youtube/connect/route')
const { GET: callbackGET } = await import('@/app/api/youtube/callback/route')
const { DELETE: channelsDELETE } = await import('@/app/api/youtube/channels/route')
const { createConnectState } = await import('@/lib/youtube-account')

const ORIGIN = 'http://localhost'

/** Google finto: scambio del codice, elenco canali, revoca. */
function stubGoogle({ channels = [{ id: 'UC123', snippet: { title: 'Il mio canale' }, statistics: { subscriberCount: '10', videoCount: '2' } }] } = {}) {
  const calls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: any) => {
    const url = String(input)
    calls.push(url)
    if (url.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ access_token: 'ya29.token' })
    if (url.startsWith('https://www.googleapis.com/youtube/v3/channels')) return Response.json({ items: channels })
    if (url.startsWith('https://oauth2.googleapis.com/revoke')) return new Response('')
    return new Response('not found', { status: 404 })
  }))
  return calls
}

function callback(params: Record<string, string>, cookie?: string) {
  const url = `${ORIGIN}/api/youtube/callback?${new URLSearchParams(params)}`
  return callbackGET(new Request(url, { headers: cookie ? { cookie } : {} }))
}

beforeEach(() => {
  vi.unstubAllGlobals()
  state.user = null
  state.upserts = []
  state.deletes = []
})

describe('POST /api/youtube/connect', () => {
  it('401 senza login', async () => {
    const res = await connectPOST(new Request(`${ORIGIN}/api/youtube/connect`, { method: 'POST' }))
    expect(res.status).toBe(401)
  })

  it('restituisce l’URL di Google e imposta il cookie del nonce', async () => {
    state.user = { id: 'user-1' }
    const res = await connectPOST(new Request(`${ORIGIN}/api/youtube/connect`, { method: 'POST' }))
    expect(res.status).toBe(200)
    const { url } = await res.json()
    const google = new URL(url)
    expect(google.hostname).toBe('accounts.google.com')
    expect(google.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/youtube/callback`)
    const cookie = res.headers.get('set-cookie') || ''
    expect(cookie).toMatch(/yt_connect_nonce=[0-9a-f]{32}/)
    expect(cookie.toLowerCase()).toContain('httponly')
  })
})

describe('GET /api/youtube/callback', () => {
  it('state valido: salva i canali per l’utente giusto e revoca il token', async () => {
    const calls = stubGoogle()
    const { state: s, nonce } = createConnectState('user-1')
    const res = await callback({ code: 'abc', state: s }, `yt_connect_nonce=${nonce}`)

    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe(`${ORIGIN}/settings?youtube=connected#youtube`)
    expect(state.upserts).toHaveLength(1)
    expect(state.upserts[0][0]).toMatchObject({ user_id: 'user-1', channel_id: 'UC123', title: 'Il mio canale', subscriber_count: 10 })
    expect(calls.some((u) => u.startsWith('https://oauth2.googleapis.com/revoke'))).toBe(true)
  })

  it('cookie mancante o diverso: nessun salvataggio, nessuna chiamata a Google', async () => {
    const calls = stubGoogle()
    const { state: s } = createConnectState('user-1')
    const res = await callback({ code: 'abc', state: s }, 'yt_connect_nonce=altro')
    expect(res.headers.get('location')).toContain('youtube=expired')
    expect(state.upserts).toHaveLength(0)
    expect(calls).toHaveLength(0)
  })

  it('consenso negato su Google', async () => {
    const res = await callback({ error: 'access_denied' })
    expect(res.headers.get('location')).toContain('youtube=denied')
  })

  it('account Google senza canale', async () => {
    stubGoogle({ channels: [] })
    const { state: s, nonce } = createConnectState('user-1')
    const res = await callback({ code: 'abc', state: s }, `yt_connect_nonce=${nonce}`)
    expect(res.headers.get('location')).toContain('youtube=no_channel')
    expect(state.upserts).toHaveLength(0)
  })
})

describe('DELETE /api/youtube/channels', () => {
  it('scollega solo i canali dell’utente autenticato', async () => {
    state.user = { id: 'user-1' }
    const res = await channelsDELETE(new Request(`${ORIGIN}/api/youtube/channels?channelId=UC123`, { method: 'DELETE' }))
    expect(res.status).toBe(200)
    expect(state.deletes[0]).toEqual([['user_id', 'user-1'], ['channel_id', 'UC123']])
  })

  it('401 senza login', async () => {
    const res = await channelsDELETE(new Request(`${ORIGIN}/api/youtube/channels`, { method: 'DELETE' }))
    expect(res.status).toBe(401)
  })
})
