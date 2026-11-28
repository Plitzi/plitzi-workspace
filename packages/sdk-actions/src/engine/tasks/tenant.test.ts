import { describe, expect, it } from 'vitest';

import { tenantTasks } from './tenant';

import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { RunUser } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const CONTRACT: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Business name', default: 'Your business', head: 'title' },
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
  domains: [{ domain: 'acme.example', verified: true }],
  ...overrides
});

type Calls = {
  created: unknown[];
  branded: unknown[];
  invited: unknown[];
  domains: unknown[];
  statuses: unknown[];
  listed: unknown[];
};

const fakeStore = (
  contract: TenantsContract | null = CONTRACT,
  answers: { taken?: boolean; domainTaken?: boolean } = {}
) => {
  const calls: Calls = { created: [], branded: [], invited: [], domains: [], statuses: [], listed: [] };
  const store: ActionTenants = {
    contract: () => Promise.resolve(contract ?? undefined),
    create: (tenant, owner) => {
      calls.created.push({ tenant, owner });

      return Promise.resolve(answers.taken ? 'taken' : record({ slug: tenant.slug, name: tenant.name }));
    },
    get: tenantId => Promise.resolve(tenantId === '1' ? record() : undefined),
    list: page => {
      calls.listed.push(page);

      return Promise.resolve({ tenants: [record()], ...(page.after ? {} : { next: 'acme' }) });
    },
    setStatus: (slug, status) => {
      calls.statuses.push({ slug, status });

      return Promise.resolve(slug === 'acme' ? record({ status }) : undefined);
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

  it('keeps a business that signs itself up waiting where the space reviews them, and says so', async () => {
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

  it('refuses where the space does not let a business sign itself up', async () => {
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
        brand: { name: 'Your business', primary: '#0f766e' }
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
