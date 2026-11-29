import { describe, expect, it } from 'vitest';

import { ActionRefusal } from '@plitzi/sdk-shared/functions';

import { tenantPlanTasks } from './tenantPlans';
import { fakeProvider, formFields } from '../billing/tests/fakeProvider';

import type { AskedRequest, RouteAnswer } from '../billing/tests/fakeProvider';
import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { TenantBilling, TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * A business paying for a plan itself, against a Stripe faked at `fetch`: what is asked of the provider, what the
 * business ends up on — and every way a request could try to give a business a plan nobody paid for.
 */

const CONTRACT: TenantsContract = {
  brand: { name: { type: 'text', label: 'Business name', default: 'Your business' } },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: { label: 'Standard', features: ['payments'], price: { amount: 12, currency: 'EUR', interval: 'month' } },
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
  billing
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

const run = (action: string, params: Record<string, unknown>, ctx: ActionTaskContext) => task(action).run(params, ctx);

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

  it('refuses whoever does not manage the business, a plan with no price, another site and a space with no account', async () => {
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

  it('tells the business Stripe could not take it, and keeps Stripe’s own words in the log', async () => {
    const { ctx, logs } = setup({
      'POST /v1/checkout/sessions': () => ({ status: 401, body: { error: { message: 'Invalid API Key provided' } } })
    });
    const refused = run('planCheckout', { plan: 'pro', returnTo: 'https://shop.example/x' }, ctx);

    await expect(refused).rejects.toBeInstanceOf(ActionRefusal);
    await expect(refused).rejects.toThrow('Stripe could not take it just now, so nothing changed');
    expect(logs).toContain('Stripe refused the checkout: Invalid API Key provided');
  });

  it('tells the business why, where it is its to know: a plan with no price, one it already pays for', async () => {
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

  it('puts the business on the plan once Stripe says it is paid, and keeps the subscription with it', async () => {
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
    ['another business', { ...OWNER, plitzi_tenant: '2' }],
    ['another space', { ...OWNER, plitzi_space: '4' }],
    ['another environment', { ...OWNER, plitzi_environment: 'staging' }],
    ['a plan the space does not sell', { ...OWNER, plitzi_plan: 'gold' }],
    ['nobody', {}]
  ])('refuses a paid subscription of %s, and changes nothing', async (_who, metadata) => {
    const { ctx, written } = setup(paid(subscription({ metadata })));

    await expect(run('planConfirm', { query: { plan_session: 'cs_1' } }, ctx)).rejects.toThrow('not this business');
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

  it('stops charging for the plan a business leaves when it subscribes to another', async () => {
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

  it('refuses a business that pays for nothing', async () => {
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

  it('keeps a canceled plan until what was paid runs out, and ignores the end of a subscription the business left', async () => {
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

  it('on a business’s own page, reads its own subscription again', async () => {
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
