/**
 * A space's maintenance page when its server cannot be reached — as a video site keeps a page of its own for when it is
 * down. The page server answers a copy of the page at `MAINTENANCE_COPY_PATH` (a 503, whatever the space's state) and
 * a service worker at `OFFLINE_WORKER_PATH`, which a page it rendered registers where the space has a maintenance page:
 * it keeps the copy and its stylesheets, and draws it for a page asked while the server answers nothing, or a proxy's
 * error in its place. A 503 the server sends of a maintenance itself says so (`MAINTENANCE_HEADER`) and is left as it
 * is. A CDN or an ingress in front of the server can keep the same copy as its error page, for a first visit too.
 */
export const OFFLINE_WORKER_PATH = '/_plitzi/offline-sw.js';

export const MAINTENANCE_COPY_PATH = '/_plitzi/maintenance';

/** Said on a page the server drew of a space's maintenance: no failure to stand in for. */
export const MAINTENANCE_RESPONSE_HEADER = 'X-Plitzi-Maintenance';

/**
 * The space's unavailable page as its server keeps it for when it cannot serve the space (`serverDown`,
 * `platformDown`): answered 200 and cacheable — what the worker, a CDN or an ingress keeps — and drawn with a 503 when
 * it stands in. Answered only where the space has such a page for one of those; a 404 otherwise.
 */
export const UNAVAILABLE_COPY_PATH = '/_plitzi/unavailable';

/** Said on a page the server drew in a space's unavailable page's place: the failure is already stood in for. */
export const UNAVAILABLE_RESPONSE_HEADER = 'X-Plitzi-Unavailable';
