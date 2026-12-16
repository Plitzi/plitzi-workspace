import type { ContentSecurity, ContentSecurityDirective, ResponseHeaders } from '@plitzi/sdk-shared/responseSecurity';

/**
 * What a page's responses say beyond what the server always says, read once for every surface: the sources each kind of
 * content may come from (Content-Security-Policy, beside the script policy) and headers of the owner's own — for the
 * server that sends them (`createServer`'s `security`, a host's `space.resolve`) and a platform that keeps them per
 * domain. The words are `@plitzi/sdk-shared/responseSecurity`'s.
 */

/** Every kind of content a policy may list, held to the vocabulary's by the compiler: one more there fails here. */
const DIRECTIVES: Record<ContentSecurityDirective, true> = {
  'connect-src': true,
  'img-src': true,
  'font-src': true,
  'style-src': true,
  'media-src': true,
  'frame-src': true,
  'worker-src': true,
  'manifest-src': true,
  'form-action': true
};

// Object.keys says string of any object; these are exactly DIRECTIVES' keys, which the Record holds to the union.
const DIRECTIVE_LIST = Object.keys(DIRECTIVES) as ContentSecurityDirective[];

const MAX_SOURCES = 30;
const MAX_HEADERS = 30;
const MAX_HEADER_VALUE = 1024;

/** A scheme a source may be: what a page loads besides addresses. */
const SCHEME_SOURCES = ['https:', 'wss:', 'data:', 'blob:', 'mediastream:'];

/** A keyword a source may be: `'unsafe-inline'` only where styles are listed, scripts never being. */
const KEYWORDS: Partial<Record<string, readonly ContentSecurityDirective[] | 'all'>> = {
  "'self'": 'all',
  "'none'": 'all',
  "'unsafe-inline'": ['style-src']
};

