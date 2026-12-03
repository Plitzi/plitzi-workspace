import { withAccess } from './access';
import { createAuth } from './createAuth';
import { spaceAccountsOf, withSpaceAccounts } from './spaceAccounts';

import type { IdentityAnswers, UserAccess } from './access';
import type { Auth, AuthSettings } from './createAuth';
import type { SpaceAccountsConfig } from './spaceAccounts';
import type { UsersAdapter } from './users';
import type { RequestIdentity } from '@plitzi/sdk-kernel/identity';

/** Two answers of who holds what, the first's before the second's. */
export const chainedAccess = (first: UserAccess | undefined, then: UserAccess | undefined): UserAccess | undefined =>
  first && then ? async (user, req) => then(await first(user, req), req) : (first ?? then);

/**
 * Who a request is, as a deployment's people make it: its session read (`auth`), a space's own people on their host
 * (`users.spaces`), and what each holds — a tenant's people's roles first, then `users.access`. One composition, for a
 * page server and a worker alike, so the two never answer the same request differently.
 */
export const identityOf = ({
  auth,
  users,
  settings,
  tenantsAccess
}: {
  auth: Auth;
  users: UsersAdapter;
  settings: AuthSettings;
  tenantsAccess?: UserAccess;
}) => {
  const spaceAccounts: SpaceAccountsConfig | undefined = users.spaces
    ? spaceAccountsOf(users.spaces, settings)
    : undefined;
  const access = chainedAccess(tenantsAccess, auth.access);

  return {
    spaceAccounts,
    access,
    /** `answers`, answering who a request is through `access` and a space's own people. */
    through: <T extends IdentityAnswers>(answers: T): T => {
      const accessed = access ? withAccess(answers, access) : answers;

      return spaceAccounts ? withSpaceAccounts(accessed, spaceAccounts) : accessed;
    }
  };
};

/**
 * Who a request is, for a process that signs nobody in — a worker beside the page servers (`createWorker({ identity })`):
 * the same `users`, settings and tenants' `access` the page servers are given, answered the same way.
 */
export const createUsersIdentity = ({
  users,
  tenantsAccess,
  ...settings
}: AuthSettings & { users: UsersAdapter; tenantsAccess?: UserAccess }): RequestIdentity => {
  const auth = createAuth({ users, ...settings });
  const { getUser } = identityOf({ auth, users, settings, ...(tenantsAccess ? { tenantsAccess } : {}) }).through(
    auth.ssrIdentityAdapters
  );

  return { getUser };
};
