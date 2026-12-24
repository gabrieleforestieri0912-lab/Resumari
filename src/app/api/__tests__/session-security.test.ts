import { describe, it, expect, vi, beforeEach } from 'vitest'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { mockClient, mockGetRequest, mockPostRequest } from './helpers'

const { supabaseState, sessionMock, emailMock } = vi.hoisted(() => ({
  supabaseState: { client: null as any },
  sessionMock: vi.fn(),
  emailMock: vi.fn(),
}))

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>()
  return { ...actual, getServiceClient: () => supabaseState.client }
})
vi.mock('next-auth/next', () => ({ getServerSession: sessionMock }))
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: emailMock }
  },
}))

const SECRET = 'test-secret-x'.padEnd(32, 'x')
vi.stubEnv('JWT_SECRET', SECRET)
vi.stubEnv('RESEND_API_KEY', 'test')
vi.stubEnv('NEXT_PUBLIC_PASSWORD_RESET_ENABLED', 'true')
vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://app.test')

const { GET: profileGET } = await import('@/app/api/profile/route')
const { GET: chatsGET } = await import('@/app/api/chats/route')
const { POST: forgotPOST } = await import('@/app/api/auth/forgot-password/route')
const { POST: resetPOST } = await import('@/app/api/auth/reset-password/route')
const { POST: changePOST } = await import('@/app/api/auth/change-password/route')
const { PUT: profilePasswordPUT } = await import('@/app/api/profile/password/route')
const { signAccessToken, signAuthCode } = await import('@/lib/mcp-oauth')
const { signSessionToken, passwordFingerprint } = await import('@/lib/session-token')
const { authenticateApiRequest } = await import('@/lib/api-auth')

const user = {
  id: 'u1',
  email: 'a@b.c',
  name: 'A',
  credits: 7,
  plan: 'free',
  password: 'HASH-ATTUALE',
  reset_token: 'token-segreto',
  reset_token_expiry: 123,
  stripe_subscription_id: 'sub_segreto',
}
const bearer = (token: string) => mockGetRequest({ authorization: `Bearer ${token}` })
const authCode = () =>
  signAuthCode({ userId: 'u1', redirectUri: 'http://localhost:1/cb', codeChallenge: 'x' })

let db: ReturnType<typeof mockClient>
beforeEach(() => {
  vi.clearAllMocks()
  sessionMock.mockResolvedValue(null)
  db = mockClient({ users: { data: user }, chats: { data: [] } })
  supabaseState.client = db.client
})

describe('tipo di token', () => {
  it('un token di sessione apre il profilo', async () => {
    const res = await profileGET(bearer(signSessionToken(user, passwordFingerprint(user.password))))
    expect(res.status).toBe(200)
  })

  it('token MCP e codici di autorizzazione non valgono come sessione', async () => {
    for (const token of [signAccessToken({ userId: 'u1' }), authCode()]) {
      expect((await profileGET(bearer(token))).status).toBe(401)
      expect((await chatsGET(bearer(token))).status).toBe(401)
    }
  })

  it('il server MCP accetta il suo token ma non un codice di autorizzazione', async () => {
    expect((await authenticateApiRequest(bearer(signAccessToken({ userId: 'u1' })))).authenticated).toBe(true)
    expect((await authenticateApiRequest(bearer(authCode()))).authenticated).toBe(false)
  })

  it('le sessioni emesse prima di questa versione restano valide', async () => {
    const legacy = jwt.sign({ userId: 'u1', email: 'a@b.c' }, SECRET, { expiresIn: '7d' })
    expect((await profileGET(bearer(legacy))).status).toBe(200)
  })
})

