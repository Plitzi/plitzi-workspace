import { lookup as dnsLookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

import { loadUndici } from './undici';

import type { LookupAddress, LookupAllOptions, LookupOneOptions } from 'node:dns';
import type { Dispatcher } from 'undici';

/**
 * Where a customer-authored request may go.
 *
 * Two things reach the outside world on somebody else's say-so: the `http.request` task, whose URL is typed into
 * a flow, and the connector engine, whose `baseUrl` is typed into a manifest. Both run inside the cluster, from a
 * trusted network position, which is what turns "fetch this URL for me" into a way to read the instance's cloud
 * credentials at `169.254.169.254` or talk to Redis on `localhost`. One rule, in one place, for both of them.
 */

/**
 * Every range that is never a public peer, as ranges rather than string patterns.
 *
 * A `BlockList` also judges an IPv4-mapped IPv6 address (`::ffff:7f00:1`) against the IPv4 rules, which is the form a
 * URL parser turns `[::ffff:127.0.0.1]` into and a dual-stack socket happily connects to loopback. The prefix
 * patterns this replaced matched neither that nor `::`, and matched DNS names that merely began with `fc` or `fe8`.
 */
const privateRanges = new BlockList();

const IPV4_RANGES: [string, number][] = [
  ['0.0.0.0', 8], // "this network" — connects to the local host
  ['10.0.0.0', 8],
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // link-local, the cloud metadata service
  ['172.16.0.0', 12],
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.168.0.0', 16],
  ['198.18.0.0', 15], // benchmarking
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4] // reserved, and the broadcast address
];

const IPV6_RANGES: [string, number][] = [
  ['::', 96], // unspecified, loopback and the deprecated IPv4-compatible form
  ['64:ff9b:1::', 48], // local-use NAT64, whose layout is the operator's own
  ['fc00::', 7], // unique-local
  ['fe80::', 10], // link-local
  ['ff00::', 8] // multicast
];

/** An IPv4 address as the two 16-bit groups it occupies inside an IPv6 one. */
const ipv4Groups = (address: string): [string, string] => {
  const [a = 0, b = 0, c = 0, d = 0] = address.split('.').map(Number);

  return [((a << 8) | b).toString(16), ((c << 8) | d).toString(16)];
};

/**
 * The same private IPv4 ranges where IPv6 carries an IPv4 address inside it.
 *
 * NAT64 (`64:ff9b::/96`) is how an IPv6-only cluster reaches EVERY IPv4 host — DNS64 answers a public API with an address
 * in it — so the prefix cannot be refused whole; what it carries is judged instead. 6to4 (`2002::/16`) carries its
 * address in bits 16–47.
 */
const EMBEDDED_IPV4_RANGES: [string, number][] = IPV4_RANGES.flatMap(([network, prefix]) => {
  const [high, low] = ipv4Groups(network);

  return [
    [`64:ff9b::${high}:${low}`, 96 + prefix],
    [`2002:${high}:${low}::`, 16 + prefix]
  ] satisfies [string, number][];
});

IPV4_RANGES.forEach(([network, prefix]) => privateRanges.addSubnet(network, prefix, 'ipv4'));
[...IPV6_RANGES, ...EMBEDDED_IPV4_RANGES].forEach(([network, prefix]) =>
  privateRanges.addSubnet(network, prefix, 'ipv6')
);

const isBlockedName = (host: string): boolean =>
  host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal');

/**
 * Whether a hostname — or an address a name resolved to — may never be the other end of an authored request.
 *
 * A NAME is only refused for what it says it is (`localhost`, `*.internal`); anything else about a name is decided by
 * what it resolves to, in `assertOutboundAllowed`.
 */
export const isBlockedHost = (hostname: string): boolean => {
  // Brackets are how a URL carries an IPv6 host; a zone id (`fe80::1%eth0`) is what a resolver may answer with.
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/%.*$/, '');
  const family = isIP(host);
  if (family === 0) {
    return isBlockedName(host);
  }

  return privateRanges.check(host, family === 6 ? 'ipv6' : 'ipv4');
};

export type HostLookup = (hostname: string) => Promise<{ address: string }[]>;

const resolveAll: HostLookup = hostname => dnsLookup(hostname, { all: true, verbatim: true });

/**
 * What the deployment says of the requests its spaces write.
 *
 * `privateOrigins` are the origins on its own network an authored request may reach all the same — its storage, its
 * CDN, its API, put there by whoever runs it and named in its configuration, never by a document. Every other private
 * address stays closed: a self-hosted server whose files live on a local S3 serves them to its pages without opening
 * the network they sit in. `lookup` is how a name is resolved, a test's to replace.
 */
export type OutboundOptions = { lookup?: HostLookup; privateOrigins?: readonly string[] };

/**
 * The deployment's own origins as `new URL(…).origin` writes them, refusing what is not one — said when the server is
 * built, rather than as every request that should have reached it failing.
 */
