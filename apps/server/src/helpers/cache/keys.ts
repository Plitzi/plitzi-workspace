import { requestAuthority } from '@plitzi/sdk-kernel/http';
import { debugCookieName } from '@plitzi/sdk-shared/devTools';
import { experimentsCookieName, forcedExperimentsCookieName } from '@plitzi/sdk-shared/experiments';
import { flagsCookieName, rolloutCookieName } from '@plitzi/sdk-shared/flags';
import { cookieFromHeader } from '@plitzi/sdk-shared/helpers';
import { isFreshVisit } from '@plitzi/sdk-shared/state';
import { themeFromCookies } from '@plitzi/sdk-shared/theme/cookie';

import { consentCacheKey, requestConsent } from '../consentCookie';
import { ssrPaintedCookieName } from '../paintedCookie';
import { visitorScheme } from '../visitorScheme';
import { canonicalSearch } from './queryParams';

import type { SpaceRevision } from '@plitzi/sdk-shared';

/** What a cache key reads off a request: where it is, and — from the resolved deployment — what the flags are at. */
type CacheKeyRequest = {
  hostname: string;
  path: string;
  search: string;
  ctx?: {
    spaceDeployment?: {
      flagsVersion?: string;
      draftVersion?: string;
      version?: SpaceRevision;
      tenant?: { id: string; slug: string; version: string };
    };
    audienceKey?: string;
  };
};

const flagsVersionOf = (req: CacheKeyRequest): string => req.ctx?.spaceDeployment?.flagsVersion ?? '';

/** The version whose server half is tried over the one served, or none: what it answers is never the served one's. */
const triedVersionOf = (req: CacheKeyRequest): string => {
  const version = req.ctx?.spaceDeployment?.version;

  return version ? `${version.environment}@${String(version.revision)}` : '';
};

const draftVersionOf = (req: CacheKeyRequest): string => req.ctx?.spaceDeployment?.draftVersion ?? '';

/**
 * The tenant a request resolved to, and what it is at: two tenants' pages are two pages on one path (`/acme/` is `/`
 * once its path is taken off), and a tenant that changed its brand is a new key — nothing to invalidate. Its slug too,
 * which an invalidation names it by (`tenant` of `server.cache.invalidate`): a slug holds no `@` nor `:`.
 */
const tenantOf = (req: CacheKeyRequest): string => {
  const tenant = req.ctx?.spaceDeployment?.tenant;

  return tenant ? `${tenant.slug}:${tenant.id}@${tenant.version}` : '';
};

/** The slug a key's tenant field names, or none for a page no tenant's. */
const tenantSlugOf = (field: string): string | undefined => (field === '' ? undefined : field.split(':')[0]);

/** The fields of an HTML key, in the order they are joined. */
const HTML_KEY_FIELDS = [
  'accessToken',
  'spaceId',
  'environment',
  'revision',
  'version',
  'flags',
  'draft',
  'tenant',
  'theme',
  'scheme',
  'painted',
  'consent',
  'experiments',
  'rollout',
  'audience',
  'debugHidden',
  'forcedFlags',
  'forcedExperiments',
  'embedded',
  'hostname',
  'path',
  'search'
] as const;

type HtmlCacheKeyFields = Record<(typeof HTML_KEY_FIELDS)[number], string>;

