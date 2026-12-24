import { getServiceClient, TABLES } from '@/lib/supabase'
import type { User } from '@/lib/types'
import { getPlanLimit } from '@/lib/plans'

// Catalogo dei piani (limiti, nomi, utilizzo) in `@/lib/plans`, così anche i
// componenti client mostrano gli stessi limiti applicati qui lato server.
// `CREDIT_COSTS` vive nello stesso modulo perché la pagina /api-keys è client
// e deve mostrare gli stessi costi che il server applica.
export {
  PLAN_LIMITS,
  PLAN_NAMES,
  CREDIT_COSTS,
  getPlanLimit,
  getPlanName,
  isPaidPlan,
  getCreditsUsage,
  creditsExhaustedMessage,
} from '@/lib/plans'

// Credits are consumed by transcriptions and AI chat, and are reset to the full
// pool at every subscription renewal (see the `invoice.paid` handler in
// /api/webhooks/stripe). I piani annuali pagano una volta l'anno: tra un
// pagamento e l'altro la ricarica mensile la fa `renewCreditsIfDue`.

import { CREDIT_COSTS } from '@/lib/plans'

export function hasEnoughCredits(
  user: { credits?: number; plan?: string } | null | undefined,
  cost: number,
): boolean {
  if (!user) return false
  return (Number(user.credits) || 0) >= cost
}

/**
 * Atomic credit deduction.
 *
 * Reads the current balance, then updates with a guard on the exact value that
 * was read (optimistic concurrency), so two parallel requests can never both
 * spend the same credit. If another request wins the race the guard matches no
 * rows and we retry with a fresh read.
 *
 * Returns the new remaining balance, or `null` when the user does not have
 * enough credits (or the update never succeeded after the retries).
 */
export async function deductCredits(
  userId: string,
  cost: number,
  maxAttempts = 3,
): Promise<number | null> {
  const client = getServiceClient()
  if (cost <= 0) return null

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { data: current } = await client
      .from(TABLES.USERS)
      .select('credits')
      .eq('id', userId)
      .single()

    const currentCredits = Number(current?.credits ?? 0)
    if (currentCredits < cost) return null

    const newCredits = currentCredits - cost
    const { data, error } = await client
      .from(TABLES.USERS)
      .update({ credits: newCredits, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .eq('credits', currentCredits)
      .select('credits')

    if (!error && data && data.length > 0 && typeof data[0]?.credits === 'number') {
      return data[0].credits
    }
    // Guard failed → a concurrent request changed the balance → retry.
  }

  return null
}

/** Stessa ora del mese successivo a `from`. */
export function nextMonthlyRenewal(from: Date): Date {
  const next = new Date(from)
  next.setUTCMonth(next.getUTCMonth() + 1)
  return next
}

/**
 * Ricarica i crediti di un piano annuale se è passato un mese. Il filtro sulla
 * scadenza letta fa sì che due richieste parallele ricarichino una volta sola.
 */
export async function renewCreditsIfDue<T extends User>(user: T): Promise<T> {
  const due = user.credits_renew_at
  const now = new Date()
  if (!due || new Date(due) > now) return user

  let next = nextMonthlyRenewal(new Date(due))
  while (next <= now) next = nextMonthlyRenewal(next)

  const renewed = { credits: getPlanLimit(user.plan), credits_renew_at: next.toISOString() }
  const { error } = await getServiceClient()
    .from(TABLES.USERS)
    .update({ ...renewed, updated_at: now.toISOString() })
    .eq('id', user.id)
    .eq('credits_renew_at', due)
  if (error) {
    console.error('Ricarica mensile dei crediti non riuscita:', error)
    return user
  }
  return { ...user, ...renewed }
}
