import { describe, expect, it } from 'vitest';

import { A_DAY_AGO, CONTRACT, IN_A_MONTH, record, run, setup, subscription } from './tests/planFakes';

import type { ActionTenantRecord } from '../types';
import type { TenantBilling, TenantsContract, TenantSuspension } from '@plitzi/sdk-shared/tenants';

/**
 * A plan paid by hand (`tenant.renew`), a payment that did not go through, a tenant suspended for it and served again by
 * paying — and what a space hears of each (`settings.tenants.hooks`).
 */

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

describe('what a space hears of a tenant’s payments', () => {
  const HOOKED: TenantsContract = { ...CONTRACT, hooks: { paymentFailed: 'notice', served: 'notice' } };
  const paying: TenantBilling = { provider: 'stripe', plan: 'standard', subscription: 'sub_new', status: 'active' };

  it('hears a payment failed once, as the provider first says so', async () => {
    const failing = { [`GET /v1/subscriptions/sub_new`]: () => ({ body: subscription({ status: 'past_due' }) }) };
    const first = setup(failing, { held: record(paying, 'standard'), contract: HOOKED });
    await run('planSync', {}, first.ctx);
    expect(first.hooks).toMatchObject([{ event: 'paymentFailed', plan: 'standard', provider: 'stripe' }]);

    const again = setup(failing, {
      held: record({ ...paying, status: 'past_due', pastDueSince: A_DAY_AGO }, 'standard'),
      contract: HOOKED
    });
    await run('planSync', {}, again.ctx);
    expect(again.hooks).toEqual([]);
  });

  it('hears a tenant served again by its payment', async () => {
    const { ctx, hooks } = setup(
      { [`GET /v1/subscriptions/sub_new`]: () => ({ body: subscription() }) },
      {
        held: {
          ...record({ ...paying, status: 'past_due' }, 'standard'),
          status: 'suspended',
          suspension: { reason: 'unpaid', at: A_DAY_AGO }
        },
        contract: HOOKED
      }
    );
    await run('planSync', {}, ctx);

    expect(hooks).toMatchObject([{ event: 'served', after: 'unpaid' }]);
  });
});
