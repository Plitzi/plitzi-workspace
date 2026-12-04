import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSealingKey, isSealed, personalSealing } from '@plitzi/sdk-kernel/sealing';

import { createFileTenants } from './fileTenants';

import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { SSRUser } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const CONTRACT: TenantsContract = {
  brand: {
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary' },
    phone: { type: 'phone', label: 'Phone', pii: true }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'], staff: ['ordersManage'] }
};

const dirs: string[] = [];

const fileTenants = (sealed = true, log?: (message: string) => void) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'file-tenants-'));
  dirs.push(dir);
  const file = path.join(dir, 'state', 'tenants.json');

  return {
    file,
    ...createFileTenants({
      file,
      contract: () => Promise.resolve(CONTRACT),
      tenancy: () => ({ addressing: ['path'] }),
      ...(sealed ? { sealing: personalSealing(createSealingKey()) } : {}),
      ...(log ? { log } : {})
    })
  };
};

afterEach(() => {
  dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }));
});

const person = (id: number, email: string, verified = true): SSRUser =>
  ({ id, username: `p${String(id)}`, email, verified, roles: [], permissions: [] }) as unknown as SSRUser; // The fields `access` reads.

const onTenant = (tenantId: string) =>
  ({ ctx: { spaceDeployment: { spaceId: 1, environment: 'main', revision: 0, tenant: { id: tenantId } } } }) as Pick<
    SSRRequest,
    'ctx'
  >; // A request as `access` reads it: its resolved deployment.

const MAIN = { spaceId: 1, environment: 'main' } as const;

