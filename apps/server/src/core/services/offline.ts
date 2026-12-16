import {
  MAINTENANCE_COPY_PATH,
  MAINTENANCE_RESPONSE_HEADER,
  OFFLINE_WORKER_PATH,
  UNAVAILABLE_COPY_PATH,
  UNAVAILABLE_RESPONSE_HEADER
} from '@plitzi/sdk-shared/navigation';

import { standInFor } from '../../modules/ssr/unavailableCopies';

import type { SSRContext } from '../http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/**
 * The service worker a page this server rendered registers where its space has a maintenance page, or an unavailable
 * page drawn when its server cannot be reached (`serverDown`): it keeps the copy of each (`UNAVAILABLE_COPY_PATH`,
 * `MAINTENANCE_COPY_PATH`) and their stylesheets, refreshes them now and then while the server answers, and draws one
 * for a page asked while the server answers nothing — or a proxy answers 502, 504, or a 503 that is not the server's
 * own maintenance (the space's or the platform's, `X-Plitzi-Maintenance`) or stand-in — with the stylesheets it kept: the unavailable page where the space has one, the maintenance page otherwise. Nothing
 * else is cached nor answered: the space's pages are always the server's.
 */
export const OFFLINE_WORKER = `'use strict';
const CACHE = 'plitzi-offline-v2';
// Each copy, and the header the server says it with: the unavailable page first, drawn for a server gone.
const COPIES = [
  ['${UNAVAILABLE_COPY_PATH}', '${UNAVAILABLE_RESPONSE_HEADER.toLowerCase()}'],
  ['${MAINTENANCE_COPY_PATH}', '${MAINTENANCE_RESPONSE_HEADER.toLowerCase()}']
];
const REFRESH_MS = 60 * 60 * 1000;
let refreshedAt = 0;

const stylesheetsOf = html =>
  [...html.matchAll(/<link\\b[^>]*>/gi)]
    .map(match => match[0])
    .filter(tag => /\\brel=["']?stylesheet/i.test(tag))
    .map(tag => (/\\bhref=["']([^"']+)["']/i.exec(tag) || [])[1])
    .filter(Boolean);

const refreshCopy = async (cache, copy, header) => {
  const response = await fetch(copy, { cache: 'no-store', credentials: 'omit' });
  // A copy the server no longer draws — the page gone, or no longer drawn then — is let go of.
  if (!response.headers.get(header)) {
    await cache.delete(copy);

    return;
  }

  const html = await response.clone().text();
  await cache.put(copy, response);
  await Promise.all(
    stylesheetsOf(html).map(href => {
      const url = new URL(href, self.location.origin);
      const init = url.origin === self.location.origin ? {} : { mode: 'no-cors' };

      return fetch(url.href, init)
        .then(sheet => (sheet.ok || sheet.type === 'opaque' ? cache.put(url.href, sheet) : undefined))
        .catch(() => undefined);
    })
  );
};

const refresh = async () => {
  refreshedAt = Date.now();
  const cache = await caches.open(CACHE);
  await Promise.all(COPIES.map(([copy, header]) => refreshCopy(cache, copy, header).catch(() => undefined)));
};

const down = response =>
  response.status === 502 ||
  response.status === 504 ||
  (response.status === 503 && !COPIES.some(([, header]) => response.headers.get(header)));

// A copy is kept as answered — a 200 while the space is open, for a CDN to keep too — and drawn with a 503.
const copyOr = async response => {
  let kept;
  for (const [copy] of COPIES) {
    kept = kept || (await caches.match(copy));
  }

  if (!kept) {
    return response || Response.error();
  }

  const headers = new Headers(kept.headers);
  headers.set('Cache-Control', 'no-store');

  return new Response(kept.body, { status: 503, statusText: 'Service Unavailable', headers });
};

self.addEventListener('install', event => {
  event.waitUntil(refresh().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // What an earlier worker kept goes with it: the copies are kept again under this one's name.
  event.waitUntil(
    caches
      .keys()
      .then(names => Promise.all(names.filter(name => name !== CACHE).map(name => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(
        response => {
          if (down(response)) {
            return copyOr(response);
          }

          if (Date.now() - refreshedAt > REFRESH_MS) {
            event.waitUntil(refresh().catch(() => undefined));
          }

          return response;
        },
        () => copyOr(undefined)
      )
    );

    return;
  }

  // A kept copy's stylesheet, where the server cannot give it: none answered, or a proxy's error in its place — the
  // copy drawn without it would lose its look, the body's margin first.
  if (request.destination === 'style') {
    const kept = async response => (await caches.match(request.url)) || response || Response.error();
    event.respondWith(fetch(request).then(response => (down(response) ? kept(response) : response), () => kept(undefined)));
  }
});
`;

