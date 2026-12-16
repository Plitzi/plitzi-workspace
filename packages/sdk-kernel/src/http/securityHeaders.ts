import { mergeResponseHeaders } from './responseSecurity';
import { isLocalHost, isPrivateNetworkHost } from '../identity/session';

import type { SSRRequest, SSRResponseHelpers } from '../types';
import type { SSRSecurityConfig, ServerBaseConfig } from '../types';
import type { SSRSpaceDeployment } from '../types';
import type { ResponseHeaders } from '@plitzi/sdk-shared/responseSecurity';

/** What of the server's configuration these headers read. */
type HeadersConfig = Pick<ServerBaseConfig, 'security' | 'httpVersion'>;

/** A year: what the browsers' preload list asks of a site, and what Lighthouse takes as a strong policy. */
const HSTS_MAX_AGE = 31_536_000;

/** Domains no public certificate authority signs for: a development certificate is all they ever have. */
const UNCERTIFIED = /\.(local|test|localhost|internal)$/;

/**
 * The `Strict-Transport-Security` a response over https carries, or none — see `SSRSecurityConfig.hsts` — and on a host
 * whose deployment says (`SSRDeploymentSecurity.hsts`): `'host'` keeps to that host alone, `'subdomains'` reaches every
 * sub-domain of it, `'off'` asks nothing.
 */
export const hstsFor = (
  req: Pick<SSRRequest, 'protocol' | 'hostname'>,
  security: SSRSecurityConfig | undefined,
  chosen?: 'off' | 'host' | 'subdomains'
): string | undefined => {
  const hsts = security?.hsts;
  const { hostname } = req;
  if (
    hsts === false ||
    chosen === 'off' ||
    req.protocol !== 'https' ||
    isLocalHost(hostname) ||
    isPrivateNetworkHost(hostname) ||
    UNCERTIFIED.test(hostname)
  ) {
    return undefined;
  }

  const { maxAge = HSTS_MAX_AGE, includeSubDomains = true, preload = false } = hsts ?? {};
  const subDomains = chosen === undefined ? includeSubDomains : chosen === 'subdomains';

  return [
    `max-age=${String(maxAge)}`,
    ...(subDomains ? ['includeSubDomains'] : []),
    ...(preload && subDomains ? ['preload'] : [])
  ].join('; ');
};

/**
 * Who may put the page in a frame, as CSP `frame-ancestors`: the space's own list when its deployment names one — only
 * it knows the sites its owner allowed — and the sites its domain adds (`security.frameAncestors`) and its tenant's
 * (`tenant.frameAncestors`), else the server's `security.frameOptions`. One place, because the page's Content-Security-Policy is
 * sent in the same header (`pagePolicies`) and a second header would replace this one.
 */
export const frameAncestorsOf = (
  security: SSRSecurityConfig | undefined,
  deployment?: Pick<SSRSpaceDeployment, 'frameAncestors' | 'security' | 'tenant'>
): string | undefined => {
  const ofSpace = deployment?.frameAncestors ?? [];
  const added = [...(deployment?.security?.frameAncestors ?? []), ...(deployment?.tenant?.frameAncestors ?? [])];
  if (ofSpace.length > 0 || added.length > 0) {
    // A domain's and a tenant's sites are added to the space's. Where the space names none, its own host still frames
    // its pages.
    const sources = [...(ofSpace.length > 0 ? ofSpace : ["'self'"]), ...added];

    return `frame-ancestors ${[...new Set(sources)].join(' ')}`;
  }

  const frameOptions = security?.frameOptions === undefined ? 'DENY' : security.frameOptions;
  if (!frameOptions) {
    return undefined;
  }

  return Array.isArray(frameOptions)
    ? `frame-ancestors ${frameOptions.join(' ')}`
    : `frame-ancestors '${frameOptions === 'DENY' ? 'none' : 'self'}'`;
};

/**
 * The headers every response of a server carries whatever it asked — what a browser is told not to guess, not to leak,
 * who may frame it, what it shares with what it opens and which of its features it may use — by name. One list, for this
 * pipeline and for a server of the deployment's own that is not built on it (an Express API), so the two never drift.
 * `Strict-Transport-Security` is not among them: it depends on the request (`hstsFor`).
 */
export const securityHeadersOf = (security: SSRSecurityConfig | undefined): Record<string, string> => {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-DNS-Prefetch-Control': 'off'
  };
  const frameAncestors = frameAncestorsOf(security);
  if (frameAncestors) {
    headers['Content-Security-Policy'] = frameAncestors;
  }

  // DENY / SAMEORIGIN said the old way too, for a browser that reads no CSP; a list has no such form.
  const frameOptions = security?.frameOptions === undefined ? 'DENY' : security.frameOptions;
  if (typeof frameOptions === 'string') {
    headers['X-Frame-Options'] = frameOptions;
  }

  const opener = security?.crossOriginOpenerPolicy ?? 'same-origin-allow-popups';
  if (opener) {
    headers['Cross-Origin-Opener-Policy'] = opener;
  }

  if (security?.permissionsPolicy) {
    headers['Permissions-Policy'] = security.permissionsPolicy;
  }

  // The deployment's own last: one of them names a default above (Referrer-Policy) to say otherwise.
  return mergeResponseHeaders(headers, security?.headers);
};

/**
 * A host's own headers on its response (`SSRDeploymentSecurity.headers`), each replacing one already set under any
 * case of its name: the response keeps headers by the name they were set with, and two cases would send both.
 */
export const setOwnHeaders = (res: SSRResponseHelpers, headers: ResponseHeaders | undefined): void => {
  for (const [name, value] of Object.entries(headers ?? {})) {
    const lower = name.toLowerCase();
    for (const set of Object.keys(res.headers)) {
      if (set.toLowerCase() === lower) {
        Reflect.deleteProperty(res.headers, set);
      }
    }

    res.setHeader(name, value);
  }
};

export const applySecurityHeaders = (
  req: Pick<SSRRequest, 'protocol' | 'hostname'>,
  res: SSRResponseHelpers,
  config: HeadersConfig,
  port: number
): void => {
  const { security } = config;
  for (const [name, value] of Object.entries(securityHeadersOf(security))) {
    res.setHeader(name, value);
  }

  const hsts = hstsFor(req, security);
  if (hsts) {
    res.setHeader('Strict-Transport-Security', hsts);
  }

  if ((config.httpVersion ?? 2) >= 3) {
    res.setHeader('Alt-Svc', `h3=":${port}"; ma=86400`);
  }
};
