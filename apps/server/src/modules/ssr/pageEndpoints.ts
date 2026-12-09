import { resolveRscEndpoint } from '../../core/services/resolve';

import type { SSRPageServerConfig } from '../../types';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { ServerSSR } from '@plitzi/sdk-shared';

/** Where a page of this request's space calls this server — its server elements, its actions, its channels. */
export type PageEndpoints = Pick<ServerSSR, 'rscPath' | 'actionPath' | 'realtimePath' | 'realtimeTransport'>;

/**
 * Where a page of the space this request resolves to calls this server: told to a page drawn here in its bootstrap, and
 * to one that renders the space itself beside the space (`/_plitzi/space.json`) — one answer for both. Each only where
 * this server mounts it; none of the space's providers while it is under maintenance, which runs none of them. Under
 * the tenant's path, for a tenant named by its path: the request names its tenant as the page did.
 */
export const pageEndpointsOf = (
  req: SSRRequest,
  config: SSRPageServerConfig,
  published: PageEngine['published'] = {}
): PageEndpoints => {
  const rscPath = req.ctx.spaceMaintenance ? undefined : resolveRscEndpoint(config);
  const tenantBase = req.ctx.spaceDeployment?.tenant?.basePath ?? '';
  const underTenant = (path: string | undefined): string | undefined =>
    path !== undefined && tenantBase !== '' && path.startsWith('/') ? `${tenantBase}${path}` : path;
  const actionPath = underTenant(published.actionPath);
  const realtimePath = underTenant(published.realtimePath);

  return {
    ...(rscPath === undefined ? {} : { rscPath: underTenant(rscPath) }),
    ...(actionPath === undefined ? {} : { actionPath }),
    ...(realtimePath === undefined ? {} : { realtimePath }),
    ...(realtimePath !== undefined && published.realtimeTransport
      ? { realtimeTransport: published.realtimeTransport }
      : {})
  };
};
