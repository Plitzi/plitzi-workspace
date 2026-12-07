import { renderToString } from 'react-dom/server';

import { maintenancePageHtml, spaceMaintenanceState } from '@plitzi/sdk-kernel/maintenance';

import { withNotFound, withRefusal } from './applySSRResult';
import Component from './Component';
import { renderedLinks } from './earlyHints';
import { prepareRender } from './prepareRender';

import type { TtlCache } from '../../helpers/cache';
import type { RequestMetrics } from '../../helpers/metrics';
import type { PluginManager } from '../../plugins/manager';
import type { SSRPageServerConfig } from '../../types';
import type { SSRTemplateFn } from '../../types';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Environment, OfflineDataRaw, SSRRenderResult } from '@plitzi/sdk-shared';

/** `cacheable` is false for a body that must not be served to anybody else: it carries this request's own runs. */
export type BuildBodyResult = {
  body?: string;
  result: SSRRenderResult;
  cacheable: boolean;
  /** The nonce the page's own scripts were rendered with — what its script policy names; empty without one. */
  nonce: string;
  /** What the page is sent with for this visitor alone (`RenderPrep.setCookies`). */
  setCookies?: string[];
  /** Kept only this long, not the cache's TTL (`RenderPrep.keepForMs`). */
  keepForMs?: number;
  /** What the page paints with beyond the SDK's (`renderedLinks`): its response's `Link`. */
  links?: string[];
};

export const buildBody = async (
  req: SSRRequest,
  config: SSRPageServerConfig,
  spaceId: number,
  environment: Environment,
  revision: number,
  renderFn: SSRTemplateFn,
  pluginManager: PluginManager,
  offlineDataCache?: TtlCache<OfflineDataRaw>,
  metrics?: RequestMetrics,
  offlineDataOverride?: OfflineDataRaw,
  published?: PageEngine['published']
): Promise<BuildBodyResult> => {
  const prep = await prepareRender(
    req,
    config,
    spaceId,
    environment,
    revision,
    pluginManager,
    offlineDataCache,
    metrics,
    offlineDataOverride,
    published
  );

  // Held by the space's maintenance in a space with no maintenance page of its own: the server's page, as its own.
  if (prep.maintenanceUnpaged && req.ctx.spaceMaintenance) {
    return {
      body: maintenancePageHtml(spaceMaintenanceState(req.ctx.spaceMaintenance)),
      result: { status: 503 },
      cacheable: false,
      nonce: ''
    };
  }

  const result: SSRRenderResult = {};

  const reactStart = metrics ? performance.now() : 0;
  const html = renderToString(<Component {...prep.componentProps} ssrResult={result} />).trim();
  metrics?.record('react', Math.round(performance.now() - reactStart));
  withNotFound(result, prep.notFound);
  withRefusal(result, prep.refused);

  if (result.redirect !== undefined) {
    return {
      result,
      cacheable: prep.cacheable,
      nonce: '',
      ...(prep.setCookies ? { setCookies: prep.setCookies } : {})
    };
  }

  const templateStart = metrics ? performance.now() : 0;
  const body = renderFn({ ...prep.templateParams, html, ...(result.prePaint ? { prePaint: result.prePaint } : {}) });
  metrics?.record('template', Math.round(performance.now() - templateStart));

  return {
    body,
    result,
    cacheable: prep.cacheable,
    nonce: prep.templateParams.nonce ?? '',
    ...(prep.setCookies ? { setCookies: prep.setCookies } : {}),
    ...(prep.keepForMs === undefined ? {} : { keepForMs: prep.keepForMs }),
    links: renderedLinks(prep.templateParams)
  };
};
