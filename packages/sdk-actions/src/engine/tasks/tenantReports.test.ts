import { describe, expect, it } from 'vitest';

import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { tenantReportTasks } from './tenantReports';
import { createKvStore } from '../runtime/kvStore';
import { createMemoryKv } from '../runtime/memoryKv';
import { namespaceKv } from '../runtime/namespaceKv';

import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { ActionKvStore } from '@plitzi/sdk-shared/functions';
import type { TenantsContract, TenantStatus, TenantSuspension } from '@plitzi/sdk-shared/tenants';

/**
 * Reports anyone makes of a tenant, and what the space's people do with them: kept where only they read them, a person
 * counted once a day, a tenant hidden once enough different people reported it — unless it is exempted — and their
 * decision, which serves a hidden tenant again or keeps it stopped.
 */

const CONTRACT: TenantsContract = {
  brand: { name: { type: 'text', label: 'Name', default: 'Untitled' } },
  roles: { owner: ['tenantManage'] }
};

const DETAILS = 'Took a deposit and never opened the door.';

/** A space with one tenant, Acme, whose status and suspension the tasks change as a store would. */
const space = (contract: TenantsContract = CONTRACT) => {
  const kv: ActionKvStore = createKvStore(createMemoryKv());
  let held: ActionTenantRecord = {
    id: 't-1',
    slug: 'acme',
    name: 'Acme',
    status: 'active',
    brand: {},
    plan: null,
    secrets: [],
    domains: [],
    embedSites: [],
    billing: null,
    suspension: null
  };
  const statuses: { status: TenantStatus; suspension: TenantSuspension | null }[] = [];
  const tenants = {
    contract: () => Promise.resolve(contract),
    // Acme as the tasks change it; any other id, a tenant of its own of the same space.
    get: (id: string) => Promise.resolve(id === held.id ? held : { ...held, id, slug: id, name: id, status: 'active' }),
    find: (slug: string) => Promise.resolve(slug === held.slug ? held : undefined),
    setStatus: (slug: string, status: TenantStatus, suspension: TenantSuspension | null) => {
      if (slug !== held.slug) {
        return Promise.resolve(undefined);
      }

      statuses.push({ status, suspension });
      held = { ...held, status, suspension };

      return Promise.resolve(held);
    }
  } as unknown as ActionTenants; // The report tasks read the contract and the tenant, and set its status: nothing else.

  /** A run on Acme's page, by whoever `caller` is. */
  const visitor = (caller: string, tenantId = 't-1'): ActionTaskContext =>
    ({
      runId: `run-${caller}-${String(Math.random()).slice(2)}`,
      spaceId: 3,
      environment: 'production',
      trigger: 'call',
      callerId: caller,
      tenant: { id: tenantId, slug: tenantId === 't-1' ? 'acme' : tenantId },
      tenants,
      kv: namespaceKv(kv, 3, 'production', tenantId),
      spaceKv: namespaceKv(kv, 3, 'production'),
      log: () => undefined
    }) as unknown as ActionTaskContext; // What the report tasks read of a run; the rest is not built here.

  /** A run on the space's own pages, by one of its people. */
  const staff = (permissions = ['tenantManage']): ActionTaskContext =>
    ({
      runId: 'run-staff',
      spaceId: 3,
      environment: 'production',
      trigger: 'call',
      callerId: 'user:1',
      user: { id: 1, username: 'ana', email: 'ana@example.com', verified: true, permissions, roles: [] },
      tenants,
      kv: namespaceKv(kv, 3, 'production'),
      spaceKv: namespaceKv(kv, 3, 'production'),
      log: () => undefined
    }) as unknown as ActionTaskContext; // As above.

  return { kv, visitor, staff, statuses, held: () => held };
};

