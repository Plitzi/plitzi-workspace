import { renderToString } from 'react-dom/server';

import { maintenancePageHtml, spaceMaintenanceState } from '@plitzi/sdk-kernel/maintenance';

import { withNotFound, withRefusal } from './applySSRResult';
import Component from './Component';
import { renderedLinks } from './earlyHints';
import { answersScript, prerenderShell, resumeBranches, templateAround } from './postponed';
import { prepareRender } from './prepareRender';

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
  /**
   * A page kept as a shell without its server elements (`postponed.tsx`): what comes before their branches, what after
   * them, and the state each visit resumes them from. `body` is this visit's whole page.
   */
  postponed?: { before: string; tail: string; state: string };
};

export const buildBody = async (
  req: SSRRequest,
  config: SSRPageServerConfig,
  spaceId: number,
  environment: Environment,
  revision: number,
  renderFn: SSRTemplateFn,
  pluginManager: PluginManager,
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

  if (prep.postponed && prep.cacheable) {
    return buildPostponed(prep, prep.postponed, renderFn, metrics);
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

type Prepared = Awaited<ReturnType<typeof prepareRender>>;

/**
 * A page that waits for its server elements, drawn as a shell without them and their branches with this visit's
 * answers (`postponed.tsx`): the whole page for this visit, and what is kept of it — the shell, never an answer.
 */
const buildPostponed = async (
  prep: Prepared,
  postponed: NonNullable<Prepared['postponed']>,
  renderFn: SSRTemplateFn,
  metrics: RequestMetrics | undefined
): Promise<BuildBodyResult> => {
  const nonce = prep.templateParams.nonce ?? '';
  const result: SSRRenderResult = {};
  const reactStart = metrics ? performance.now() : 0;
  const { shell, state } = await prerenderShell(<Component {...postponed.shellProps} ssrResult={result} />, nonce);
  withNotFound(result, prep.notFound);
  withRefusal(result, prep.refused);
  if (result.redirect !== undefined) {
    return { result, cacheable: prep.cacheable, nonce: '' };
  }

  const branches =
    state === undefined
      ? ''
      : await resumeBranches(<Component {...prep.componentProps} ssrResult={{}} />, state, nonce);
  metrics?.record('react', Math.round(performance.now() - reactStart));

  const { head, tail } = templateAround(renderFn, {
    ...prep.templateParams,
    ...(result.prePaint ? { prePaint: result.prePaint } : {})
  });
  const before = head + shell;

  return {
    // The answers go with the page whether or not a branch waited on them: its payload says they were drawn apart.
    body: before + branches + answersScript(postponed.answers) + tail,
    result,
    cacheable: prep.cacheable,
    nonce,
    links: renderedLinks(prep.templateParams),
    // An empty `state`: nothing drawn waited on an answer (a provider that draws nothing, one hidden), so a visit only
    // brings the answers.
    postponed: { before, tail, state: state ?? '' }
  };
};

/**
 * A kept shell's postponed branches drawn for this visit with what its providers answer now, and their answers for the
 * browser to hydrate them with — what goes between the shell and its tail — or nothing when this visit cannot resume
 * it (the page no longer waits for the same elements, or is not to be kept for this visitor), and it is drawn whole
 * instead. The shell's nonce, which the response's script policy names.
 */
export const resumeKept = async (
  req: SSRRequest,
  config: SSRPageServerConfig,
  spaceId: number,
  environment: Environment,
  revision: number,
  pluginManager: PluginManager,
  kept: { state: string; nonce: string },
  published?: PageEngine['published']
): Promise<string | undefined> => {
  const prep = await prepareRender(
    req,
    config,
    spaceId,
    environment,
    revision,
    pluginManager,
    undefined,
    undefined,
    published
  );
  if (!prep.postponed || !prep.cacheable) {
    return undefined;
  }

  const branches =
    kept.state === ''
      ? ''
      : await resumeBranches(<Component {...prep.componentProps} ssrResult={{}} />, kept.state, kept.nonce);

  return branches + answersScript(prep.postponed.answers);
};
