import { TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * The role a tenant's first owner starts with: `owner` where the space has one by that name, or the first that may
 * manage its tenant — a space calls its roles as it likes. Empty when it declares none, and nobody can be invited.
 */
export const firstRoleOf = (roles: TenantsContract['roles'] = {}): string => {
  if (Object.hasOwn(roles, 'owner')) {
    return 'owner';
  }

  const names = Object.keys(roles);

  return names.find(name => roles[name].includes(TENANT_PERMISSIONS.manage)) ?? names.at(0) ?? '';
};
