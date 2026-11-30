import { describe, expect, it } from 'vitest';

import { context, fakeStore, ON_ACME, record, SOLD, task, user } from './tests/tenantFakes';

import type { ActionTenantRecord, ActionTenants } from '../types';
import type { TenantSuspension } from '@plitzi/sdk-shared/tenants';

/**
 * Where a tenant stands, and why: taken, turned down, stopped by the space's people with a note, suspended for not
 * paying past the grace — and a plan paid by hand, which ends with another plan and reads overdue past its day.
 */

describe('tenant.setStatus', () => {
  it('takes, turns down or stops a tenant by its slug, for a role across the space that manages tenants', async () => {
    const { ctx, calls, logs } = context({ user: user(['tenantManage']) });
    const answer = await task('setStatus').run({ slug: ' acme ', status: 'active' }, ctx);

    expect(calls.statuses).toEqual([{ slug: 'acme', status: 'active' }]);
    expect(answer).toMatchObject({ tenant: { slug: 'acme', status: 'active' } });
    expect(logs).toEqual(['The tenant "acme" is active now']);
  });

  it('keeps why a tenant was stopped — the people’s own, with their note — and drops it once it is served again', async () => {
    const { ctx, calls } = context({ user: user(['tenantManage']) });
    const stopped = (await task('setStatus').run(
      { slug: 'acme', status: 'suspended', note: '  Sells counterfeits  ' },
      ctx
    )) as { tenant: { suspension?: { reason: string; note?: string; at: number } } };

    expect(calls.statuses).toMatchObject([
      { slug: 'acme', status: 'suspended', suspension: { reason: 'manual', note: 'Sells counterfeits' } }
    ]);
    expect(stopped.tenant.suspension).toMatchObject({ reason: 'manual', note: 'Sells counterfeits' });

    await task('setStatus').run({ slug: 'acme', status: 'active' }, ctx);
    expect(calls.statuses.at(-1)).toEqual({ slug: 'acme', status: 'active' });
  });

  it('refuses a tenant’s own page — its people cannot take themselves — and whoever does not manage tenants', async () => {
    await expect(
      task('setStatus').run(
        { slug: 'acme', status: 'active' },
        context({ user: user(['tenantManage']), ...ON_ACME }).ctx
      )
    ).rejects.toThrow("a tenant's page cannot take a tenant");
    await expect(
      task('setStatus').run({ slug: 'acme', status: 'active' }, context({ user: user() }).ctx)
    ).rejects.toThrow('Missing permissions: tenantManage');
  });

  it('refuses a status that is none, sending one back to waiting, and a tenant the space does not have', async () => {
    const { ctx } = context({ user: user(['tenantManage']) });

    await expect(task('setStatus').run({ slug: 'acme', status: 'gone' }, ctx)).rejects.toThrow(
      '"gone" is not a tenant\'s status: pending, active, suspended, rejected'
    );
    await expect(task('setStatus').run({ slug: 'acme', status: 'pending' }, ctx)).rejects.toThrow(
      'A tenant waits only once'
    );
    await expect(task('setStatus').run({ slug: 'nobody', status: 'active' }, ctx)).rejects.toThrow(
      'The space has no tenant "nobody"'
    );
  });
});

describe('a plan paid by hand', () => {
  const manual = { provider: 'manual' as const, plan: 'standard', subscription: 'manual:1', status: 'active' as const };

  it('ends with the plan the space’s people give the tenant instead — never left saying it was paid', async () => {
    const { store, calls } = fakeStore(SOLD, {
      held: record({ plan: 'standard', billing: { ...manual, renewsAt: Math.floor(Date.now() / 1000) + 86400 } })
    });
    const answer = await task('setPlan').run(
      { slug: 'acme', plan: '' },
      context({ user: user(['tenantManage']), tenants: store }).ctx
    );

    expect(answer).toMatchObject({ tenant: { plan: 'free' } });
    expect((answer as { tenant: { billing?: unknown } }).tenant.billing).toBeUndefined();
    // Ended through the subscription, plan and payment at once: not a plan changed beside a payment still kept.
    expect(calls.plans).toEqual([]);
  });

  it('reads overdue to whoever manages the tenant once its day is past', async () => {
    const { store } = fakeStore(SOLD, {
      held: record({ plan: 'standard', billing: { ...manual, renewsAt: Math.floor(Date.now() / 1000) - 60 } })
    });
    const read = await task('get').run({}, context({ ...ON_ACME, user: user(['tenantManage']), tenants: store }).ctx);

    expect(read).toMatchObject({ tenant: { billing: { provider: 'manual', status: 'past_due' } } });
  });
});

