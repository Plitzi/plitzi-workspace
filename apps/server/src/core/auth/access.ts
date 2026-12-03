import type { SSRPageAdapters, SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { SSRUser } from '@plitzi/sdk-shared';

/**
 * What a person may do on this deployment beyond their account's own roles — the roles they hold in the tenant whose
 * page asked (a tenant's people), or any the deployment keeps apart from its accounts. Asked for every
 * signed-in request, after the session is read; what it answers is who the page, the actions and the functions see.
 */
export type UserAccess = (user: SSRUser, req: SSRRequest) => Promise<SSRUser>;

/** What says who a request is, of a page server's adapters or a worker's identity. */
export type IdentityAnswers = Partial<Pick<SSRPageAdapters, 'getUser' | 'exchangeCredential'>>;

/**
 * `adapters`, who a request is answered through `access` — the session a page reads (`getUser`) and the person a
 * credential handed over becomes (`exchangeCredential`), so neither tells a page more or less than the other.
 */
export const withAccess = <T extends IdentityAnswers>(adapters: T, access: UserAccess): T => {
  const { getUser, exchangeCredential } = adapters;

  return {
    ...adapters,
    ...(getUser
      ? {
          getUser: async (req: SSRRequest, res?: SSRResponseHelpers) => {
            const user = await getUser(req, res);

            return user ? access(user, req) : user;
          }
        }
      : {}),
    ...(exchangeCredential
      ? {
          exchangeCredential: async (provider: string, token: string, req: SSRRequest) => {
            const result = await exchangeCredential(provider, token, req);

            return result.ok && result.user ? { ...result, user: await access(result.user, req) } : result;
          }
        }
      : {})
  };
};
