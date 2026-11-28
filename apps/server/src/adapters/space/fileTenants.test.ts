import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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

describe('tenants kept in a file', () => {
  it('serves what the store writes: a tenant created is found by its slug, its first owner holding its role', async () => {
    const { store, directory, access } = fileTenants();
    const created = await store.create(1, { slug: 'acme', name: 'Acme' }, { accountId: 7, role: 'owner' });
    if (created === 'taken') {
      throw new Error('taken');
    }

    expect(await directory.tenancyOf(1)).toEqual({ addressing: ['path'] });
    expect(await directory.find(1, 'acme')).toMatchObject({ id: created.id, status: 'active', version: '1' });
    expect(await store.create(1, { slug: 'acme', name: 'Again' }, { accountId: 8, role: 'owner' })).toBe('taken');

    const owner = await access(person(7, 'owner@example.com'), onTenant(created.id));
    expect(owner.permissions.sort()).toEqual(['tenantBrand', 'tenantManage']);
    const stranger = await access(person(9, 'nobody@example.com'), onTenant(created.id));
    expect(stranger.permissions).toEqual([]);
  });

  it('seals a personal field in the file, reads it in the clear, and renews the version', async () => {
    const { store, directory, file } = fileTenants();
    const created = await store.create(1, { slug: 'acme', name: 'Acme' }, { accountId: 7, role: 'owner' });
    if (created === 'taken') {
      throw new Error('taken');
    }

    const saved = await store.setBrand(1, created.id, { primary: '#0f766e', phone: '+34 600 000 000' }, ['phone']);
    expect(saved.brand).toEqual({ primary: '#0f766e', phone: '+34 600 000 000' });
    expect(readFileSync(file, 'utf-8')).not.toContain('600 000 000');
    const found = await directory.find(1, 'acme');
    expect(isSealed(found?.brand.phone)).toBe(true);
    expect(found?.version).toBe('2');
    expect(await directory.open?.(1, found?.brand ?? {})).toMatchObject({ phone: '+34 600 000 000' });
  });

  it('says once, where it keeps a personal value unsealed', async () => {
    const log = vi.fn();
    const { store } = fileTenants(false, log);
    const created = await store.create(1, { slug: 'acme', name: 'Acme' }, { accountId: 7, role: 'owner' });
    if (created === 'taken') {
      throw new Error('taken');
    }

    await store.setBrand(1, created.id, { phone: '+34 600 000 000' }, ['phone']);
    await store.setBrand(1, created.id, { phone: '+34 600 000 001' }, ['phone']);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toContain('unsealed');
  });

  it('gives an invited role to the first verified account with the address, once', async () => {
    const { store, access } = fileTenants();
    const created = await store.create(1, { slug: 'acme', name: 'Acme' }, { accountId: 7, role: 'owner' });
    if (created === 'taken') {
      throw new Error('taken');
    }

    await store.invite(1, created.id, 'Staff@Example.com', 'staff');
    expect((await access(person(11, 'staff@example.com', false), onTenant(created.id))).roles).toEqual([]);
    expect((await access(person(11, 'staff@example.com'), onTenant(created.id))).roles).toEqual(['staff']);
    expect((await access(person(12, 'staff@example.com'), onTenant(created.id))).roles).toEqual([]);
  });

  it('lists a page at a time, and keeps a domain to one tenant', async () => {
    const { store } = fileTenants();
    const acme = await store.create(1, { slug: 'acme', name: 'Acme' }, { accountId: 7, role: 'owner' });
    const bolt = await store.create(1, { slug: 'bolt', name: 'Bolt' }, { accountId: 8, role: 'owner' });
    if (acme === 'taken' || bolt === 'taken') {
      throw new Error('taken');
    }

    const first = await store.list(1, { limit: 1 });
    expect(first).toMatchObject({ tenants: [{ slug: 'acme' }], next: 'acme' });
    expect(await store.list(1, { limit: 1, after: 'acme' })).toMatchObject({ tenants: [{ slug: 'bolt' }] });

    expect(await store.addDomain(1, acme.id, 'acme.example.com')).toEqual({
      domain: 'acme.example.com',
      verified: false
    });
    expect(await store.addDomain(1, bolt.id, 'acme.example.com')).toBe('taken');
  });
});
