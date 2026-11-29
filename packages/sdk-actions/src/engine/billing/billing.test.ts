import { describe, expect, it } from 'vitest';

import { billingGatewayOf } from './gateway';
import { decimalAmount, minorUnits } from './money';
import { fakeProvider } from './tests/fakeProvider';

import type { PlanCheckout } from './types';

/**
 * PayPal and Paddle as the plan tasks reach them, against their APIs faked at `fetch`: what each is asked to make a
 * subscription, how it says where a subscription stands, and which subscription a notification is about.
 */

const CHECKOUT: PlanCheckout = {
  owner: { space: '3', environment: 'production', tenant: '1', plan: 'pro' },
  tenantName: 'Acme',
  planLabel: 'Pro',
  price: { amount: 24, currency: 'EUR', interval: 'month' },
  returnTo: 'https://shop.example/acme/manage',
  cancelTo: 'https://shop.example/acme/manage?plan_left=1'
};

describe('money', () => {
  it('writes an amount in the currency’s smallest unit, and refuses a fraction of one that has none', () => {
    expect(minorUnits(12, 'EUR')).toBe(1200);
    expect(minorUnits(9.99, 'USD')).toBe(999);
    expect(minorUnits(1200, 'JPY')).toBe(1200);
    expect(() => minorUnits(12.5, 'JPY')).toThrow('no fractions of a unit');
    expect(decimalAmount(24, 'EUR')).toBe('24.00');
    expect(decimalAmount(1200, 'JPY')).toBe('1200');
  });
});

describe('a gateway’s credential', () => {
  it('says which field the credential lacks, and of which provider', () => {
    const { fetcher } = fakeProvider({});

    expect(() => billingGatewayOf('stripe', {}, 'billing', fetcher)).toThrow(
      'The credential "billing" holds no secretKey: `settings.tenants.billing.credential` names a Stripe credential'
    );
    expect(() => billingGatewayOf('paypal', { clientId: 'id' }, 'billing', fetcher)).toThrow('holds no secret');
    expect(() => billingGatewayOf('paddle', { secretKey: 'sk' }, 'billing', fetcher)).toThrow('holds no apiKey');
  });
});

