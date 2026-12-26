import { SPACE_TOKEN_PARAM } from '@plitzi/sdk-kernel/identity';
import { PREVIEW_TOKEN_PARAM } from '@plitzi/sdk-kernel/identity';

import { TEST_ACCOUNT_PARAM } from './testPage/testAccount';

import type { SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { SSRRenderResult } from '@plitzi/sdk-shared';

/**
 * What names the render rather than the page: the space (`access-token`, on a host serving many), the draft (`__pt`) and
 * the test account it is drawn as (`__as`).
 * A redirect within the site that dropped them landed on another space, or the live one, without its preview session —
 * a space's journey on a page for signed-in visitors, opened by the server's runner, lost the space it was playing.
 */
const RENDER_PARAMS = [SPACE_TOKEN_PARAM, PREVIEW_TOKEN_PARAM, TEST_ACCOUNT_PARAM] as const;

/** The render's own parameters the request carried, to keep on a redirect within the site. */
export const renderParamsOf = (query: Record<string, string>): [string, string][] =>
  RENDER_PARAMS.flatMap((name): [string, string][] => (query[name] ? [[name, query[name]]] : []));

/** A query without the render's own parameters: what may be sent to another site. */
export const withoutRenderParams = (search: string): string => {
  const query = new URLSearchParams(search);
  const carried = RENDER_PARAMS.filter(name => query.has(name));
  if (carried.length === 0) {
    return search;
  }

  carried.forEach(name => query.delete(name));

  return query.size === 0 ? '' : `?${query.toString()}`;
};

/**
 * `location` with the render's parameters, when it is on this site — a path. An address on another origin is never
 * given them: a space token sent there is a credential handed to somebody else.
 */
const withRenderParams = (location: string, params: readonly [string, string][]): string => {
  if (params.length === 0 || !location.startsWith('/') || location.startsWith('//')) {
    return location;
  }

  // Any base: only the path, query and hash are read back.
  const url = new URL(location, 'http://site.invalid');
  for (const [name, value] of params) {
    if (!url.searchParams.has(name)) {
      url.searchParams.set(name, value);
    }
  }

  return `${url.pathname}${url.search}${url.hash}`;
};

// Applies the result produced during the React SSR render onto the HTTP response. Returns true when the
// response is complete (a redirect was emitted) and the caller must stop without sending an HTML body.
// `kept`: the request's render parameters (`renderParamsOf`), carried onto a redirect within the site.
export const applySSRResult = (
  res: SSRResponseHelpers,
  result: SSRRenderResult,
  kept: readonly [string, string][] = []
): boolean => {
  if (result.headers) {
    for (const [name, value] of Object.entries(result.headers)) {
      res.setHeader(name, value);
    }
  }

  if (result.redirect !== undefined) {
    res.setStatus(result.status ?? 302);
    res.setHeader('Location', withRenderParams(result.redirect, kept));
    res.send('');

    return true;
  }

  if (result.status !== undefined) {
    res.setStatus(result.status);
  }

  return false;
};

/**
 * Whether a render may be kept and served again: only a page that answered 200. A cached page is sent without the
 * status it was rendered with, and a "not found" kept per address would let anybody asking for addresses at random
 * push every real page out of the cache.
 */
export const isReusable = (result: SSRRenderResult): boolean => result.status === undefined || result.status === 200;

/**
 * A page a server provider said shows nothing (`notFound`) answers 404 — unless the render decided something of its
 * own first: a redirect, or a status the navigation set.
 */
export const withNotFound = (result: SSRRenderResult, notFound: boolean): void => {
  if (notFound && result.redirect === undefined && result.status === undefined) {
    result.status = 404;
  }
};

/**
 * A page withheld from this visitor answers 401 signed out and 403 signed in without the access — unless the render
 * decided something of its own first: the redirect to signing in a page declares, say.
 */
export const withRefusal = (result: SSRRenderResult, refused: 'unauthenticated' | 'forbidden' | undefined): void => {
  if (refused && result.redirect === undefined && result.status === undefined) {
    result.status = refused === 'unauthenticated' ? 401 : 403;
  }
};

/**
 * A page looked at by name (`req.ctx.draftLook`) was found, whatever its address says: the space's 404 page answers its
 * visitors 404, and whoever takes a picture of it would read that as a page that failed.
 */
export const withLook = (result: SSRRenderResult, look: boolean): void => {
  if (look && result.redirect === undefined && result.status === 404) {
    result.status = 200;
  }
};

/**
 * The space's maintenance page asked as a copy to keep while the space is open (`req.ctx.maintenanceCopy`) answers
 * 200, which a CDN keeps — the navigation drew it with a 503, as a page under maintenance — and is served with a 503 by
 * whoever stands it in for a server that cannot be reached.
 */
export const withKeptCopy = (result: SSRRenderResult, copy: boolean): void => {
  if (copy && result.redirect === undefined && result.status === 503) {
    result.status = 200;
  }
};
