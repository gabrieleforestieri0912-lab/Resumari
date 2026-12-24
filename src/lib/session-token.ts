import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import type { User } from '@/lib/types'

/**
 * Token di sessione del sito (header `Authorization: Bearer`).
 *
 * `JWT_SECRET` firma anche i token MCP e lo stato OAuth di YouTube: la firma
 * da sola non basta, va controllato anche il tipo. Tutte le route devono
 * passare da qui (o da `getAuthenticatedUser`), mai da `jwt.verify` diretto.
 */

const SESSION_TYPE = 'session'

function secret(): string {
  const value = process.env.JWT_SECRET
  if (!value) throw new Error('JWT_SECRET non configurata')
  return value
}

/**
 * Impronta della password corrente, salvata nella sessione: quando la password
 * cambia, le sessioni emesse prima smettono di valere.
 */
export function passwordFingerprint(passwordHash?: string | null): string {
  return crypto.createHmac('sha256', secret()).update(passwordHash ?? '').digest('hex').slice(0, 16)
}

/** Nel database finisce solo l'hash: chi legge la tabella non può usare il link. */
export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function signSessionToken(user: { id: string; email?: string | null }, pv: string): string {
  return jwt.sign({ typ: SESSION_TYPE, userId: user.id, email: user.email, pv }, secret(), { expiresIn: '7d' })
}

/** Restituisce i dati della sessione, o `null` se il token non è di sessione. */
export function verifySessionToken(token: string): { userId: string; pv?: string } | null {
  try {
    const payload = jwt.verify(token, secret(), { algorithms: ['HS256'] }) as {
      typ?: string
      userId?: string
      pv?: string
    }
    // I token emessi prima di questa versione non hanno `typ` e scadono in 7 giorni.
    if (payload.typ !== undefined && payload.typ !== SESSION_TYPE) return null
    return payload.userId ? { userId: payload.userId, pv: payload.pv } : null
  } catch {
    return null
  }
}

/** `false` se la password è cambiata dopo l'emissione della sessione. */
export function isSessionCurrent(pv: string | undefined, user: Pick<User, 'password'>): boolean {
  // Le sessioni precedenti a questa versione non hanno l'impronta.
  return pv === undefined || pv === passwordFingerprint(user.password)
}
