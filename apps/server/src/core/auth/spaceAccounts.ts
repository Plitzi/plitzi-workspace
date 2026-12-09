import { knowHostDeployment } from '@plitzi/sdk-kernel/deployment';
import { sessionCookieParams } from '@plitzi/sdk-kernel/identity';
import { serverLog } from '@plitzi/sdk-kernel/log';

import { createAuth, DEFAULT_AUTH_BASE_PATH } from './createAuth';
import { createAuthApiStage } from '../http/stages/authApi';
import { createRenewalEndpointStage } from '../http/stages/sessionRenewal';

import type { IdentityAnswers } from './access';
import type { Auth, AuthSettings } from './createAuth';
import type { UsersAdapter } from './users';
import type { SSRContext } from '../http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { Environment } from '@plitzi/sdk-shared';

/**
 * Spaces that sign their own people in (`userProvider: 'space'`): each with an auth of its own — its
 * accounts, and its credentials under an issuer of its own, so a session of one space is nothing in another, nor on
 * the platform, nor the platform's in it. Where those accounts are kept is the deployment's.
 */
export type SpaceAccountsConfig = {
  /**
   * The auth of the space in one of its environments, when it signs its own people in — made once per space and
   * environment and kept by the deployment — or nothing for one that does not. Each environment has its own people: an
   * account made in staging is nobody in production. Asked on every request of a space's host.
   */
  authOf: (spaceId: number, environment: Environment) => Promise<Auth | undefined>;
};

/**
 * The auth of each space that signs its own people in, made from the `users` the deployment gives for it
 * (`adapters.users.spaces`) — once per `users` object: a realm of its own per space and environment (its issuer
 * `<issuer>/spaces/<id>/<environment>`, so a session of one space is nothing in another nor on the deployment), a cookie
 * of its own on the space's host (`<name>_space`), and none of the deployment's hosts as its own.
 */
export const spaceAccountsOf = (
  spaces: NonNullable<UsersAdapter['spaces']>,
  settings: AuthSettings
): SpaceAccountsConfig => {
  const made = new WeakMap<UsersAdapter, Auth>();
  const deploymentCookie = (hostname: string): string => sessionCookieParams({ hostname }, settings.cookie).name;

  return {
    authOf: async (spaceId, environment) => {
      const users = await spaces.usersOf(spaceId, environment);
      if (!users) {
        return undefined;
      }

      const kept = made.get(users);
      if (kept) {
        return kept;
      }

      const auth = createAuth({
        ...settings,
        users,
        tokens: { ...settings.tokens, issuer: `${settings.tokens.issuer}/spaces/${String(spaceId)}/${environment}` },
        cookie: { ...settings.cookie, name: hostname => `${deploymentCookie(hostname)}_space` },
        platform: { ...settings.platform, hosts: [], origins: [] }
      });
      made.set(users, auth);

      return auth;
    }
  };
};

/** Whether `path` is `base` or under it. */
const underPath = (path: string, base: string): boolean => path === base || path.startsWith(`${base}/`);

/** How often a space whose people cannot be reached is said in the log: an outage is a line a minute, not a request. */
const UNREACHABLE_SAID_EVERY_MS = 60_000;
const unreachableSaid = new Map<number, number>();

/**
 * The space's people cannot be reached — where the deployment keeps them does not answer — and this request goes on
 * without them: said once a minute while it lasts, naming the space and why.
 */
const sayUnreachable = (req: Pick<SSRRequest, 'ctx'>, error: unknown, going: string): void => {
  const spaceId = req.ctx.spaceDeployment?.spaceId ?? 0;
  const now = Date.now();
  if (now - (unreachableSaid.get(spaceId) ?? 0) < UNREACHABLE_SAID_EVERY_MS) {
    return;
  }

  unreachableSaid.set(spaceId, now);
  serverLog.warn('Auth', `Space ${String(spaceId)}'s people cannot be reached: ${going}`, error);
};

/** The auth of the space the request resolved to, when it signs its own people in. */
export const spaceAuthOf = async (
  config: SpaceAccountsConfig,
  req: Pick<SSRRequest, 'ctx'>
): Promise<Auth | undefined> => {
  const deployment = req.ctx.spaceDeployment;
  const spaceId = deployment?.spaceId;

  return typeof spaceId === 'number' ? config.authOf(spaceId, deployment?.environment ?? 'main') : undefined;
};

/**
 * The `/auth/*` flows of a space that signs its own people in, answered by its own auth, in front of the platform's:
 * on its host, signing up, in and out, renewing and every other flow is its own.
 */
export const createSpaceAccountsStage = (
  config: SpaceAccountsConfig,
  basePath = DEFAULT_AUTH_BASE_PATH
): Stage<SSRContext> => {
  const stages = new WeakMap<Auth, Stage<SSRContext>[]>();

  return async ctx => {
    await knowHostDeployment(ctx);
    let auth: Auth | undefined;
    try {
      auth = await spaceAuthOf(config, ctx.req);
    } catch (error) {
      // Its flows wait for its people — signing in, up, out — and say so; its pages go on, for nobody signed in.
      if (!underPath(ctx.req.path, basePath)) {
        return false;
      }

      sayUnreachable(ctx.req, error, 'its sign-in flows answer 503 until they are back');
      ctx.res.setStatus(503);
      ctx.res.setHeader('Content-Type', 'application/json; charset=utf-8');
      ctx.res.setHeader('Retry-After', '30');
      ctx.res.send(
        JSON.stringify({
          error: "This site's accounts are not answering right now: try signing in again in a moment",
          reason: 'accounts_unavailable'
        })
      );

      return true;
    }

    if (!auth) {
      return false;
    }

    let held = stages.get(auth);
    if (!held) {
      held = [createAuthApiStage(auth, auth.basePath, auth.access), createRenewalEndpointStage(auth)];
      stages.set(auth, held);
    }

    for (const stage of held) {
      if (await stage(ctx)) {
        return true;
      }
    }

    return false;
  };
};

/** Who a visitor is: on a space that signs its own people in, by its auth; anywhere else, by the deployment's. */
export const withSpaceAccounts = <T extends IdentityAnswers>(adapters: T, config: SpaceAccountsConfig): T => ({
  ...adapters,
  getUser: async (req: SSRRequest, res?: SSRResponseHelpers) => {
    let auth: Auth | undefined;
    try {
      auth = await spaceAuthOf(config, req);
    } catch (error) {
      // Its people cannot be reached: the page is drawn for nobody signed in — never as the deployment's, a realm apart —
      // rather than failing for every visitor of the space while its store is gone.
      sayUnreachable(req, error, 'its pages are drawn for nobody signed in until they are back');

      return undefined;
    }

    if (!auth) {
      return adapters.getUser?.(req, res);
    }

    const user = await auth.ssrAdapters.getUser(req, res);

    return user && auth.access ? auth.access(user, req) : user;
  }
});
