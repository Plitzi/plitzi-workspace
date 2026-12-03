import { BlockList, isIP } from 'node:net';

import type { SSRAuthCookie } from '../types';
import type { SSRRequest, SSRSession } from '../types';
import type { SSRSpaceDeployment } from '../types';

/**
 * Anything that can carry `Set-Cookie`. Express `Response` and this server's own helpers both satisfy it, which is
 * what lets one writer serve both — a deployment that wrote its own would drift from the one SSR uses, and a session
 * established on one side would be invisible to the other.
 */
export interface CookieSink {
  setHeader: (name: string, value: string | string[]) => void;
  getHeader?: (name: string) => string | string[] | number | undefined;
  headers?: Record<string, string | string[] | number | undefined>;
}

export type SessionCookieParams = {
  name: string;
  domain?: string;
  secure: boolean;
  sameSite: 'lax' | 'none';
  refreshPath: string;
  hintSuffix: string;
};

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

/**
 * Whether the host is a loopback name or a `.localhost` sibling. Local hosts get no Domain on their cookies (browsers
 * refuse one on a single-label host) and no Secure over plain http.
 */
export const isLocalHost = (hostname: string): boolean =>
  LOCAL_HOSTS.includes(hostname) || hostname.endsWith('.localhost');

/**
 * The addresses a home or office network hands out — RFC 1918, link-local, the shared range a mesh VPN (Tailscale)
 * gives each device, IPv6 unique- and link-local — which a phone on the same Wi-Fi opens a development server on.
 */
const PRIVATE_NETWORK = new BlockList();
PRIVATE_NETWORK.addSubnet('10.0.0.0', 8);
PRIVATE_NETWORK.addSubnet('172.16.0.0', 12);
PRIVATE_NETWORK.addSubnet('192.168.0.0', 16);
PRIVATE_NETWORK.addSubnet('169.254.0.0', 16);
PRIVATE_NETWORK.addSubnet('100.64.0.0', 10);
PRIVATE_NETWORK.addSubnet('fc00::', 7, 'ipv6');
PRIVATE_NETWORK.addSubnet('fe80::', 10, 'ipv6');

/**
 * Whether the host is this machine as another device on its network reaches it: a private address, or the name
 * mDNS gives it (`studio.local` — one label before `.local`, so a deployment's own `app.example.local` sub-domains,
 * which share cookies across siblings over https, are not taken for one). Such a server is opened over plain http
 * from a tablet, and gets the local cookie profile: a Secure cookie written over http is dropped.
 */
export const isPrivateNetworkHost = (hostname: string): boolean => {
  const address = hostname.replace(/^\[(.*)\]$/, '$1');
  const family = isIP(address);
  if (family === 0) {
    return /^[^.]+\.local$/.test(hostname);
  }

  return PRIVATE_NETWORK.check(address, family === 4 ? 'ipv4' : 'ipv6');
};

// An address has no registrable domain: there is nothing to share the cookie across, and the labels an IP splits
// into are not a domain any browser would match a Domain against.
const isIpAddress = (hostname: string): boolean => isIP(hostname) !== 0;

/**
 * The last two labels of the host, so a session established on one sub-domain is carried by its siblings — an app
 * and the API it talks to are rarely the same host. Local and IP hosts get no domain at all: browsers refuse a
 * Domain on a single-label host, and one written for an address would never be sent back to it.
 *
 * A domain whose sub-domains belong to different people — the one a deployment serves its spaces on, like
 * `*.plitzi.app` — is not one to share a cookie across: a session of one space's visitor would reach every other's.
 * Such a deployment says so with `auth.cookie.domain`, answering this for its own hosts and nothing for the rest.
 */
export const registrableDomain = (hostname: string): string | undefined => {
  if (isLocalHost(hostname) || isIpAddress(hostname) || isPrivateNetworkHost(hostname)) {
    return undefined;
  }

  const match = /([^.]+\.[^.]+)$/.exec(hostname);

  return match ? `.${match[1]}` : undefined;
};

const resolve = <T>(value: T | ((hostname: string) => T) | undefined, hostname: string, fallback: T): T => {
  if (typeof value === 'function') {
    return (value as (hostname: string) => T)(hostname);
  }

  return value ?? fallback;
};

/**
 * The request a cookie is written for: its host and, on a page server once it is known, the deployment the host
 * resolved to (`req.ctx.spaceDeployment`).
 */
export type CookieRequest = {
  hostname: string;
  ctx?: { spaceDeployment?: Pick<SSRSpaceDeployment, 'security'> };
};

