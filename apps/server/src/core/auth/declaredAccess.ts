import { placeServed } from '@plitzi/sdk-kernel/deployment';
import { visitorAccess } from '@plitzi/sdk-shared/auth';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';

import type { UserAccess } from './access';
import type { TenantsAdapter } from '../../adapters/space';
import type { SpaceAdapter, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { OfflineDataRaw, SSRUser } from '@plitzi/sdk-shared';

/** The space's document a request is served from, read once for what it declares of roles. */
const declaredSettings = async (
  document: NonNullable<SpaceAdapter['document']>,
  req: SSRRequest
): Promise<OfflineDataRaw['schema']['settings'] | undefined> => {
  const deployment = req.ctx.spaceDeployment;
  if (!deployment || typeof deployment.spaceId !== 'number') {
    return undefined;
  }

  return (await document(deployment.spaceId, placeServed(deployment), deployment.revision ?? 0))?.schema.settings;
};

/** `user`, holding besides what it held the roles and permissions of `held`. */
const holding = (user: SSRUser, held: { roles: string[]; permissions: string[] }): SSRUser =>
  held.roles.length === 0 && held.permissions.length === 0
    ? user
    : {
        ...user,
        roles: [...new Set([...user.roles, ...held.roles])],
        permissions: [...new Set([...user.permissions, ...held.permissions])]
      };

/**
 * What a person holds by the roles the space declares, for a deployment whose accounts say who holds which
 * (`accounts.loadAccess`) — as the platform answers them:
 * - across the space, the permissions of the visitor roles they hold (`user.roles`, given by `settings.visitorRoles`):
 *   a chain's support acts on every salon;
 * - on a tenant's pages, for tenants the deployment keeps itself (`adapters.tenants`), its own `access` where it gives
 *   one; else the roles its accounts keep with the person in that tenant (`user.tenants[slug]`), given by
 *   `settings.tenants.roles`.
 *
 * Read off the space's document (`adapters.space.document`); without one, only a tenants' own `access`. Without it, a
 * backend's roles were ignored: a salon's owner held nothing on its own pages, and the chain's support nothing anywhere.
 */
export const declaredAccessOf = (
  tenants: TenantsAdapter | undefined,
  space: Pick<SpaceAdapter, 'document'> | undefined
): UserAccess | undefined => {
  const document = space?.document;
  if (!document) {
    return tenants?.access;
  }

  const own = tenants?.access;

  return async (user, req) => {
    const tenant = tenants && !own ? req.ctx.spaceDeployment?.tenant : undefined;
    const kept = tenant ? (user.tenants?.[tenant.slug] ?? []) : [];
    // A person holding no role, anywhere, is answered without reading the space.
    const settings = user.roles.length > 0 || kept.length > 0 ? await declaredSettings(document, req) : undefined;
    const acrossSpace = holding(user, visitorAccess(settings?.visitorRoles, user.roles));
    if (own) {
      return own(acrossSpace, req);
    }

    if (kept.length === 0) {
      return acrossSpace;
    }

    const declared = settings?.tenants;
    const checked = declared === undefined ? undefined : checkTenantsContract(declared);

    return holding(acrossSpace, visitorAccess(checked?.ok ? checked.contract.roles : undefined, kept));
  };
};