describe('cambio password', () => {
  it('chiude le sessioni Bearer e NextAuth emesse prima', async () => {
    const oldPv = passwordFingerprint('HASH-VECCHIO')
    expect((await profileGET(bearer(signSessionToken(user, oldPv)))).status).toBe(401)

    sessionMock.mockResolvedValue({ user: { id: 'u1' }, pv: oldPv })
    expect((await profileGET(mockGetRequest())).status).toBe(401)
    sessionMock.mockResolvedValue({ user: { id: 'u1' }, pv: passwordFingerprint(user.password) })
    expect((await profileGET(mockGetRequest())).status).toBe(200)
  })

  it('chiude i collegamenti MCP autorizzati prima', async () => {
    const mcp = (hash: string) => bearer(signAccessToken({ userId: 'u1', pv: passwordFingerprint(hash) }))
    expect((await authenticateApiRequest(mcp('HASH-VECCHIO'))).authenticated).toBe(false)
    expect((await authenticateApiRequest(mcp(user.password))).authenticated).toBe(true)
  })

  const routes: [string, (headers: Record<string, string>) => Promise<Response>][] = [
    ['impostazioni', (h) => changePOST(mockPostRequest({ currentPassword: 'attuale', newPassword: 'nuova-password' }, h))],
    ['profilo', (h) => profilePasswordPUT(mockPostRequest({ currentPassword: 'attuale', newPassword: 'nuova-password' }, h))],
    ['link via email', () => resetPOST(mockPostRequest({ token: 'x', newPassword: 'nuova-password' }))],
  ]
  const setup = async (keysResult: object) => {
    const current = { ...user, password: await bcrypt.hash('attuale', 4) }
    db = mockClient({ users: { data: current }, api_keys: keysResult })
    supabaseState.client = db.client
    return { authorization: `Bearer ${signSessionToken(current, passwordFingerprint(current.password))}` }
  }

  it.each(routes)('revoca le chiavi API dell\'utente (%s)', async (_name, call) => {
    const headers = await setup({ data: null })
    expect((await call(headers)).status).toBe(200)
    expect(db.builders.api_keys.__calls.update).toEqual([[{ revoked: true }]])
    expect(db.builders.api_keys.__calls.eq).toContainEqual(['user_id', 'u1'])
    expect(db.builders.users.__calls.update.some(([v]: any[]) => v.password)).toBe(true)
  })

  it.each(routes)('se la revoca fallisce la password non cambia (%s)', async (_name, call) => {
    const headers = await setup({ data: null, error: { message: 'db' } })
    expect((await call(headers)).status).toBe(500)
    expect(db.builders.users.__calls.update.some(([v]: any[]) => v.password)).toBe(false)
  })
})

describe('dati riservati', () => {
  it('il profilo non espone password, token di reset o abbonamento Stripe', async () => {
    const res = await profileGET(bearer(signSessionToken(user, passwordFingerprint(user.password))))
    const text = await res.text()
    expect(text).not.toMatch(/HASH-ATTUALE|reset_token|stripe/)
    expect(JSON.parse(text)).toMatchObject({ id: 'u1', email: 'a@b.c', credits: 7 })
  })

  it('nel database va solo l\'hash del token di reset, e il link inviato funziona', async () => {
    await forgotPOST(mockPostRequest({ email: 'a@b.c' }, { 'x-forwarded-for': '10.1.1.1' }))
    const token = emailMock.mock.calls[0][0].html.match(/token=([a-f0-9]{64})/)[1]
    const saved = db.builders.users.__calls.update[0][0].reset_token
    expect(saved).toBe(crypto.createHash('sha256').update(token).digest('hex'))

    const res = await resetPOST(mockPostRequest({ token, newPassword: 'nuova-password' }))
    expect(res.status).toBe(200)
    expect(db.builders.users.__calls.eq).toContainEqual(['reset_token', saved])
  })

  it('limita le email di reset per lo stesso indirizzo', async () => {
    const ask = (i: number) =>
      forgotPOST(mockPostRequest({ email: 'spam@b.c' }, { 'x-forwarded-for': `10.2.2.${i}` }))
    for (let i = 0; i < 5; i++) expect((await ask(i)).status).toBe(200)
    expect((await ask(9)).status).toBe(429)
  })
})
