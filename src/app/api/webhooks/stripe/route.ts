import { NextResponse } from 'next/server';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { getPlanLimit, nextMonthlyRenewal } from '@/lib/credits';
import { findSubscription, isLiveSubscription, stripe } from '@/lib/stripe';

// Plan is passed through the checkout `subscription_data.metadata`; fall back to
// the product name for subscriptions created before that was added.
const PAID_PLANS = ['standard', 'pro', 'business']

function planFromSubscription(subscription: any): string {
  const metaPlan = subscription?.metadata?.plan;
  if (typeof metaPlan === 'string' && PAID_PLANS.includes(metaPlan)) return metaPlan;
  const productName = subscription?.items?.data?.[0]?.price?.product?.name;
  if (typeof productName === 'string' && productName.toLowerCase().includes('business')) {
    return 'business';
  }
  if (typeof productName === 'string' && productName.toLowerCase().includes('standard')) {
    return 'standard';
  }
  return 'pro';
}

/** Supabase non lancia sugli errori: qui sì, così Stripe riprova l'evento. */
async function updateUser(values: Record<string, unknown>, column: 'id' | 'stripe_subscription_id', value: string) {
  const { error } = await getServiceClient()
    .from(TABLES.USERS)
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq(column, value);
  if (error) throw error;
}

/**
 * Attiva il piano di un abbonamento pagato e ricarica i crediti.
 *
 * Se l'utente ne aveva un altro (cambio piano, doppio acquisto) lo disdice
 * subito: la parte non goduta diventa credito Stripe per i prossimi addebiti.
 * La disdetta viene prima del salvataggio: se fallisce, Stripe riprova e
 * l'id del vecchio abbonamento non è andato perso.
 */
async function activateSubscription(subscriptionId: string, fallbackUserId?: string) {
  const subscription = await findSubscription(stripe!, subscriptionId);
  if (!subscription || !['active', 'trialing'].includes(subscription.status)) return;
  const userId = subscription.metadata?.userId || fallbackUserId;
  if (!userId) return;

  const { data: user, error } = await getServiceClient()
    .from(TABLES.USERS)
    .select('stripe_subscription_id')
    .eq('id', userId)
    .maybeSingle();
  // 22P02: id non UUID, cioè un abbonamento di un altro progetto dello stesso account Stripe.
  if (error && error.code !== '22P02') throw error;
  if (!user) {
    console.error(`Abbonamento ${subscriptionId} pagato da un utente inesistente`);
    return;
  }

  if (user.stripe_subscription_id && user.stripe_subscription_id !== subscription.id) {
    const previous = await findSubscription(stripe!, user.stripe_subscription_id);
    if (previous && isLiveSubscription(previous)) {
      await stripe!.subscriptions.cancel(previous.id, { prorate: true, invoice_now: true });
    }
  }

  const plan = planFromSubscription(subscription);
  const annual = subscription.items.data[0]?.price.recurring?.interval === 'year';
  await updateUser(
    {
      plan,
      stripe_subscription_id: subscription.id,
      credits: getPlanLimit(plan),
      credits_renew_at: annual ? nextMonthlyRenewal(new Date()).toISOString() : null,
    },
    'id',
    userId,
  );
}

export async function POST(request: Request) {
  // Senza segreto la firma non prova nulla: chiunque potrebbe attivarsi un piano.
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json(
      { message: 'Stripe non configurato' },
      { status: 500 }
    );
  }

  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { message: 'Signature mancante' },
      { status: 400 }
    );
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json(
      { message: 'Signature invalida' },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        if (session.subscription) await activateSubscription(session.subscription, session.metadata?.userId);
        break;
      }

      case 'invoice.paid': {
        // Prima fattura e rinnovi. Le altre (es. il conguaglio di un cambio
        // piano) non devono ricaricare i crediti.
        const invoice = event.data.object as any;
        if (!['subscription_create', 'subscription_cycle'].includes(invoice.billing_reason)) break;
        // Dalle API 2025-03-31 l'abbonamento è dentro `parent`.
        const subscription = invoice.subscription ?? invoice.parent?.subscription_details?.subscription;
        if (subscription) await activateSubscription(subscription);
        break;
      }

      // Il filtro è sull'abbonamento attuale: gli eventi di uno vecchio, già
      // sostituito, non toccano il piano nuovo.
      case 'customer.subscription.updated': {
        const subscription = event.data.object as any;
        const active = ['active', 'trialing'].includes(subscription.status);
        await updateUser(
          { plan: active ? planFromSubscription(subscription) : 'free' },
          'stripe_subscription_id',
          subscription.id,
        );
        break;
      }

      case 'customer.subscription.deleted': {
        // I crediti già pagati restano; il piano torna gratuito.
        const subscription = event.data.object as any;
        await updateUser(
          { plan: 'free', stripe_subscription_id: null, credits_renew_at: null },
          'stripe_subscription_id',
          subscription.id,
        );
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json(
      { message: 'Errore processamento webhook' },
      { status: 500 }
    );
  }
}