describe('tenants kept in a file', () => {
  it('serves what the store writes: a tenant created is found by its slug, its first owner holding its role', async () => {
    const { store, directory, access } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    expect(await directory.tenancyOf(1)).toEqual({ addressing: ['path'] });
    expect(await directory.find(1, 'acme', 'main')).toMatchObject({ id: created.id, status: 'active', version: '1' });
    expect(
      await store.create(MAIN, { slug: 'acme', name: 'Again', status: 'active' }, { accountId: 8, role: 'owner' })
    ).toBe('taken');

    const owner = await access(person(7, 'owner@example.com'), onTenant(created.id));
    expect(owner.permissions.sort()).toEqual(['tenantBrand', 'tenantManage']);
    const stranger = await access(person(9, 'nobody@example.com'), onTenant(created.id));
    expect(stranger.permissions).toEqual([]);
  });

  it('seals a personal field in the file, reads it in the clear, and renews the version', async () => {
    const { store, directory, file } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    const saved = await store.brand.setBrand(MAIN, created.id, { primary: '#0f766e', phone: '+34 600 000 000' }, [
      'phone'
    ]);
    expect(saved.brand).toEqual({ primary: '#0f766e', phone: '+34 600 000 000' });
    expect(readFileSync(file, 'utf-8')).not.toContain('600 000 000');
    const found = await directory.find(1, 'acme', 'main');
    expect(isSealed(found?.brand.phone)).toBe(true);
    expect(found?.version).toBe('2');
    expect(await directory.open?.(1, found?.brand ?? {})).toMatchObject({ phone: '+34 600 000 000' });
  });

  it('says once, where it keeps a personal value unsealed', async () => {
    const log = vi.fn();
    const { store } = fileTenants(false, log);
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    await store.brand.setBrand(MAIN, created.id, { phone: '+34 600 000 000' }, ['phone']);
    await store.brand.setBrand(MAIN, created.id, { phone: '+34 600 000 001' }, ['phone']);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toContain('unsealed');
  });

  it('gives an invited role to the first verified account with the address, once', async () => {
    const { store, access } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    await store.invites.invite(MAIN, created.id, 'Staff@Example.com', 'staff');
    expect((await access(person(11, 'staff@example.com', false), onTenant(created.id))).roles).toEqual([]);
    expect((await access(person(11, 'staff@example.com'), onTenant(created.id))).roles).toEqual(['staff']);
    expect((await access(person(12, 'staff@example.com'), onTenant(created.id))).roles).toEqual([]);
  });

  it('counts the roles the accounts keep with the person, in this tenant only and as the space declares them', async () => {
    const { store, access } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    // Kept by the deployment's backend, not among the file's members: staff here, owner of another tenant, and a role
    // the space does not declare.
    const marta = { ...person(21, 'marta@example.com'), tenants: { acme: ['staff', 'manager'], other: ['owner'] } };
    const held = await access(marta, onTenant(created.id));

    expect(held.roles).toEqual(['staff']);
    expect(held.permissions).toEqual(['ordersManage']);
    // Beside what the file keeps of a member.
    const owner = await access(
      { ...person(7, 'owner@example.com'), tenants: { acme: ['staff'] } },
      onTenant(created.id)
    );
    expect(owner.roles.sort()).toEqual(['owner', 'staff']);
  });

  it('lists a page at a time, and keeps a domain to one tenant', async () => {
    const { store } = fileTenants();
    const acme = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    const bolt = await store.create(
      MAIN,
      { slug: 'bolt', name: 'Bolt', status: 'active' },
      { accountId: 8, role: 'owner' }
    );
    if (acme === 'taken' || bolt === 'taken') {
      throw new Error('taken');
    }

    const first = await store.list(MAIN, { limit: 1 });
    expect(first).toMatchObject({ tenants: [{ slug: 'acme' }], next: 'acme' });
    expect(await store.list(MAIN, { limit: 1, after: 'acme' })).toMatchObject({ tenants: [{ slug: 'bolt' }] });

    expect(await store.domains.addDomain(MAIN, acme.id, 'acme.example.com')).toEqual({
      domain: 'acme.example.com',
      verified: false
    });
    expect(await store.domains.addDomain(MAIN, bolt.id, 'acme.example.com')).toBe('taken');
  });

  // A project deployed on its own domain served a tenant's own domain as nobody's: the file says which serves which.
  it('resolves a tenant by its own domain once it is marked verified — never before', async () => {
    const { store, directory, file } = fileTenants();
    const acme = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (acme === 'taken') {
      throw new Error('taken');
    }

    await store.domains.addDomain(MAIN, acme.id, 'acme.example.com');
    expect(await directory.findByDomain?.(1, 'acme.example.com', 'main')).toBeUndefined();

    // Whoever runs the deployment points the domain at it, and marks it so.
    writeFileSync(file, readFileSync(file, 'utf8').replace(/"verified": false/, '"verified": true'));
    expect(await directory.findByDomain?.(1, 'ACME.example.com', 'main')).toBe('acme');
    expect(await directory.findByDomain?.(1, 'other.example.com', 'main')).toBeUndefined();
  });

  it('keeps each environment’s tenants apart, and takes one that waits by its slug', async () => {
    const { store, directory } = fileTenants();
    await store.create(MAIN, { slug: 'acme', name: 'Acme', status: 'pending' }, { accountId: 7, role: 'owner' });

    expect(await directory.find(1, 'acme', 'production')).toBeUndefined();
    expect(await store.list({ spaceId: 1, environment: 'production' }, { limit: 10 })).toEqual({ tenants: [] });
    expect(await store.list(MAIN, { limit: 10, status: 'pending' })).toMatchObject({ tenants: [{ slug: 'acme' }] });

    expect(await store.setStatus(MAIN, 'acme', 'active', null)).toMatchObject({ slug: 'acme', status: 'active' });
    expect(await directory.find(1, 'acme', 'main')).toMatchObject({ status: 'active', version: '2' });
    expect(await store.setStatus(MAIN, 'nobody', 'active', null)).toBeUndefined();

    // Suspended, why is kept with it; served again, it goes.
    const unpaid = { reason: 'unpaid' as const, at: 100 };
    expect(await store.setStatus(MAIN, 'acme', 'suspended', unpaid)).toMatchObject({ suspension: unpaid });
    expect(await store.setStatus(MAIN, 'acme', 'active', unpaid)).toMatchObject({ suspension: null });
  });

  it('puts a tenant on a plan — its version renewed, the directory carrying it — and keeps its secrets sealed', async () => {
    const { store, directory, file } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    expect(created).toMatchObject({ plan: null, secrets: [] });
    expect(await store.plans.setPlan(MAIN, 'acme', 'standard')).toMatchObject({ plan: 'standard' });
    expect(await directory.find(1, 'acme', 'main')).toMatchObject({ plan: 'standard', version: '2' });
    expect(await store.plans.setPlan(MAIN, 'gone', 'standard')).toBeUndefined();

    const kept = await store.secrets.setSecrets(MAIN, created.id, { stripeKey: 'sk_test_acme_123456' });
    expect(kept.secrets).toEqual(['stripeKey']);
    expect(readFileSync(file, 'utf-8')).not.toContain('sk_test_acme_123456');
    expect(await store.secrets.secrets(MAIN, created.id)).toEqual({ stripeKey: 'sk_test_acme_123456' });

    expect((await store.secrets.setSecrets(MAIN, created.id, { stripeKey: null })).secrets).toEqual([]);
    expect(await store.secrets.secrets(MAIN, created.id)).toEqual({});
  });

  it('keeps the sites that may frame a tenant’s pages — its version renewed, the directory carrying them', async () => {
    const { store, directory } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    expect(created.embedSites).toEqual([]);
    expect(await store.embedding.setEmbedSites(MAIN, created.id, ['https://acmenails.example'])).toMatchObject({
      embedSites: ['https://acmenails.example']
    });
    expect(await directory.find(1, 'acme', 'main')).toMatchObject({
      embedSites: ['https://acmenails.example'],
      version: '2'
    });
    expect(await store.embedding.setEmbedSites(MAIN, created.id, [])).toMatchObject({ embedSites: [] });
    expect(await directory.find(1, 'acme', 'main')).not.toHaveProperty('embedSites');
    expect(await store.embedding.setEmbedSites(MAIN, 'gone', [])).toBeUndefined();
  });

  it('keeps a plan and the subscription paying for it together, and drops both at once', async () => {
    const { store, directory } = fileTenants();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    if (created === 'taken') {
      throw new Error('taken');
    }

    expect(created.billing).toBeNull();
    const billing = { provider: 'stripe', plan: 'pro', subscription: 'sub_1', status: 'active', renewsAt: 1 } as const;
    expect(await store.plans.setSubscription(MAIN, created.id, 'pro', billing)).toMatchObject({ plan: 'pro', billing });
    expect(await directory.find(1, 'acme', 'main')).toMatchObject({ plan: 'pro', version: '2' });

    expect(await store.plans.setSubscription(MAIN, created.id, null, null)).toMatchObject({
      plan: null,
      billing: null
    });
    expect(await store.plans.setSubscription(MAIN, 'gone', null, null)).toBeUndefined();
  });
});

