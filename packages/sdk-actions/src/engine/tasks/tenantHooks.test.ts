import { describe, expect, it } from 'vitest';

import { tenantTasks } from './tenant';
import { tenantHookTasks } from './tenantHooks';
import { tenantReportTasks } from './tenantReports';
import { createKvStore } from '../runtime/kvStore';
import { createMemoryKv } from '../runtime/memoryKv';
import { namespaceKv } from '../runtime/namespaceKv';

import type { ActionTaskContext, ActionTenantRecord, ActionTenants, TenantPerson } from '../types';
import type { RunTenant } from '@plitzi/sdk-shared';
import type { LaterRequest } from '@plitzi/sdk-shared/functions';
import type { TenantsContract, TenantStatus, TenantSuspension } from '@plitzi/sdk-shared/tenants';

/**
 * What a space hears of its tenants (`settings.tenants.hooks`): each event starts its action once, in the tenant it is
 * about, whichever run it happened in — and what that action writes to the tenant's own people (`tenant.notify`), and the
 * plans paid by hand about to run out it is reminded of (`tenant.remindRenewals`).
 */

const HOOKS = {
  suspended: 'salon-notice',
  served: 'salon-notice',
  reported: 'report-notice',
  paymentFailed: 'salon-notice',
  renewDue: 'salon-notice'
};

const CONTRACT: TenantsContract = {
  brand: { name: { type: 'text', label: 'Name' }, email: { type: 'email', label: 'Email' } },
  roles: { owner: ['tenantManage'], staff: [] },
  hooks: HOOKS
};

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);

type Set = { tenant: RunTenant; request: LaterRequest };

/** A space of tenants, each as a store keeps it, and every hook it set — in which tenant, with what. */
const space = (
  records: ActionTenantRecord[],
  /** `null`: a store that keeps no people at all. */
  people: TenantPerson[] | null = [],
  contract: TenantsContract = CONTRACT
) => {
  let held = records;
  const set: Set[] = [];
  const sent: { to: string; subject: string; text: string }[] = [];
  const kv = createKvStore(createMemoryKv());
  const tenants = {
    contract: () => Promise.resolve(contract),
    get: (id: string) => Promise.resolve(held.find(each => each.id === id)),
    find: (slug: string) => Promise.resolve(held.find(each => each.slug === slug)),
    list: ({ after, status }: { after?: string; status?: TenantStatus }) =>
      Promise.resolve({
        tenants: held.filter(each => (!status || each.status === status) && (!after || each.slug > after))
      }),
    setStatus: (slug: string, status: TenantStatus, suspension: TenantSuspension | null) => {
      held = held.map(each => (each.slug === slug ? { ...each, status, suspension } : each));

      return Promise.resolve(held.find(each => each.slug === slug));
    },
    people: () => Promise.resolve(people ?? undefined)
  } as unknown as ActionTenants; // What the hooks' tasks read and write of a store.
  const run = (overrides: Partial<ActionTaskContext> = {}): ActionTaskContext =>
    ({
      runId: `run-${String(Math.random()).slice(2)}`,
      spaceId: 3,
      environment: 'production',
      trigger: 'schedule',
      callerId: 'schedule',
      tenants,
      spaceKv: namespaceKv(kv, 3, 'production'),
      laterIn: (tenant: RunTenant, request: LaterRequest) => {
        set.push({ tenant, request });

        return Promise.resolve({ id: 'later-1', at: 0 });
      },
      credential: (name: string) =>
        Promise.resolve(
          name === 'mail'
            ? {
                host: 'smtp.example.test',
                port: '587',
                security: 'starttls',
                username: 'u',
                password: 'p',
                fromEmail: 'hello@space.example',
                fromName: 'Space'
              }
            : undefined
        ),
      email: {
        send: (_space: number, _settings: unknown, message: { to: string; subject: string; text: string }) => {
          if (message.to.startsWith('bounce')) {
            return Promise.reject(new Error('550 no such mailbox'));
          }

          sent.push(message);

          return Promise.resolve();
        }
      },
      log: () => undefined,
      ...overrides
    }) as unknown as ActionTaskContext; // As above, of a run.

  return { set, sent, run, held: () => held };
};

const tenant = (slug: string, extra: Partial<ActionTenantRecord> = {}): ActionTenantRecord => ({
  id: `t-${slug}`,
  slug,
  name: slug.toUpperCase(),
  status: 'active',
  brand: { email: `${slug}@salon.example` },
  plan: 'standard',
  secrets: [],
  domains: [],
  embedSites: [],
  billing: null,
  suspension: null,
  ...extra
});

