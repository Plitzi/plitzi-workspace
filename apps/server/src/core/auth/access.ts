import type { SSRPageAdapters, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { SSRUser } from '@plitzi/sdk-shared';

/**
 * What a person may do on this deployment beyond their account's own roles — the roles they hold in the business whose
 * page asked (a tenant's people, RFC 0035), or any the deployment keeps apart from its accounts. Asked for every
 * signed-in request, after the session is read; what it answers is who the page, the actions and the functions see.
 */
export type UserAccess = (user: SSRUser, req: SSRRequest) => Promise<SSRUser>;

/** `adapters`, their `getUser` answered through `access`. */
export const withAccess = (adapters: SSRPageAdapters, access: UserAccess): SSRPageAdapters => {
  const { getUser } = adapters;
  if (!getUser) {
    return adapters;
  }

  return {
    ...adapters,
    getUser: async (req, res) => {
      const user = await getUser(req, res);

      return user ? access(user, req) : user;
    }
  };
};
