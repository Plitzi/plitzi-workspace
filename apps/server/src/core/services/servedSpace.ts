import { serverLog } from '@plitzi/sdk-kernel/log';

import type { SSRContext } from '../http/pageContext';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/**
 * The space a page at this address renders (no deployment: the server's one space), for a file the server answers from
 * it — `/robots.txt`, `/sitemap.xml`. A space that cannot be read answers nothing, said in the server's log with the
 * file it was read for.
 */
export const servedSpace = async (ctx: SSRContext, file: string): Promise<OfflineDataRaw | undefined> => {
  const { spaceId = 1, revision = 0 } = ctx.req.ctx.spaceDeployment ?? {};
  if (spaceId === null) {
    return undefined;
  }

  return ctx.config.adapters.space
    .document(spaceId, documentsAt(ctx.req.ctx.spaceDeployment), revision)
    .catch((error: unknown) => {
      serverLog.warn('SSR', `${file} answered without the space: space ${String(spaceId)} could not be read`, error);

      return undefined;
    });
};

/**
 * Where the pages' documents are read from: the deployment's `documents` — a branch previewed at its address — or else
 * its environment's own.
 */
export const documentsAt = (deployment: { environment?: string; documents?: string } | undefined): string =>
  deployment?.documents ?? deployment?.environment ?? 'main';

/**
 * Whose site this address is, in a space that serves tenants: a tenant's (`underTenant`), with the path its pages
 * are under (`/acme`, or `''` on its own host), or the space's own address.
 */
export const servedSite = (ctx: SSRContext): { underTenant: boolean; base: string } => {
  const tenant = ctx.req.ctx.spaceDeployment?.tenant;

  return { underTenant: tenant !== undefined, base: tenant?.basePath ?? '' };
};

/** A page's address on this site: under the tenant's path when it has one, its home the path itself. */
export const siteAddress = (origin: string, base: string, path: string): string =>
  `${origin}${base}${base !== '' && path === '/' ? '' : path}`;