const taskOf = (action: string) => {
  const found = [...tenantTasks, ...tenantHookTasks, ...tenantReportTasks].find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No tenant.${action}`);
  }

  return (params: Record<string, unknown>, ctx: ActionTaskContext) => {
    const defaults = Object.fromEntries(
      Object.entries(found.params).map(([key, param]) => [
        key,
        'defaultValue' in param ? param.defaultValue : undefined
      ])
    );

    return found.run({ ...defaults, ...params }, ctx);
  };
};

const STAFF = {
  trigger: 'call' as const,
  user: { id: 1, username: 'ana', email: 'ana@space.example', verified: true, permissions: ['tenantManage'], roles: [] }
};

describe('a tenant’s hooks', () => {
  it('start once a tenant swept for not paying, each in its own tenant, with why', async () => {
    const late = {
      provider: 'manual' as const,
      plan: 'standard',
      subscription: 'm',
      status: 'active' as const,
      renewsAt: now() - 5 * DAY
    };
    const { set, run } = space([tenant('ana', { billing: late }), tenant('bea', { billing: late }), tenant('cris')]);
    await taskOf('suspendOverdue')({ graceDays: '3' }, run());

    expect(
      set.map(({ tenant: where, request }) => [
        where.slug,
        request.action,
        request.in,
        (request.input as { event: string; reason: string }).reason
      ])
    ).toEqual([
      ['ana', 'salon-notice', 0, 'unpaid'],
      ['bea', 'salon-notice', 0, 'unpaid']
    ]);
    expect(set[0].request.input).toMatchObject({
      event: 'suspended',
      tenant: { id: 't-ana', slug: 'ana', name: 'ANA' }
    });
  });

  it('start as the space’s people stop a tenant, with their note, and as they serve it again', async () => {
    const { set, run } = space([tenant('ana')]);
    await taskOf('setStatus')({ slug: 'ana', status: 'suspended', note: 'Fraud' }, run(STAFF));
    await taskOf('setStatus')({ slug: 'ana', status: 'active' }, run(STAFF));
    // Served again while it was served already: nothing happened, nothing heard.
    await taskOf('setStatus')({ slug: 'ana', status: 'active' }, run(STAFF));

    expect(set.map(({ request }) => request.input)).toMatchObject([
      { event: 'suspended', reason: 'manual', note: 'Fraud' },
      { event: 'served', after: 'manual' }
    ]);
  });

  it('start as a tenant is reported — and, hidden by its reports, as it is suspended', async () => {
    const { set, run } = space([tenant('ana')]);
    const page = (caller: string) => run({ trigger: 'call', callerId: caller, tenant: { id: 't-ana', slug: 'ana' } });
    await taskOf('report')(
      { reason: 'fraud', details: 'Took a deposit and vanished.', contact: 'me@x.example', hideAfter: '2' },
      page('ip:1')
    );
    await taskOf('report')(
      { reason: 'content', details: 'Photos of somebody else’s salon.', hideAfter: '2' },
      page('ip:2')
    );

    expect(set.map(({ request }) => request.input)).toMatchObject([
      { event: 'reported', reason: 'fraud', contact: 'me@x.example', open: 1, hidden: false },
      { event: 'reported', reason: 'content', open: 2, hidden: true },
      { event: 'suspended', reason: 'reports' }
    ]);
    expect(set.map(({ request }) => request.action)).toEqual(['report-notice', 'report-notice', 'salon-notice']);
  });

  it('start as the reports are decided: dismissed, served again; upheld, stopped', async () => {
    const hidden = space([tenant('ana', { status: 'suspended', suspension: { reason: 'reports', at: 1 } })]);
    await taskOf('resolveReports')({ slug: 'ana', outcome: 'dismiss' }, hidden.run(STAFF));
    expect(hidden.set.map(({ request }) => request.input)).toMatchObject([{ event: 'served', after: 'reports' }]);

    // Hidden by its reports, and upheld: no longer a pause — told it is stopped, as the people's own decision.
    const upheld = space([tenant('cris', { status: 'suspended', suspension: { reason: 'reports', at: 1 } })]);
    await taskOf('resolveReports')({ slug: 'cris', outcome: 'uphold', note: 'Fake reviews' }, upheld.run(STAFF));
    expect(upheld.set.map(({ request }) => request.input)).toMatchObject([
      { event: 'suspended', reason: 'manual', note: 'Fake reviews' }
    ]);

    // Stopped by the people already: told then, not again.
    const stopped = space([tenant('dani', { status: 'suspended', suspension: { reason: 'manual', at: 1 } })]);
    await taskOf('resolveReports')({ slug: 'dani', outcome: 'uphold' }, stopped.run(STAFF));
    expect(stopped.set).toEqual([]);

    const live = space([tenant('bea')]);
    await taskOf('resolveReports')({ slug: 'bea', outcome: 'uphold', note: 'Fake reviews' }, live.run(STAFF));
    expect(live.set.map(({ request }) => request.input)).toMatchObject([
      { event: 'suspended', reason: 'manual', note: 'Fake reviews' }
    ]);
  });

  it('start nothing on a contract that names no hook, and never fail what happened', async () => {
    const quiet = space([tenant('ana')], [], { ...CONTRACT, hooks: {} });
    await taskOf('setStatus')({ slug: 'ana', status: 'suspended' }, quiet.run(STAFF));
    expect(quiet.set).toEqual([]);

    // A queue that refuses: what happened stands, and the log says the hook did not run.
    const logs: string[] = [];
    const refusing = space([tenant('bea')]);
    const ctx = refusing.run({
      ...STAFF,
      log: (line: string) => logs.push(line),
      laterIn: () => Promise.reject(new Error('Action "salon-notice" is not one of this space\'s'))
    });
    await expect(taskOf('setStatus')({ slug: 'bea', status: 'suspended' }, ctx)).resolves.toMatchObject({
      tenant: { status: 'suspended' }
    });
    expect(logs).toContain(
      'The suspended hook of the tenant "bea" (salon-notice) did not run: Action "salon-notice" is not one of this space\'s'
    );
  });
});

describe('tenant.notify', () => {
  const people: TenantPerson[] = [
    { email: 'Owner@Ana.example', role: 'owner' },
    { email: 'staff@ana.example', role: 'staff' },
    { email: 'ana@salon.example', role: 'owner' }
  ];
  const onAna = (s: ReturnType<typeof space>) => s.run({ tenant: { id: 't-ana', slug: 'ana' } });
  const message = { credential: 'mail', subject: 'Your salon is suspended', text: 'Pay, and it is back.' };

  it('writes to the roles asked and the address its brand keeps — each once, a message each', async () => {
    const s = space([tenant('ana')], people);
    const answer = await taskOf('notify')({ ...message, roles: 'owner', field: 'email' }, onAna(s));

    expect(answer).toEqual({ sent: 2, unreached: [] });
    expect(s.sent.map(each => each.to)).toEqual(['owner@ana.example', 'ana@salon.example']);
  });

  it('writes to either alone, as the step says', async () => {
    const owners = space([tenant('ana')], people);
    await taskOf('notify')({ ...message, roles: 'owner', field: '' }, onAna(owners));
    expect(owners.sent.map(each => each.to)).toEqual(['owner@ana.example', 'ana@salon.example']);

    const salon = space([tenant('ana')], people);
    await taskOf('notify')({ ...message, roles: '', field: 'email' }, onAna(salon));
    expect(salon.sent.map(each => each.to)).toEqual(['ana@salon.example']);
  });

  it('says who it could not reach, and still writes to the rest', async () => {
    const s = space([tenant('ana')], [{ email: 'bounce@ana.example', role: 'owner' }]);
    expect(await taskOf('notify')({ ...message, roles: 'owner', field: 'email' }, onAna(s))).toEqual({
      sent: 1,
      unreached: ['bounce@ana.example']
    });
  });

  /**
   * Turnero's suspension notices went to a mail server on a private network, refused, for every recipient: the job
   * "succeeded" with nothing delivered, and nothing said where a deployment looks. Failed, it is retried, and a notice
   * that never goes is a failure the server reports.
   */
  it('fails when it reached none of those it wrote to, saying why — retried as any failed step', async () => {
    const s = space([tenant('ana', { brand: {} })], [{ email: 'bounce@ana.example', role: 'owner' }]);

    await expect(taskOf('notify')({ ...message, roles: 'owner', field: '' }, onAna(s))).rejects.toThrow(
      /reached none .*550 no such mailbox/
    );
  });

  it('writes to nobody it has no address of, and says so', async () => {
    const s = space([tenant('ana', { brand: {} })], []);
    expect(await taskOf('notify')({ ...message, roles: 'owner', field: 'email' }, onAna(s))).toEqual({
      sent: 0,
      unreached: []
    });
  });

  /**
   * A store of a backend that keeps a salon's name and status, and not its people: "nobody of the tenant" read as a
   * salon with no owner, and its suspension notice reached nobody — said as if there were none to reach.
   */
  it('says the store keeps none of the tenant’s people, and still writes to the address its brand keeps', async () => {
    const logs: string[] = [];
    const keepsNone = space([tenant('ana')], null);
    const answer = await taskOf('notify')(
      { ...message, roles: 'owner', field: 'email' },
      keepsNone.run({ tenant: { id: 't-ana', slug: 'ana' }, log: (line: string) => void logs.push(line) })
    );

    expect(answer).toEqual({ sent: 1, unreached: [] });
    expect(keepsNone.sent.map(each => each.to)).toEqual(['ana@salon.example']);
    expect(logs.join('\n')).toContain('adapters.tenants.store.people');
  });

  it('refuses a run for no tenant, a field the brand does not have, a role that is no name, and no credential', async () => {
    const s = space([tenant('ana')], people);
    await expect(taskOf('notify')({ ...message }, s.run())).rejects.toThrow('this request is for none');
    await expect(taskOf('notify')({ ...message, field: 'phone' }, onAna(s))).rejects.toThrow('"phone" is not a field');
    await expect(taskOf('notify')({ ...message, roles: 'own er' }, onAna(s))).rejects.toThrow('"own er" is not a role');
    await expect(taskOf('notify')({ ...message, credential: '' }, onAna(s))).rejects.toThrow(
      'names no SMTP credential'
    );
    await expect(taskOf('notify')({ ...message, subject: 'two\nlines' }, onAna(s))).rejects.toThrow('one line');
  });
});

describe('tenant.remindRenewals', () => {
  const paidUntil = (days: number) => ({
    provider: 'manual' as const,
    plan: 'standard',
    subscription: 'm',
    status: 'active' as const,
    renewsAt: now() + days * DAY
  });

  it('reminds of a plan paid by hand running out within the days — once for the day it runs out on', async () => {
    const s = space([
      tenant('ana', { billing: paidUntil(3) }),
      tenant('bea', { billing: paidUntil(20) }),
      tenant('cris', { billing: { ...paidUntil(3), provider: 'stripe' } }),
      tenant('dani', { billing: paidUntil(2), status: 'suspended' })
    ]);
    expect(await taskOf('remindRenewals')({ daysAhead: '7' }, s.run())).toMatchObject({
      reminded: ['ana'],
      overdue: []
    });
    expect(s.set[0].request.input).toMatchObject({ event: 'renewDue', plan: 'standard', tenant: { slug: 'ana' } });

    // The next hour's sweep: reminded already.
    expect(await taskOf('remindRenewals')({ daysAhead: '7' }, s.run())).toMatchObject({ reminded: [] });
    expect(s.set).toHaveLength(1);
  });

  it('tells a plan paid by hand that ran out unpaid, once — a failed payment of the manual provider', async () => {
    const s = space([tenant('ana', { billing: paidUntil(-1) })]);
    expect(await taskOf('remindRenewals')({ daysAhead: '7' }, s.run())).toMatchObject({
      reminded: [],
      overdue: ['ana']
    });
    expect(s.set[0].request.input).toMatchObject({ event: 'paymentFailed', provider: 'manual', plan: 'standard' });

    expect(await taskOf('remindRenewals')({ daysAhead: '7' }, s.run())).toMatchObject({ overdue: [] });
    expect(s.set).toHaveLength(1);
  });

  it('reminds nobody on a contract with no renewDue hook, and refuses days that are none', async () => {
    const s = space([tenant('ana', { billing: paidUntil(3) }), tenant('bea', { billing: paidUntil(-1) })], [], {
      ...CONTRACT,
      hooks: {}
    });
    expect(await taskOf('remindRenewals')({ daysAhead: '7' }, s.run())).toMatchObject({ reminded: [], overdue: [] });
    expect(s.set).toEqual([]);
    await expect(taskOf('remindRenewals')({ daysAhead: '0' }, s.run())).rejects.toThrow('from 1 to 31');
  });
});
