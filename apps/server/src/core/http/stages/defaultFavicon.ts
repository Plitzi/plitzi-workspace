import { DEFAULT_FAVICON_PATH, PLITZI_MARK_VERSION } from '@plitzi/sdk-shared/schema';

import { DEFAULT_FAVICON_SVG } from '../../../modules/ssr/defaultFavicon';

import type { Stage } from '@plitzi/sdk-kernel/http';

/** Plitzi's icon, at the address a page that names none points its tab at — see `DEFAULT_FAVICON_SVG`. */
export const defaultFaviconStage: Stage = ctx => {
  if (ctx.req.path !== DEFAULT_FAVICON_PATH) {
    return false;
  }

  if (ctx.req.method !== 'GET' && ctx.req.method !== 'HEAD') {
    ctx.res.setStatus(405);
    ctx.res.setHeader('Allow', 'GET, HEAD');
    ctx.res.send('Method not allowed');

    return true;
  }

  ctx.res.setHeader('Content-Type', 'image/svg+xml');
  // Asked by the drawing's fingerprint (`DEFAULT_FAVICON`), it never changes: a new mark is another address. Asked
  // without it, or by an old one (a page cached from before), it is today's drawing, which a release may change: a day.
  ctx.res.setHeader(
    'Cache-Control',
    ctx.req.query.v === PLITZI_MARK_VERSION
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=86400, stale-while-revalidate=604800'
  );
  ctx.res.send(ctx.req.method === 'HEAD' ? '' : DEFAULT_FAVICON_SVG);

  return true;
};
