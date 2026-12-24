import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockPostRequest } from './helpers'

const { ytMocks } = vi.hoisted(() => ({
  ytMocks: { fetchChannelVideos: vi.fn() },
}))
vi.mock('@/lib/youtube', () => ytMocks)

const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }))
vi.mock('@/lib/auth', () => ({ getAuthenticatedUser: authMock }))

import { POST } from '@/app/api/channel-videos/route'
import { GET as videosGET } from '@/app/api/videos/route'
import { GET as channelInfoGET } from '@/app/api/channel-info/route'

beforeEach(() => {
  vi.clearAllMocks()
  authMock.mockResolvedValue({ id: 'u1' })
  vi.stubEnv('YOUTUBE_API_KEY', 'test-key')
  ytMocks.fetchChannelVideos.mockResolvedValue({
    channelId: 'UC123', channelTitle: 'Canale', channelThumbnail: 'thumb',
    channelDescription: 'desc', uploadsPlaylistId: 'UU123',
    videos: [{ videoId: 'VID12345678', title: 'Video 1', publishedAt: 'oggi' }],
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/channel-videos', () => {
  it('senza login nessuna route consuma la quota YouTube', async () => {
    authMock.mockResolvedValue(null)
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    expect((await POST(mockPostRequest({ channelUrl: 'https://youtube.com/@x' }))).status).toBe(401)
    expect((await videosGET(new Request('http://localhost/api/videos?channel=x'))).status).toBe(401)
    expect((await channelInfoGET(new Request('http://localhost/api/channel-info?channelId=x'))).status).toBe(401)
    expect(ytMocks.fetchChannelVideos).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it('429 oltre 60 richieste in un\'ora per lo stesso utente', async () => {
    authMock.mockResolvedValue({ id: 'utente-insistente' })
    for (let i = 0; i < 60; i++) await POST(mockPostRequest({ channelUrl: 'https://youtube.com/@x' }))
    expect((await POST(mockPostRequest({ channelUrl: 'https://youtube.com/@x' }))).status).toBe(429)
  })

  it('400 senza channelUrl', async () => {
    const res = await POST(mockPostRequest({}))
    expect(res.status).toBe(400)
  })

  it('500 senza YOUTUBE_API_KEY', async () => {
    vi.stubEnv('YOUTUBE_API_KEY', '')
    const res = await POST(mockPostRequest({ channelUrl: 'https://youtube.com/@x' }))
    expect(res.status).toBe(500)
  })

  it('404 con canale non trovato', async () => {
    ytMocks.fetchChannelVideos.mockResolvedValue(null)
    const res = await POST(mockPostRequest({ channelUrl: 'https://youtube.com/@sconosciuto' }))
    expect(res.status).toBe(404)
  })

  it('200 con elenco video e metadati canale', async () => {
    const res = await POST(mockPostRequest({ channelUrl: 'https://youtube.com/@canale' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.channelId).toBe('UC123')
    expect(body.videos).toHaveLength(1)
    expect(body.totalVideos).toBe(1)
    expect(ytMocks.fetchChannelVideos).toHaveBeenCalledWith('https://youtube.com/@canale', 50)
  })
})
