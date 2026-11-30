import { describe, expect, it } from 'vitest';

import { tenantTasks } from './tenant';

import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { RunUser } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const CONTRACT: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Name', default: 'Untitled', head: 'title' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    phone: { type: 'phone', label: 'Phone', pii: true }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'], staff: ['ordersManage'] },
  signup: true
};

const record = (overrides: Partial<ActionTenantRecord> = {}): ActionTenantRecord => ({
  id: '1',
  slug: 'acme',
  name: 'Acme',
  status: 'active',
  brand: { primary: '#0f766e', phone: '+34 600 000 000' },
  plan: null,
  secrets: [],
  domains: [{ domain: 'acme.example', verified: true }],
  billing: null,
  ...overrides
});

type Calls = {
  plans: unknown[];
  sealed: unknown[];
  created: unknown[];
  branded: unknown[];
  invited: unknown[];
  domains: unknown[];
  statuses: unknown[];
  listed: unknown[];
};

const fakeStore = (
  contract: TenantsContract | null = CONTRACT,
  answers: { taken?: boolean; domainTaken?: boolean; held?: ActionTenantRecord } = {}
) => {
  const calls: Calls = {
    plans: [],
    sealed: [],
    created: [],
    branded: [],
    invited: [],
    domains: [],
    statuses: [],
    listed: []
  };
  let held = answers.held ?? record();
  const store: ActionTenants = {
    contract: () => Promise.resolve(contract ?? undefined),
    create: (tenant, owner) => {
      calls.created.push({ tenant, owner });

      return Promise.resolve(answers.taken ? 'taken' : record({ slug: tenant.slug, name: tenant.name }));
    },
    get: tenantId => Promise.resolve(tenantId === '1' ? held : undefined),
    find: slug => Promise.resolve(slug === held.slug ? held : undefined),
    list: page => {
      calls.listed.push(page);

      return Promise.resolve({ tenants: [record()], ...(page.after ? {} : { next: 'acme' }) });
    },
    setStatus: (slug, status) => {
      calls.statuses.push({ slug, status });

      return Promise.resolve(slug === 'acme' ? record({ status }) : undefined);
    },
    setPlan: (slug, plan) => {
      calls.plans.push({ slug, plan });
      held = { ...held, plan };

      return Promise.resolve(slug === 'acme' ? held : undefined);
    },
    setSecrets: (tenantId, change) => {
      calls.sealed.push({ tenantId, change });
      const kept = new Set(held.secrets);
      for (const [key, value] of Object.entries(change)) {
        if (value === null) {
          kept.delete(key);
        } else {
          kept.add(key);
        }
      }

      held = { ...held, secrets: [...kept] };

      return Promise.resolve(held);
    },
    secrets: () => Promise.resolve({ stripeKey: 'sk_test_tenant', paypalSecret: 'pp_secret' }),
    setSubscription: (_tenantId, plan, billing) => {
      held = { ...held, plan, billing };

      return Promise.resolve(held);
    },
    setBrand: (tenantId, change, personal) => {
      calls.branded.push({ tenantId, change, personal });

      return Promise.resolve(record({ brand: { ...record().brand, ...change } }));
    },
    invite: (tenantId, email, role) => {
      calls.invited.push({ tenantId, email, role });

      return Promise.resolve();
    },
    addDomain: (tenantId, domain) => {
      calls.domains.push({ tenantId, domain });

      return Promise.resolve(
        answers.domainTaken
          ? 'taken'
          : { domain, verified: false, records: [{ type: 'TXT', name: `_plitzi.${domain}`, value: 'proof' }] }
      );
    }
  };

  return { store, calls };
};

const user = (permissions: string[] = []): RunUser => ({
  id: 42,
  username: 'ada',
  email: 'ada@example.com',
  verified: true,
  permissions,
  roles: []
});

const context = (
  overrides: Partial<ActionTaskContext> = {}
): { ctx: ActionTaskContext; logs: string[]; calls: Calls } => {
  const { store, calls } = fakeStore();
  const logs: string[] = [];
  const ctx = {
    trigger: 'call',
    tenants: store,
    log: (line: string) => logs.push(line),
    ...overrides
  } as unknown as ActionTaskContext; // A task reads only these fields; the rest of a run's context is not built here.

  return { ctx, logs, calls };
};

