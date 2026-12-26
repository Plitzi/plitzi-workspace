import { placeServed } from '@plitzi/sdk-kernel/deployment';
import { resolveCompression } from '@plitzi/sdk-kernel/http';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { maintenanceRetryAfter, spaceMaintenanceState } from '@plitzi/sdk-kernel/maintenance';
import { placeKey } from '@plitzi/sdk-shared/branches';
import {
  MAINTENANCE_RESPONSE_HEADER,
  UNAVAILABLE_COPY_PATH,
  UNAVAILABLE_RESPONSE_HEADER
} from '@plitzi/sdk-shared/navigation';

import { applySSRResult, isReusable, renderParamsOf, withKeptCopy, withLook } from './applySSRResult';
import { buildBody, resumeKept } from './buildBody';
import { sendContentSecurityPolicy } from './contentSecurityPolicy';
import { pageHints, sayPageLinks } from './earlyHints';
import { meterPage } from './meterPage';
import { claimRender, drawnWithOf, freshFor, pageSlot, readPage, renderingNow } from './pageCache';
import { draftSessionCookie, takeDraftOverride } from './preview';
import { DEFAULT_RENDER_WAIT_MS, renderLimitFor } from './renderTurns';
import { streamBody } from './streamBody';
import { requestTestAccount } from './testPage/testAccount';
import { standInFor } from './unavailableCopies';
import { audienceKeyFor } from '../../helpers/audiences';
import {
  buildHtmlCacheKey,
  DEFAULT_TTL_MS,
  ignoredQueryParamsOf,
  keepsVersion,
  pageHtml,
  renderedQuery
} from '../../helpers/cache';
import { escapeHtml } from '../../helpers/escapeHtml';
import { RequestMetrics } from '../../helpers/metrics';
import { SCHEME_HINT_HEADER } from '../../helpers/visitorScheme';

import type { BuildBodyResult } from './buildBody';
import type { RenderClaim, RenderedPage } from './pageCache';
import type { CachedPage, ServerCaches } from '../../helpers/cache';
import type { PluginManager } from '../../plugins/manager';
import type { SSRPageServerConfig } from '../../types';
import type { SSRTemplateFn } from '../../types';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { SSRMeterDecision, SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';

/**
 * A page the deployment holds back (`SSRMeterDecision.unavailable`), in the words it chose: 503, kept by nobody — no
 * cache, no index — and nothing of the space rendered. Light and dark, as the visitor's system is.
 */
const sendUnavailable = (res: SSRResponseHelpers, said: string): void => {
  res.setStatus(503);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Not available</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font:16px/1.5 ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#fff;color:#18181b}@media (prefers-color-scheme:dark){body{background:#09090b;color:#f4f4f5}}main{max-width:520px;padding:24px;text-align:center}</style></head><body><main><p>${escapeHtml(said)}</p></main></body></html>`
  );
};

/** How long a page answered busy tells its visitor to wait before asking again, in seconds. */
const BUSY_RETRY_AFTER_S = 2;

/**
 * A page hydrates over the very HTML it was sent: the browser's first render must find, node for node, what the server
 * drew. A proxy that edits the document on its way — an email address rewritten against scrapers, a script injected,
 * markup minified — breaks that, and React throws the server's page away and draws it again from nothing: every
 * animation starts twice, every font and image is asked for again (#418; Cloudflare's Email Address Obfuscation did it
 * to a landing with one address in its copy). `no-transform` is HTTP's own word for it, and the proxies honour it.
 */
const PAGE_AS_SENT = 'no-transform';

/** The turn of a space with no limit: nothing to give back. */
const noTurn = (): void => undefined;

