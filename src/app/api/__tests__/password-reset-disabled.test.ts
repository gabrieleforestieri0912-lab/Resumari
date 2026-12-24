import { describe, it, expect, vi } from 'vitest'
import { mockPostRequest } from './helpers'

const { emailMock, dbMock } = vi.hoisted(() => ({ emailMock: vi.fn(), dbMock: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ getServiceClient: dbMock, TABLES: {} }))
vi.mock('resend', () => ({ Resend: class { emails = { send: emailMock } } }))
vi.stubEnv('NEXT_PUBLIC_PASSWORD_RESET_ENABLED', '')

const { POST } = await import('@/app/api/auth/forgot-password/route')

describe('recupero password disattivato', () => {
  it('risponde 503 senza creare token né inviare email', async () => {
    const res = await POST(mockPostRequest({ email: 'a@b.c' }))
    expect(res.status).toBe(503)
    expect(dbMock).not.toHaveBeenCalled()
    expect(emailMock).not.toHaveBeenCalled()
  })
})
