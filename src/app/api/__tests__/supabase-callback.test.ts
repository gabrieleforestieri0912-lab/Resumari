import { describe, it, expect, vi, beforeEach } from 'vitest'
import jwt from 'jsonwebtoken'
import { mockClient, mockPostRequest } from './helpers'

const { supabaseState } = vi.hoisted(() => ({ supabaseState: { client: null as any } }))

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>()
  return { ...actual, getServiceClient: () => supabaseState.client }
})

const SECRET = 'test-secret-x'.padEnd(32, 'x')
// JWT_SECRET è letto a import-time dalla route: stub prima dell'import dinamico.
vi.stubEnv('JWT_SECRET', SECRET)

const { POST } = await import('@/app/api/auth/supabase-callback/route')

const ACCESS_TOKEN = 'supabase-access-token'

/**
 * Client Supabase finto: `auth.getUser` restituisce l'utente verificato dal
 * token, la tabella `users` restituisce `existingUser`.
 */
function setup({
  verifiedUser,
  authError = null,
  existingUser = null,
}: {
  verifiedUser?: Record<string, unknown> | null
  authError?: unknown
  existingUser?: Record<string, unknown> | null
}) {
  const { client, builders, from } = mockClient({
    users: { data: existingUser, error: null },
  })
  const getUser = vi.fn(async () => ({
    data: { user: verifiedUser ?? null },
    error: authError,
  }))
  supabaseState.client = { ...client, auth: { getUser } }
  return { builders, from, getUser }
}

const victim = {
  id: 'victim-id',
  email: 'vittima@example.com',
  name: 'Vittima',
  plan: 'business',
  credits: 6000,
  password: 'hash',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('POST /api/auth/supabase-callback', () => {
  it('rifiuta una richiesta con la sola email, senza token Supabase', async () => {
    const { from } = setup({ existingUser: victim })

    const res = await POST(mockPostRequest({ email: victim.email }))
    const body = await res.json()

    expect(res.status).toBe(401)
    expect(body.token).toBeUndefined()
    expect(from).not.toHaveBeenCalled()
  })

  it('rifiuta un token che Supabase non riconosce', async () => {
    const { getUser, from } = setup({
      verifiedUser: null,
      authError: { message: 'invalid JWT' },
      existingUser: victim,
    })

    const res = await POST(
      mockPostRequest({ email: victim.email }, { authorization: `Bearer ${ACCESS_TOKEN}` }),
    )

    expect(getUser).toHaveBeenCalledWith(ACCESS_TOKEN)
    expect(res.status).toBe(401)
    expect(from).not.toHaveBeenCalled()
  })

  it('rifiuta un account Supabase con email non confermata', async () => {
    const { from } = setup({
      verifiedUser: { id: 'sb-1', email: 'nuovo@example.com', email_confirmed_at: null },
    })

    const res = await POST(mockPostRequest({}, { authorization: `Bearer ${ACCESS_TOKEN}` }))

    expect(res.status).toBe(403)
    expect(from).not.toHaveBeenCalled()
  })

  it("usa l'email verificata dal token, non quella inviata nel body", async () => {
    const attacker = {
      id: 'sb-attacker',
      email: 'attaccante@example.com',
      email_confirmed_at: '2026-10-01T10:00:00Z',
      user_metadata: { full_name: 'Attaccante' },
    }
    const { builders } = setup({
      verifiedUser: attacker,
      existingUser: { id: 'attacker-id', email: attacker.email, name: 'Attaccante', password: null },
    })

    const res = await POST(
      mockPostRequest({ email: victim.email }, { authorization: `Bearer ${ACCESS_TOKEN}` }),
    )
    const body = await res.json()

    expect(res.status).toBe(200)
    // La ricerca dell'utente avviene sull'email del token, mai su quella del body.
    expect(builders.users.__calls.eq).toContainEqual(['email', attacker.email])
    expect(builders.users.__calls.eq).not.toContainEqual(['email', victim.email])

    const payload = jwt.verify(body.token, SECRET) as { userId: string; email: string }
    expect(payload.userId).toBe('attacker-id')
    expect(payload.email).toBe(attacker.email)
    expect(body.user.password).toBeUndefined()
  })

  it('non collega Google a un account creato con password e mai verificato', async () => {
    const { builders } = setup({
      verifiedUser: { id: 'sb-1', email: victim.email, email_confirmed_at: '2026-10-01T10:00:00Z' },
      existingUser: victim,
    })

    const res = await POST(mockPostRequest({}, { authorization: `Bearer ${ACCESS_TOKEN}` }))

    expect(res.status).toBe(409)
    expect((await res.json()).token).toBeUndefined()
    expect(builders.users.__calls.update).toHaveLength(0)
  })
})