/** `/_plitzi/offline-sw.js`: the worker, allowed the whole site as its scope, never kept stale by a cache. */
export const offlineWorkerStage: Stage<SSRContext> = ctx => {
  const { req, res } = ctx;
  if (req.method !== 'GET' || req.path !== OFFLINE_WORKER_PATH) {
    return false;
  }

  ctx.operation = 'offlineWorker';
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-cache');
  res.setStatus(200);
  res.send(OFFLINE_WORKER);

  return true;
};

/**
 * `/_plitzi/maintenance`: the space's maintenance page as a visitor under maintenance is drawn it — its own, or the
 * server's where it has none — whatever the space's state: what the worker keeps, and what a CDN or an ingress keeps as
 * its error page. Drawn by the page renderer, held as a maintenance is (`req.ctx.spaceMaintenance`): its own, live, with
 * a 503 while one lasts; an untold one otherwise, answered 200 and cacheable (`maintenanceCopy`) — a CDN keeps no 503 —
 * for it to be served with a 503 when the server cannot be reached.
 */
export const maintenanceCopyStage: Stage<SSRContext> = ({ req }) => {
  if (req.method !== 'GET' || req.path !== MAINTENANCE_COPY_PATH) {
    return false;
  }

  const lasting = req.ctx.spaceDeployment?.maintenance;
  if (lasting) {
    req.ctx.spaceMaintenance = {
      since: lasting.since,
      ...(lasting.until ? { until: lasting.until } : {}),
      ...(lasting.message ? { message: lasting.message } : {})
    };

    return false;
  }

  // Open: the copy a CDN or an ingress keeps for when the server is gone (`maintenanceCopy`), 200 and cacheable.
  req.ctx.spaceMaintenance = { since: new Date().toISOString() };
  req.ctx.maintenanceCopy = true;

  return false;
};

/**
 * `/_plitzi/unavailable`: the space's unavailable page as it is drawn when the space cannot be served — answered 200 and
 * cacheable while it is open, what the offline worker, a CDN or an ingress keeps, and the server itself
 * (`UnavailableCopies`), each to send it with a 503 when the server, or its stores, are gone. A 404 where the space has
 * no such page drawn then. Under maintenance, the maintenance page answers, as at every address.
 */
export const unavailableCopyStage: Stage<SSRContext> = ({ req }) => {
  if (req.method !== 'GET' || req.path !== UNAVAILABLE_COPY_PATH) {
    return false;
  }

  // Asked by what keeps it for when the server cannot be reached: the browser's worker, a proxy, a CDN.
  req.ctx.unavailableCopy = 'serverDown';

  return false;
};

/**
 * A page asked of a host whose space cannot be resolved — the stores that say which space it is are gone — answered
 * the host's kept copy of its unavailable page with a 503 (`standInFor`), rather than the server's words. Before the
 * middlewares, which answer that failure as they did where no copy is kept; a host it did resolve is handed to them
 * resolved, not asked again.
 */
export const unavailableStandInStage: Stage<SSRContext> = async ({ req, res, config, caches }) => {
  const resolve = config.adapters.space.resolve;
  const accepts = req.headers.accept;
  if (
    req.method !== 'GET' ||
    req.ctx.spaceDeployment ||
    typeof accepts !== 'string' ||
    !accepts.includes('text/html')
  ) {
    return false;
  }

  const deployment = await resolve(req).catch(() => undefined);
  if (deployment && !deployment.error && deployment.spaceId != null) {
    req.ctx.spaceDeployment = deployment;

    return false;
  }

  const unresolved = deployment === undefined || (deployment.error?.code ?? 0) >= 500;

  return unresolved ? standInFor(req, res, caches.unavailable, config.security) : false;
};
