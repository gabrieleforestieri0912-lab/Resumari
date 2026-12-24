import { describe, it, expect, vi } from 'vitest'
import { mockPostRequest } from './helpers'

const { aiMocks } = vi.hoisted(() => ({
  aiMocks: { generateChatCompletion: vi.fn() },
}))
vi.mock('@/lib/ai', () => aiMocks)

// Il health check verifica anche che le tabelle esistano: qui il client
// Supabase è simulato, altrimenti farebbe richieste di rete vere.
vi.mock('@/lib/supabase', () => ({
  TABLES: {
    USERS: 'users',
    API_KEYS: 'api_keys',
    RATE_LIMITS: 'rate_limits',
    MCP_JOBS: 'mcp_jobs',
  },
  getServiceClient: () => ({
    from: () => ({
      select: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }),
    }),
  }),
}))

import { POST } from '@/app/api/ai/suggestions/route'
import { GET as healthGET } from '@/app/api/health/route'

// JWT con claim role=service_role (il health check lo decodifica).
const SERVICE_ROLE_KEY = `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from(
  '{"role":"service_role"}',
).toString('base64url')}.sig`

describe('POST /api/ai/suggestions', () => {
  it('ritorna i suggerimenti parsati e puliti', async () => {
    aiMocks.generateChatCompletion.mockResolvedValue(
      '1. Prima domanda sul video?\n2. Seconda domanda utile qui?\n- Terza domanda valida?',
    )
    const res = await POST(mockPostRequest({ type: 'chat', videoTitle: 'Video' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.suggestions).toHaveLength(3)
    expect(body.suggestions[0]).toBe('Prima domanda sul video?')
  })

  it('fallback demo quando AI vuota', async () => {
    aiMocks.generateChatCompletion.mockResolvedValue('')
    const res = await POST(mockPostRequest({ type: 'demo' }))
    const body = await res.json()
    expect(body.suggestions).toContain('Cosa rende unico questo canale?')
  })

  it('fallback in caso di errore provider', async () => {
    aiMocks.generateChatCompletion.mockRejectedValue(new Error('down'))
    const res = await POST(mockPostRequest({ type: 'chat' }))
    expect(res.status).toBe(200)
    expect((await res.json()).suggestions.length).toBeGreaterThan(0)
  })
})

describe('limiti dei suggerimenti', () => {
  it('oltre 60 richieste in un\'ora risponde con le domande fisse senza chiamare l\'AI', async () => {
    const headers = { 'x-forwarded-for': '10.9.8.7' }
    aiMocks.generateChatCompletion.mockResolvedValue('Una domanda generata dall\'AI?')
    for (let i = 0; i < 60; i++) await POST(mockPostRequest({ type: 'chat' }, headers))
    aiMocks.generateChatCompletion.mockClear()
    const res = await POST(mockPostRequest({ type: 'chat' }, headers))
    expect((await res.json()).suggestions).toHaveLength(5)
    expect(aiMocks.generateChatCompletion).not.toHaveBeenCalled()
  })

  it('titolo e contesto restano fuori dal prompt di sistema', async () => {
    aiMocks.generateChatCompletion.mockClear()
    await POST(mockPostRequest({ type: 'chat', videoTitle: 'TITOLO-X', context: 'CONTESTO-X' }))
    const [messages] = aiMocks.generateChatCompletion.mock.calls[0]
    expect(messages[0].content).not.toMatch(/TITOLO-X|CONTESTO-X/)
    expect(messages[1].content).toMatch(/TITOLO-X[\s\S]*CONTESTO-X/)
  })
})

describe('GET /api/health', () => {
  it('200 con tutte le env critiche presenti', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', SERVICE_ROLE_KEY)
    vi.stubEnv('JWT_SECRET', 's')
    const res = await healthGET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.status).toBe('ok')
    expect(body.env_JWT_SECRET).toBe('set')
    expect(body.supabase_key_role).toBe('service_role')
    expect(body.db_api_keys).toBe('ok')
    vi.unstubAllEnvs()
  })

  it('degraded quando la chiave non è una service role', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'anon-key')
    vi.stubEnv('JWT_SECRET', 's')
    const res = await healthGET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.status).toBe('degraded')
    expect(body.supabase_key_role).not.toBe('service_role')
    vi.unstubAllEnvs()
  })

  it('503 con env critica mancante', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    vi.stubEnv('JWT_SECRET', '')
    const res = await healthGET()
    expect(res.status).toBe(503)
    vi.unstubAllEnvs()
  })
})
