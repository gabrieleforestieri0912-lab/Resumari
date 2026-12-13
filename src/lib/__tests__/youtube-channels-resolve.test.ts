import { describe, it, expect, vi, beforeEach } from 'vitest'
import { extractYouTubeChannelRef } from '@/lib/youtube-ids'

vi.stubEnv('YOUTUBE_API_KEY', 'test-key')
const { resolveChannelId } = await import('@/lib/youtube')

/** API YouTube finta: risponde solo a forHandle/forUsername noti e registra le chiamate. */
function stubYouTube(known: Record<string, string>) {
  const calls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: any) => {
    const url = new URL(String(input))
    calls.push(url.pathname.split('/').pop() + '?' + [...url.searchParams].filter(([k]) => k !== 'key' && k !== 'part').map(([k, v]) => `${k}=${v}`).join('&'))
    const key = url.searchParams.get('forHandle') || url.searchParams.get('forUsername') || url.searchParams.get('q') || ''
    const id = known[key]
    if (url.pathname.endsWith('/search')) return Response.json({ items: id ? [{ id: { channelId: id } }] : [] })
    return Response.json(id ? { items: [{ id }] } : {})
  }))
  return calls
}

beforeEach(() => vi.unstubAllGlobals())

describe('extractYouTubeChannelRef', () => {
  it('riconosce handle con trattini, punti e accenti, user, c e handle da soli', () => {
    expect(extractYouTubeChannelRef('https://www.youtube.com/@Tiracconto-Hub/videos')).toEqual({ type: 'handle', value: 'Tiracconto-Hub' })
    expect(extractYouTubeChannelRef('https://youtube.com/@nico.l%C3%B2')).toEqual({ type: 'handle', value: 'nico.lò' })
    expect(extractYouTubeChannelRef('https://www.youtube.com/user/TEDtalksDirector')).toEqual({ type: 'user', value: 'TEDtalksDirector' })
    expect(extractYouTubeChannelRef('https://www.youtube.com/c/Veritasium')).toEqual({ type: 'custom', value: 'Veritasium' })
    expect(extractYouTubeChannelRef('@TED')).toEqual({ type: 'handle', value: 'TED' })
  })
})

describe('resolveChannelId', () => {
  it('handle: corrispondenza esatta, senza ricerca testuale (prima: canale non trovato)', async () => {
    const calls = stubYouTube({ '@Tiracconto-Hub': 'UC1Qg3eHhIB7KHy14ldyyfsQ' })
    expect(await resolveChannelId('https://www.youtube.com/@Tiracconto-Hub')).toBe('UC1Qg3eHhIB7KHy14ldyyfsQ')
    expect(calls).toEqual(['channels?forHandle=@Tiracconto-Hub'])
  })

  it('/channel/ID: nessuna chiamata', async () => {
    const calls = stubYouTube({})
    expect(await resolveChannelId('https://www.youtube.com/channel/UCAuUUnT6oDeKwE6v1NGQxug')).toBe('UCAuUUnT6oDeKwE6v1NGQxug')
    expect(calls).toEqual([])
  })

  it('/user/nome usa forUsername (prima veniva trattato come ID e falliva)', async () => {
    stubYouTube({ TEDtalksDirector: 'UCAuUUnT6oDeKwE6v1NGQxug' })
    expect(await resolveChannelId('https://www.youtube.com/user/TEDtalksDirector')).toBe('UCAuUUnT6oDeKwE6v1NGQxug')
  })

  it('/c/nome: prima l’handle omonimo, la ricerca solo come ultima risorsa', async () => {
    let calls = stubYouTube({ '@Veritasium': 'UCHnyfMqiRRG1u-2MsSQLbXA' })
    expect(await resolveChannelId('https://www.youtube.com/c/Veritasium')).toBe('UCHnyfMqiRRG1u-2MsSQLbXA')
    expect(calls).toEqual(['channels?forHandle=@Veritasium'])

    calls = stubYouTube({ VecchioNome: 'UCxxxxxxxxxxxxxxxxxxxxxx' })
    expect(await resolveChannelId('https://www.youtube.com/c/VecchioNome')).toBe('UCxxxxxxxxxxxxxxxxxxxxxx')
    expect(calls.at(-1)).toBe('search?type=channel&q=VecchioNome&maxResults=1')
  })

  it('handle inesistente → null', async () => {
    stubYouTube({})
    expect(await resolveChannelId('@nessuno-cosi')).toBeNull()
  })
})
