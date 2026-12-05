import { MAINTENANCE_COPY_PATH, MAINTENANCE_RESPONSE_HEADER, OFFLINE_WORKER_PATH } from '@plitzi/sdk-shared/navigation';

import type { SSRContext } from '../http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/**
 * The service worker a page this server rendered registers where its space has a maintenance page: it keeps the copy
 * of that page (`MAINTENANCE_COPY_PATH`) and its stylesheets, refreshes them now and then while the server answers,
 * and draws the copy for a page asked while the server answers nothing — or a proxy answers 502, 504, or a 503 that is
 * not the server's own maintenance. Nothing else is cached nor answered: the space's pages are always the server's.
 */
export const OFFLINE_WORKER = `'use strict';
const CACHE = 'plitzi-offline-v1';
const COPY = '${MAINTENANCE_COPY_PATH}';
const HEADER = '${MAINTENANCE_RESPONSE_HEADER.toLowerCase()}';
const REFRESH_MS = 60 * 60 * 1000;
let refreshedAt = 0;

const stylesheetsOf = html =>
  [...html.matchAll(/<link\\b[^>]*>/gi)]
    .map(match => match[0])
    .filter(tag => /\\brel=["']?stylesheet/i.test(tag))
    .map(tag => (/\\bhref=["']([^"']+)["']/i.exec(tag) || [])[1])
    .filter(Boolean);

const refresh = async () => {
  refreshedAt = Date.now();
  const response = await fetch(COPY, { cache: 'no-store', credentials: 'omit' });
  if (!response.headers.get(HEADER)) {
    return;
  }

  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  await cache.put(COPY, response);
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

const down = response =>
  response.status === 502 || response.status === 504 || (response.status === 503 && !response.headers.get(HEADER));

const copyOr = async response => (await caches.match(COPY)) || response || Response.error();

self.addEventListener('install', event => {
  event.waitUntil(refresh().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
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

  if (request.destination === 'style') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request.url)) || Response.error()));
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
 * its error page. Drawn by the page renderer, held as a maintenance is (`req.ctx.spaceMaintenance`): its own when one
 * lasts, an untold one otherwise.
 */
export const maintenanceCopyStage: Stage<SSRContext> = ({ req }) => {
  if (req.method !== 'GET' || req.path !== MAINTENANCE_COPY_PATH) {
    return false;
  }

  const lasting = req.ctx.spaceDeployment?.maintenance;
  req.ctx.spaceMaintenance = lasting
    ? {
        since: lasting.since,
        ...(lasting.until ? { until: lasting.until } : {}),
        ...(lasting.message ? { message: lasting.message } : {})
      }
    : { since: new Date().toISOString() };

  return false;
};
