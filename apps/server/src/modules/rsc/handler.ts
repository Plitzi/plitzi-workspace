import { designServed } from '@plitzi/sdk-kernel/deployment';
import { failureOf, requestAuthority } from '@plitzi/sdk-kernel/http';
import { readDraftToken } from '@plitzi/sdk-kernel/identity';
import { resolveDebugAuthorization } from '@plitzi/sdk-kernel/identity';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { forcedFlagsFromCookies } from '@plitzi/sdk-shared/flags';
import { requestFlagOverrides } from '@plitzi/sdk-shared/flags';

import { buildRscCacheKey, DEFAULT_TTL_MS } from '../../helpers/cache';
import { createOfflineDataLoader } from '../../helpers/offlineDataLoader';
import { providersUnavailable } from '../ssr/unavailable';

import type { TtlCache } from '../../helpers/cache';
import type { SSRPageServerConfig } from '../../types';
import type { SSRMeterDecision, SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { ActionRunSummary, Environment, SSRRscData } from '@plitzi/sdk-shared';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';

/** Payload returned by the /_rsc endpoint. */
type RscPayload = {
  version: 1;
  transport: 'json';
  spaceId: number;
  environment: Environment;
  revision: number;
  /** The runs this refresh started, for a page whose debugging is authorized. */
  actionRuns?: ActionRunSummary[];
  /** The space's unavailable page stands in for the page asked, and why (`providersUnavailable`). */
  unavailable?: UnavailableFacts;
} & Omit<SSRRscData, 'failed' | 'drawnApart'>;

/** Bounds the reflected location: it only ever selects one of this space's own pages, but it is still input. */
const MAX_PAGE_LOCATION = 2048;

// Same contract as the page meter: never throws, and a deployment that meters nothing omits the adapter.
const meterRsc = async (
  req: SSRRequest,
  config: SSRPageServerConfig,
  spaceId: number,
  environment: Environment,
  revision: number,
  cached: boolean
): Promise<SSRMeterDecision | undefined> => {
  const meter = config.adapters.metering?.meter;
  if (!meter) {
    return undefined;
  }

  try {
    return await meter({ kind: 'rsc_query', cached, req, spaceId, environment, revision });
  } catch {
    // Metering must never fail the read it is measuring.
    return undefined;
  }
};

/**
 * Whether the browser asked for the server's answer as of now — a refresh that exists because something changed (a
 * write, an explicit reload), which the answer kept for the last `rsc.cacheTtlMs` would undo.
 *
 * It skips reading the cache, never writing it: the answer it gets is the newest there is, and the next visitor is
 * served it. Nobody gains anything they could not already have by changing the query string, which misses the cache
 * as well.
 */
const asksFresh = (req: SSRRequest): boolean =>
  (req.headers['cache-control'] ?? '').split(',').some(directive => directive.trim().toLowerCase() === 'no-cache');

/** The endpoint's own parameters: what it is asked about, never input to what it resolves. */
const ENDPOINT_PARAMS = new Set(['location', 'ids']);

/**
 * Rewrites the request to the page the browser is actually on.
 *
 * A refresh is issued against `/_rsc`, not against `/blog/my-post`, so resolving straight from `req.path` matches
 * nothing in `schema.pages` and every client-side refresh silently returns no data. The SDK sends the visitor's
 * location as `?location=`, and route params plus the page parameter are read from that instead.
 *
 * What a refresh asks for besides — the next page of a "load more", a search a provider was reloaded with — rides on
 * the query string beside `location`, and is read over the location's own query. It used to be dropped with the rest
 * of the endpoint's query, so a provider paged in place was answered its first page every time.
 *
 * Reflecting both is safe by construction: the location is matched against this space's own page list, and the rest
 * is what the same visitor could have put in the page's own address; the cache key is the whole request, so no answer
 * is served for a query it was not made for.
 */
/** What a refresh asked for beside the endpoint's own parameters. */
const refreshParams = (req: SSRRequest): Record<string, string> =>
  Object.fromEntries(Object.entries(req.query).filter(([key]) => !ENDPOINT_PARAMS.has(key)));

export const withPageLocation = (req: SSRRequest): SSRRequest => {
  const location = req.query.location;
  if (!location || !location.startsWith('/') || location.length > MAX_PAGE_LOCATION) {
    return req;
  }

  const url = new URL(location, `${req.protocol}://${req.hostname}`);
  const query = { ...Object.fromEntries(url.searchParams.entries()), ...refreshParams(req) };
  const search = new URLSearchParams(query).toString();

  return {
    ...req,
    path: url.pathname,
    search: search ? `?${search}` : '',
    url: `${url.pathname}${search ? `?${search}` : ''}`,
    query
  };
};

/**
 * Handles GET /_rsc requests.
 *
 * Calls adapters.space.rscData to get server-side data for elements marked
 * runtime:'server' in the schema, then returns a JSON payload. The SDK
 * client uses this payload to update server-driven portions of the page
 * without a full navigation.
 *
 * Responses are cached server-side (TtlCache) and via Cache-Control headers:
 * - main environment: no-store (development, always fresh)
 * - Authenticated requests: Cache-Control: private, max-age=<ttl>
 * - Unauthenticated requests: Cache-Control: public, max-age=<ttl>
 * - A request carrying `Cache-Control: no-cache` is resolved again, and its answer replaces the one cached.
 * - An answer a provider read with the visitor's cookies (`ctx.readAsVisitor`): no-store, and never kept.
 */
export const handleRsc = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  config: SSRPageServerConfig,
  cache?: TtlCache<string>,
  /** The request's own: a browser that stops waiting stops the elements it asked about. */
  signal?: AbortSignal
): Promise<void> => {
  if (!config.adapters.space.rscData) {
    res.setStatus(501);
    res.send(JSON.stringify({ error: 'This server resolves no server elements: its space adapter gives no rscData' }));

    return;
  }

  const { environment = 'main', spaceId, revision = 0 } = req.ctx.spaceDeployment ?? {};
  if (typeof spaceId !== 'number') {
    res.setStatus(400);
    res.send(JSON.stringify({ error: 'Invalid space deployment' }));

    return;
  }

  const idsRaw = req.query.ids;
  // Bound the ids array to prevent DoS via enormous query strings.
  const ids = idsRaw
    ? idsRaw
        .split(',')
        .filter(Boolean)
        .slice(0, 50)
        .map(id => id.slice(0, 128))
    : undefined;
  const idsParam = ids?.join(',');
  const pageRequest = withPageLocation(req);
  req.ctx.rscParams = refreshParams(req);

  /**
   * Whether this refresh belongs to somebody looking at a draft.
   *
   * The page render already refuses to meter or cache a draft, and before draft SESSIONS existed that was the whole
   * story: a one-shot token was spent by the render, so no refresh could ever carry one. A reusable token can, and a
   * page left open in a preview asks for data on its own — so without this, iterating on unsaved work would be
   * billed as live traffic and would show up on the live view as visitors nobody has.
   *
   * The token is not resolved here: whether the draft is still in the store decides what the PAGE renders, and a
   * refresh that arrives a second after it expired is still part of the same preview.
   */
  const previewing = readDraftToken(req) !== undefined;
  /**
   * A tester forcing flags from the dev tools sees data for features nobody else has on — and must never be handed a
   * slice resolved without them. Their refreshes go around the cache both ways, like a draft's.
   */
  const forcingFlags = Object.keys(forcedFlagsFromCookies(req.headers.cookie, requestAuthority(req))).length > 0;
  const uncached = previewing || forcingFlags;

  const ttlMs = config.rsc?.cacheTtlMs ?? DEFAULT_TTL_MS.rsc;
  const isAuthenticated = !!req.ctx.user;
  const cacheControl =
    environment === 'main' || uncached
      ? 'no-store'
      : isAuthenticated
        ? `private, max-age=${Math.floor(ttlMs / 1000)}`
        : `public, max-age=${Math.floor(ttlMs / 1000)}`;

  // main is the development environment — never cache it.
  const cacheKey =
    environment !== 'main' && !uncached
      ? buildRscCacheKey(spaceId, environment, revision, req.ctx.user?.id, idsParam, req)
      : undefined;
  const cached = cacheKey && !asksFresh(req) ? cache?.get(cacheKey) : undefined;

  // An RSC read is a server request of its own — a partial refresh the page asks for after it loaded — so it
  // is metered like one, at whatever a deployment prices a data refresh against a whole page. Before the
  // cache lookup and on both branches, for the same reason page renders are: a response served from cache is
  // still a response served.
  if (!previewing) {
    const decision = await meterRsc(req, config, spaceId, environment, revision, !!cached);
    // Held back as a page is: a page left open must not go on spending what its site has no more of.
    if (decision?.unavailable !== undefined) {
      res.setStatus(503);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(JSON.stringify({ error: decision.unavailable, reason: 'unavailable' }));

      return;
    }
  }

  if (cached) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cacheControl);
    res.setHeader('X-Cache', 'HIT');
    res.send(cached);

    return;
  }

  // No page render alongside this one, so the loader has nothing to join — it is here so an adapter reads the same way
  // on both paths, and so the debugging check below reads the space the adapter already fetched rather than again.
  const design = designServed(req.ctx.spaceDeployment);
  const loadOfflineData = createOfflineDataLoader(() =>
    config.adapters.space.document(spaceId, design.place, design.revision)
  );

  const settings = async () => (await loadOfflineData())?.schema.settings;
  const flagOverrides = await requestFlagOverrides(
    config,
    { cookie: req.headers.cookie, authority: requestAuthority(req) },
    { spaceId, environment },
    () => resolveDebugAuthorization(config, settings)
  );

  let rscData: SSRRscData;
  try {
    rscData = await config.adapters.space.rscData({
      req: pageRequest,
      spaceId,
      environment,
      revision,
      user: req.ctx.user,
      ids,
      loadOfflineData,
      flagOverrides,
      ...(signal ? { signal } : {})
    });
  } catch (err) {
    const { status, code, message, reference } = failureOf(err);
    serverLog.error('RSC', `space.rscData failed${reference ? ` (reference ${reference})` : ''}`, err);
    res.setStatus(status);
    res.send(JSON.stringify({ error: message, code }));

    return;
  }

  // The runs this refresh started, for a page whose debugging this deployment authorized — a dev server, or a space
  // that switched dev tools on for its own site. An answer carrying them is this request's alone, so it is never
  // kept for the next visitor.
  const debuggable = Boolean(req.ctx.actionRuns?.length) && (await resolveDebugAuthorization(config, settings));
  const actionRuns = debuggable ? req.ctx.actionRuns : undefined;

  // What failed is the server's to decide on: an essential provider of the page, where the space's unavailable page
  // says so, is the page drawn in its place (`providersUnavailable`) — the browser told why, never the list.
  const { failed, drawnApart: _drawnApart, ...answered } = rscData;
  const unavailable = failed?.length ? providersUnavailable((await loadOfflineData())?.schema, failed) : undefined;
  const payload: RscPayload = {
    version: 1,
    transport: 'json',
    spaceId,
    environment,
    revision,
    ...answered,
    ...(unavailable ? { unavailable: unavailable.facts } : {}),
    ...(actionRuns ? { actionRuns } : {})
  };

  const payloadStr = JSON.stringify(payload);
  // Read with the visitor's cookies: what a write a moment ago changed must not come back from a cache, theirs neither.
  const readAsVisitor = req.ctx.readAsVisitor === true;
  if (cacheKey && !actionRuns?.length && !readAsVisitor && !unavailable) {
    cache?.set(cacheKey, payloadStr);
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', readAsVisitor ? 'no-store' : cacheControl);
  res.setHeader('X-Cache', 'MISS');
  res.send(payloadStr);
};
