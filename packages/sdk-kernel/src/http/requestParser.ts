import { isIP } from 'node:net';

import { isBlockedHost } from '../outbound/outboundGuard';

import type { SSRRequest, SSRHeaders } from '../types';
import type { IncomingMessage } from 'node:http';

// Only allow valid hostname characters — prevents header injection via Host header.
const HOSTNAME_RE = /^[a-zA-Z0-9.-]{1,253}$/u;

export const parseRequest = (raw: IncomingMessage): SSRRequest => {
  const headers = raw.headers as SSRHeaders;

  const authorityRaw = headers[':authority'] ?? headers['host'] ?? '';
  const rawHostname = authorityRaw.split(':')[0] ?? '';
  const hostname = HOSTNAME_RE.test(rawHostname) ? rawHostname : '';

  const scheme = headers[':scheme'];
  const forwarded = headers['x-forwarded-proto'] as string | undefined;
  const encrypted =
    !scheme && !forwarded && 'encrypted' in raw.socket && (raw.socket as { encrypted?: boolean }).encrypted === true;
  const protocol: 'http' | 'https' = scheme === 'https' || forwarded === 'https' || encrypted ? 'https' : 'http';

  const rawUrl = headers[':path'] ?? raw.url ?? '/';
  const qIndex = rawUrl.indexOf('?');
  const rawPath = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
  // Null bytes in the path are never valid — flag the request so the handler can reject it.
  const path = rawPath.includes('\0') ? '\0' : rawPath;
  const search = qIndex === -1 ? '' : rawUrl.slice(qIndex);

  const query: Record<string, string> = {};
  if (search) {
    const sp = new URLSearchParams(search.slice(1));
    for (const [k, v] of sp.entries()) {
      query[k] = v;
    }
  }

  const method = (headers[':method'] ?? raw.method ?? 'GET').toUpperCase();

  const ip = clientIpOf(unmapIpv4(raw.socket.remoteAddress ?? ''), headers);

  return { method, path, search, url: rawUrl, hostname, protocol, headers, query, ...(ip ? { ip } : {}), ctx: {} };
};

// Same guard as HOSTNAME_RE, keeping the port — an origin built from a forged Host header must stay inert in the
// URLs and HTML attributes it ends up in.
const AUTHORITY_RE = /^[a-zA-Z0-9.-]{1,253}(?::\d{1,5})?$/u;

/**
 * The host the request was addressed to, port included (`localhost:8080`): HTTP/2's `:authority` — an HTTP/2
 * request has no `Host` header at all — else `Host`. What names this origin's cookies (`debugCookieName` and the
 * rest carry the port), so a server reached over HTTP/2 must read it here, never `req.headers.host`.
 */
export const requestAuthority = (req: Pick<SSRRequest, 'headers'>): string =>
  req.headers[':authority'] ?? req.headers['host'] ?? '';

/** The public origin the request was addressed to (proxy-aware via x-forwarded-proto, port included), or an empty
 *  string when the request carries no usable authority. */
export const requestOrigin = (req: SSRRequest): string => {
  const authority = requestAuthority(req);

  return AUTHORITY_RE.test(authority) ? `${req.protocol}://${authority}` : '';
};

const headerValue = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? '';

// Node reports IPv4 peers of a dual-stack socket in the IPv4-mapped form; the plain address is what an operator
// greps for.
const unmapIpv4 = (address: string): string =>
  address.startsWith('::ffff:') && address.includes('.') ? address.slice(7) : address;

/**
 * A peer that is a proxy of the deployment's own: this machine (a proxy beside the server) or its private network (an
 * ingress, a load balancer). Only such a peer's forwarded headers are believed — a server reached straight from the
 * internet has nothing in front of it, and every header a client sends is its own to write.
 */
const isProxyPeer = (address: string): boolean => address !== '' && isIP(address) !== 0 && isBlockedHost(address);

/**
 * The address the request came from: from a proxy of the deployment's own (`isProxyPeer`), the client it says it saw —
 * the edge's own word (`cf-connecting-ip`, `x-real-ip`), else what the nearest proxy appended to `x-forwarded-for`, the
 * last entry that is not one of its proxies; from anybody else, the socket's peer, which no client controls. The head of
 * `x-forwarded-for` is what the client wrote: read as the client, one visitor writing four addresses was four people.
 */
export const clientIpOf = (peer: string, headers: Record<string, string | string[] | undefined>): string =>
  isProxyPeer(peer) ? forwardedIp(headers) || peer : peer;

/** The client a request carries — `clientIpOf` its socket's peer and its headers. */
export const clientIp = (raw: IncomingMessage, req: SSRRequest): string =>
  clientIpOf(unmapIpv4(raw.socket.remoteAddress ?? ''), req.headers);

/**
 * The proxies' account of the client address, without the socket: the edge's own word, else the last entry of
 * `x-forwarded-for` that is not a proxy of the deployment's network. Believe it only from a proxy (`clientIpOf`) — a
 * caller with headers alone has no peer to judge them by, and this is then a diagnostic, never an identity.
 */
export const forwardedIp = (headers: Record<string, string | string[] | undefined>): string => {
  const edge = headerValue(headers['cf-connecting-ip']) || headerValue(headers['x-real-ip']);
  if (edge) {
    return unmapIpv4(edge.trim());
  }

  const chain = headerValue(headers['x-forwarded-for'])
    .split(',')
    .map(entry => unmapIpv4(entry.trim()))
    .filter(entry => entry !== '');

  return chain.findLast(entry => !isProxyPeer(entry)) ?? chain.at(-1) ?? '';
};

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB — login/logout payloads are tiny; cap guards against abuse.

/** A request's body as it arrived, byte for byte — what a binary upload to a function's route needs. */
export const readRawBytes = (raw: IncomingMessage): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    raw.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));

        return;
      }

      chunks.push(chunk);
    });
    raw.on('end', () => resolve(Buffer.concat(chunks)));
    raw.on('error', reject);
  });

export const readRawBody = async (raw: IncomingMessage): Promise<string> => (await readRawBytes(raw)).toString('utf8');