const drawRequest = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  config: SSRPageServerConfig,
  renderFn: SSRTemplateFn,
  pluginManager: PluginManager,
  caches: ServerCaches,
  published?: PageEngine['published']
): Promise<void> => {
  const { environment = 'main', spaceId = 1, revision = 0 } = req.ctx.spaceDeployment || {};
  const devMode = config.devMode ?? false;
  // Read once: a deployment's value it cannot use is said here, not on every turn asked of it.
  const limit = renderLimitFor(req.ctx.spaceDeployment, config.renderLimit);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', PAGE_AS_SENT);
  // A `system` theme is drawn as the machine asks (`theme.resolved`): Chromium says which from its next request on.
  res.setHeader('Accept-CH', SCHEME_HINT_HEADER);
  res.setHeader('Vary', SCHEME_HINT_HEADER);
  // An address made for people, never for search (a snapshot's preview), whatever the plan or the page's robots say.
  if (req.ctx.spaceDeployment?.noindex) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }

  // Sent once the page is known to be rendered: that wait is what the browser spends fetching the stylesheets.
  const hint = pageHints(config, res);

  // A preview token renders unsaved draft edits (never persisted); such a render is never cached.
  const draft = await takeDraftOverride(req, config);
  const offlineDataOverride = draft?.data;

  if (draft?.inspected) {
    req.ctx.inspectedDraft = true;
    req.ctx.testAccount = requestTestAccount(req, draft.data.schema);
    // Drawn in the server's own test page (`handleTestPage`), whoever else may frame the space's pages.
    req.ctx.spaceDeployment = {
      ...req.ctx.spaceDeployment,
      frameAncestors: [...new Set(["'self'", ...(req.ctx.spaceDeployment?.frameAncestors ?? [])])]
    };
    res.removeHeader('X-Frame-Options');
  }

  if (draft && !draft.reusable) {
    req.ctx.draftLook = true;
  }

  if (draft) {
    /**
     * Unsaved work, told not to travel.
     *
     * `no-store` because every layer between here and the browser would otherwise be free to hand this render to
     * somebody else, and `noindex` because a draft URL that reaches a crawler puts unpublished copy in a search
     * result. Neither is a nicety: the whole point of a draft is that it is not the site yet.
     */
    res.setHeader('Cache-Control', `no-store, no-cache, must-revalidate, ${PAGE_AS_SENT}`);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    // Only a reusable draft is remembered: a one-shot token is spent by the render that is happening right now, and
    // a cookie holding it would send every later request looking for something that is gone.
    if (draft.reusable) {
      res.setHeader('Set-Cookie', draftSessionCookie(req, draft.token, config.preview?.sessionTtlMs ?? 900_000));
    }
  }

  // A visitor the space's maintenance holds is answered its maintenance page with a 503, kept by nobody: not this
  // server's page cache, not a proxy, not the browser — it ends when its owner says. Never indexed either, whatever the
  // page's own robots say: it is no page of the space's, and a crawler comes back for the address after `Retry-After`.
  const held = req.ctx.spaceMaintenance;
  if (held && req.ctx.maintenanceCopy) {
    // The copy to keep, while the space is open: a CDN's for ten minutes, and past them for a month while the server
    // answers nothing (`stale-if-error`) — the browser's never, it asks the server first. Said as the server's own, so
    // the offline worker keeps it (`offline.ts`).
    res.setHeader('Cache-Control', `public, max-age=0, s-maxage=600, stale-if-error=2592000, ${PAGE_AS_SENT}`);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader(MAINTENANCE_RESPONSE_HEADER, 'copy');
  } else if (req.ctx.unavailableCopy) {
    // The copy of its unavailable page, kept as the maintenance copy is — a CDN's, the offline worker's — and by this
    // server itself, for when it cannot read the space (`platformDown`).
    res.setHeader('Cache-Control', `public, max-age=0, s-maxage=600, stale-if-error=2592000, ${PAGE_AS_SENT}`);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader(UNAVAILABLE_RESPONSE_HEADER, 'copy');
  } else if (held) {
    res.setHeader('Cache-Control', `no-store, ${PAGE_AS_SENT}`);
    res.setHeader('Retry-After', String(maintenanceRetryAfter(spaceMaintenanceState(held))));
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    // A maintenance the server answers itself, which the offline worker leaves as it is (`offline.ts`).
    res.setHeader(MAINTENANCE_RESPONSE_HEADER, 'space');
  }

  // Kept for a published revision, and for the draft (`main`, edited right then) only under the version every edit
  // changes (`keepsVersion`) — either with its providers' data only seconds (`RenderPrep.keepForMs`); never for a
  // draft-override render, a one-shot of unsaved edits.
  const htmlCache =
    keepsVersion(req.ctx.spaceDeployment) && !offlineDataOverride && !held && !req.ctx.unavailableCopy
      ? caches.html
      : undefined;
  const ignored = ignoredQueryParamsOf(config);
  // Rendered as it is keyed: a page kept without the analytics parameters of a link must not have been drawn with them.
  if (htmlCache) {
    req.query = renderedQuery(req.query, ignored);
    // What the space's audiences draw the page by, keyed with it — known only from the space this server holds already
    // (`space.held`, which reads none): a page served from the cache reads no document.
    const kept = await config.adapters.space
      .held?.(spaceId as number, placeServed(req.ctx.spaceDeployment), revision)
      .catch(() => undefined);
    req.ctx.audienceKey = audienceKeyFor(req, kept?.schema);
  }

  const compression = resolveCompression(config.compression);
  const slot = htmlCache
    ? pageSlot(
        config,
        caches,
        buildHtmlCacheKey(
          req.ctx.user?.token,
          spaceId,
          placeKey(placeServed(req.ctx.spaceDeployment)),
          revision,
          req,
          ignored
        ),
        {
          spaceId: spaceId as number,
          environment,
          hostname: req.hostname,
          ...(req.ctx.spaceDeployment?.tenant ? { tenant: req.ctx.spaceDeployment.tenant.slug } : {})
        },
        req.ctx.user === undefined,
        compression
      )
    : undefined;

  const renderPage = (metrics?: RequestMetrics) => () =>
    buildBody(
      req,
      config,
      spaceId as number,
      environment,
      revision,
      renderFn,
      pluginManager,
      metrics,
      offlineDataOverride,
      published
    );
  const keepable = ({
    body,
    result,
    cacheable,
    nonce,
    keepForMs,
    links,
    postponed
  }: BuildBodyResult): RenderedPage | undefined => {
    if (body === undefined || !cacheable || !isReusable(result)) {
      return undefined;
    }

    // A shell without its server elements is kept its whole TTL: it holds none of their answers.
    return postponed
      ? {
          html: postponed.before,
          nonce,
          drawnWith: drawnWithOf(req.ctx.meter),
          postponed: { tail: postponed.tail, state: postponed.state },
          ...(links ? { links } : {})
        }
      : {
          html: body,
          nonce,
          drawnWith: drawnWithOf(req.ctx.meter),
          ...(keepForMs === undefined ? {} : { ttlMs: keepForMs }),
          ...(links ? { links } : {})
        };
  };

  /**
   * A kept page, served — and counted: a space that stopped being metered the moment it got popular enough to hit the
   * cache would be metered backwards. What the meter is told is that this one was cheap to serve, the same fact
   * `X-Cache` puts on the wire.
   */
  const serveKept = async (
    page: CachedPage,
    cacheState: 'HIT' | 'STALE'
  ): Promise<{ decision: SSRMeterDecision | undefined; served: boolean }> => {
    const decision = await meterPage(req, config, spaceId as number, environment, revision, true);
    if (decision?.unavailable !== undefined) {
      sendUnavailable(res, decision.unavailable);

      return { decision, served: true };
    }

    // Drawn with another badge, notice or analytics key than the deployment says now: drawn again, not served.
    if (drawnWithOf(decision) !== (page.drawnWith ?? '')) {
      return { decision, served: false };
    }

    // A shell without its server elements: their branches drawn now, with what they answer now — or, where this visit
    // cannot resume it, the page drawn whole.
    let resumed: string | undefined;
    if (page.postponed) {
      const { postponed } = page;
      req.ctx.meter = decision;
      resumed = await freshFor(page, config.cache?.dataTtlMs ?? DEFAULT_TTL_MS.data, () =>
        resumeKept(
          req,
          config,
          spaceId as number,
          environment,
          revision,
          pluginManager,
          { before: pageHtml(page), tail: postponed.tail, state: postponed.state, nonce: page.nonce },
          published
        )
      );
      if (resumed === undefined) {
        return { decision, served: false };
      }
    }

    res.setHeader('X-Cache', cacheState);
    sayPageLinks(config, res, page.links ?? []);
    if (devMode) {
      res.setHeader('Server-Timing', `html;desc="cache-${cacheState.toLowerCase()}";dur=0`);
    }

    if (decision?.noindex) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    sendContentSecurityPolicy(res, config.security, page.nonce, req.ctx.spaceDeployment, pluginManager.remoteOrigins());
    // A copy of the compressed forms: one made for a client that takes another encoding is not added to the kept page
    // behind the cache's back, where its bytes would go uncounted.
    if (resumed !== undefined) {
      res.send(resumed, { ownEncoding: true });

      return { decision, served: true };
    }

    res.send(() => pageHtml(page), { compressed: { ...page.compressed }, ownEncoding: true });

    return { decision, served: true };
  };

  /**
   * The copy of the space's unavailable page drawn by this server itself, now and then (`UnavailableCopies.due`): what it
   * sends when it cannot read the space, kept though no worker nor CDN asked for it. Drawn for nobody signed in, metered
   * as nothing — and only where the page just drawn says the space has one drawn for `platformDown`.
   */
  const keepUnavailableCopy = async (): Promise<void> => {
    const { user: _user, meter: _meter, ...ctx } = req.ctx;
    const copyRequest: SSRRequest = {
      ...req,
      path: UNAVAILABLE_COPY_PATH,
      query: {},
      ctx: { ...ctx, unavailableCopy: 'platformDown' }
    };
    const drawn = await buildBody(
      copyRequest,
      config,
      spaceId as number,
      environment,
      revision,
      renderFn,
      pluginManager,
      undefined,
      undefined,
      published
    );
    withKeptCopy(drawn.result, true);
    if (isReusable(drawn.result) && drawn.body) {
      caches.unavailable.keep(req.hostname, {
        html: drawn.body,
        nonce: drawn.nonce,
        spaceId: spaceId as number,
        environment
      });
    }
  };

  /** The page rendered for this request — kept for the others when `claim` says this render is the one they wait on. */
  const renderFresh = async (claim: RenderClaim | undefined, metered?: SSRMeterDecision): Promise<void> => {
    // A draft preview is not a visit: it is the author looking at their own unsaved edits, and it is never cached.
    if (!offlineDataOverride) {
      // A kept page found drawn with what no longer holds was counted as it was looked at: not counted again.
      req.ctx.meter = metered ?? (await meterPage(req, config, spaceId as number, environment, revision, false));
      if (req.ctx.meter?.unavailable !== undefined) {
        sendUnavailable(res, req.ctx.meter.unavailable);

        return;
      }

      // An address the deployment does not host sites on, said to crawlers whatever the page's own robots say.
      if (req.ctx.meter?.noindex) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
    }

    // After the cache-hit early return — never spent on hits. Every page rendered says where its time went
    // (`Server-Timing`): a proxy logs it beside the request — the platform's dashboard reads it per space — and may hide
    // it from visitors. A few clock reads; the summary line is logged only while developing.
    const metrics = new RequestMetrics(req.ctx.timings);

    if (slot) {
      res.setHeader('X-Cache', 'MISS');
    }

    if (config.streaming) {
      await streamBody(
        req,
        res,
        config,
        spaceId as number,
        environment,
        revision,
        renderFn,
        pluginManager,
        claim ? page => claim.keep({ ...page, drawnWith: drawnWithOf(req.ctx.meter) }) : undefined,
        metrics,
        offlineDataOverride,
        published
      );

      return;
    }

    const rendered = await renderPage(metrics)();
    const page = claim?.keep(keepable(rendered));
    sayPageLinks(config, res, rendered.links ?? []);

    res.setHeader('Server-Timing', metrics.toServerTimingHeader());
    if (devMode) {
      metrics.log(`${req.method} ${req.path}`);
    }

    // What was drawn for this visitor goes with the page — or with the redirect it answered.
    if (rendered.setCookies) {
      res.setHeader('Set-Cookie', rendered.setCookies);
    }

    withLook(rendered.result, req.ctx.draftLook === true);
    withKeptCopy(rendered.result, req.ctx.maintenanceCopy === true || (req.ctx.unavailableCopy !== undefined && !held));
    // The server's own copy, for when it cannot read the space, drawn now and then beside a page — never the one a worker
    // or a CDN asks for, which is the page's for when the server is gone.
    if (!req.ctx.unavailableCopy && rendered.keepsUnavailable && caches.unavailable.due(req.hostname)) {
      keepUnavailableCopy().catch((error: unknown) => {
        serverLog.warn('SSR', `The unavailable page of ${req.hostname} could not be drawn to keep`, error);
      });
    }

    if (applySSRResult(res, rendered.result, renderParamsOf(req.query))) {
      return;
    }

    sendContentSecurityPolicy(
      res,
      config.security,
      rendered.nonce,
      req.ctx.spaceDeployment,
      pluginManager.remoteOrigins()
    );
    // The kept page's compressed forms are this response only when the page is kept whole: a shell kept without its
    // server elements is not the page sent, which has their branches drawn for this visit.
    const sentAsKept = page !== undefined && page.postponed === undefined;
    res.send(rendered.body ?? '', { ...(sentAsKept ? { compressed: { ...page.compressed } } : {}), ownEncoding: true });
  };

  // A kept page found drawn with what no longer holds (`drawnWithOf`): what was decided as it was looked at, which the
  // render it is drawn again by reuses — the visit is counted once.
  let metered: SSRMeterDecision | undefined;
  if (slot) {
    const kept = await readPage(slot);
    if (kept) {
      const { decision, served } = await serveKept(kept.page, kept.stale ? 'STALE' : 'HIT');
      if (served) {
        // Served as it was, and rendered again behind it for whoever asks next — once, however many ask meanwhile.
        // Only on a turn free right now: past its space's limit the stale page is served again, and drawn later.
        const turn =
          kept.stale && decision?.unavailable === undefined && !renderingNow(slot)
            ? limit === undefined
              ? noTurn
              : caches.turns.tryTake(spaceId as number, limit)
            : undefined;
        if (turn) {
          const claim = claimRender(slot);
          req.ctx.meter = decision;
          renderPage()()
            .then(rendered => {
              if (!claim.keep(keepable(rendered))) {
                caches.html?.delete(slot.key);
              }
            })
            .catch((error: unknown) => {
              caches.html?.delete(slot.key);
              serverLog.warn(
                'SSR cache',
                `${req.path} could not be rendered again; the next request renders it`,
                error
              );
            })
            .finally(() => {
              claim.release();
              turn();
            });
        }

        return;
      }

      metered = decision ?? {};
    }

    // Another request is rendering this very page: this one is served what that render keeps.
    const waiting = metered === undefined ? renderingNow(slot) : undefined;
    if (waiting) {
      hint();
      const waited = await waiting;
      if (waited) {
        const { decision, served } = await serveKept(waited, 'HIT');
        if (served) {
          return;
        }

        metered = decision ?? {};
      }
    }
  }

  // Taken in this same turn as the look above: an `await` between the two let every request of a burst render.
  // Claimed before the turn is waited for: whoever asks for this same page meanwhile waits on this one render.
  const claim = slot && !renderingNow(slot) ? claimRender(slot) : undefined;
  // Rendered here, after a turn that may be waited for: both are the wait a hint lets the browser spend.
  hint();
  try {
    const turn =
      limit === undefined
        ? noTurn
        : await caches.turns.take(spaceId as number, limit, config.renderLimit?.waitMs ?? DEFAULT_RENDER_WAIT_MS);
    if (!turn) {
      caches.turns.refused(spaceId as number, limit ?? 0);
      res.setHeader('Retry-After', String(BUSY_RETRY_AFTER_S));
      sendUnavailable(res, 'This site is busy right now. Try again in a moment.');

      return;
    }

    try {
      await renderFresh(claim, metered);
    } finally {
      turn();
    }
  } finally {
    claim?.release();
  }
};

/**
 * The page this request asks for — or, where it could not be drawn (its space unread, its stores gone), the host's kept
 * copy of its unavailable page in its place (`standInFor`, `platformDown`). Where none is kept, the failure is answered
 * as it was.
 */
export const renderSSR = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  config: SSRPageServerConfig,
  renderFn: SSRTemplateFn,
  pluginManager: PluginManager,
  caches: ServerCaches,
  published?: PageEngine['published']
): Promise<void> => {
  try {
    await drawRequest(req, res, config, renderFn, pluginManager, caches, published);
  } catch (error) {
    if (req.ctx.unavailableCopy || !(await standInFor(req, res, caches.unavailable, config.security))) {
      throw error;
    }

    serverLog.error('SSR', `A page of ${req.hostname} could not be drawn: its unavailable page stood in`, error);
  }
};