describe('PayPal', () => {
  const credential = { clientId: 'client', secret: 'shh', environment: 'sandbox' };
  const signedIn = { 'POST /v1/oauth2/token': () => ({ body: { access_token: 'token-1' } }) };
  const subscription = (overrides: Record<string, unknown> = {}) => ({
    id: 'I-SUB',
    status: 'ACTIVE',
    custom_id: 'plitzi_space=3;plitzi_environment=production;plitzi_tenant=1;plitzi_plan=pro',
    billing_info: { next_billing_time: '2027-01-01T00:00:00Z' },
    subscriber: { payer_id: 'PAYER' },
    ...overrides
  });

  it('makes the product and the plan at its price the first time, then the subscription, and answers its approval', async () => {
    const { fetcher, asked } = fakeProvider({
      ...signedIn,
      'GET /v1/catalogs/products/plitzi-space-3': () => ({ status: 404 }),
      'POST /v1/catalogs/products': () => ({ status: 201, body: { id: 'plitzi-space-3' } }),
      'GET /v1/billing/plans': () => ({ body: { plans: [] } }),
      'POST /v1/billing/plans': () => ({ status: 201, body: { id: 'P-1' } }),
      'POST /v1/billing/subscriptions': () => ({
        status: 201,
        body: { id: 'I-SUB', links: [{ rel: 'approve', href: 'https://www.sandbox.paypal.com/approve?ba=1' }] }
      })
    });
    const url = await billingGatewayOf('paypal', credential, 'billing', fetcher).checkout(CHECKOUT);

    expect(url).toBe('https://www.sandbox.paypal.com/approve?ba=1');
    expect(asked.every(request => request.url.startsWith('https://api-m.sandbox.paypal.com/'))).toBe(true);
    expect(asked[0].headers.authorization).toBe(`Basic ${btoa('client:shh')}`);
    const plan = JSON.parse(asked.find(request => request.url.endsWith('/v1/billing/plans'))?.body ?? '{}') as {
      name: string;
      billing_cycles: { frequency: unknown; pricing_scheme: unknown }[];
    };
    expect(plan.name).toBe('Pro · 24.00 EUR/month [pro]');
    expect(plan.billing_cycles[0]).toMatchObject({
      frequency: { interval_unit: 'MONTH', interval_count: 1 },
      pricing_scheme: { fixed_price: { value: '24.00', currency_code: 'EUR' } }
    });
    const made = JSON.parse(asked.at(-1)?.body ?? '{}') as Record<string, unknown>;
    expect(made).toMatchObject({
      plan_id: 'P-1',
      custom_id: 'plitzi_space=3;plitzi_environment=production;plitzi_tenant=1;plitzi_plan=pro',
      application_context: { return_url: CHECKOUT.returnTo, cancel_url: CHECKOUT.cancelTo }
    });
  });

  it('finds the plan it made before at the same price, and makes no other', async () => {
    const { fetcher, asked } = fakeProvider({
      ...signedIn,
      'GET /v1/catalogs/products/plitzi-space-3': () => ({ body: { id: 'plitzi-space-3' } }),
      'GET /v1/billing/plans': () => ({
        body: {
          plans: [
            { id: 'P-OLD', name: 'Pro · 20.00 EUR/month [pro]', status: 'ACTIVE' },
            { id: 'P-1', name: 'Pro · 24.00 EUR/month [pro]', status: 'ACTIVE' }
          ]
        }
      }),
      'POST /v1/billing/subscriptions': () => ({
        body: { links: [{ rel: 'approve', href: 'https://paypal/approve' }] }
      })
    });
    await billingGatewayOf('paypal', credential, 'billing', fetcher).checkout(CHECKOUT);

    expect(asked.some(request => request.method === 'POST' && request.url.endsWith('/v1/billing/plans'))).toBe(false);
    expect(JSON.parse(asked.at(-1)?.body ?? '{}')).toMatchObject({ plan_id: 'P-1' });
  });

  it('reads the subscription PayPal’s return names, its owner off custom_id', async () => {
    const { fetcher } = fakeProvider({
      ...signedIn,
      'GET /v1/billing/subscriptions/I-SUB': () => ({ body: subscription() })
    });
    const seen = await billingGatewayOf('paypal', credential, 'billing', fetcher).returned({
      subscription_id: 'I-SUB'
    });

    expect(seen).toEqual({
      id: 'I-SUB',
      status: 'active',
      owner: { space: '3', environment: 'production', tenant: '1', plan: 'pro' },
      customer: 'PAYER',
      renewsAt: Date.parse('2027-01-01T00:00:00Z') / 1000
    });
  });

  it.each([
    ['APPROVAL_PENDING', 'pending'],
    ['APPROVED', 'pending'],
    ['SUSPENDED', 'past_due'],
    ['CANCELLED', 'canceled'],
    ['EXPIRED', 'canceled']
  ])('reads %s as %s', async (status, read) => {
    const { fetcher } = fakeProvider({
      ...signedIn,
      'GET /v1/billing/subscriptions/I-SUB': () => ({ body: subscription({ status }) })
    });

    expect((await billingGatewayOf('paypal', credential, 'billing', fetcher).subscription('I-SUB'))?.status).toBe(read);
  });

  it('cancels at once — PayPal has no other way — and keeps the plan to the next billing time it had', async () => {
    const { fetcher, asked } = fakeProvider({
      ...signedIn,
      'GET /v1/billing/subscriptions/I-SUB': () => ({ body: subscription() }),
      'POST /v1/billing/subscriptions/I-SUB/cancel': () => ({ status: 204 })
    });
    const seen = await billingGatewayOf('paypal', credential, 'billing', fetcher).cancel('I-SUB', 'periodEnd');

    expect(asked.some(request => request.url.endsWith('/I-SUB/cancel'))).toBe(true);
    expect(seen).toMatchObject({ status: 'canceling', endsAt: Date.parse('2027-01-01T00:00:00Z') / 1000 });
    expect(seen?.renewsAt).toBeUndefined();
  });

  it('names the subscription of a subscription’s event and of a payment’s', () => {
    const gateway = billingGatewayOf('paypal', credential, 'billing', fakeProvider({}).fetcher);

    expect(gateway.subscriptionOfEvent({ resource_type: 'subscription', resource: { id: 'I-SUB' } })).toBe('I-SUB');
    expect(gateway.subscriptionOfEvent({ resource_type: 'sale', resource: { billing_agreement_id: 'I-SUB' } })).toBe(
      'I-SUB'
    );
    expect(gateway.subscriptionOfEvent({ event_type: 'PING' })).toBeUndefined();
  });
});

