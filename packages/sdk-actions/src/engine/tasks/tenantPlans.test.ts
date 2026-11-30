import { describe, expect, it } from 'vitest';

import { ActionRefusal } from '@plitzi/sdk-shared/functions';

import { tenantPlanTasks } from './tenantPlans';
import { fakeProvider, formFields } from '../billing/tests/fakeProvider';

import type { AskedRequest, RouteAnswer } from '../billing/tests/fakeProvider';
import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { TenantBilling, TenantsContract, TenantStatus, TenantSuspension } from '@plitzi/sdk-shared/tenants';

/**
 * A tenant paying for a plan itself, against a Stripe faked at `fetch`: what is asked of the provider, what the
 * tenant ends up on — and every way a request could try to give a tenant a plan nobody paid for.
 */

const CONTRACT: TenantsContract = {
  brand: { name: { type: 'text', label: 'Name', default: 'Untitled' } },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: {
      label: 'Standard',
      features: ['payments'],
      price: { amount: 12, currency: 'EUR', interval: 'month' },
      seats: { included: 5, price: 4.1, most: 20 }
    },
    pro: { label: 'Pro', features: ['payments', 'team'], price: { amount: 24, currency: 'EUR', interval: 'month' } }
  },
  billing: { provider: 'stripe', credential: 'billing' },
  roles: { owner: ['tenantManage'], staff: [] }
};

const OWNER = { plitzi_space: '3', plitzi_environment: 'production', plitzi_tenant: '1', plitzi_plan: 'standard' };
const IN_A_MONTH = Math.floor(Date.now() / 1000) + 30 * 86400;
const A_DAY_AGO = Math.floor(Date.now() / 1000) - 86400;

const subscription = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'sub_new',
  object: 'subscription',
  status: 'active',
  customer: 'cus_acme',
  cancel_at_period_end: false,
  metadata: OWNER,
  items: { data: [{ current_period_end: IN_A_MONTH }] },
  ...overrides
});

const record = (billing: TenantBilling | null = null, plan: string | null = null): ActionTenantRecord => ({
  id: '1',
  slug: 'acme',
  name: 'Acme',
  status: 'active',
  brand: {},
  plan,
  secrets: [],
  domains: [],
  billing,
  suspension: null
});

const setup = (
  routes: Record<string, (request: AskedRequest) => RouteAnswer>,
  options: { held?: ActionTenantRecord; permissions?: string[]; tenant?: boolean; credential?: boolean } = {}
) => {
  let held = options.held ?? record();
  const written: { plan: string | null; billing: TenantBilling | null }[] = [];
  const store = {
    contract: () => Promise.resolve(CONTRACT),
    get: (tenantId: string) => Promise.resolve(tenantId === '1' ? held : undefined),
    find: (slug: string) => Promise.resolve(slug === 'acme' ? held : undefined),
    setStatus: (slug: string, status: TenantStatus, suspension: TenantSuspension | null) => {
      if (slug !== 'acme') {
        return Promise.resolve(undefined);
      }

      held = { ...held, status, suspension };

      return Promise.resolve(held);
    },
    setSubscription: (_tenantId: string, plan: string | null, billing: TenantBilling | null) => {
      written.push({ plan, billing });
      held = { ...held, plan, billing };

      return Promise.resolve(held);
    }
  } as unknown as ActionTenants; // The plan tasks read the contract and the tenant, and write its subscription: nothing else.
  const { fetcher, asked } = fakeProvider(routes);
  const logs: string[] = [];
  const ctx = {
    trigger: 'call',
    spaceId: 3,
    environment: 'production',
    origin: 'https://shop.example',
    tenants: store,
    ...(options.tenant === false ? {} : { tenant: { id: '1', slug: 'acme' } }),
    user: {
      id: 7,
      username: 'owner',
      email: 'owner@example.com',
      verified: true,
      permissions: options.permissions ?? ['tenantManage'],
      roles: []
    },
    credential: (name: string) =>
      Promise.resolve(options.credential === false || name !== 'billing' ? undefined : { secretKey: 'sk_test_space' }),
    fetch: fetcher,
    log: (line: string) => logs.push(line)
  } as unknown as ActionTaskContext; // What the plan tasks read of a run's context; the rest is not built here.

  return { ctx, asked, written, logs, held: () => held };
};

