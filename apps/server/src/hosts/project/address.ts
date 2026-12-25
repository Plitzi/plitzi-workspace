import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { hostname, networkInterfaces } from 'node:os';
import path from 'node:path';

import { localNetworkName, networkAddresses } from '@plitzi/sdk-shared/project';

import type { PlatformConfig } from '../../core/platform';

/** The addresses only this machine opens. */
export const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);
const ANY_ADDRESS = new Set(['0.0.0.0', '::']);

/**
 * Where OAuth providers send a visitor back (`ctx.oauth`) when the project does not say: `PUBLIC_URL`, the address
 * people reach it at, when it is HTTPS. Else, while developing — a server opened on `localhost`, its loopback and the
 * network — this machine's loopback, the one address every provider takes: never its address on the network, which the
 * router may change and providers refuse (a private IP, a `.local` name), nor `localhost`, refused too (RFC 8252). In
 * production none is fixed: behind its proxy, the address each visitor's request came on — the site's own domain.
 */
export const oauthCallbackOrigin = (
  publicUrl: string | undefined,
  localUrl: string,
  developing: boolean
): string | undefined => {
  const reached = publicUrl === undefined ? undefined : new URL(publicUrl);
  if (reached?.protocol === 'https:') {
    return reached.origin;
  }

  return developing ? new URL(localUrl).origin : undefined;
};

/** An address as a URL writes it: an IPv6 one in brackets. */
export const urlHost = (address: string): string => (address.includes(':') ? `[${address}]` : address);

/** Where this machine reaches a server listening on `host`: its loopback, unless it listens on one address only. */
export const localAddress = (host: string): string =>
  host === '::1' ? host : LOOPBACK.has(host) || ANY_ADDRESS.has(host) ? '127.0.0.1' : host;

/** Where another device reaches a server listening on `host`: this machine's own network addresses, when it is open. */
export const addressesFor = (host: string): string[] => {
  if (LOOPBACK.has(host)) {
    return [];
  }

  return ANY_ADDRESS.has(host) ? networkAddresses(networkInterfaces()) : [host];
};

type ProjectTls = NonNullable<PlatformConfig['tls']>;

/**
 * HTTPS with no code of the project's: `TLS_CERT` and `TLS_KEY` in `.env`, the PEM certificate and its key — what
 * `plitzi cert` makes, for a tablet on the Wi-Fi, whose browser gives a page served over http no microphone, camera,
 * clipboard or service worker. Relative to the project's root.
 */
export const tlsFromEnv = (root: string): ProjectTls | undefined => {
  const { TLS_CERT: cert, TLS_KEY: key } = process.env;
  if (!cert && !key) {
    return undefined;
  }

  if (!cert || !key) {
    throw new Error('Set both TLS_CERT and TLS_KEY in .env — the certificate and its key — or neither.');
  }

  const read = (name: string, file: string): Buffer => {
    try {
      return readFileSync(path.resolve(root, file));
    } catch {
      throw new Error(`${name} in .env is "${file}", which cannot be read — \`plitzi cert\` makes the pair.`);
    }
  };

  return { cert: read('TLS_CERT', cert), key: read('TLS_KEY', key) };
};

/**
 * What another device opens this server by, its certificate considered: every network address, and this machine's
 * mDNS name when the certificate names it. The addresses the certificate does not name are said apart — a device that
 * opens one is refused the page, which happens when the router hands this machine a new address.
 */
export const reachedBy = (addresses: string[], tls: ProjectTls | undefined): { names: string[]; unnamed: string[] } => {
  // Listening on loopback alone, nothing else on the network reaches it — whatever names its certificate carries.
  if (!tls || addresses.length === 0) {
    return { names: addresses, unnamed: [] };
  }

  const certificate = new X509Certificate(tls.cert);
  const name = localNetworkName(hostname());

  return {
    names: [...addresses, ...(certificate.checkHost(name) ? [name] : [])],
    unnamed: addresses.filter(
      address => (isIP(address) ? certificate.checkIP(address) : certificate.checkHost(address)) === undefined
    )
  };
};
