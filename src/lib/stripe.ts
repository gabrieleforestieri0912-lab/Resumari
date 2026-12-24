import Stripe from 'stripe';

export const stripe: Stripe | null = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-12-18.acacia' as any })
  : null;

/** Stati in cui l'abbonamento può ancora addebitare qualcosa. */
export function isLiveSubscription(subscription: Stripe.Subscription): boolean {
  return ['active', 'trialing', 'past_due', 'unpaid'].includes(subscription.status);
}

/** Legge un abbonamento; `null` se Stripe non lo conosce più. */
export async function findSubscription(client: Stripe, id?: string | null): Promise<Stripe.Subscription | null> {
  if (!id) return null;
  try {
    return await client.subscriptions.retrieve(id);
  } catch (error) {
    if ((error as { code?: string }).code === 'resource_missing') return null;
    throw error;
  }
}

/** Fine del periodo pagato (secondi). Le API recenti la spostano sugli item. */
export function periodEnd(subscription: any): number | null {
  return subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end ?? null;
}