const task = (action: string) => {
  const found = tenantTasks.find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No tenant.${action}`);
  }

  return found;
};

const ON_ACME = { tenant: { id: '1', slug: 'acme' } };

describe('tenant.create', () => {
  it('creates the tenant and makes the caller its owner', async () => {
    const { ctx, calls, logs } = context({ user: user() });
    const answer = await task('create').run({ slug: ' Acme ', name: 'Acme', role: 'owner' }, ctx);

    expect(calls.created).toEqual([
      { tenant: { slug: 'acme', name: 'Acme', status: 'active' }, owner: { accountId: 42, role: 'owner' } }
    ]);
    expect(answer).toMatchObject({ tenant: { slug: 'acme', brand: { phone: '+34 600 000 000' } } });
    expect(logs).toEqual(['Created the tenant "acme", its first owner the caller']);
  });

  it('keeps a tenant that signs itself up waiting where the space reviews them, and says so', async () => {
    const { store, calls } = fakeStore({ ...CONTRACT, signup: 'review' });
    const { ctx, logs } = context({ user: user(), tenants: store });
    await task('create').run({ slug: 'acme', name: 'Acme', role: 'owner' }, ctx);

    expect(calls.created).toEqual([
      { tenant: { slug: 'acme', name: 'Acme', status: 'pending' }, owner: { accountId: 42, role: 'owner' } }
    ]);
    expect(logs).toEqual([
      'Created the tenant "acme", its first owner the caller — pending, until the space’s people take it'
    ]);
  });

  it('refuses where the space does not let a tenant sign itself up', async () => {
    const { store } = fakeStore({ ...CONTRACT, signup: false });
    const { ctx } = context({ user: user(), tenants: store });

    await expect(task('create').run({ slug: 'acme', name: 'Acme', role: 'owner' }, ctx)).rejects.toThrow(
      "`settings.tenants.signup` is neither true nor 'review'"
    );
  });

  it('refuses nobody, a role the space does not declare, a bad slug, a taken one, and another tenant’s page', async () => {
    const params = { slug: 'acme', name: 'Acme', role: 'owner' };
    await expect(task('create').run(params, context().ctx)).rejects.toThrow('Not signed in');
    await expect(task('create').run({ ...params, role: 'boss' }, context({ user: user() }).ctx)).rejects.toThrow(
      'it declares owner, staff'
    );
    await expect(task('create').run({ ...params, slug: 'a--b' }, context({ user: user() }).ctx)).rejects.toThrow();
    await expect(task('create').run(params, context({ user: user(), ...ON_ACME }).ctx)).rejects.toThrow(
      "not on another tenant's"
    );

    const { store } = fakeStore(CONTRACT, { taken: true });
    await expect(task('create').run(params, context({ user: user(), tenants: store }).ctx)).rejects.toThrow(
      'The address "acme" is taken'
    );
  });

  it('says so where the server keeps no tenants, or the space serves none', async () => {
    const { ctx } = context({ user: user(), tenants: undefined });
    await expect(task('create').run({ slug: 'acme', name: 'Acme', role: 'owner' }, ctx)).rejects.toThrow(
      'keeps no tenants'
    );

    const { store } = fakeStore(null);
    await expect(
      task('create').run({ slug: 'acme', name: 'Acme', role: 'owner' }, context({ user: user(), tenants: store }).ctx)
    ).rejects.toThrow('serves no tenants');
  });
});

describe('tenant.get', () => {
  it('shows a visitor the brand without its personal fields or domains', async () => {
    const answer = await task('get').run({}, context(ON_ACME).ctx);

    expect(answer).toEqual({
      tenant: {
        id: '1',
        slug: 'acme',
        name: 'Acme',
        status: 'active',
        brand: { name: 'Untitled', primary: '#0f766e' },
        features: []
      }
    });
  });

  it('shows whoever manages it everything', async () => {
    const answer = await task('get').run({}, context({ ...ON_ACME, user: user(['tenantBrand']) }).ctx);

    expect(answer).toMatchObject({
      tenant: { brand: { phone: '+34 600 000 000' }, domains: [{ domain: 'acme.example' }] }
    });
  });

  it('refuses a request for no tenant', async () => {
    await expect(task('get').run({}, context().ctx)).rejects.toThrow('this request is for none');
  });
});

describe('tenant.list', () => {
  it('lists for a role across the space, a page at a time', async () => {
    const answer = await task('list').run(
      { after: '', limit: '10', status: '' },
      context({ user: user(['tenantManage']) }).ctx
    );

    expect(answer).toMatchObject({ tenants: [{ slug: 'acme' }], next: 'acme' });
  });

  it('lists for a schedule, with nobody signed in', async () => {
    const answer = await task('list').run(
      { after: 'acme', limit: '', status: '' },
      context({ trigger: 'schedule' }).ctx
    );

    expect(answer).toMatchObject({ next: null });
  });

  it('lists those that wait to be taken, and refuses a status that is none', async () => {
    const { ctx, calls } = context({ user: user(['tenantManage']) });
    await task('list').run({ after: '', limit: '10', status: 'pending' }, ctx);

    expect(calls.listed).toEqual([{ limit: 10, status: 'pending' }]);
    await expect(task('list').run({ after: '', limit: '10', status: 'waiting' }, ctx)).rejects.toThrow(
      "is not a tenant's status"
    );
  });

  it("refuses a visitor, a tenant's page and a limit out of range", async () => {
    await expect(
      task('list').run({ after: '', limit: '10', status: '' }, context({ user: user() }).ctx)
    ).rejects.toThrow('Missing permissions: tenantManage');
    await expect(
      task('list').run(
        { after: '', limit: '10', status: '' },
        context({ user: user(['tenantManage']), ...ON_ACME }).ctx
      )
    ).rejects.toThrow('use tenant.get');
    await expect(
      task('list').run({ after: '', limit: '500', status: '' }, context({ user: user(['tenantManage']) }).ctx)
    ).rejects.toThrow('from 1 to 100');
  });
});

describe('tenant.setStatus', () => {
  it('takes, turns down or stops a tenant by its slug, for a role across the space that manages tenants', async () => {
    const { ctx, calls, logs } = context({ user: user(['tenantManage']) });
    const answer = await task('setStatus').run({ slug: ' acme ', status: 'active' }, ctx);

    expect(calls.statuses).toEqual([{ slug: 'acme', status: 'active' }]);
    expect(answer).toMatchObject({ tenant: { slug: 'acme', status: 'active' } });
    expect(logs).toEqual(['The tenant "acme" is active now']);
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

describe('tenant.setBrand', () => {
  it('saves a checked change, naming the personal fields to seal', async () => {
    const { ctx, calls, logs } = context({ ...ON_ACME, user: user(['tenantBrand']) });
    await task('setBrand').run({ brand: '{"primary":"#1d4ed8","phone":null}' }, ctx);

    expect(calls.branded).toEqual([
      { tenantId: '1', change: { primary: '#1d4ed8', phone: null }, personal: ['phone'] }
    ]);
    expect(logs).toEqual(['Changed primary, phone of the tenant "acme"']);
  });

  it('saves nothing when any value is wrong, and names every problem', async () => {
    const { ctx, calls } = context({ ...ON_ACME, user: user(['tenantBrand']) });

    await expect(task('setBrand').run({ brand: { primary: '#ffff66', logo: '/x.png' } }, ctx)).rejects.toThrow(
      /Nothing was saved: .*"logo" is not something/
    );
    expect(calls.branded).toEqual([]);
  });

  it('refuses whoever does not hold tenantBrand, and an empty change', async () => {
    await expect(
      task('setBrand').run({ brand: { primary: '#1d4ed8' } }, context({ ...ON_ACME, user: user() }).ctx)
    ).rejects.toThrow('Missing permissions: tenantBrand');
    await expect(
      task('setBrand').run({ brand: {} }, context({ ...ON_ACME, user: user(['tenantBrand']) }).ctx)
    ).rejects.toThrow('names no field');
  });
});

describe('tenant.invite', () => {
  it('invites to a declared role, and never logs the address', async () => {
    const { ctx, calls, logs } = context({ ...ON_ACME, user: user(['tenantManage']) });
    const answer = await task('invite').run({ email: ' bo@example.com ', role: 'staff' }, ctx);

    expect(answer).toEqual({ invited: true, role: 'staff' });
    expect(calls.invited).toEqual([{ tenantId: '1', email: 'bo@example.com', role: 'staff' }]);
    expect(logs.join(' ')).not.toContain('bo@example.com');
  });

  it('refuses a role the space does not declare, and what is not one address', async () => {
    const ctx = context({ ...ON_ACME, user: user(['tenantManage']) }).ctx;
    await expect(task('invite').run({ email: 'bo@example.com', role: 'admin' }, ctx)).rejects.toThrow(
      'not a role of the space'
    );
    await expect(task('invite').run({ email: 'a@x.com, b@x.com', role: 'staff' }, ctx)).rejects.toThrow(
      'one email address'
    );
  });
});

describe('tenant.addDomain', () => {
  it('adds the domain as typed, and answers the record that proves it', async () => {
    const { ctx, calls, logs } = context({ ...ON_ACME, user: user(['tenantManage']) });
    const answer = await task('addDomain').run({ domain: 'https://Shop.Example.com/' }, ctx);

    expect(calls.domains).toEqual([{ tenantId: '1', domain: 'shop.example.com' }]);
    expect(answer).toMatchObject({
      domain: { domain: 'shop.example.com', verified: false, records: [{ type: 'TXT' }] }
    });
    expect(logs).toEqual(['Added shop.example.com to the tenant "acme", waiting for its proof']);
  });

  it('refuses what is not a domain, and one that is somebody else’s', async () => {
    const ctx = context({ ...ON_ACME, user: user(['tenantManage']) }).ctx;
    for (const domain of ['localhost', 'shop.example.com:8443', 'shop.example.com/path', '-x.example.com']) {
      await expect(task('addDomain').run({ domain }, ctx)).rejects.toThrow('is not a domain');
    }

    const { store } = fakeStore(CONTRACT, { domainTaken: true });
    await expect(
      task('addDomain').run(
        { domain: 'shop.example.com' },
        context({ ...ON_ACME, user: user(['tenantManage']), tenants: store }).ctx
      )
    ).rejects.toThrow('already somebody');
  });
});

/** A space that sells plans: payments come with Standard, and its key is kept sealed. */
const SOLD: TenantsContract = {
  ...CONTRACT,
  brand: { ...CONTRACT.brand, payLink: { type: 'url', label: 'Payment link', feature: 'payments' } },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: { label: 'Standard', features: ['payments'] }
  },
  secrets: {
    stripeKey: { label: 'Stripe secret key', feature: 'payments' },
    paypalSecret: { label: 'PayPal secret', feature: 'payments' }
  }
};

describe('tenant.setPlan', () => {
  it('puts a tenant on a plan by its slug, for a role across the space — empty is the default', async () => {
    const { store, calls } = fakeStore(SOLD);
    const ctx = context({ user: user(['tenantManage']), tenants: store }).ctx;

    expect(await task('setPlan').run({ slug: 'acme', plan: 'standard' }, ctx)).toMatchObject({
      tenant: { plan: 'standard', features: ['payments'] }
    });
    expect(await task('setPlan').run({ slug: 'acme', plan: '' }, ctx)).toMatchObject({
      tenant: { plan: 'free', features: [] }
    });
    expect(calls.plans).toEqual([
      { slug: 'acme', plan: 'standard' },
      { slug: 'acme', plan: null }
    ]);
  });

  // What a tenant may have is never its own to give itself: not on its page, not without managing tenants.
  it('refuses a tenant’s own page, whoever does not manage tenants, a plan not sold, and a space that sells none', async () => {
    const { store } = fakeStore(SOLD);
    await expect(
      task('setPlan').run(
        { slug: 'acme', plan: 'standard' },
        context({ ...ON_ACME, user: user(['tenantManage']), tenants: store }).ctx
      )
    ).rejects.toThrow('does not choose its own plan');
    await expect(
      task('setPlan').run(
        { slug: 'acme', plan: 'standard' },
        context({ user: user(['tenantBrand']), tenants: store }).ctx
      )
    ).rejects.toThrow('Missing permissions: tenantManage');
    await expect(
      task('setPlan').run({ slug: 'acme', plan: 'gold' }, context({ user: user(['tenantManage']), tenants: store }).ctx)
    ).rejects.toThrow('"gold" is not a plan of the space\'s: it sells free, standard');
    await expect(
      task('setPlan').run({ slug: 'acme', plan: 'standard' }, context({ user: user(['tenantManage']) }).ctx)
    ).rejects.toThrow('sells its tenants no plans');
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

describe('a tenant on a plan', () => {
  it('reads a field its plan does not include as the default, and refuses to save it', async () => {
    const free = fakeStore(SOLD, { held: record({ brand: { payLink: 'https://buy.stripe.com/x' } }) }).store;
    const read = await task('get').run({}, context({ ...ON_ACME, tenants: free }).ctx);
    expect((read as { tenant: { brand: Record<string, string> } }).tenant.brand).not.toHaveProperty('payLink');

    await expect(
      task('setBrand').run(
        { brand: { payLink: 'https://buy.stripe.com/y' } },
        context({ ...ON_ACME, user: user(['tenantBrand']), tenants: free }).ctx
      )
    ).rejects.toThrow('Payment link comes with the Standard plan.');

    const paying = fakeStore(SOLD, { held: record({ plan: 'standard' }) });
    await task('setBrand').run(
      { brand: { payLink: 'https://buy.stripe.com/y' } },
      context({ ...ON_ACME, user: user(['tenantBrand']), tenants: paying.store }).ctx
    );
    expect(paying.calls.branded).toEqual([
      { tenantId: '1', change: { payLink: 'https://buy.stripe.com/y' }, personal: ['phone'] }
    ]);
  });
});

describe('tenant.setSecrets', () => {
  it('seals the secrets its plan includes, says which it keeps, and never logs a value', async () => {
    const { store, calls } = fakeStore(SOLD, { held: record({ plan: 'standard' }) });
    const { ctx, logs } = context({ ...ON_ACME, user: user(['tenantManage']), tenants: store });

    expect(await task('setSecrets').run({ secrets: { stripeKey: ' sk_live_123 ' } }, ctx)).toEqual({
      secrets: { stripeKey: true, paypalSecret: false }
    });
    expect(await task('setSecrets').run({ secrets: '{"stripeKey": null}' }, ctx)).toEqual({
      secrets: { stripeKey: false, paypalSecret: false }
    });
    expect(calls.sealed).toEqual([
      { tenantId: '1', change: { stripeKey: 'sk_live_123' } },
      { tenantId: '1', change: { stripeKey: null } }
    ]);
    expect(logs.join(' ')).not.toContain('sk_live_123');
  });

  it('refuses a secret not declared, one its plan holds back, nobody managing it, and a space’s own page', async () => {
    const free = fakeStore(SOLD).store;
    await expect(
      task('setSecrets').run(
        { secrets: { stripeKey: 'sk' } },
        context({ ...ON_ACME, user: user(['tenantManage']), tenants: free }).ctx
      )
    ).rejects.toThrow("Stripe secret key is not in this tenant's plan.");
    const paying = fakeStore(SOLD, { held: record({ plan: 'standard' }) }).store;
    await expect(
      task('setSecrets').run(
        { secrets: { apiKey: 'x' } },
        context({ ...ON_ACME, user: user(['tenantManage']), tenants: paying }).ctx
      )
    ).rejects.toThrow('"apiKey" is not a secret this site keeps');
    await expect(
      task('setSecrets').run(
        { secrets: { stripeKey: 'sk' } },
        context({ ...ON_ACME, user: user(['tenantBrand']), tenants: paying }).ctx
      )
    ).rejects.toThrow('Missing permissions: tenantManage');
    await expect(
      task('setSecrets').run(
        { secrets: { stripeKey: 'sk' } },
        context({ user: user(['tenantManage']), tenants: paying }).ctx
      )
    ).rejects.toThrow('acts on the tenant whose page asked');
  });

  it('shows whoever manages a tenant which secrets it keeps, and a visitor nothing of them', async () => {
    const kept = fakeStore(SOLD, { held: record({ plan: 'standard', secrets: ['stripeKey'] }) }).store;
    const managed = await task('get').run({}, context({ ...ON_ACME, user: user(['tenantManage']), tenants: kept }).ctx);
    const visited = await task('get').run({}, context({ ...ON_ACME, tenants: kept }).ctx);

    expect(managed).toMatchObject({ tenant: { secrets: { stripeKey: true, paypalSecret: false } } });
    expect((visited as { tenant: Record<string, unknown> }).tenant).not.toHaveProperty('secrets');
  });
});

describe('tenant.suspendOverdue', () => {
  const now = () => Math.floor(Date.now() / 1000);
  const days = (count: number) => count * 86400;
  /** A store of many tenants, read a page at a time as the platform's is: what is suspended leaves the active ones. */
  const estate = (records: ActionTenantRecord[]) => {
    const statuses = new Map(records.map(each => [each.slug, each.status]));
    const suspended: string[] = [];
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
      setStatus: (slug: string, status: 'suspended') => {
        statuses.set(slug, status);
        suspended.push(slug);

        return Promise.resolve(records.find(each => each.slug === slug));
      }
    } as unknown as ActionTenants; // What the sweep reads and writes of a store: its active tenants, and their status.

    return { store, suspended };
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
    const { store, suspended } = estate(records);
    const answer = await task('suspendOverdue').run(
      { graceDays: '3' },
      context({ trigger: 'schedule', tenants: store }).ctx
    );

    expect(suspended).toEqual(['by-hand-late', 'stripe-late']);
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
