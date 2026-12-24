import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import { getPlanName, getPlanLimit, getPlanPrice, type BillingCycle } from '@/lib/plans';
import { findSubscription, isLiveSubscription, stripe } from '@/lib/stripe';

// Prezzi e crediti dei piani vivono in `@/lib/plans` (fonte unica condivisa con
// la landing e con l'account), così l'importo addebitato coincide sempre con
// quello pubblicizzato.
const PLAN_DATA: Record<string, { name: string; description: string }> = {
  standard: { name: getPlanName('standard'), description: 'Piano Standard' },
  pro: { name: getPlanName('pro'), description: 'Piano Pro' },
  business: { name: getPlanName('business'), description: 'Piano Business' },
};

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(
      { message: 'Non autorizzato' },
      { status: 401 }
    );
  }

  try {
    const { plan, billingCycle } = await request.json();

    if (!plan || !PLAN_DATA[plan]) {
      return NextResponse.json(
        { message: 'Piano non valido' },
        { status: 400 }
      );
    }

    const cycle: BillingCycle = billingCycle === 'annual' ? 'annual' : 'monthly';
    const planInfo = PLAN_DATA[plan];
    const price = getPlanPrice(plan, cycle);
    const monthlyLimit = getPlanLimit(plan);

    if (!stripe) {
      return NextResponse.json(
        { message: 'Servizio Stripe non configurato' },
        { status: 500 }
      );
    }

    // Con un abbonamento in corso si riusa lo stesso cliente: il webhook
    // disdice quello vecchio e il residuo resta come credito sul cliente.
    const current = await findSubscription(stripe, user.stripe_subscription_id);
    const live = current && isLiveSubscription(current) ? current : null;
    if (live && live.metadata?.plan === plan && (live.metadata?.billingCycle || 'monthly') === cycle) {
      return NextResponse.json(
        { message: 'Hai già questo piano. Puoi gestirlo dalle Impostazioni.' },
        { status: 409 }
      );
    }

    const session = await stripe.checkout.sessions.create({
      ...(live ? { customer: typeof live.customer === 'string' ? live.customer : live.customer.id } : {}),
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'eur',
            product_data: {
              name: planInfo.name,
              description: `${planInfo.description} ${cycle === 'annual' ? 'annuale' : 'mensile'} — ${monthlyLimit} crediti al mese`,
            },
            unit_amount: Math.round(price * 100),
            recurring: {
              interval: cycle === 'annual' ? 'year' : 'month',
            },
          },
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://resumari.vercel.app'}/?success=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://resumari.vercel.app'}/?canceled=true`,
      metadata: {
        userId: user.id,
        plan,
        billingCycle: cycle,
      },
      // The subscription (and its invoices) inherit this metadata, so the
      // webhook can attribute renewals and reset the monthly credit pool.
      subscription_data: {
        metadata: {
          userId: user.id,
          plan,
          billingCycle: cycle,
        },
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json(
      { message: 'Errore durante la creazione della sessione di checkout' },
      { status: 500 }
    );
  }
}