const run = (action: string, params: Record<string, unknown>, ctx: ActionTaskContext) => {
  const found = tenantReportTasks.find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No tenant.${action}`);
  }

  const defaults = Object.fromEntries(
    Object.entries(found.params).map(([key, param]) => [key, 'defaultValue' in param ? param.defaultValue : undefined])
  );

  return found.run({ ...defaults, ...params }, ctx);
};

/** A report, under the space's rule as its report action hands it: three people within thirty days hide a tenant. */
const report = (ctx: ActionTaskContext, extra: Record<string, unknown> = {}) =>
  run('report', { reason: 'fraud', details: DETAILS, hideAfter: '3', days: '30', ...extra }, ctx);

describe('tenant.report', () => {
  it('takes a report from anyone on the tenant’s page, for the space’s people — never the tenant’s own store', async () => {
    const { visitor, staff, kv } = space();
    const answer = await report(visitor('ip:1.1.1.1'), { contact: 'ada@example.com' });

    expect(answer).toEqual({ message: 'Thank you — the site’s people will look at it.' });
    const read = (await run('reports', { slug: 'acme' }, staff())) as {
      reports: { reason: string; details: string; contact: string; status: string; reporter: string }[];
      open: number;
      autoHide: boolean;
    };
    expect(read.open).toBe(1);
    expect(read.autoHide).toBe(true);
    expect(read.reports[0]).toMatchObject({
      reason: 'fraud',
      details: DETAILS,
      contact: 'ada@example.com',
      status: 'open'
    });
    // Who reported is told apart, never named.
    expect(read.reports[0].reporter).not.toContain('1.1.1.1');
    // The tenant's own store holds none of it: its people never read who reported them.
    expect(await namespaceKv(kv, 3, 'production', 't-1').listRange('tenant-reports:t-1')).toEqual([]);
  });

  it('counts a person once a day a tenant', async () => {
    const { visitor } = space();
    await report(visitor('ip:2.2.2.2'));

    await expect(report(visitor('ip:2.2.2.2'))).rejects.toThrow('You reported it already today');
  });

  it('takes a few reports an hour from one caller, of any tenants — a flood is refused, and counts for nothing', async () => {
    const { visitor, staff } = space();
    for (let at = 0; at < 10; at += 1) {
      await report(visitor('ip:9.9.9.9', `t-${String(at + 2)}`));
    }

    await expect(report(visitor('ip:9.9.9.9'))).rejects.toThrow('You sent many reports in a short while');
    expect(await run('reports', { slug: 'acme' }, staff())).toMatchObject({ open: 0 });
    // Somebody else is not held to it.
    await expect(report(visitor('ip:8.8.8.8'))).resolves.toEqual({
      message: 'Thank you — the site’s people will look at it.'
    });
  });

  it('refuses a rule that is none: hiding past a hundred people, or counting no days', async () => {
    const { visitor } = space();

    await expect(report(visitor('ip:5'), { hideAfter: '101' })).rejects.toThrow(
      '`hideAfter` is a whole number from 0 to 100'
    );
    await expect(report(visitor('ip:5'), { days: '0' })).rejects.toThrow('`days` is a whole number from 1 to 90');
  });

  it('refuses a report with no reason it knows, or nothing said of what happened', async () => {
    const { visitor } = space();

    await expect(report(visitor('ip:3.3.3.3'), { reason: 'boring' })).rejects.toBeInstanceOf(ActionRefusal);
    await expect(report(visitor('ip:3.3.3.3'), { details: 'bad' })).rejects.toThrow('Tell what happened');
  });

  it('is made on a tenant’s page alone', async () => {
    const { staff } = space();

    await expect(report(staff())).rejects.toThrow('this request is for none');
  });
});

describe('a tenant hidden by its reports', () => {
  it('is hidden once as many different people as the contract says reported it — not before', async () => {
    const { visitor, statuses, held } = space();
    await report(visitor('ip:1'));
    await report(visitor('ip:2'));

    expect(held().status).toBe('active');
    await report(visitor('ip:3'));
    expect(held()).toMatchObject({ status: 'suspended', suspension: { reason: 'reports' } });
    expect(statuses).toHaveLength(1);
    // The reporter is told the same as before: a report never says what it set off.
    expect(await report(visitor('ip:4'))).toEqual({ message: 'Thank you — the site’s people will look at it.' });
  });

  it('is never hidden by a space whose rule hides nobody, nor once the space exempted it', async () => {
    const quiet = space();
    for (const caller of ['ip:1', 'ip:2', 'ip:3', 'ip:4']) {
      await report(quiet.visitor(caller), { hideAfter: '0' });
    }
    expect(quiet.held().status).toBe('active');

    const vouched = space();
    expect(await run('setAutoHide', { slug: 'acme', autoHide: 'off' }, vouched.staff())).toMatchObject({
      autoHide: false
    });
    for (const caller of ['ip:1', 'ip:2', 'ip:3']) {
      await report(vouched.visitor(caller));
    }
    expect(vouched.held().status).toBe('active');
    expect(await run('reports', { slug: 'acme' }, vouched.staff())).toMatchObject({ open: 3, autoHide: false });

    // On again, as every tenant starts: the next report hides it.
    await run('setAutoHide', { slug: 'acme', autoHide: 'on' }, vouched.staff());
    await report(vouched.visitor('ip:4'));
    expect(vouched.held().status).toBe('suspended');
  });

  it('counts only the reports within the contract’s days', async () => {
    const { visitor, kv, held } = space();
    await report(visitor('ip:1'));
    await report(visitor('ip:2'));
    // Both made forty days ago, past the thirty the contract counts.
    const list = namespaceKv(kv, 3, 'production');
    const old = Math.floor(Date.now() / 1000) - 40 * 86_400;
    for (const entry of await list.listRange('tenant-reports:t-1')) {
      const value = isRecord(entry.value) ? entry.value : {};
      await list.listPut('tenant-reports:t-1', { ...entry, score: old, value: { ...value, at: old } });
    }
    await report(visitor('ip:3'));

    expect(held().status).toBe('active');
  });
});

describe('the space’s people’s decision', () => {
  it('dismissed, serves again a tenant its reports hid, and empties the inbox', async () => {
    const { visitor, staff, held } = space();
    for (const caller of ['ip:1', 'ip:2', 'ip:3']) {
      await report(visitor(caller));
    }
    expect(await run('reports', {}, staff())).toMatchObject({
      open: 3,
      tenants: [{ tenant: 't-1', slug: 'acme', name: 'Acme', open: 3 }]
    });

    const decided = await run('resolveReports', { slug: 'acme', outcome: 'dismiss' }, staff());
    expect(decided).toEqual({ status: 'active', message: 'Dismissed 3 reports, and Acme is served again.' });
    expect(held()).toMatchObject({ status: 'active', suspension: null });
    expect(await run('reports', {}, staff())).toEqual({ tenants: [], open: 0 });
    const kept = (await run('reports', { slug: 'acme' }, staff())) as { reports: { status: string }[] };
    expect(kept.reports.map(each => each.status)).toEqual(['dismissed', 'dismissed', 'dismissed']);
  });

  it('upheld, keeps the tenant stopped as the people’s own decision, with why', async () => {
    const { visitor, staff, held } = space();
    await report(visitor('ip:1'));
    const decided = await run(
      'resolveReports',
      { slug: 'acme', outcome: 'uphold', note: 'Deposits never returned' },
      staff()
    );

    expect(decided).toEqual({
      status: 'suspended',
      message: 'Upheld 1 report: Acme is suspended until you serve it again.'
    });
    expect(held()).toMatchObject({
      status: 'suspended',
      suspension: { reason: 'manual', note: 'Deposits never returned' }
    });
  });

  it('dismissed, leaves alone a tenant suspended for another reason', async () => {
    const { visitor, staff, held } = space();
    await report(visitor('ip:1'));
    await staff().tenants?.setStatus('acme', 'suspended', { reason: 'unpaid', at: 1 });

    expect(await run('resolveReports', { slug: 'acme', outcome: 'dismiss' }, staff())).toMatchObject({
      status: 'suspended'
    });
    expect(held().suspension?.reason).toBe('unpaid');
  });

  it('is the space’s people’s alone, and a decision it knows', async () => {
    const { visitor, staff } = space();

    await expect(run('reports', {}, staff([]))).rejects.toThrow('Missing permissions: tenantManage');
    await expect(run('reports', { slug: 'acme' }, visitor('ip:1'))).rejects.toThrow("not a tenant's page");
    await expect(run('resolveReports', { slug: 'acme', outcome: 'ban' }, staff())).rejects.toThrow('is no decision');
    await expect(run('resolveReports', { slug: 'nobody', outcome: 'dismiss' }, staff())).rejects.toThrow(
      'The site has no tenant "nobody"'
    );
    await expect(run('setAutoHide', { slug: 'acme', autoHide: 'maybe' }, staff())).rejects.toThrow(
      'neither on nor off'
    );
  });
});