export const privateOriginsOf = (origins: readonly string[] | undefined): string[] =>
  (origins ?? []).map(origin => {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(`outbound.privateOrigins: "${origin}" is not an origin — write it as http://host:port`);
    }

    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.origin !== origin.replace(/\/$/, '')) {
      throw new Error(`outbound.privateOrigins: "${origin}" is not an origin — write it as http://host:port, no path`);
    }

    return url.origin;
  });

/**
 * Checks the URL an authored document asked for, including what its hostname RESOLVES to — unless it is one of the
 * origins the deployment names as its own (`privateOrigins`).
 *
 * The literal check alone was never enough and said so: `http://metadata.example.com/` is a public-looking name
 * whose A record can be `169.254.169.254`, and nothing about the string gives that away. So the name is resolved
 * and every address it answers is judged — a name that resolves to a private address is refused whatever it is
 * spelled like.
 *
 * A name that does not resolve is ALLOWED through: there is nothing to judge, and the request is about to fail on
 * its own with a better error than this could give.
 *
 * Judging the answer is half of it: the transport would resolve the name again when it opens the socket, and an
 * attacker's own DNS can answer a public address here and a private one a moment later (DNS rebinding). So what was
 * judged is kept (`vetted`), and `fetchOutbound` connects to it and to nothing else.
 */
export const assertOutboundAllowed = async (
  url: URL,
  { lookup = resolveAll, privateOrigins = [] }: OutboundOptions = {}
): Promise<void> => {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`Request protocol "${url.protocol}" is not allowed`);
  }

  if (privateOrigins.includes(url.origin)) {
    return;
  }

  if (isBlockedHost(url.hostname)) {
    throw new Error('Request host is not allowed');
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  let addresses: { address: string }[];
  try {
    addresses = await lookup(hostname);
  } catch {
    return;
  }

  if (addresses.some(({ address }) => isBlockedHost(address))) {
    throw new Error('Request host is not allowed');
  }

  vet(hostname, addresses);
};

/**
 * The addresses each name was judged to, for the moment between the judging and the socket. Seconds, not the
 * record's TTL: the connection is opened right after, and a pooled one is never looked up again.
 */
const VETTED_FOR_MS = 30_000;

const vetted = new Map<string, { addresses: LookupAddress[]; until: number }>();

const vet = (hostname: string, addresses: { address: string }[]) => {
  const now = Date.now();
  vetted.forEach((entry, name) => {
    if (entry.until <= now) {
      vetted.delete(name);
    }
  });

  vetted.set(hostname.toLowerCase(), {
    addresses: addresses.map(({ address }) => ({ address, family: isIP(address) === 6 ? 6 : 4 })),
    until: now + VETTED_FOR_MS
  });
};

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** What a name was judged to, of the family asked for. */
const judgedAddresses = (hostname: string, { family: asked }: LookupOneOptions | LookupAllOptions): LookupAddress[] => {
  const entry = vetted.get(hostname.toLowerCase());
  const family = asked === 'IPv4' ? 4 : asked === 'IPv6' ? 6 : asked;

  return (entry && entry.until > Date.now() ? entry.addresses : []).filter(
    address => !family || address.family === family
  );
};

/**
 * How a guarded request's socket finds its peer: among the addresses the name was judged to, never by asking DNS
 * again. A name nobody judged — one that did not resolve when it was — is not found, rather than resolved now.
 *
 * Answered after the call, as `dns.lookup` does: within it, a peer there is no route to (a name with IPv6 addresses
 * alone, on a network without IPv6) fails the socket before the transport listens to it, and an error nobody listens to
 * ends the process — every space's runs with it, for one request of one of them.
 */
export const connectLookup = (
  hostname: string,
  options: LookupOneOptions | LookupAllOptions,
  callback: LookupCallback
): void => {
  const addresses = judgedAddresses(hostname, options);
  if (addresses.length === 0) {
    const error: NodeJS.ErrnoException = new Error(
      `getaddrinfo ENOTFOUND ${hostname} (not judged by the outbound guard)`
    );
    error.code = 'ENOTFOUND';
    process.nextTick(callback, error, []);

    return;
  }

  if (options.all) {
    process.nextTick(callback, null, addresses);

    return;
  }

  const [first] = addresses;
  process.nextTick(callback, null, first.address, first.family);
};

let pinned: Promise<Dispatcher> | undefined;

/**
 * The transport of every guarded request: Node's own `fetch`, whose sockets look their peer up in `connectLookup`.
 *
 * `undici` is imported when the first guarded request is sent, never with the module — loading the package installs
 * a global dispatcher of its own, and every other `fetch` of the process must stay Node's. Its `Agent` speaks undici 8's
 * handler interface and Node's `fetch` undici 7's, hence the wrapper; HTTP/1.1 only, as Node's `fetch` reaches a host
 * (an answer over h2 reached it without its `content-encoding`, and nothing decoded it).
 */
