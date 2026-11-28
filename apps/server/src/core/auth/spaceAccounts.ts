import { knowHostDeployment } from '@plitzi/sdk-kernel/deployment';

import { createAuthApiStage } from '../http/stages/authApi';
import { createRenewalEndpointStage } from '../http/stages/sessionRenewal';

import type { Auth } from './createAuth';
import type { SSRContext } from '../http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';
import type { SSRPageAdapters, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Environment, SSRUser } from '@plitzi/sdk-shared';

/**
 * Spaces that sign their own people in (`userProvider: 'space'`, RFC 0035 §7): each with an auth of its own — its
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
  /**
   * The roles and permissions one of a space's own accounts holds on the page asked for — in the tenant it was asked
   * for, across the space — which the account's store does not know: where the deployment keeps who holds what. Absent,
   * the account's own store answers.
   */
  access?: (user: SSRUser, req: SSRRequest) => Promise<SSRUser>;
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
export const createSpaceAccountsStage = (config: SpaceAccountsConfig): Stage<SSRContext> => {
  const stages = new WeakMap<Auth, Stage<SSRContext>[]>();

  return async ctx => {
    await knowHostDeployment(ctx);
    const auth = await spaceAuthOf(config, ctx.req);
    if (!auth) {
      return false;
    }

    let held = stages.get(auth);
    if (!held) {
      held = [createAuthApiStage(auth, auth.basePath, config.access), createRenewalEndpointStage(auth)];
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
export const withSpaceAccounts = (adapters: SSRPageAdapters, config: SpaceAccountsConfig): SSRPageAdapters => ({
  ...adapters,
  getUser: async (req, res) => {
    const auth = await spaceAuthOf(config, req);

    if (!auth) {
      return adapters.getUser?.(req, res);
    }

    const user = await auth.ssrAdapters.getUser(req, res);

    return user && config.access ? config.access(user, req) : user;
  }
});