/**
 * The key a rendered document is cached under.
 *
 * The visitor's theme is part of it because it is part of the DOCUMENT: `prepareRender` reads the `theme` cookie and
 * writes it onto `<html>` and into the props the SDK hydrates with. Keyed without it, the first visitor's choice was
 * served to everybody behind them — a dark page for a visitor who chose light, then corrected on hydration.
 *
 * So is whether the visitor hid the dev tools, on a page that authorizes them: the render leaves the panel out for
 * them and in for everybody else. It is the only value of that cookie that changes what is drawn, so it is the only
 * one keyed — a space that switched dev tools on for its published site would otherwise hand the first visitor's
 * choice to the rest.
 *
 * So is the kept state the first paint depends on (`settings.paintedState`): `prepareRender` renders with that cookie's
 * values, so a page drawn with one visitor's toolbar must not be served to the next. Keyed by its raw value — this
 * key does not know which keys a space declares, and a space that declares none has no such cookie to split on.
 *
 * So is what the visitor decided of the site's cookies (`cookieConsent`): the banner is drawn only while nothing was,
 * and a video waiting for its category draws its placeholder — keyed by what the decision grants, never by when it was
 * made, so visitors who decided alike share a page.
 *
 * So are the variants of the space's A/B tests the visitor keeps: the page draws only the one each shows them. Keyed by
 * the cookie's raw value, so visitors shown the same variants share a page. A visitor with none of a test kept is drawn
 * one there and then, and that page is never kept (`prepareRender`'s `cacheable`): the next such visitor is drawn their
 * own. The same for the visitor's places in the space's gradual rollouts (`plitzi_rollout`): the flags they answer are
 * drawn into the page. And for what the space's audiences read of the visitor (`ctx.audienceKey`: their device, their
 * language, whether they came before), only where its audiences read it.
 *
 * So are the feature flags and the A/B variants a tester forced from the dev tools, on a page that authorizes
 * debugging: drawn with them, the page is not everybody's, and a tester holding the cookie must never be handed a page
 * drawn without it. Keyed by its raw value, like the kept state.
 *
 * So is what the space's flags are at (`flagsVersion` on the resolved deployment), for a deployment that changes them
 * apart from its revisions: a flag turned in production must reach the next visitor, while the revision is the same.
 *
 * Read from the request here rather than handed in, so a call site cannot key the page without it. Only those
 * cookies are read: keying the whole header would split the cache on every analytics cookie a visitor carries. The
 * query string is keyed as the page is rendered from it (`canonicalSearch`): without the parameters it is rendered
 * without, and in one order.
 */
export const buildHtmlCacheKey = (
  accessToken: string | undefined = 'anonymous',
  spaceId: number | string | null,
  environment: string,
  revision: number,
  req: CacheKeyRequest & {
    headers: {
      cookie?: string;
      host?: string;
      ':authority'?: string;
      'sec-ch-prefers-color-scheme'?: string | string[];
      'sec-fetch-dest'?: string;
    };
  },
  ignoredQueryParams: readonly string[]
): string => {
  const fields: HtmlCacheKeyFields = {
    accessToken,
    spaceId: String(spaceId ?? 1),
    environment,
    revision: String(revision),
    version: triedVersionOf(req),
    flags: flagsVersionOf(req),
    draft: draftVersionOf(req),
    tenant: tenantOf(req),
    theme: themeFromCookies(req.headers.cookie) ?? '',
    // What a `system` theme was drawn as (`theme.resolved`): only a visitor who chose a theme is drawn the same whatever
    // their machine says.
    scheme: [undefined, 'system'].includes(themeFromCookies(req.headers.cookie)) ? (visitorScheme(req) ?? '') : '',
    // A first visit asked for is drawn without the cookie (`requestPaintedState`): keyed as without one.
    painted: isFreshVisit(req.search)
      ? ''
      : (cookieFromHeader(req.headers.cookie, ssrPaintedCookieName(requestAuthority(req))) ?? ''),
    consent: consentCacheKey(requestConsent(req)),
    experiments: cookieFromHeader(req.headers.cookie, experimentsCookieName(requestAuthority(req))) ?? '',
    rollout: cookieFromHeader(req.headers.cookie, rolloutCookieName(requestAuthority(req))) ?? '',
    audience: req.ctx?.audienceKey ?? '',
    debugHidden:
      cookieFromHeader(req.headers.cookie, debugCookieName(requestAuthority(req))) === 'false' ? 'debug-off' : '',
    forcedFlags: cookieFromHeader(req.headers.cookie, flagsCookieName(requestAuthority(req))) ?? '',
    forcedExperiments: cookieFromHeader(req.headers.cookie, forcedExperimentsCookieName(requestAuthority(req))) ?? '',
    // A page drawn for an iframe is drawn embedded (`navigation.embedded`, `server.embed`): never a tab's page.
    embedded: req.headers['sec-fetch-dest'] === 'iframe' ? 'iframe' : '',
    hostname: req.hostname,
    path: req.path,
    search: canonicalSearch(req.search, ignoredQueryParams)
  };

  return HTML_KEY_FIELDS.map(field => fields[field]).join('\0');
};