const pinnedDispatcher = (): Promise<Dispatcher> =>
  (pinned ??= loadUndici().then(
    ({ Agent, Dispatcher1Wrapper }) =>
      new Dispatcher1Wrapper(new Agent({ allowH2: false, connect: { lookup: connectLookup } }))
  ));

const MAX_REDIRECTS = 5;

const REDIRECT_STATUSES = [301, 302, 303, 307, 308];

/** What the Fetch standard strips when a redirect leaves the origin that was given them. */
const CROSS_ORIGIN_HEADERS = ['authorization', 'cookie', 'proxy-authorization'];

const BODY_HEADERS = ['content-type', 'content-length', 'content-encoding', 'content-language', 'content-location'];

/**
 * The request a redirect continues as — the rules `fetch` itself follows, applied by hand because it no longer does.
 *
 * A 303, and a 301/302 answering a POST, become a bodiless GET; 307 and 308 repeat the request exactly. Leaving the
 * origin drops the headers the Fetch standard drops, and only those: a key the author put in a header of its own
 * travels on as it did before, and the author already decides where it is sent.
 */
const redirectedInit = (init: RequestInit, status: number, crossOrigin: boolean): RequestInit => {
  const method = (init.method ?? 'GET').toUpperCase();
  const becomesGet = (status === 303 && method !== 'HEAD') || ((status === 301 || status === 302) && method === 'POST');
  const headers = new Headers(init.headers);

  if (crossOrigin) {
    CROSS_ORIGIN_HEADERS.forEach(name => headers.delete(name));
  }

  if (!becomesGet) {
    return { ...init, headers };
  }

  BODY_HEADERS.forEach(name => headers.delete(name));

  return { ...init, method: 'GET', body: undefined, headers };
};

/**
 * Sends an authored request, judging EVERY hop it takes by `assertOutboundAllowed`.
 *
 * Checking the URL and handing it to `fetch` judged only the first hop: `fetch` follows redirects on its own, so a
 * public server answering `302 Location: http://169.254.169.254/` took the request wherever it liked. Redirects are
 * therefore taken manually and each destination is checked before anything is sent to it.
 *
 * `base` is the caller's own transport — the action runner's is budgeted and capped — so every hop is also counted
 * against whatever that transport enforces. It hands `init` on to Node's `fetch` as it got it: the `dispatcher` in it
 * is what connects each hop to the addresses that were judged.
 */
export const fetchOutbound = async (
  base: typeof fetch,
  url: URL,
  init: RequestInit = {},
  options: OutboundOptions = {}
): Promise<Response> => {
  let target = url;
  let request = init;

  for (let hop = 0; ; hop += 1) {
    await assertOutboundAllowed(target, options);

    // The deployment's own origins are reached as it reaches them (a runtime's route inside, a local S3): only what
    // was judged by its addresses is held to them.
    const pin = options.privateOrigins?.includes(target.origin) ? {} : { dispatcher: await pinnedDispatcher() };
    const response = await base(target.toString(), { ...request, ...pin, redirect: 'manual' });
    const location = response.headers.get('location');
    if (!REDIRECT_STATUSES.includes(response.status) || !location) {
      return response;
    }

    await response.body?.cancel();

    if (hop >= MAX_REDIRECTS) {
      throw new Error(`Request followed more than ${MAX_REDIRECTS} redirects`);
    }

    const next = new URL(location, target);
    request = redirectedInit(request, response.status, next.origin !== target.origin);
    target = next;
  }
};

/**
 * Holds an answer to what its reader is allowed to carry — an action's run, a page server's read of another site.
 *
 * Two checks rather than one, because a body arrives in two ways. `Content-Length` is refused before a byte is
 * read, which is the cheap half; a chunked answer that declares nothing is counted AS it streams and errored the
 * moment it goes over — so the ceiling holds for a backend that lies about its size or never states one.
 *
 * The cap is on one response and not on the run or the page: it exists so that a single answer cannot be unbounded, which is
 * a different failure from a flow that makes many small calls (that is `maxRequests`).
 */
export const cappedResponse = (
  response: Response,
  maxBytes: number,
  refuse: (message: string) => Error,
  /**
   * A second budget the same bytes are counted against — a run's, across all of its answers. Told each chunk as it
   * arrives; a message back refuses the answer with it.
   */
  alsoCount?: (bytes: number) => string | undefined
): Response => {
  const declared = Number(response.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw refuse(`Response is larger than the ${String(maxBytes)} byte budget`);
  }

  if (!response.body) {
    return response;
  }

  let seen = 0;
  const counted = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform: (chunk, controller) => {
        seen += chunk.byteLength;
        if (seen > maxBytes) {
          controller.error(refuse(`Response exceeded the ${String(maxBytes)} byte budget`));

          return;
        }

        const spent = alsoCount?.(chunk.byteLength);
        if (spent) {
          controller.error(refuse(spent));

          return;
        }

        controller.enqueue(chunk);
      }
    })
  );

  return new Response(counted, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
};
