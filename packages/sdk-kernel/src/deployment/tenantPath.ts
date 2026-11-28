import { knowHostDeployment } from './hostDeployment';

import type { Stage } from '../http/types';

/**
 * A tenant named by its path (`/acme/orders`) is taken off the request before any route reads it: every stage behind
 * this one — the sign-in routes, the actions, the functions, the pages — sees `/orders`, and the tenant on the resolved
 * deployment. Without it `/acme/auth/login` was nobody's route, and the page's own requests (`/acme/_action`) reached
 * the actions without the tenant they were made in.
 *
 * Resolves the deployment here, early, once: the middleware behind reuses it, since the path it would resolve from is
 * no longer the one that named the tenant. First in the pipeline after health and stats, so a file the page asks for
 * under its tenant's path is the space's file.
 */
export const tenantPathStage: Stage = async ctx => {
  await knowHostDeployment(ctx);

  const { req } = ctx;
  const basePath = req.ctx.spaceDeployment?.tenant?.basePath;
  if (basePath !== undefined && (req.path === basePath || req.path.startsWith(`${basePath}/`))) {
    req.path = req.path.slice(basePath.length) || '/';
  }

  return false;
};
