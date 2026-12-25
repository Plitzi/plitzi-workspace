import { Writable } from 'node:stream';

import { renderToPipeableStream } from 'react-dom/server';

import { maintenancePageHtml, spaceMaintenanceState } from '@plitzi/sdk-kernel/maintenance';

import {
  applySSRResult,
  isReusable,
  renderParamsOf,
  withKeptCopy,
  withLook,
  withNotFound,
  withRefusal
} from './applySSRResult';
import Component from './Component';
import { sendContentSecurityPolicy } from './contentSecurityPolicy';
import { renderedLinks, sayPageLinks } from './earlyHints';
import { prepareRender } from './prepareRender';
import { withUnavailable } from './unavailable';

import type { RenderedPage } from './pageCache';
import type { RequestMetrics } from '../../helpers/metrics';
import type { PluginManager } from '../../plugins/manager';
import type { SSRPageServerConfig } from '../../types';
import type { SSRTemplateFn } from '../../types';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { Environment, OfflineDataRaw, SSRRenderResult } from '@plitzi/sdk-shared';

// Placeholder injected into the template so we can split head/tail without parsing HTML.
const SSR_SENTINEL = '<!--SSR_CONTENT-->';

export const streamBody = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  config: SSRPageServerConfig,
  spaceId: number,
  environment: Environment,
  revision: number,
  renderFn: SSRTemplateFn,
  pluginManager: PluginManager,
  /** Keeps the page once it is all out — given only when it may be kept. */
  keep?: (page: RenderedPage) => void,
  metrics?: RequestMetrics,
  offlineDataOverride?: OfflineDataRaw,
  published?: PageEngine['published']
): Promise<void> => {
  const prep = await prepareRender(
    req,
    config,
    spaceId,
    environment,
    revision,
    pluginManager,
    metrics,
    offlineDataOverride,
    published
  );
  // Held by the space's maintenance in a space with no maintenance page of its own: the server's page, as its own.
  if (prep.maintenanceUnpaged && req.ctx.spaceMaintenance) {
    res.setStatus(503);
    res.send(maintenancePageHtml(spaceMaintenanceState(req.ctx.spaceMaintenance)));

    return;
  }

  if (prep.moved) {
    applySSRResult(res, prep.moved, renderParamsOf(req.query));

    return;
  }

  // Before a byte of the page: what was drawn for this visitor goes with it.
  if (prep.setCookies) {
    res.setHeader('Set-Cookie', prep.setCookies);
  }
  // And what it paints with beyond the SDK's (`renderedLinks`), said on its response and kept with it.
  const links = renderedLinks(prep.templateParams);
  sayPageLinks(config, res, links);

  // Render the template with a sentinel in place of React HTML, then split it.
  // This lets us flush <head> + scripts to the browser before React renders.
  const templateStart = metrics ? performance.now() : 0;
  const fullTemplate = renderFn({ ...prep.templateParams, html: SSR_SENTINEL });
  metrics?.record('template', Math.round(performance.now() - templateStart));

  const sentinelIdx = fullTemplate.indexOf(SSR_SENTINEL);
  const head = sentinelIdx >= 0 ? fullTemplate.slice(0, sentinelIdx) : fullTemplate;
  const tailOf = (template: string): string => {
    const at = template.indexOf(SSR_SENTINEL);

    return at >= 0 ? template.slice(at + SSR_SENTINEL.length) : '';
  };

  const result: SSRRenderResult = {};
  const nonce = prep.templateParams.nonce ?? '';

  await new Promise<void>((resolve, reject) => {
    // Only accumulate chunks when caching is active — avoids holding the full
    // React HTML in memory on uncached paths. A render carrying this request's own runs is never cached.
    const chunks: Buffer[] | null = keep && prep.cacheable ? [] : null;

    const writable = new Writable({
      write(chunk: Buffer, _enc, cb) {
        chunks?.push(chunk);
        res.write(chunk);
        cb();
      },
      final(cb) {
        // What the page runs before it paints is what its elements asked as they rendered (`usePrePaint`), known only
        // now: the template's tail written again with it — the head, sent already, never reads it.
        const tail = tailOf(
          result.prePaint
            ? renderFn({ ...prep.templateParams, html: SSR_SENTINEL, prePaint: result.prePaint })
            : fullTemplate
        );
        const tailBuf = Buffer.from(tail, 'utf-8');
        res.write(tailBuf);
        res.end();

        if (chunks && keep && isReusable(result)) {
          keep({
            html: head + Buffer.concat(chunks).toString('utf-8') + tail,
            nonce,
            ...(prep.keepForMs === undefined ? {} : { ttlMs: prep.keepForMs }),
            links
          });
        }

        resolve();
        cb();
      }
    });

    const reactStart = metrics ? performance.now() : 0;
    const { pipe, abort } = renderToPipeableStream(<Component {...prep.componentProps} ssrResult={result} />, {
      onShellReady() {
        metrics?.record('react', Math.round(performance.now() - reactStart));

        // Flush headers + head HTML — browser starts loading scripts from here.
        if (metrics) {
          res.setHeader('Server-Timing', metrics.toServerTimingHeader());
          if (config.devMode) {
            metrics.log(`${req.method} ${req.path}`);
          }
        }

        // Redirects/status are decided during the shell render — apply them before any byte is flushed.
        withNotFound(result, prep.notFound);
        withUnavailable(result, prep.unavailable);
        withRefusal(result, prep.refused);
        withLook(result, req.ctx.draftLook === true);
        withKeptCopy(result, req.ctx.maintenanceCopy === true);
        if (applySSRResult(res, result, renderParamsOf(req.query))) {
          abort();
          resolve();

          return;
        }

        sendContentSecurityPolicy(res, config.security, nonce, req.ctx.spaceDeployment, pluginManager.remoteOrigins());
        res.write(Buffer.from(head, 'utf-8'));
        pipe(writable);
      },
      onError(err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  });
};