describe('Paddle', () => {
  const credential = { apiKey: 'pdl_sdbx_apikey_1', environment: 'sandbox' };
  const owner = { plitzi_space: '3', plitzi_environment: 'production', plitzi_tenant: '1', plitzi_plan: 'pro' };

  it('makes a transaction for the plan at its price, its owner in custom_data, and answers its checkout', async () => {
    const { fetcher, asked } = fakeProvider({
      'POST /transactions': () => ({
        status: 201,
        body: { data: { id: 'txn_1', checkout: { url: 'https://shop.example/acme/manage?_ptxn=txn_1' } } }
      })
    });
    const url = await billingGatewayOf('paddle', credential, 'billing', fetcher).checkout(CHECKOUT);

    expect(url).toBe('https://shop.example/acme/manage?_ptxn=txn_1');
    expect(asked[0].url).toBe('https://sandbox-api.paddle.com/transactions');
    expect(asked[0].headers['paddle-version']).toBe('1');
    expect(JSON.parse(asked[0].body)).toMatchObject({
      custom_data: owner,
      checkout: { url: CHECKOUT.returnTo },
      items: [
        {
          quantity: 1,
          price: {
            unit_price: { amount: '2400', currency_code: 'EUR' },
            billing_cycle: { interval: 'month', frequency: 1 },
            product: { tax_category: 'standard' }
          }
        }
      ]
    });
  });

  it('reads a paid transaction’s subscription, and a transaction not paid yet as pending', async () => {
    const { fetcher } = fakeProvider({
      'GET /transactions/txn_1': () => ({
        body: { data: { id: 'txn_1', status: 'completed', subscription_id: 'sub_1' } }
      }),
      'GET /transactions/txn_2': () => ({ body: { data: { id: 'txn_2', status: 'ready', subscription_id: null } } }),
      'GET /subscriptions/sub_1': () => ({
        body: {
          data: {
            id: 'sub_1',
            status: 'active',
            custom_data: owner,
            customer_id: 'ctm_1',
            next_billed_at: '2027-01-01T00:00:00Z',
            scheduled_change: null
          }
        }
      })
    });
    const gateway = billingGatewayOf('paddle', credential, 'billing', fetcher);

    expect(await gateway.returned({ _ptxn: 'txn_1' })).toMatchObject({
      id: 'sub_1',
      status: 'active',
      customer: 'ctm_1',
      owner: { tenant: '1', plan: 'pro' }
    });
    expect(await gateway.returned({ _ptxn: 'txn_2' })).toEqual({ id: '', status: 'pending' });
  });

  it('cancels at the next billing period, and reads the scheduled cancel as canceling until then', async () => {
    const { fetcher, asked } = fakeProvider({
      'POST /subscriptions/sub_1/cancel': () => ({
        body: {
          data: {
            id: 'sub_1',
            status: 'active',
            custom_data: owner,
            scheduled_change: { action: 'cancel', effective_at: '2027-01-01T00:00:00Z' }
          }
        }
      })
    });
    const seen = await billingGatewayOf('paddle', credential, 'billing', fetcher).cancel('sub_1', 'periodEnd');

    expect(JSON.parse(asked[0].body)).toEqual({ effective_from: 'next_billing_period' });
    expect(seen).toMatchObject({ status: 'canceling', endsAt: Date.parse('2027-01-01T00:00:00Z') / 1000 });
  });

  it('names the subscription of a subscription’s event and of a transaction’s', () => {
    const gateway = billingGatewayOf('paddle', credential, 'billing', fakeProvider({}).fetcher);

    expect(gateway.subscriptionOfEvent({ event_type: 'subscription.canceled', data: { id: 'sub_1' } })).toBe('sub_1');
    expect(
      gateway.subscriptionOfEvent({ event_type: 'transaction.completed', data: { subscription_id: 'sub_1' } })
    ).toBe('sub_1');
  });
});
