import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockClient, mockGetRequest, mockPostRequest } from './helpers'

const { state, stripeMock, userMock } = vi.hoisted(() => ({
  state: { client: null as any, event: null as any },
  stripeMock: {
    subscriptions: { retrieve: vi.fn(), cancel: vi.fn(), update: vi.fn() },
    checkout: { sessions: { create: vi.fn() } },
    webhooks: { constructEvent: vi.fn() },
  },
  userMock: vi.fn(),
}))

// Hoisted: il client Stripe legge la chiave quando il modulo viene importato.
vi.hoisted(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_finta'
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_finto'
})
vi.mock('stripe', () => ({ default: class { constructor() { return stripeMock } } }))
vi.mock('@/lib/auth', () => ({ getAuthenticatedUser: userMock }))
vi.mock('@/lib/supabase', async (original) => ({
  ...(await original<typeof import('@/lib/supabase')>()),
  getServiceClient: () => state.client,
}))

import { POST as webhookPOST } from '@/app/api/webhooks/stripe/route'
import { POST as checkoutPOST } from '@/app/api/create-checkout-session/route'
import { GET as subscriptionGET, POST as subscriptionPOST } from '@/app/api/subscription/route'
import { DELETE as profileDELETE } from '@/app/api/profile/route'
import { renewCreditsIfDue } from '@/lib/credits'

const sub = (id: string, over: Record<string, unknown> = {}, interval = 'month') => ({
  id,
  status: 'active',
  customer: 'cus_1',
  cancel_at_period_end: false,
  metadata: { userId: 'u1', plan: 'pro', billingCycle: interval === 'year' ? 'annual' : 'monthly' },
  items: { data: [{ current_period_end: 1800000000, price: { recurring: { interval } } }] },
  ...over,
})

/** Database con un utente abbonato a `current`; `subs` sono quelli noti a Stripe. */
function setup(current: string | null, ...subs: ReturnType<typeof sub>[]) {
  const db = mockClient({ users: { data: { stripe_subscription_id: current }, error: null } })
  state.client = db.client
  stripeMock.subscriptions.retrieve.mockImplementation(async (id: string) => {
    const found = subs.find((s) => s.id === id)
    if (!found) throw Object.assign(new Error('No such subscription'), { code: 'resource_missing' })
    return found
  })
  return db
}

function webhook(type: string, object: unknown) {
  stripeMock.webhooks.constructEvent.mockReturnValue({ type, data: { object } })
  return webhookPOST(mockPostRequest({}, { 'stripe-signature': 'x' }))
}

const updates = (db: ReturnType<typeof mockClient>) => db.builders.users?.__calls.update.map((c: any[]) => c[0]) ?? []

beforeEach(() => {
  vi.clearAllMocks()
  userMock.mockResolvedValue({ id: 'u1', email: 'a@b.c', stripe_subscription_id: 'sub_old' })
  stripeMock.checkout.sessions.create.mockResolvedValue({ url: 'https://checkout.test' })
})

describe('webhook Stripe', () => {
  it('ricarica i crediti al rinnovo, anche con il formato fattura recente', async () => {
    const db = setup('sub_1', sub('sub_1'))
    const res = await webhook('invoice.paid', {
      billing_reason: 'subscription_cycle',
      parent: { subscription_details: { subscription: 'sub_1' } },
    })
    expect(res.status).toBe(200)
    expect(updates(db)[0]).toMatchObject({ plan: 'pro', credits: 2500, credits_renew_at: null })
    expect(stripeMock.subscriptions.cancel).not.toHaveBeenCalled()
  })

  it('programma la ricarica mensile per i piani annuali', async () => {
    const db = setup(null, sub('sub_1', {}, 'year'))
    await webhook('checkout.session.completed', { subscription: 'sub_1', metadata: { userId: 'u1' } })
    expect(new Date(updates(db)[0].credits_renew_at).getTime()).toBeGreaterThan(Date.now())
  })

  it('risponde 500 se il database fallisce, così Stripe riprova', async () => {
    setup('sub_1', sub('sub_1'))
    state.client = mockClient({ users: { data: null, error: { message: 'giù' } } }).client
    expect((await webhook('invoice.paid', { billing_reason: 'subscription_cycle', subscription: 'sub_1' })).status).toBe(500)
  })

  it('al cambio piano disdice il vecchio abbonamento con conguaglio', async () => {
    const db = setup('sub_old', sub('sub_old'), sub('sub_new'))
    await webhook('checkout.session.completed', { subscription: 'sub_new' })
    expect(stripeMock.subscriptions.cancel).toHaveBeenCalledWith('sub_old', { prorate: true, invoice_now: true })
    expect(updates(db)[0].stripe_subscription_id).toBe('sub_new')
  })

  it('ignora il conguaglio e le fatture di abbonamenti già disdetti', async () => {
    const db = setup('sub_new', sub('sub_old', { status: 'canceled' }), sub('sub_new'))
    await webhook('invoice.paid', { billing_reason: 'subscription_update', subscription: 'sub_new' })
    await webhook('invoice.paid', { billing_reason: 'subscription_cycle', subscription: 'sub_old' })
    expect(updates(db)).toEqual([])
    expect(stripeMock.subscriptions.cancel).not.toHaveBeenCalled()
  })

  it('la fine di un abbonamento tocca solo chi ha ancora quello', async () => {
    const db = setup('sub_new')
    await webhook('customer.subscription.deleted', sub('sub_old'))
    expect(db.builders.users.__calls.eq).toEqual([['stripe_subscription_id', 'sub_old']])
  })
})

