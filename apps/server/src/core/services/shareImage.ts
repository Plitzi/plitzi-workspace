import { serverLog } from '@plitzi/sdk-kernel/log';
import { DEFAULT_SHARE_IMAGE } from '@plitzi/sdk-shared/schema';

import type { SSRContext } from '../http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/**
 * `DEFAULT_SHARE_IMAGE`: the picture this deployment made of the space for its shared links (`space.shareImage`) — what a
 * page names when neither it nor its space names one. An hour in a cache and a day stale: made again, it reaches a
 * chat's preview within the hour, and the ETag answers whoever asks again with nothing new a 304. None made — or no
 * adapter, or a space that could not be read — is a 404, said in the log when it failed.
 */
export const shareImageStage: Stage<SSRContext> = async ctx => {
  const { req } = ctx;
  if (req.path !== DEFAULT_SHARE_IMAGE) {
    return false;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    ctx.res.setStatus(405);
    ctx.res.setHeader('Allow', 'GET, HEAD');
    ctx.res.send('Method not allowed');

    return true;
  }

  ctx.operation = 'share-image';
  const { environment = 'main', spaceId = 1, revision = 0 } = req.ctx.spaceDeployment ?? {};
  const make = ctx.config.adapters.space.shareImage;
  const image =
    make && spaceId !== null
      ? await make({ spaceId, environment, revision }).catch((error: unknown) => {
          serverLog.warn('SSR', `The share picture of space ${String(spaceId)} could not be read`, error);

          return undefined;
        })
      : undefined;
  if (!image) {
    ctx.res.setStatus(404);
    ctx.res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    ctx.res.setHeader('Cache-Control', 'no-store');
    ctx.res.send('This site has no picture made for its shared links.\n');

    return true;
  }

  const etag = `"${image.version}"`;
  ctx.res.setHeader('ETag', etag);
  ctx.res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  if (req.headers['if-none-match'] === etag) {
    ctx.res.setStatus(304);
    ctx.res.send('');

    return true;
  }

  ctx.res.setStatus(200);
  ctx.res.setHeader('Content-Type', image.mimeType);
  ctx.res.send(req.method === 'HEAD' ? '' : Buffer.from(image.data));

  return true;
};