const task = (action: string) => {
  const found = tenantPlanTasks.find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No tenant.${action}`);
  }

  return found;
};

/** A task run as a step runs it: each param it is not given at its default. */
const run = (action: string, params: Record<string, unknown>, ctx: ActionTaskContext) => {
  const found = task(action);
  const defaults = Object.fromEntries(
    Object.entries(found.params).map(([key, param]) => [key, 'defaultValue' in param ? param.defaultValue : undefined])
  );

  return found.run({ ...defaults, ...params }, ctx);
};

describe('tenant.planCheckout', () => {
  it('makes a Stripe subscription checkout for the plan, its owner written on it, and answers where to pay', async () => {
    const { ctx, asked } = setup({
      'POST /v1/checkout/sessions': () => ({ body: { id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' } })
    });
    const answer = await run(
      'planCheckout',
      { plan: 'standard', returnTo: 'https://shop.example/acme/manage?from=x#top' },
      ctx
    );

    expect(answer).toEqual({ url: 'https://checkout.stripe.com/c/cs_1', provider: 'stripe' });
    const fields = formFields(asked[0].body);
    expect(asked[0].headers.authorization).toBe('Bearer sk_test_space');
    expect(fields).toMatchObject({
      mode: 'subscription',
      success_url: 'https://shop.example/acme/manage?plan_session={CHECKOUT_SESSION_ID}',
      cancel_url: 'https://shop.example/acme/manage?plan_left=1',
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][unit_amount]': '1200',
      'line_items[0][price_data][recurring][interval]': 'month',
      'subscription_data[metadata][plitzi_tenant]': '1',
      'subscription_data[metadata][plitzi_plan]': 'standard',
      'subscription_data[metadata][plitzi_space]': '3',
      'subscription_data[metadata][plitzi_environment]': 'production'
    });
  });

  it('refuses whoever does not manage the tenant, a plan with no price, another site and a space with no account', async () => {
    const routes = { 'POST /v1/checkout/sessions': () => ({ body: { url: 'https://checkout.stripe.com/c/x' } }) };
    const back = 'https://shop.example/acme/manage';

    await expect(
      run('planCheckout', { plan: 'standard', returnTo: back }, setup(routes, { permissions: [] }).ctx)
    ).rejects.toThrow('Missing permissions: tenantManage');
    await expect(run('planCheckout', { plan: 'free', returnTo: back }, setup(routes).ctx)).rejects.toThrow(
      'has no price'
    );
    await expect(run('planCheckout', { plan: 'gold', returnTo: back }, setup(routes).ctx)).rejects.toThrow(
      'not a plan of the space'
    );
    await expect(
      run('planCheckout', { plan: 'pro', returnTo: 'https://evil.example/' }, setup(routes).ctx)
    ).rejects.toThrow('not this site');
    await expect(
      run('planCheckout', { plan: 'pro', returnTo: back }, setup(routes, { credential: false }).ctx)
    ).rejects.toThrow('no credential "billing"');
    await expect(
      run('planCheckout', { plan: 'pro', returnTo: back }, setup(routes, { tenant: false }).ctx)
    ).rejects.toThrow('acts on the tenant whose page asked');
  });

  it('tells the tenant Stripe could not take it, and keeps Stripe’s own words in the log', async () => {
    const { ctx, logs } = setup({
      'POST /v1/checkout/sessions': () => ({ status: 401, body: { error: { message: 'Invalid API Key provided' } } })
    });
    const refused = run('planCheckout', { plan: 'pro', returnTo: 'https://shop.example/x' }, ctx);

    await expect(refused).rejects.toBeInstanceOf(ActionRefusal);
    await expect(refused).rejects.toThrow('Stripe could not take it just now, so nothing changed');
    expect(logs).toContain('Stripe refused the checkout: Invalid API Key provided');
  });

  it('tells the tenant why, where it is its to know: a plan with no price, one it already pays for', async () => {
    const routes = {};
    const back = 'https://shop.example/acme/manage';
    await expect(run('planCheckout', { plan: 'free', returnTo: back }, setup(routes).ctx)).rejects.toBeInstanceOf(
      ActionRefusal
    );

    const paying: TenantBilling = { provider: 'stripe', plan: 'pro', subscription: 'sub_new', status: 'active' };
    const held = setup(routes, { held: record(paying, 'pro') });
    await expect(run('planCheckout', { plan: 'pro', returnTo: back }, held.ctx)).rejects.toThrow(
      'already pays for the Pro plan'
    );
  });
});

describe('tenant.planConfirm', () => {
  const paid = (sub: Record<string, unknown> = subscription()) => ({
    'GET /v1/checkout/sessions/cs_1': () => ({ body: { id: 'cs_1', status: 'complete', subscription: sub.id } }),
    [`GET /v1/subscriptions/${String(sub.id)}`]: () => ({ body: sub })
  });

  it('puts the tenant on the plan once Stripe says it is paid, and keeps the subscription with it', async () => {
    const { ctx, written } = setup(paid());
    const answer = (await run('planConfirm', { query: '{"plan_session": "cs_1"}' }, ctx)) as {
      tenant: { plan?: string; billing?: Record<string, unknown> };
      changed: boolean;
    };

    expect(written).toEqual([
      {
        plan: 'standard',
        billing: {
          provider: 'stripe',
          plan: 'standard',
          subscription: 'sub_new',
          customer: 'cus_acme',
          status: 'active',
          renewsAt: IN_A_MONTH
        }
      }
    ]);
    expect(answer.changed).toBe(true);
    expect(answer.tenant.plan).toBe('standard');
    // Its people read where it stands, never the provider's ids.
    expect(answer.tenant.billing).toEqual({
      provider: 'stripe',
      plan: 'standard',
      status: 'active',
      renewsAt: IN_A_MONTH
    });
  });

  it.each([
    ['another tenant', { ...OWNER, plitzi_tenant: '2' }],
    ['another space', { ...OWNER, plitzi_space: '4' }],
    ['another environment', { ...OWNER, plitzi_environment: 'staging' }],
    ['a plan the space does not sell', { ...OWNER, plitzi_plan: 'gold' }],
    ['nobody', {}]
  ])('refuses a paid subscription of %s, and changes nothing', async (_who, metadata) => {
    const { ctx, written } = setup(paid(subscription({ metadata })));

    await expect(run('planConfirm', { query: { plan_session: 'cs_1' } }, ctx)).rejects.toThrow('not this tenant');
    expect(written).toEqual([]);
  });

  it('changes nothing while the checkout is not paid, and refuses a payment Stripe does not know', async () => {
    const pending = setup({
      'GET /v1/checkout/sessions/cs_1': () => ({ body: { id: 'cs_1', status: 'open', subscription: null } })
    });
    const answer = (await run('planConfirm', { query: { plan_session: 'cs_1' } }, pending.ctx)) as { changed: boolean };
    expect(answer.changed).toBe(false);
    expect(pending.written).toEqual([]);

    await expect(run('planConfirm', { query: { plan_session: 'cs_forged' } }, setup({}).ctx)).rejects.toThrow(
      'names no payment stripe knows of'
    );
    await expect(run('planConfirm', { query: {} }, setup({}).ctx)).rejects.toThrow('names no payment');
  });

  it('stops charging for the plan a tenant leaves when it subscribes to another', async () => {
    const before: TenantBilling = {
      provider: 'stripe',
      plan: 'standard',
      subscription: 'sub_old',
      customer: 'cus_acme',
      status: 'active'
    };
    const deleted: string[] = [];
    const { ctx, written } = setup(
      {
        ...paid(subscription({ metadata: { ...OWNER, plitzi_plan: 'pro' } })),
        'DELETE /v1/subscriptions/sub_old': request => {
          deleted.push(request.body);

          return { body: subscription({ id: 'sub_old', status: 'canceled' }) };
        }
      },
      { held: record(before, 'standard') }
    );
    const answer = (await run('planConfirm', { query: { plan_session: 'cs_1' } }, ctx)) as { message: string };

    expect(deleted).toEqual(['prorate=true']);
    expect(written[0]).toMatchObject({ plan: 'pro', billing: { subscription: 'sub_new', plan: 'pro' } });
    expect(answer.message).toContain('Its standard subscription was stopped');
  });
});

describe('tenant.planCancel', () => {
  it('cancels at the end of what was paid: the plan holds until then', async () => {
    const before: TenantBilling = { provider: 'stripe', plan: 'standard', subscription: 'sub_new', status: 'active' };
    const { ctx, asked, written } = setup(
      {
        'POST /v1/subscriptions/sub_new': () => ({
          body: subscription({ cancel_at_period_end: true })
        })
      },
      { held: record(before, 'standard') }
    );
    const answer = (await run('planCancel', {}, ctx)) as { tenant: { plan?: string } };

    expect(formFields(asked[0].body)).toEqual({ cancel_at_period_end: 'true' });
    expect(written[0]).toMatchObject({ plan: 'standard', billing: { status: 'canceling', endsAt: IN_A_MONTH } });
    expect(answer.tenant.plan).toBe('standard');
  });

  it('refuses a tenant that pays for nothing', async () => {
    await expect(run('planCancel', {}, setup({}).ctx)).rejects.toThrow('pays for no plan');
  });
});

describe('tenant.planSync', () => {
  const event = (id: string, status = 'active') => ({
    type: 'customer.subscription.updated',
    data: { object: { id, object: 'subscription', status } }
  });

  it('keeps what Stripe says of the subscription a notification names — never what the notification says', async () => {
    const canceling: TenantBilling = {
      provider: 'stripe',
      plan: 'standard',
      subscription: 'sub_new',
      status: 'canceling',
      endsAt: A_DAY_AGO
    };
    const { ctx, written } = setup(
      { 'GET /v1/subscriptions/sub_new': () => ({ body: subscription({ status: 'canceled' }) }) },
      { held: record(canceling, 'standard'), tenant: false, permissions: [] }
    );
    // The notification claims it is active; Stripe says it ended.
    const answer = (await run('planSync', { event: event('sub_new', 'active') }, ctx)) as {
      changed: boolean;
      status: string;
    };

    expect(written).toEqual([{ plan: null, billing: null }]);
    expect(answer).toMatchObject({ changed: true, status: 'none' });
  });

  it('keeps a canceled plan until what was paid runs out, and ignores the end of a subscription the tenant left', async () => {
    const canceling: TenantBilling = {
      provider: 'stripe',
      plan: 'standard',
      subscription: 'sub_new',
      status: 'canceling',
      endsAt: IN_A_MONTH
    };
    const ended = setup(
      { 'GET /v1/subscriptions/sub_new': () => ({ body: subscription({ status: 'canceled' }) }) },
      { held: record(canceling, 'standard'), tenant: false }
    );
    await run('planSync', { event: event('sub_new') }, ended.ctx);
    expect(ended.written).toEqual([]);

    const current: TenantBilling = { provider: 'stripe', plan: 'pro', subscription: 'sub_new', status: 'active' };
    const old = setup(
      { 'GET /v1/subscriptions/sub_old': () => ({ body: subscription({ id: 'sub_old', status: 'canceled' }) }) },
      { held: record(current, 'pro'), tenant: false }
    );
    await run('planSync', { event: event('sub_old') }, old.ctx);
    expect(old.written).toEqual([]);
  });

  it('changes nothing for a subscription of another space, or a notification about none', async () => {
    const foreign = setup(
      {
        'GET /v1/subscriptions/sub_x': () => ({
          body: subscription({ id: 'sub_x', metadata: { ...OWNER, plitzi_space: '9' } })
        })
      },
      { tenant: false }
    );
    const answer = (await run('planSync', { event: event('sub_x') }, foreign.ctx)) as { message: string };
    expect(answer.message).toContain('not one of this site');
    expect(foreign.written).toEqual([]);

    const nothing = (await run('planSync', { event: { type: 'ping' } }, setup({}, { tenant: false }).ctx)) as {
      message: string;
    };
    expect(nothing.message).toContain('about no subscription');
  });

  it('on a tenant’s own page, reads its own subscription again', async () => {
    const before: TenantBilling = { provider: 'stripe', plan: 'standard', subscription: 'sub_new', status: 'active' };
    const { ctx, written } = setup(
      { 'GET /v1/subscriptions/sub_new': () => ({ body: subscription({ status: 'past_due' }) }) },
      { held: record(before, 'standard') }
    );
    const answer = (await run('planSync', { event: '' }, ctx)) as { status: string };

    expect(answer.status).toBe('past_due');
    expect(written[0]).toMatchObject({ plan: 'standard', billing: { status: 'past_due' } });
  });
});

describe('seats', () => {
  const back = 'https://shop.example/acme/manage';
  const checkout = {
    'POST /v1/checkout/sessions': () => ({ body: { id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' } })
  };

  it('charges the plan and each seat bought on top, and writes the seats on the subscription with its owner', async () => {
    const { ctx, asked } = setup(checkout);
    await run('planCheckout', { plan: 'standard', seats: '3', returnTo: back }, ctx);

    const fields = formFields(asked[0].body);
    // 12 + 3 × 4.10, in cents: never 24.299999.
    expect(fields['line_items[0][price_data][unit_amount]']).toBe('2430');
    expect(fields['line_items[0][price_data][product_data][name]']).toBe('Acme — Standard + 3 seats');
    expect(fields['subscription_data[metadata][plitzi_seats]']).toBe('3');
  });

  it('refuses seats a plan does not sell, past its most, or not a number — asking nothing of the provider', async () => {
    const { ctx, asked } = setup(checkout);
    await expect(run('planCheckout', { plan: 'pro', seats: '1', returnTo: back }, ctx)).rejects.toThrow(
      'The Pro plan sells no seats'
    );
    await expect(run('planCheckout', { plan: 'standard', seats: '16', returnTo: back }, ctx)).rejects.toThrow(
      'holds 20 people at most — 5 included and 15 more to buy'
    );
    await expect(run('planCheckout', { plan: 'standard', seats: 'two', returnTo: back }, ctx)).rejects.toThrow(
      '"two" is not a number of seats'
    );
    expect(asked).toEqual([]);
  });

  it('lets a tenant that pays for a plan buy more seats of it, and refuses the same again', async () => {
    const paying: TenantBilling = {
      provider: 'stripe',
      plan: 'standard',
      subscription: 'sub_old',
      status: 'active',
      seats: 2
    };
    const { ctx } = setup(checkout, { held: record(paying, 'standard') });
    await expect(run('planCheckout', { plan: 'standard', seats: '2', returnTo: back }, ctx)).rejects.toThrow(
      'already pays for the Standard plan with 2 seats more'
    );
    await expect(run('planCheckout', { plan: 'standard', seats: '4', returnTo: back }, ctx)).resolves.toMatchObject({
      provider: 'stripe'
    });
  });

  it('keeps the seats the provider says were bought, and the tenant holds them', async () => {
    const sub = subscription({ metadata: { ...OWNER, plitzi_seats: '3' } });
    const { ctx, written } = setup({
      'GET /v1/checkout/sessions/cs_1': () => ({ body: { id: 'cs_1', status: 'complete', subscription: sub.id } }),
      [`GET /v1/subscriptions/${String(sub.id)}`]: () => ({ body: sub })
    });
    const answer = (await run('planConfirm', { query: '{"plan_session": "cs_1"}' }, ctx)) as {
      tenant: { seats?: number; billing?: { seats?: number } };
    };

    expect(written[0].billing?.seats).toBe(3);
    expect(answer.tenant.seats).toBe(8);
    expect(answer.tenant.billing?.seats).toBe(3);
  });
});

describe('tenant.renew', () => {
  const space = (permissions = ['tenantManage']) => setup({}, { tenant: false, permissions });
  const inDays = (days: number) => new Date(Date.now() + days * 86400 * 1000).toISOString().slice(0, 10);

  it('keeps a plan paid by hand, until the end of the day it names, with the seats bought', async () => {
    const { ctx, written } = space();
    const until = inDays(30);
    const answer = (await run('renew', { slug: 'acme', plan: 'standard', seats: '2', until }, ctx)) as {
      tenant: { plan?: string; seats?: number; billing?: Record<string, unknown> };
      message: string;
    };

    const end = Date.parse(`${until}T00:00:00Z`) / 1000 + 86400;
    expect(written).toEqual([
      {
        plan: 'standard',
        billing: {
          provider: 'manual',
          plan: 'standard',
          subscription: 'manual:1',
          status: 'active',
          renewsAt: end,
          seats: 2
        }
      }
    ]);
    expect(answer.tenant).toMatchObject({ plan: 'standard', seats: 7 });
    expect(answer.message).toBe(`Acme is on Standard + 2 seats, paid until ${until}.`);
  });

  it('says a suspended tenant stays suspended until it is served again', async () => {
    const { ctx } = setup({}, { tenant: false, held: { ...record(), status: 'suspended' } });
    const answer = (await run('renew', { slug: 'acme', plan: 'pro', until: inDays(10) }, ctx)) as { message: string };

    expect(answer.message).toContain('It stays suspended — it was stopped by the site’s people, not for paying');
  });

  it('refuses a tenant’s own page, whoever does not manage the site, and what is not a renewal', async () => {
    const until = inDays(30);
    await expect(run('renew', { slug: 'acme', plan: 'pro', until }, setup({}).ctx)).rejects.toThrow(
      "tenant.renew is the space's people's"
    );
    await expect(run('renew', { slug: 'acme', plan: 'pro', until }, space([]).ctx)).rejects.toThrow(
      'Missing permissions: tenantManage'
    );
    const { ctx, written } = space();
    await expect(run('renew', { slug: 'acme', plan: 'free', until }, ctx)).rejects.toThrow(
      '"free" is not a plan a tenant pays for: the site sells standard, pro'
    );
    await expect(run('renew', { slug: 'nobody', plan: 'pro', until }, ctx)).rejects.toThrow(
      'The site has no tenant "nobody"'
    );
    await expect(run('renew', { slug: 'acme', plan: 'pro', until: inDays(-1) }, ctx)).rejects.toThrow('is past');
    await expect(run('renew', { slug: 'acme', plan: 'pro', until: '2026-02-30' }, ctx)).rejects.toThrow('is not a day');
    await expect(run('renew', { slug: 'acme', plan: 'pro', until: inDays(4000) }, ctx)).rejects.toThrow(
      'more than 5 years ahead'
    );
    await expect(run('renew', { slug: 'acme', plan: 'pro', seats: '1', until }, ctx)).rejects.toThrow(
      'The Pro plan sells no seats'
    );
    expect(written).toEqual([]);
  });

  it('leaves a tenant that pays through the provider to it', async () => {
    const paying: TenantBilling = { provider: 'stripe', plan: 'pro', subscription: 'sub_1', status: 'past_due' };
    const { ctx, written } = setup({}, { tenant: false, held: record(paying, 'pro') });
    await expect(run('renew', { slug: 'acme', plan: 'pro', until: inDays(30) }, ctx)).rejects.toThrow(
      'Acme pays through Stripe: it is renewed there'
    );
    expect(written).toEqual([]);
  });
});

describe('a plan paid by hand', () => {
  const manual = (renewsAt: number): TenantBilling => ({
    provider: 'manual',
    plan: 'pro',
    subscription: 'manual:1',
    status: 'active',
    renewsAt
  });

  it('is overdue past its day, read without asking any provider', async () => {
    const { ctx, asked } = setup({}, { held: record(manual(A_DAY_AGO), 'pro') });
    const answer = (await run('planSync', {}, ctx)) as { status: string; tenant: { billing?: { status: string } } };

    expect(answer.status).toBe('past_due');
    expect(answer.tenant.billing?.status).toBe('past_due');
    expect(asked).toEqual([]);

    const current = setup({}, { held: record(manual(IN_A_MONTH), 'pro') });
    expect(await run('planSync', {}, current.ctx)).toMatchObject({ status: 'active' });
  });

  it('is not canceled by the tenant: the site’s people stop renewing it', async () => {
    const { ctx, asked } = setup({}, { held: record(manual(IN_A_MONTH), 'pro') });
    await expect(run('planCancel', {}, ctx)).rejects.toThrow('It is paid by hand to the site');
    expect(asked).toEqual([]);
  });

  it('gives way to a subscription the tenant pays online, with nothing to stop at the provider', async () => {
    const sub = subscription();
    const { ctx, asked, written } = setup(
      {
        'GET /v1/checkout/sessions/cs_1': () => ({ body: { id: 'cs_1', status: 'complete', subscription: sub.id } }),
        [`GET /v1/subscriptions/${String(sub.id)}`]: () => ({ body: sub })
      },
      { held: record(manual(IN_A_MONTH), 'pro') }
    );
    const answer = (await run('planConfirm', { query: '{"plan_session": "cs_1"}' }, ctx)) as { message: string };

    expect(written[0].billing).toMatchObject({ provider: 'stripe', plan: 'standard' });
    expect(answer.message).toContain('What it paid by hand for the pro plan ends here.');
    expect(asked.map(request => request.method)).toEqual(['GET', 'GET']);
    expect(asked.some(request => request.url.includes('manual'))).toBe(false);
  });
});

describe('a payment that failed', () => {
  it('is overdue since the provider first said so — kept while it stays so, not restarted by every read', async () => {
    const sub = subscription({ status: 'past_due' });
    const routes = { [`GET /v1/subscriptions/${String(sub.id)}`]: () => ({ body: sub }) };
    const paying: TenantBilling = { provider: 'stripe', plan: 'standard', subscription: 'sub_new', status: 'active' };
    const first = setup(routes, { held: record(paying, 'standard') });
    await run('planSync', {}, first.ctx);
    const since = first.held().billing?.pastDueSince;

    expect(since).toBeTypeOf('number');

    const later = setup(routes, {
      held: record({ ...paying, status: 'past_due', pastDueSince: A_DAY_AGO }, 'standard')
    });
    const answer = (await run('planSync', {}, later.ctx)) as { tenant: { billing?: { overdueSince?: number } } };

    expect(later.held().billing?.pastDueSince).toBe(A_DAY_AGO);
    expect(answer.tenant.billing?.overdueSince).toBe(A_DAY_AGO);

    // Paid again: nothing overdue is kept.
    const paid = setup(
      { [`GET /v1/subscriptions/${String(sub.id)}`]: () => ({ body: subscription() }) },
      { held: record({ ...paying, status: 'past_due', pastDueSince: A_DAY_AGO }, 'standard') }
    );
    await run('planSync', {}, paid.ctx);
    expect(paid.held().billing?.pastDueSince).toBeUndefined();
  });
});

describe('a tenant suspended for not paying', () => {
  const unpaid = (reason: TenantSuspension['reason']): ActionTenantRecord => ({
    ...record({ provider: 'stripe', plan: 'standard', subscription: 'sub_new', status: 'past_due' }, 'standard'),
    status: 'suspended',
    suspension: { reason, at: A_DAY_AGO }
  });
  const paidAgain = { [`GET /v1/subscriptions/sub_new`]: () => ({ body: subscription() }) };

  it('is served again by the payment itself, and is told so', async () => {
    const { ctx, held } = setup(paidAgain, { held: unpaid('unpaid') });
    const answer = (await run('planSync', {}, ctx)) as { message: string };

    expect(held()).toMatchObject({ status: 'active', suspension: null });
    expect(answer.message).toContain('It was suspended for not paying: it is served again.');
  });

  it('stays suspended when the site’s people stopped it, or its reports hid it — paying is not why', async () => {
    for (const reason of ['manual', 'reports'] as const) {
      const { ctx, held } = setup(paidAgain, { held: unpaid(reason) });
      await run('planSync', {}, ctx);

      expect(held()).toMatchObject({ status: 'suspended', suspension: { reason } });
    }
  });

  it('stays suspended while the provider still says it is unpaid', async () => {
    const { ctx, held } = setup(
      { [`GET /v1/subscriptions/sub_new`]: () => ({ body: subscription({ status: 'past_due' }) }) },
      { held: unpaid('unpaid') }
    );
    await run('planSync', {}, ctx);

    expect(held().status).toBe('suspended');
  });

  it('is served again when it is renewed by hand', async () => {
    const until = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const manualUnpaid: ActionTenantRecord = {
      ...record(
        { provider: 'manual', plan: 'pro', subscription: 'manual:1', status: 'active', renewsAt: A_DAY_AGO },
        'pro'
      ),
      status: 'suspended',
      suspension: { reason: 'unpaid', at: A_DAY_AGO }
    };
    const { ctx, held } = setup({}, { tenant: false, held: manualUnpaid });
    const answer = (await run('renew', { slug: 'acme', plan: 'pro', until }, ctx)) as { message: string };

    expect(held()).toMatchObject({ status: 'active', suspension: null });
    expect(answer.message).toBe(
      `Acme is on Pro, paid until ${until}. It was suspended for not paying: it is served again.`
    );
  });
});