describe('checkout con un abbonamento in corso', () => {
  it('rifiuta lo stesso piano', async () => {
    setup('sub_old', sub('sub_old'))
    expect((await checkoutPOST(mockPostRequest({ plan: 'pro', billingCycle: 'monthly' }))).status).toBe(409)
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled()
  })

  it('per un altro piano riusa il cliente Stripe', async () => {
    setup('sub_old', sub('sub_old'))
    expect((await checkoutPOST(mockPostRequest({ plan: 'business' }))).status).toBe(200)
    expect(stripeMock.checkout.sessions.create.mock.calls[0][0].customer).toBe('cus_1')
  })
})

describe('descrizione del piano nel checkout', () => {
  it.each([['monthly', 'Piano Pro mensile — 2500 crediti al mese'], ['annual', 'Piano Pro annuale — 2500 crediti al mese']])('%s', async (billingCycle, description) => {
    setup(null)
    await checkoutPOST(mockPostRequest({ plan: 'pro', billingCycle }))
    const [item] = stripeMock.checkout.sessions.create.mock.calls[0][0].line_items
    expect(item.price_data.product_data.description).toBe(description)
  })
})

describe('/api/subscription', () => {
  it('mostra il prossimo rinnovo e disdice a fine periodo', async () => {
    setup('sub_old', sub('sub_old'))
    stripeMock.subscriptions.update.mockResolvedValue(sub('sub_old', { cancel_at_period_end: true }))
    expect(await (await subscriptionGET(mockGetRequest())).json()).toEqual({ active: true, cancelAtPeriodEnd: false, periodEnd: 1800000000 })
    const res = await subscriptionPOST(mockPostRequest({ cancel: true }))
    expect((await res.json()).cancelAtPeriodEnd).toBe(true)
    expect(stripeMock.subscriptions.update).toHaveBeenCalledWith('sub_old', { cancel_at_period_end: true })
  })

  it('senza abbonamento non interroga Stripe', async () => {
    userMock.mockResolvedValue({ id: 'u1', stripe_subscription_id: null })
    expect(await (await subscriptionGET(mockGetRequest())).json()).toEqual({ active: false })
    expect(stripeMock.subscriptions.retrieve).not.toHaveBeenCalled()
  })

  it('ignora gli abbonamenti di altri progetti sullo stesso account Stripe', async () => {
    const altro = sub('sub_altro', { metadata: { userId: '42' } })
    setup(null, altro)
    const db = mockClient({ users: { data: null, error: { code: '22P02' } } })
    state.client = db.client
    const res = await webhook('invoice.paid', { billing_reason: 'subscription_create', subscription: 'sub_altro' })
    expect(res.status).toBe(200)
    expect(updates(db)).toEqual([])
  })

  it('401 senza login, 400 senza una scelta esplicita', async () => {
    expect((await subscriptionPOST(mockPostRequest({}))).status).toBe(400)
    userMock.mockResolvedValue(null)
    expect((await subscriptionPOST(mockPostRequest({ cancel: true }))).status).toBe(401)
  })
})

describe('eliminazione account', () => {
  it('disdice prima di eliminare', async () => {
    const db = setup('sub_old', sub('sub_old'))
    expect((await profileDELETE(mockGetRequest())).status).toBe(200)
    expect(stripeMock.subscriptions.cancel).toHaveBeenCalledWith('sub_old')
    expect(db.builders.users.__calls.delete).toHaveLength(1)
  })

  it('non elimina se la disdetta fallisce', async () => {
    const db = setup('sub_old', sub('sub_old'))
    stripeMock.subscriptions.cancel.mockRejectedValueOnce(new Error('Stripe giù'))
    expect((await profileDELETE(mockGetRequest())).status).toBe(500)
    expect(db.builders.users).toBeUndefined()
  })
})

describe('renewCreditsIfDue', () => {
  const user = (credits_renew_at: string | null) => ({ id: 'u1', plan: 'pro', credits: 3, credits_renew_at }) as any

  it('ricarica una scadenza passata e la porta nel futuro', async () => {
    const db = setup(null)
    const renewed = await renewCreditsIfDue(user('2026-01-15T00:00:00.000Z'))
    expect(renewed.credits).toBe(2500)
    expect(new Date(renewed.credits_renew_at!).getTime()).toBeGreaterThan(Date.now())
    expect(db.builders.users.__calls.eq).toContainEqual(['credits_renew_at', '2026-01-15T00:00:00.000Z'])
  })

  it('non tocca i piani senza scadenza o non ancora scaduti', async () => {
    setup(null)
    expect((await renewCreditsIfDue(user(null))).credits).toBe(3)
    expect((await renewCreditsIfDue(user('2999-01-01T00:00:00.000Z'))).credits).toBe(3)
  })
})