/** An address: a scheme (https or wss) or none, a host — its first label may be `*` — an optional port and path. */
const HOST_SOURCE =
  /^((https|wss):\/\/)?(\*\.)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(:(\d{1,5}|\*))?(\/[A-Za-z0-9._~%!$&'()*+,;=:@/-]*)?$/i;

/** A header's name, as HTTP writes one (a token). */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/**
 * Headers an owner's list never sets, each with what does: the policy and the framing have settings of their own,
 * the rest is the server's to say about the response it sends.
 */
const OWNED_HEADERS: Partial<Record<string, string>> = {
  'content-security-policy': 'set by the script policy and the content sources (contentSecurity)',
  'content-security-policy-report-only': 'set by the script policy and the content sources (contentSecurity)',
  'strict-transport-security': 'set by the domain’s https setting (hsts)',
  'x-frame-options': 'set by the sites that may frame the pages (frameAncestors)',
  'set-cookie': 'set by the server for the sessions it keeps',
  'content-type': 'said by the server of what it sends',
  'content-length': 'said by the server of what it sends',
  'content-encoding': 'said by the server of what it sends',
  'cache-control': 'set by the server from how long it keeps the page',
  etag: 'set by the server from the page it sends',
  'last-modified': 'set by the server from the page it sends',
  vary: 'set by the server from what the page depends on',
  location: 'set by the server for a redirect',
  date: 'set by the server',
  server: 'set by the server',
  'transfer-encoding': 'a connection’s, never a response’s',
  connection: 'a connection’s, never a response’s',
  'keep-alive': 'a connection’s, never a response’s',
  upgrade: 'a connection’s, never a response’s',
  te: 'a connection’s, never a response’s',
  trailer: 'a connection’s, never a response’s',
  'proxy-authenticate': 'a connection’s, never a response’s'
};

export type Checked<T> = { ok: true; value: T } | { ok: false; problems: string[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isDirective = (value: string): value is ContentSecurityDirective => Object.hasOwn(DIRECTIVES, value);

/** Why a source is not one `directive` takes, or nothing. */
const sourceProblem = (directive: ContentSecurityDirective, source: string): string | undefined => {
  const keyword = KEYWORDS[source.toLowerCase()];
  if (keyword !== undefined) {
    return keyword === 'all' || keyword.includes(directive) ? undefined : `${source} is not one ${directive} takes`;
  }

  if (SCHEME_SOURCES.includes(source.toLowerCase()) || HOST_SOURCE.test(source)) {
    return undefined;
  }

  return `${source} is not a source: write an address (https://cdn.example.com, *.example.com) or one of ${[...Object.keys(KEYWORDS), ...SCHEME_SOURCES].join(', ')}`;
};

/**
 * What a list of content sources says, checked: each kind one of `DIRECTIVE_LIST` with a list of sources
 * it takes, and `upgradeInsecureRequests` a yes or no — or every problem, each naming what to write instead. A kind's
 * list is kept without repeats; an empty one is left out.
 */
export const checkContentSecurity = (value: unknown): Checked<ContentSecurity> => {
  if (value === undefined || value === null) {
    return { ok: true, value: {} };
  }

  if (!isRecord(value)) {
    return { ok: false, problems: ['contentSecurity is an object: { "img-src": ["https://cdn.example.com"] }'] };
  }

  const problems: string[] = [];
  const checked: ContentSecurity = {};
  for (const [key, listed] of Object.entries(value)) {
    if (key === 'upgradeInsecureRequests') {
      if (typeof listed !== 'boolean') {
        problems.push('upgradeInsecureRequests is true or false');
      } else if (listed) {
        checked.upgradeInsecureRequests = true;
      }

      continue;
    }

    if (!isDirective(key)) {
      problems.push(
        key === 'script-src' || key === 'default-src'
          ? `${key} is not listed: a page's scripts are trusted by its nonce, and what they load by 'strict-dynamic'`
          : `${key} is not a kind of content: one of ${DIRECTIVE_LIST.join(', ')}`
      );
      continue;
    }

    if (!Array.isArray(listed) || listed.some(source => typeof source !== 'string')) {
      problems.push(`${key} is a list of sources: ["https://cdn.example.com"]`);
      continue;
    }

    const sources = [...new Set(listed.map(source => String(source).trim()).filter(Boolean))];
    if (sources.length > MAX_SOURCES) {
      problems.push(`${key} lists ${String(MAX_SOURCES)} sources at most`);
      continue;
    }

    const wrong = sources.map(source => sourceProblem(key, source)).filter(problem => problem !== undefined);
    if (wrong.length > 0) {
      problems.push(...wrong.map(problem => `${key}: ${problem}`));
      continue;
    }

    if (sources.length > 0) {
      checked[key] = sources;
    }
  }

  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: checked };
};

/**
 * What a list of the owner's headers says, checked: names HTTP takes, values on one line, none of the headers something
 * else sets (`OWNED_HEADERS`, each refusal saying what does) — or every problem. Names are kept as written; two that
 * differ only in case are one header, refused.
 */
export const checkResponseHeaders = (value: unknown): Checked<ResponseHeaders> => {
  if (value === undefined || value === null) {
    return { ok: true, value: {} };
  }

  if (!isRecord(value)) {
    return { ok: false, problems: ['headers is an object of names and values: { "Referrer-Policy": "no-referrer" }'] };
  }

  const entries = Object.entries(value);
  if (entries.length > MAX_HEADERS) {
    return { ok: false, problems: [`${String(MAX_HEADERS)} headers at most`] };
  }

  const problems: string[] = [];
  const seen = new Set<string>();
  const checked: ResponseHeaders = {};
  for (const [name, headerValue] of entries) {
    const lower = name.toLowerCase();
    if (!HEADER_NAME.test(name)) {
      problems.push(`${name} is not a header name: letters, digits and - (X-Robots-Tag)`);
      continue;
    }

    const owned = OWNED_HEADERS[lower];
    if (owned || lower.startsWith('proxy-')) {
      problems.push(`${name} is not set here: it is ${owned ?? 'a connection’s, never a response’s'}`);
      continue;
    }

    if (seen.has(lower)) {
      problems.push(`${name} is listed twice`);
      continue;
    }

    seen.add(lower);
    if (typeof headerValue !== 'string' || headerValue.trim() === '') {
      problems.push(`${name} needs a value`);
      continue;
    }

    if (/[\r\n\0]/.test(headerValue) || headerValue.length > MAX_HEADER_VALUE) {
      problems.push(`${name}'s value is one line of ${String(MAX_HEADER_VALUE)} characters at most`);
      continue;
    }

    checked[name] = headerValue.trim();
  }

  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: checked };
};

/** The server's sources and a host's, together: each kind lists both, and either may upgrade the page's requests. */
export const mergeContentSecurity = (
  server: ContentSecurity | undefined,
  host: ContentSecurity | undefined
): ContentSecurity => {
  const merged: ContentSecurity = {};
  for (const directive of DIRECTIVE_LIST) {
    const sources = [...new Set([...(server?.[directive] ?? []), ...(host?.[directive] ?? [])])];
    if (sources.length > 0) {
      merged[directive] = sources;
    }
  }

  if (server?.upgradeInsecureRequests || host?.upgradeInsecureRequests) {
    merged.upgradeInsecureRequests = true;
  }

  return merged;
};

/** The server's headers and a host's: a host's header replaces the server's of the same name, whatever its case. */
export const mergeResponseHeaders = (
  server: ResponseHeaders | undefined,
  host: ResponseHeaders | undefined
): ResponseHeaders => {
  const merged = new Map<string, [string, string]>();
  for (const [name, value] of [...Object.entries(server ?? {}), ...Object.entries(host ?? {})]) {
    merged.set(name.toLowerCase(), [name, value]);
  }

  return Object.fromEntries(merged.values());
};

/**
 * The policy's directives for the sources listed: each kind its own, the address itself always among them (`'self'`)
 * unless `'none'` is all it lists. The upgrade of `http:` requests is apart: it refuses nothing, and a report-only
 * policy ignores it.
 */
export const contentSecurityDirectives = (security: ContentSecurity): { listed: string[]; upgrade: boolean } => ({
  listed: DIRECTIVE_LIST.flatMap(directive => {
    const sources = security[directive];
    if (!sources || sources.length === 0) {
      return [];
    }

    const none = sources.length === 1 && sources[0] === "'none'";

    return [`${directive} ${none ? "'none'" : [...new Set(["'self'", ...sources])].join(' ')}`];
  }),
  upgrade: security.upgradeInsecureRequests === true
});
