import { describe, it, expect, vi } from 'vitest'
import jwt from 'jsonwebtoken'

const SECRET = 'test-secret-x'.padEnd(32, 'x')
vi.stubEnv('JWT_SECRET', SECRET)
vi.stubEnv('GOOGLE_CLIENT_ID', 'client-id.apps.googleusercontent.com')

const {
  buildGoogleAuthUrl,
  channelsPromptLine,
  createConnectState,
  mapChannels,
  verifyConnectState,
  YOUTUBE_READONLY_SCOPE,
} = await import('../youtube-account')

describe('state del collegamento', () => {
  it('è valido solo con il nonce del cookie e restituisce l’utente', () => {
    const { state, nonce } = createConnectState('user-1')
    expect(verifyConnectState(state, nonce)).toBe('user-1')
  })

  it('rifiuta nonce diverso o mancante: il ritorno da Google è legato a chi ha iniziato', () => {
    const { state } = createConnectState('user-1')
    const { nonce: other } = createConnectState('user-2')
    expect(verifyConnectState(state, other)).toBeNull()
    expect(verifyConnectState(state, null)).toBeNull()
    expect(verifyConnectState(null, 'x')).toBeNull()
  })

  it('rifiuta token di sessione o di altro tipo firmati con lo stesso segreto', () => {
    const session = jwt.sign({ userId: 'user-1', nonce: 'abc' }, SECRET)
    expect(verifyConnectState(session, 'abc')).toBeNull()
    const otherType = jwt.sign({ typ: 'mcp_access', sub: 'user-1', nonce: 'abc' }, SECRET)
    expect(verifyConnectState(otherType, 'abc')).toBeNull()
  })

  it('rifiuta uno state scaduto o firmato con un altro segreto', () => {
    const expired = jwt.sign({ typ: 'yt_connect', sub: 'u', nonce: 'n' }, SECRET, { expiresIn: -10 })
    expect(verifyConnectState(expired, 'n')).toBeNull()
    const forged = jwt.sign({ typ: 'yt_connect', sub: 'u', nonce: 'n' }, 'altro-segreto')
    expect(verifyConnectState(forged, 'n')).toBeNull()
  })
})

describe('buildGoogleAuthUrl', () => {
  it('chiede solo la lettura di YouTube, senza accesso offline', () => {
    const url = new URL(buildGoogleAuthUrl('STATE', 'https://resumari.vercel.app/api/youtube/callback'))
    expect(url.origin).toBe('https://accounts.google.com')
    expect(url.searchParams.get('scope')).toBe(YOUTUBE_READONLY_SCOPE)
    expect(url.searchParams.get('access_type')).toBe('online')
    expect(url.searchParams.get('state')).toBe('STATE')
    expect(url.searchParams.get('redirect_uri')).toBe('https://resumari.vercel.app/api/youtube/callback')
    expect(url.searchParams.get('client_id')).toBe('client-id.apps.googleusercontent.com')
  })
})

describe('mapChannels', () => {
  it('converte la risposta di channels.list', () => {
    expect(mapChannels([
      {
        id: 'UC123',
        snippet: { title: 'Metodo di studio', customUrl: '@metodo', thumbnails: { default: { url: 'd.jpg' }, medium: { url: 'm.jpg' } } },
        statistics: { subscriberCount: '12400', videoCount: '87' },
      },
    ])).toEqual([
      { channelId: 'UC123', title: 'Metodo di studio', customUrl: '@metodo', thumbnailUrl: 'm.jpg', subscriberCount: 12400, videoCount: 87 },
    ])
  })

  it('iscritti nascosti → null; voci incomplete scartate', () => {
    const [c] = mapChannels([
      { id: 'UC1', snippet: { title: 'A' }, statistics: { hiddenSubscriberCount: true, subscriberCount: '0', videoCount: '3' } },
      { id: 'UC2', snippet: {} },
      { snippet: { title: 'senza id' } },
    ])
    expect(c.subscriberCount).toBeNull()
    expect(c.videoCount).toBe(3)
    expect(mapChannels(undefined)).toEqual([])
  })
})

describe('channelsPromptLine', () => {
  it('elenca i canali per il prompt, vuota se non ce ne sono', () => {
    expect(channelsPromptLine([])).toBe('')
    const line = channelsPromptLine([
      { channelId: 'UC123', title: 'Metodo\ndi studio', customUrl: '@metodo', thumbnailUrl: null, subscriberCount: 1, videoCount: 1 },
    ])
    expect(line).toContain('Metodo di studio (@metodo, https://www.youtube.com/channel/UC123)')
    expect(line).toContain('mio canale')
  })
})