describe("a file store's tenant people", () => {
  it('are those holding a role in the tenant, at the address its emailOf gives — none without one', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'file-tenants-people-'));
    const config = { file: path.join(dir, 'tenants.json'), contract: () => Promise.resolve(CONTRACT) };
    const { store } = createFileTenants({
      ...config,
      emailOf: id => Promise.resolve(id === '7' ? 'owner@acme.example' : undefined)
    });
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );
    const id = created === 'taken' ? '' : created.id;

    expect(await store.people.list(MAIN, id)).toEqual([{ email: 'owner@acme.example', role: 'owner' }]);
    const logs: string[] = [];
    const blind = createFileTenants({ ...config, log: line => logs.push(line) });
    expect(await blind.store.people.list(MAIN, id)).toEqual([]);
    expect(logs[0]).toContain('given no `emailOf`');
  });
});

describe('a file that starts with the tenants a space was taken out of Plitzi with', () => {
  const LOLA = {
    slug: 'lola',
    name: 'Lola Nails',
    status: 'active',
    brand: { primary: '#be185d' },
    plan: 'pro',
    suspension: null
  } as const;
  const TESS = {
    slug: 'tess',
    name: 'Tess',
    status: 'suspended',
    brand: {},
    plan: null,
    suspension: { reason: 'unpaid', at: 1_700_000_000 }
  } as const;

  const startingWith = () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'file-tenants-'));
    dirs.push(dir);
    const file = path.join(dir, 'state', 'tenants.json');

    return {
      file,
      ...createFileTenants({
        file,
        contract: () => Promise.resolve(CONTRACT),
        tenancy: () => ({ addressing: ['path'] }),
        taken: { spaceId: 1, environment: 'main', tenants: [LOLA, TESS] }
      })
    };
  };

  it('serves them before anything is written, with nobody holding a role in them', async () => {
    const { file, store, directory, access } = startingWith();

    expect(await directory.find(1, 'lola', 'main')).toMatchObject({
      id: '1',
      status: 'active',
      plan: 'pro',
      version: '1'
    });
    expect(await store.find(MAIN, 'tess')).toMatchObject({
      id: '2',
      status: 'suspended',
      suspension: { reason: 'unpaid', at: 1_700_000_000 },
      domains: [],
      secrets: []
    });
    expect(await store.find({ spaceId: 1, environment: 'production' }, 'lola')).toBeUndefined();
    expect((await access(person(7, 'owner@example.com'), onTenant('1'))).permissions).toEqual([]);
    expect(() => readFileSync(file)).toThrow(/ENOENT/);
  });

  it('keeps them with the first write, numbering what is made after them', async () => {
    const { file, store } = startingWith();
    const created = await store.create(
      MAIN,
      { slug: 'acme', name: 'Acme', status: 'active' },
      { accountId: 7, role: 'owner' }
    );

    expect(created).toMatchObject({ id: '3', slug: 'acme' });
    const kept = JSON.parse(readFileSync(file, 'utf-8')) as {
      spaces: Record<string, { environments: { main: { slug: string }[] } }>;
    };
    expect(kept.spaces['1'].environments.main.map(({ slug }) => slug)).toEqual(['lola', 'tess', 'acme']);
  });
});
