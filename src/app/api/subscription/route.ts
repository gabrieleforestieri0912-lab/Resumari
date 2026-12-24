import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { getAuthenticatedUser } from '@/lib/auth';
import { findSubscription, isLiveSubscription, periodEnd, stripe } from '@/lib/stripe';

/**
 * Stato e disdetta dell'abbonamento dell'utente autenticato.
 * GET lo legge, POST `{ cancel: boolean }` lo disdice a fine periodo o annulla
 * la disdetta.
 */
function summary(subscription: Stripe.Subscription | null) {
  if (!subscription || !isLiveSubscription(subscription)) return { active: false };
  return {
    active: true,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    periodEnd: periodEnd(subscription),
  };
}

async function handle(request: Request, cancel?: boolean) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 });
  if (cancel === undefined && !user.stripe_subscription_id) return NextResponse.json({ active: false });
  if (!stripe) return NextResponse.json({ message: 'Pagamenti non disponibili' }, { status: 503 });

  try {
    const subscription = await findSubscription(stripe, user.stripe_subscription_id);
    if (cancel === undefined) return NextResponse.json(summary(subscription));
    if (!subscription || !isLiveSubscription(subscription)) {
      return NextResponse.json({ message: 'Nessun abbonamento attivo' }, { status: 404 });
    }
    return NextResponse.json(
      summary(await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: cancel })),
    );
  } catch (error) {
    console.error('Subscription error:', error);
    return NextResponse.json({ message: 'Stripe non risponde. Riprova tra poco.' }, { status: 502 });
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.cancel !== 'boolean') {
    return NextResponse.json({ message: 'Richiesta non valida' }, { status: 400 });
  }
  return handle(request, body.cancel);
}
