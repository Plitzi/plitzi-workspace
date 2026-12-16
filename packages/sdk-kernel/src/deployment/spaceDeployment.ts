import { frameAncestorsOf, hstsFor, setOwnHeaders } from '../http/securityHeaders';

import type { BaseContext } from '../http/types';
import type { SpaceAdapter, SSRAdapters } from '../types';
import type { SSRMiddleware } from '../types';
import type { SSRSecurityConfig, ServerBaseConfig } from '../types';

/** What a server answering for a space's host is handed: which deployment a request's host is. */
export type DeploymentAdapters = SSRAdapters & { space: SpaceAdapter & Required<Pick<SpaceAdapter, 'resolve'>> };

/** The context of a server that serves spaces by their host — a page server, a worker. */
export type DeployedContext = BaseContext & { config: ServerBaseConfig & { adapters: DeploymentAdapters } };

export const spaceDeploymentMiddleware = (
  adapters: DeploymentAdapters,
  serverSecurity: SSRSecurityConfig | undefined
): SSRMiddleware => {
  return async (req, res, next) => {
    // Resolved already when a stage needed it first — `tenantPathStage`, which then took the tenant's path off the
    // request, so resolving again from what is left would lose the tenant.
    const deployment = req.ctx.spaceDeployment ?? (await adapters.space.resolve(req));
    req.ctx.spaceDeployment = deployment;

    const { spaceId, error, frameAncestors, security, tenant } = deployment;
    if (spaceId == null || error) {
      res.setStatus(error?.code ?? 404);
      res.send(error?.message ?? 'Space not found');
      return;
    }

    // Framing is a per-space question, so it is answered here rather than by the server-wide default in
    // applySecurityHeaders: one static list cannot know which sites THIS space's owner allowed. Overwrites the
    // default because it is strictly better informed. (CSP frame-ancestors supersedes X-Frame-Options wherever
    // both are understood, and a browser too old for it simply falls back to the stricter default — closed.) A page's
    // response writes it again, beside its Content-Security-Policy (`sendContentSecurityPolicy`).
    if (
      (frameAncestors?.length ?? 0) > 0 ||
      (security?.frameAncestors?.length ?? 0) > 0 ||
      (tenant?.frameAncestors?.length ?? 0) > 0
    ) {
      res.setHeader('Content-Security-Policy', frameAncestorsOf(serverSecurity, deployment) ?? '');
    }

    // A domain of the owner's own says how far https reaches on it: its sub-domains are theirs, not this server's.
    const chosen = security?.hsts;
    if (chosen !== undefined) {
      const hsts = hstsFor(req, serverSecurity, chosen);
      if (hsts) {
        res.setHeader('Strict-Transport-Security', hsts);
      } else {
        // Its name as `applySecurityHeaders` wrote it: the headers are kept by the name they were set with.
        Reflect.deleteProperty(res.headers, 'Strict-Transport-Security');
      }
    }

    // A host's own headers last: over the server's, and over a default of the same name.
    setOwnHeaders(res, security?.headers);

    await next();
  };
};