/** A domain whose owner lets other sites frame its pages (`security.frameAncestors`). */
const embeddedElsewhere = (req: CookieRequest): boolean =>
  (req.ctx?.spaceDeployment?.security?.frameAncestors?.length ?? 0) > 0;

/**
 * Everything about how a session cookie is written, derived from the request host unless the deployment says
 * otherwise. The defaults are the ones a server on a real domain needs: a cookie shared across sub-domains — an app and
 * the API it talks to are rarely the same host — Secure, and `SameSite=Lax`. Sub-domains of one site are the same site,
 * so `Lax` reaches all of them; what it keeps the cookie from is a request another site's page makes, which carried it
 * as a third-party cookie (Lighthouse: "Uses third-party cookies"), to the API and to every other host of the domain,
 * a CDN's included. A deployment whose pages need the session inside another site's page — a space in an iframe there,
 * an app on another site than its API — says `sameSite: 'none'`; a domain that lets other sites frame its pages
 * (`security.frameAncestors` of its deployment) gets it on that host alone. A local server — this machine, or this machine as its
 * network reaches it — is not Secure, which plain http would drop.
 */
export const sessionCookieParams = (req: CookieRequest, config: SSRAuthCookie = {}): SessionCookieParams => {
  const { hostname } = req;
  const local = isLocalHost(hostname) || isPrivateNetworkHost(hostname);
  const secure = config.secure ?? !local;

  return {
    name: resolve(config.name, hostname, 'plitzi_session'),
    domain: resolve(config.domain, hostname, registrableDomain(hostname)),
    secure,
    // A browser drops a `SameSite=None` cookie that is not Secure: over plain http the domain keeps the default.
    sameSite: embeddedElsewhere(req) && secure ? 'none' : (config.sameSite ?? 'lax'),
    refreshPath: config.refreshPath ?? '/auth',
    hintSuffix: config.hintSuffix ?? '_hint'
  };
};

/** The readable companion cookie's name — the one a page is told to look for (`server.auth.sessionHintCookie`). */
export const sessionHintCookieName = (params: SessionCookieParams): string => `${params.name}${params.hintSuffix}`;

/**
 * The value of the readable companion cookie: `<access expiry>.<refresh expiry>`, unix seconds, refresh optional.
 *
 * It exists because the session cookie is httpOnly — correctly — which leaves a page unable to tell whether the
 * browser holds a session at all. Answering that costs a request per page load otherwise, and the answer is usually
 * "nobody is signed in". This carries no credential: any script that can read it could have asked the backend the
 * same question with `credentials: 'include'`.
 */
export const sessionHintValue = (expiresAt: number, refreshExpiresAt?: number): string =>
  `${Math.floor(expiresAt)}.${refreshExpiresAt === undefined ? '' : Math.floor(refreshExpiresAt)}`;

export type SessionHint = {
  /** Unix seconds the access credential dies at. */
  expiresAt: number;
  /** Unix seconds renewal stops being possible at, when the session has a refresh half. */
  refreshExpiresAt?: number;
};

/** {@link sessionHintValue} read back — the same reading `@plitzi/sdk-auth` gives it in the browser. */
export const parseSessionHint = (value: string | undefined): SessionHint | undefined => {
  if (!value) {
    return undefined;
  }

  const [expiresAt, refreshExpiresAt] = value.split('.');
  const expiry = Number(expiresAt);
  if (!Number.isFinite(expiry) || expiry <= 0) {
    return undefined;
  }

  const refreshExpiry = Number(refreshExpiresAt);

  return {
    expiresAt: expiry,
    refreshExpiresAt: Number.isFinite(refreshExpiry) && refreshExpiry > 0 ? refreshExpiry : undefined
  };
};

const serializeCookie = (
  name: string,
  value: string,
  maxAgeSeconds: number,
  params: SessionCookieParams,
  { httpOnly = true, path = '/' }: { httpOnly?: boolean; path?: string } = {}
): string => {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    ...(httpOnly ? ['HttpOnly'] : []),
    `SameSite=${params.sameSite === 'none' ? 'None' : 'Lax'}`,
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];

  if (params.domain) {
    parts.push(`Domain=${params.domain}`);
  }

  if (params.secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
};

const nowInSeconds = (): number => Math.floor(Date.now() / 1000);

/**
 * Adds to `Set-Cookie` rather than replacing it. A handler may already have written one — clearing an OAuth flow
 * before granting the session it produced is exactly that — and replacing the header would silently drop it.
 */
