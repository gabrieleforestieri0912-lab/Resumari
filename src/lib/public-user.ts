import type { User } from '@/lib/types'

/**
 * Campi dell'utente che possono uscire dal server. È un elenco di campi
 * ammessi: una nuova colonna segreta resta privata finché non viene aggiunta qui.
 */
export function toPublicUser(user: User) {
  const { id, email, name, picture, provider, credits, plan, locale, created_at, updated_at } = user
  return { id, email, name, picture, provider, credits, plan, locale, created_at, updated_at }
}
