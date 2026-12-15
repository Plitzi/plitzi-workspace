import { describe, expect, it, vi } from 'vitest';

import { declaredAccessOf } from './declaredAccess';

import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { OfflineDataRaw, SSRUser } from '@plitzi/sdk-shared';

const marta = (tenants?: Record<string, string[]>, roles: string[] = []) =>
  ({
    id: 501,
    username: 'marta',
    email: 'm@x.test',
    verified: true,
    roles,
    permissions: [],
    tenants
  }) as unknown as SSRUser; // The fields access reads of a person.

const on = (slug?: string) =>
  ({
    ctx: {
      spaceDeployment: {
        spaceId: 7,
        environment: 'production',
        revision: 3,
        ...(slug ? { tenant: { id: '2', slug, name: slug, version: 'v1', brand: {}, addressedBy: 'path' } } : {})
      }
    }
  }) as unknown as SSRRequest; // A request as access reads it: its resolved deployment.

const document = vi.fn(
  () =>
    Promise.resolve({
      schema: {
        settings: {
          visitorRoles: { support: ['bookingsManage', 'tenantManage'] },
          tenants: { brand: {}, roles: { owner: ['tenantManage', 'tenantBrand'], staff: ['bookingsManage'] } }
        }
      }
    } as unknown as OfflineDataRaw) // The one part of a document access reads.
);

/**
 * A deployment's own tenants (`adapters.tenants`) with no `access` of theirs: the roles its accounts give a person in a
 * tenant (`user.tenants[slug]`, from `accounts.loadAccess`) were ignored, and the salon's owner held nothing on its pages.
 */
describe('what a tenant’s people hold, for tenants a deployment keeps itself', () => {
  const access = declaredAccessOf({ directory: { tenancyOf: vi.fn(), find: vi.fn() } }, { document });

  it('gives the roles the accounts keep with the person, as the space declares them', async () => {
    const held = await access?.(marta({ lola: ['owner'] }), on('lola'));

    expect(held).toMatchObject({ roles: ['owner'], permissions: ['tenantManage', 'tenantBrand'] });
    expect(document).toHaveBeenCalledWith(7, { environment: 'production' }, 3);
  });

  it('gives nothing on another tenant’s pages, nor on the space’s own', async () => {
    expect((await access?.(marta({ lola: ['owner'] }), on('north')))?.permissions).toEqual([]);
    expect((await access?.(marta({ lola: ['owner'] }), on()))?.permissions).toEqual([]);
  });

  it('takes the deployment’s own access where it gives one, after the space-wide roles', async () => {
    const own = vi.fn((user: SSRUser) => Promise.resolve({ ...user, permissions: [...user.permissions, 'own'] }));
    const held = await declaredAccessOf(
      { directory: { tenancyOf: vi.fn(), find: vi.fn() }, access: own },
      { document }
    )?.(marta({}, ['support']), on('lola'));

    expect(held?.permissions).toEqual(['bookingsManage', 'tenantManage', 'own']);
  });
});

/**
 * The roles an account holds across the space (`roles`, from `accounts.loadAccess`), as the space declares them
 * (`settings.visitorRoles`): the platform gives them, a self-hosted server gave nothing — a chain's support, holding
 * `support`, could not take a salon that signed up.
 */
describe('what a person holds across the space, by the roles it declares', () => {
  it('gives the permissions of the declared roles the account holds — with tenants or without', async () => {
    const withTenants = declaredAccessOf({ directory: { tenancyOf: vi.fn(), find: vi.fn() } }, { document });
    const without = declaredAccessOf(undefined, { document });

    for (const access of [withTenants, without]) {
      expect(await access?.(marta({}, ['support', 'unknown']), on())).toMatchObject({
        roles: ['support', 'unknown'],
        permissions: ['bookingsManage', 'tenantManage']
      });
    }
  });

  it('gives nothing for a role the space does not declare, and is nothing where the space cannot be read', async () => {
    expect((await declaredAccessOf(undefined, { document })?.(marta({}, ['unknown']), on()))?.permissions).toEqual([]);
    expect(declaredAccessOf(undefined, undefined)).toBeUndefined();
  });
});