export const appendCookies = (res: CookieSink, cookies: string[]): void => {
  const existing = res.getHeader?.('set-cookie') ?? res.headers?.['set-cookie'];
  const previous = Array.isArray(existing) ? existing : typeof existing === 'string' ? [existing] : [];

  res.setHeader('Set-Cookie', [...previous, ...cookies]);
};

/**
 * Writes a granted session onto the response: the credential itself, the refresh half confined to its own path, and
 * the readable hint. One call, because the three only make sense together — a hint that outlives its session sends
 * clients to renew something that is gone, and one that dies early signs out a live session.
 */
export const writeSessionCookies = (
  req: CookieRequest,
  res: CookieSink,
  session: SSRSession,
  config?: SSRAuthCookie
): void => {
  const params = sessionCookieParams(req, config);
  const now = nowInSeconds();
  const cookies = [serializeCookie(params.name, session.token, session.expiresAt - now, params)];

  if (session.refreshToken) {
    cookies.push(
      serializeCookie(
        `${params.name}_refresh`,
        session.refreshToken,
        (session.refreshExpiresAt ?? session.expiresAt) - now,
        params,
        { path: params.refreshPath }
      )
    );
  }

  cookies.push(
    serializeCookie(
      sessionHintCookieName(params),
      sessionHintValue(session.expiresAt, session.refreshExpiresAt),
      // Outlives the access credential deliberately: it is the renewal window that says whether a session can
      // still be recovered, and a hint that expired with the access token would report one as gone.
      (session.refreshExpiresAt ?? session.expiresAt) - now,
      params,
      { httpOnly: false }
    )
  );

  appendCookies(res, cookies);
};

/** Ends the session in this browser. Every cookie the grant wrote is cleared, the readable one included. */
export const clearSessionCookies = (req: CookieRequest, res: CookieSink, config?: SSRAuthCookie): void => {
  const params = sessionCookieParams(req, config);

  appendCookies(res, [
    serializeCookie(params.name, '', 0, params),
    serializeCookie(`${params.name}_refresh`, '', 0, params, { path: params.refreshPath }),
    serializeCookie(sessionHintCookieName(params), '', 0, params, { httpOnly: false })
  ]);
};

/**
 * The cookie a social sign-in leaves behind while the browser is away at the provider. Same family, same policy, so
 * it is written here rather than by whoever happens to be driving the flow. Path `/` because a deployment may serve
 * its API under a prefix, and the callback would then miss a cookie scoped to `/auth`.
 */
export const writeFlowCookie = (
  req: CookieRequest,
  res: CookieSink,
  value: string,
  ttlSeconds: number,
  config?: SSRAuthCookie
): void => {
  const params = sessionCookieParams(req, config);

  appendCookies(res, [serializeCookie(`${params.name}_oauth`, value, ttlSeconds, params)]);
};

export const clearFlowCookie = (req: CookieRequest, res: CookieSink, config?: SSRAuthCookie): void => {
  const params = sessionCookieParams(req, config);

  appendCookies(res, [serializeCookie(`${params.name}_oauth`, '', 0, params)]);
};

/** The value that flow cookie carries, for the callback leg. */
export const readFlowCookie = (
  req: SSRRequest | (CookieRequest & { headers: { cookie?: string } }),
  config?: SSRAuthCookie
): string | undefined => readCookie(req, `${sessionCookieParams(req, config).name}_oauth`);

const parseCookieHeader = (header: string): Record<string, string> => {
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) {
      continue;
    }

    cookies[part.slice(0, separator).trim()] = decodeURIComponent(part.slice(separator + 1).trim());
  }

  return cookies;
};

const readCookie = (req: { headers: { cookie?: string } }, name: string): string | undefined => {
  const header = req.headers.cookie;

  return header ? parseCookieHeader(header)[name] || undefined : undefined;
};

/** The session credential this request carries, for an adapter that resolves identity from it. */
export const readSessionToken = (
  req: SSRRequest | (CookieRequest & { headers: { cookie?: string } }),
  config?: SSRAuthCookie
): string | undefined => readCookie(req, sessionCookieParams(req, config).name);

/** The renewal credential, which rides in its own cookie confined to the refresh path. */
export const readRefreshToken = (
  req: SSRRequest | (CookieRequest & { headers: { cookie?: string } }),
  config?: SSRAuthCookie
): string | undefined => readCookie(req, `${sessionCookieParams(req, config).name}_refresh`);

/** What the readable companion cookie says about this browser's session, without presenting any credential. */
export const readSessionHint = (
  req: SSRRequest | (CookieRequest & { headers: { cookie?: string } }),
  config?: SSRAuthCookie
): SessionHint | undefined => {
  const params = sessionCookieParams(req, config);

  return parseSessionHint(readCookie(req, sessionHintCookieName(params)));
};