/**
 * What a cached entry says about what it holds — the fields `server.cache.invalidate` filters on. `hostname` is absent
 * from an entry that is not any one host's.
 */
export type CacheKeyFacts = { spaceId: string; environment: string; hostname?: string; tenant?: string };

/** One field of a key joined from `fields`, read back by the same list: never by a position written down twice. */
const fieldOf = <F extends string>(fields: readonly F[], key: string, field: F): string =>
  key.split('\0')[fields.indexOf(field)] ?? '';

/**
 * What an HTML key says about the page it holds, read by the one list that also writes it. `server.cache.invalidate`
 * filters on these; it used to split the key by positions of its own, and when the key grew a field in front the
 * filter went on reading the wrong ones — every invalidation by space matched nothing.
 */
export const readHtmlCacheKey = (key: string): CacheKeyFacts => ({
  spaceId: fieldOf(HTML_KEY_FIELDS, key, 'spaceId'),
  environment: fieldOf(HTML_KEY_FIELDS, key, 'environment'),
  hostname: fieldOf(HTML_KEY_FIELDS, key, 'hostname'),
  tenant: tenantSlugOf(fieldOf(HTML_KEY_FIELDS, key, 'tenant'))
});

/** What a resolved deployment says of the version a request renders — the part the caches of a space are keyed by. */
type DeploymentVersion = {
  spaceId?: number | null;
  environment?: string;
  revision?: number;
  flagsVersion?: string;
  draftVersion?: string;
};

/**
 * Whether what a request renders may be kept for the next: a published revision always — it never changes under its
 * name — and the draft (`main`), which changes with every edit someone is making right then, only when the deployment
 * says what it is at (`draftVersion`), which every such edit changes. Without it a draft is read and drawn every time.
 */
export const keepsVersion = (deployment: DeploymentVersion | undefined): boolean =>
  (deployment?.environment ?? 'main') !== 'main' || deployment?.draftVersion !== undefined;

const RSC_KEY_FIELDS = [
  'spaceId',
  'environment',
  'revision',
  'version',
  'flags',
  'tenant',
  'rollout',
  'user',
  'ids',
  'hostname',
  'path',
  'search'
] as const;

type RscCacheKeyFields = Record<(typeof RSC_KEY_FIELDS)[number], string>;

// The request URL is part of the key because RSC slices are route-dependent: a connector compiles its filters
// from routeParams/queryParams, so `/blog/a` and `/blog/b` resolve to different data under the same space,
// environment and revision. Keying the full `search` over-fragments the cache on tracking params (utm_*, fbclid),
// which costs hit rate — the alternative costs correctness, so the raw search stays in the key. The visitor's places in
// the space's gradual rollouts are keyed too: a flag they answer decides which server elements are resolved.
export const buildRscCacheKey = (
  spaceId: number,
  environment: string,
  revision: number,
  userId: string | number | undefined,
  idsParam: string | undefined,
  req: CacheKeyRequest & { headers: { cookie?: string; host?: string; ':authority'?: string } }
): string => {
  const fields: RscCacheKeyFields = {
    spaceId: String(spaceId),
    environment,
    revision: String(revision),
    version: triedVersionOf(req),
    flags: flagsVersionOf(req),
    tenant: tenantOf(req),
    rollout: cookieFromHeader(req.headers.cookie, rolloutCookieName(requestAuthority(req))) ?? '',
    user: userId === undefined ? 'anon' : String(userId),
    ids: idsParam ?? '',
    hostname: req.hostname,
    path: req.path,
    search: req.search
  };

  return RSC_KEY_FIELDS.map(field => fields[field]).join('\0');
};

export const readRscCacheKey = (key: string): CacheKeyFacts => ({
  spaceId: fieldOf(RSC_KEY_FIELDS, key, 'spaceId'),
  environment: fieldOf(RSC_KEY_FIELDS, key, 'environment'),
  hostname: fieldOf(RSC_KEY_FIELDS, key, 'hostname'),
  tenant: tenantSlugOf(fieldOf(RSC_KEY_FIELDS, key, 'tenant'))
});