describe('tenant.suspendOverdue', () => {
  const now = () => Math.floor(Date.now() / 1000);
  const days = (count: number) => count * 86400;
  /** A store of many tenants, read a page at a time as the platform's is: what is suspended leaves the active ones. */
  const estate = (records: ActionTenantRecord[]) => {
    const statuses = new Map(records.map(each => [each.slug, each.status]));
    const suspended: string[] = [];
    const reasons: string[] = [];
    const store = {
      contract: () => Promise.resolve(SOLD),
      list: ({ after, limit, status }: { after?: string; limit: number; status?: string }) => {
        const matching = records
          .filter(each => (status === undefined || statuses.get(each.slug) === status) && (!after || each.slug > after))
          .sort((a, b) => a.slug.localeCompare(b.slug));
        const page = matching.slice(0, limit);

        return Promise.resolve({
          tenants: page,
          ...(matching.length > limit ? { next: page.at(-1)?.slug } : {})
        });
      },
      setStatus: (slug: string, status: 'suspended', suspension: TenantSuspension | null) => {
        statuses.set(slug, status);
        suspended.push(slug);
        reasons.push(suspension?.reason ?? 'none');

        return Promise.resolve(records.find(each => each.slug === slug));
      }
    } as unknown as ActionTenants; // What the sweep reads and writes of a store: its active tenants, and their status.

    return { store, suspended, reasons };
  };
  const tenantAt = (slug: string, billing: ActionTenantRecord['billing']) =>
    record({ id: slug, slug, plan: 'standard', billing });

  it('suspends whoever is unpaid past the grace — by hand or at the provider — and nobody else', async () => {
    const records = [
      tenantAt('by-hand-late', {
        provider: 'manual',
        plan: 'standard',
        subscription: 'manual:a',
        status: 'active',
        renewsAt: now() - days(4)
      }),
      tenantAt('by-hand-grace', {
        provider: 'manual',
        plan: 'standard',
        subscription: 'manual:b',
        status: 'active',
        renewsAt: now() - days(2)
      }),
      tenantAt('stripe-late', {
        provider: 'stripe',
        plan: 'standard',
        subscription: 'sub_c',
        status: 'past_due',
        pastDueSince: now() - days(5)
      }),
      tenantAt('stripe-paid', {
        provider: 'stripe',
        plan: 'standard',
        subscription: 'sub_d',
        status: 'active',
        renewsAt: now() - days(9)
      }),
      tenantAt('free', null)
    ];
    const { store, suspended, reasons } = estate(records);
    const answer = await task('suspendOverdue').run(
      { graceDays: '3' },
      context({ trigger: 'schedule', tenants: store }).ctx
    );

    expect(suspended).toEqual(['by-hand-late', 'stripe-late']);
    // Stopped for not paying: what a payment later serves again by itself.
    expect(reasons).toEqual(['unpaid', 'unpaid']);
    expect(answer).toEqual({
      suspended: ['by-hand-late', 'stripe-late'],
      message: 'Suspended 2 unpaid past 3 days: by-hand-late, stripe-late.'
    });
  });

  it('reads every page of tenants', async () => {
    const late = {
      provider: 'manual' as const,
      plan: 'standard',
      subscription: 'manual:x',
      status: 'active' as const,
      renewsAt: now() - days(10)
    };
    const records = Array.from({ length: 130 }, (_, index) => tenantAt(`t${String(index).padStart(3, '0')}`, late));
    const { store, suspended } = estate(records);
    await task('suspendOverdue').run({ graceDays: '3' }, context({ trigger: 'schedule', tenants: store }).ctx);

    expect(suspended).toHaveLength(130);
  });

  it('refuses a tenant’s page, a person who does not manage the site, and a grace that is not one', async () => {
    const { store } = estate([]);
    await expect(
      task('suspendOverdue').run({ graceDays: '3' }, context({ ...ON_ACME, trigger: 'schedule', tenants: store }).ctx)
    ).rejects.toThrow('not a tenant');
    await expect(
      task('suspendOverdue').run({ graceDays: '3' }, context({ user: user([]), tenants: store }).ctx)
    ).rejects.toThrow('Missing permissions: tenantManage');
    await expect(
      task('suspendOverdue').run({ graceDays: '90' }, context({ trigger: 'schedule', tenants: store }).ctx)
    ).rejects.toThrow('from 0 to 31');
    expect(
      await task('suspendOverdue').run(
        { graceDays: '3' },
        context({ user: user(['tenantManage']), tenants: store }).ctx
      )
    ).toMatchObject({ suspended: [], message: 'No tenant is unpaid past 3 days: none was suspended.' });
  });
});