/**
 * How long a page server holds off sending a browser to renew again. Long enough to cover the round trip there and
 * back, short enough that a renewal which failed for a passing reason is retried on a later visit.
 */
export const RENEWAL_GUARD_SECONDS = 30;

/**
 * Marks a browser as having just been sent to renew its session, so the page it comes back to is rendered rather
 * than bounced again. Every renewal that can fail without ending the session — the refresh cookie not reaching the
 * endpoint, the store being down — would otherwise send the visitor round in a loop.
 */
export const writeRenewalGuard = (req: CookieRequest, res: CookieSink, config?: SSRAuthCookie): void => {
  const params = sessionCookieParams(req, config);

  appendCookies(res, [serializeCookie(`${params.name}_renewing`, '1', RENEWAL_GUARD_SECONDS, params)]);
};

/**
 * Where a renewal sends the browser back to: a path on this host, or a page on any host this session's cookies are
 * scoped to — the only hosts that could have sent a browser here to renew, since the hint that triggers it rides on
 * the same cookie domain. Anything else is an open redirect, and goes to `/` instead.
 */
export const sessionReturnTarget = (req: CookieRequest, target: unknown, config?: SSRAuthCookie): string => {
  if (typeof target !== 'string' || target === '') {
    return '/';
  }

  if (target.startsWith('/') && !target.startsWith('//') && !target.startsWith('/\\')) {
    return target;
  }

  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return '/';
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return '/';
  }

  const { domain } = sessionCookieParams(req, config);
  const shared =
    url.hostname === req.hostname ||
    (domain !== undefined && (url.hostname === domain.slice(1) || url.hostname.endsWith(domain)));

  return shared ? url.toString() : '/';
};

export const readRenewalGuard = (
  req: SSRRequest | (CookieRequest & { headers: { cookie?: string } }),
  config?: SSRAuthCookie
): boolean => readCookie(req, `${sessionCookieParams(req, config).name}_renewing`) !== undefined;

/** Anything a credential can be read off: this server's own request, an Express one, a bare `node:http` one. */
export type CookieCarrier = SSRRequest | { headers: { cookie?: string; authorization?: string }; hostname: string };

/**
 * The cookie side of a session with this deployment's naming already bound in.
 *
 * The functions above take the naming on every call, which is right for the server's own internals and tedious for a
 * host that answers dozens of requests with the same configuration. Nothing here knows about any framework: it takes
 * a request that can be read and something that can carry `Set-Cookie`, which is as true of `node:http` as it is of
 * Express — a self-hoster running neither still gets the whole cycle.
 */
export const createSessionCookies = (config?: SSRAuthCookie) => ({
  write: (req: CookieRequest, res: CookieSink, session: SSRSession): void =>
    writeSessionCookies(req, res, session, config),

  clear: (req: CookieRequest, res: CookieSink): void => clearSessionCookies(req, res, config),

  /** Holds a social sign-in between its two legs: the CSRF nonce and the PKCE verifier. */
  writeFlow: (req: CookieRequest, res: CookieSink, value: string, ttlSeconds: number): void =>
    writeFlowCookie(req, res, value, ttlSeconds, config),

  clearFlow: (req: CookieRequest, res: CookieSink): void => clearFlowCookie(req, res, config),

  readFlow: (req: CookieCarrier): string | undefined => readFlowCookie(req, config),

  returnTarget: (req: CookieRequest, target: unknown): string => sessionReturnTarget(req, target, config),

  /**
   * The session credential from `Authorization: Bearer` or the cookie, so one endpoint serves a bearer client and a
   * browser. The header wins: a caller that went to the trouble of presenting one means it.
   */
  resolveSessionToken: (req: CookieCarrier): string | undefined => {
    const header = req.headers.authorization;
    const presented = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';

    return presented || readSessionToken(req, config);
  },

  /**
   * The renewal credential from the request body (`refresh_token`, for API clients) or its cookie (for browsers).
   * The body wins when both are present, mirroring how the session credential is resolved. `body` is whatever the
   * host parsed — this only reads one field off it, so a host that parses JSON its own way still fits.
   */
  resolveRefreshToken: (req: CookieCarrier, body?: unknown): string | undefined => {
    const presented = (body as { refresh_token?: unknown } | undefined)?.refresh_token;

    if (typeof presented === 'string' && presented.trim() !== '') {
      return presented.trim();
    }

    return readRefreshToken(req, config);
  }
});

export type SessionCookies = ReturnType<typeof createSessionCookies>;
