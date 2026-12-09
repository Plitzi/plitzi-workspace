import { createHash } from 'node:crypto';

import { serverLog } from '@plitzi/sdk-kernel/log';

import { sdkAssetVersion } from '../../core/sdkAssets';
import { DEFAULT_TTL_MS, fromSharedPage, keepPage, toSharedPage } from '../../helpers/cache';

import type { CachedPage, ServerCaches } from '../../helpers/cache';
import type { SharedPageFacts, SharedPageStore, SSRPageServerConfig } from '../../types';
import type { ResolvedCompression } from '@plitzi/sdk-kernel/http';
import type { SSRMeterDecision } from '@plitzi/sdk-kernel/types';

/** Where one request's page is kept: this process's copy, and — for a page rendered for nobody in particular — the
 *  copy every replica shares. */
export type PageSlot = {
  caches: ServerCaches;
  key: string;
  /** Only a page rendered for nobody in particular is shared: a signed-in visitor's stays in the process that drew it. */
  shared?: { store: SharedPageStore; key: string; facts: SharedPageFacts };
  ttlMs: number;
  staleMs: number;
  compression: ResolvedCompression;
};

export type KeptPage = { page: CachedPage; stale: boolean };

const LABEL = 'SSR cache';

/**
 * The key a page is shared under: a digest, so the visitor's token a key holds is never written to a store — with the
 * SDK the page loads (`assetVersion`): a replica of the build before, still finishing a rollout, keeps its pages where
 * the new build never reads them, rather than one drawn for the old SDK being served with the new for a whole TTL.
 */
const sharedKeyOf = (key: string, assetVersion: string): string =>
  createHash('sha256').update(`${assetVersion}\0${key}`).digest('base64url');

export const pageSlot = (
  config: SSRPageServerConfig,
  caches: ServerCaches,
  key: string,
  facts: SharedPageFacts,
  anonymous: boolean,
  compression: ResolvedCompression
): PageSlot => {
  const store = config.cache?.store;

  return {
    caches,
    key,
    ...(store && anonymous
      ? { shared: { store, key: sharedKeyOf(key, config.assetVersion ?? sdkAssetVersion()), facts } }
      : {}),
    ttlMs: config.cache?.ttlMs ?? DEFAULT_TTL_MS.html,
    staleMs: config.cache?.staleMs ?? DEFAULT_TTL_MS.stale,
    compression
  };
};

/**
 * The page as kept: this process's copy, else the shared one — taken into this process, so the next request does not
 * ask the store again. A store that cannot answer is a miss, said in the log: the page is rendered, not refused.
 */
export const readPage = async ({ caches, key, shared, ttlMs, staleMs }: PageSlot): Promise<KeptPage | undefined> => {
  const local = caches.html?.read(key);
  if (local) {
    return { page: local.value, stale: local.stale };
  }

  if (!shared) {
    return undefined;
  }

  const found = await shared.store.get(shared.key).catch((error: unknown) => {
    serverLog.warn(LABEL, 'The shared page store did not answer; the page is rendered here instead', error);

    return undefined;
  });
  const age = found ? Date.now() - found.renderedAt : Infinity;
  const window = found ? keptWindow(ttlMs, staleMs, found.ttlMs) : { ttl: 0, stale: 0 };
  if (!found || age > window.ttl + window.stale) {
    return undefined;
  }

  const page = fromSharedPage(found);
  caches.html?.set(key, page, found.renderedAt, found.ttlMs);

  return { page, stale: age > window.ttl };
};

/**
 * How long a page is fresh and then served stale: the slot's, or the page's own shorter TTL (a draft's page with its
 * providers' data), whose stale window is no longer than it — as the process's cache keeps it (`TtlCache`).
 */
const keptWindow = (ttlMs: number, staleMs: number, own: number | undefined): { ttl: number; stale: number } =>
  own === undefined || own >= ttlMs ? { ttl: ttlMs, stale: staleMs } : { ttl: own, stale: Math.min(staleMs, own) };

/** Keeps a page just rendered, here and in the shared store, and hands back what was kept. */
const storePage = (
  { caches, key, shared, ttlMs, staleMs, compression }: PageSlot,
  { html, nonce, ttlMs: own, links, drawnWith, postponed }: RenderedPage
): CachedPage => {
  // A shell is joined to what each visit draws, so it is kept as its text: compressed, every hit unpacked it first.
  const page = {
    ...(postponed ? { html, compressed: {}, nonce } : keepPage(html, compression, nonce)),
    ...(links?.length ? { links } : {}),
    ...(drawnWith ? { drawnWith } : {}),
    ...(postponed ? { postponed } : {})
  };
  const renderedAt = Date.now();
  caches.html?.set(key, page, renderedAt, own);
  const window = keptWindow(ttlMs, staleMs, own);

  // A shell goes with its tail and state (`SharedPage.postponed`): any replica resumes it.
  if (shared) {
    shared.store
      .set(
        shared.key,
        { ...toSharedPage(page, renderedAt), ...(own === undefined || own >= ttlMs ? {} : { ttlMs: own }) },
        shared.facts,
        window.ttl + window.stale
      )
      .catch((error: unknown) => {
        serverLog.warn(LABEL, 'A page could not be put in the shared page store; the other replicas render it', error);
      });
  }

  return page;
};

/**
 * A page just rendered: its document, the nonce its scripts were rendered with (`newScriptNonce`), and — for one kept
 * less than the cache's TTL (`RenderPrep.keepForMs`) — how long.
 */
export type RenderedPage = {
  html: string;
  nonce: string;
  ttlMs?: number;
  links?: string[];
  drawnWith?: string;
  /** Kept as a shell without its server elements: `html` is what comes before them (`CachedPage.postponed`). */
  postponed?: { tail: string; state: string };
};

/**
 * What the deployment draws into a page beside the space — its badge, its quota's notices, its analytics key (the meter's
 * decision) — as one short digest, `''` for nothing. Kept with the page, and asked again of every page served from the
 * cache: a plan that removes the badge, a quota spent or reset, a key rotated, all change it with no write to the space,
 * and a page kept under the old one was served until its TTL ran out.
 */
export const drawnWithOf = (decision: SSRMeterDecision | undefined): string => {
  if (!decision) {
    return '';
  }

  const { degrade, badge, quotaNear, analytics } = decision;
  const drawn = [degrade === true, quotaNear === true && degrade !== true, badge ?? null, analytics ?? null];
  if (drawn.every(value => value === false || value === null)) {
    return '';
  }

  return createHash('sha256').update(JSON.stringify(drawn)).digest('base64url').slice(0, 22);
};

/** A render this request took on: what the requests for the same page wait on instead of rendering it too. */
export type RenderClaim = {
  /** Keeps the page this render made, or — with nothing to keep — lets the waiting requests render their own. */
  keep: (rendered: RenderedPage | undefined) => CachedPage | undefined;
  /** Done, kept or not: a render that failed or was refused must not hold the requests waiting on it. */
  release: () => void;
};

/**
 * Takes on rendering the page, for every request that wants it meanwhile. Taken in the same turn as the look that
 * found nobody rendering it — with an `await` between the two, every request of a burst found nobody and rendered.
 */
export const claimRender = (slot: PageSlot): RenderClaim => {
  const { rendering } = slot.caches;
  let settle: (page: CachedPage | undefined) => void = () => undefined;
  const promise = new Promise<CachedPage | undefined>(resolve => {
    settle = resolve;
  });
  rendering.set(slot.key, promise);

  return {
    keep: rendered => {
      const page = rendered === undefined ? undefined : storePage(slot, rendered);
      settle(page);

      return page;
    },
    release: () => {
      settle(undefined);
      if (rendering.get(slot.key) === promise) {
        rendering.delete(slot.key);
      }
    }
  };
};

/** The render another request started for this page, which this one may wait on rather than render it too. */
export const renderingNow = (slot: PageSlot): Promise<CachedPage | undefined> | undefined =>
  slot.caches.rendering.get(slot.key);

/**
 * What a kept shell's visits drew of the page: the last draw, reused for `cache.dataTtlMs` and shared while drawn, and
 * the last that came out — served when a draw fails (a store its providers read gone), rather than no page.
 */
const drawnLately = new WeakMap<CachedPage, { at: number; fresh: Promise<string | undefined>; lastDrawn?: string }>();

/**
 * The page a kept shell is for this visit — its providers' branches put in place, their answers, its tail
 * (`resumeKept`) — drawn by `draw`, or what a visit drew less than `reuseMs` ago: a burst of visits asks the providers
 * once every few seconds, not on every request, and the visits that arrive while it is drawn wait for that one draw. A
 * draw that could not resume the shell is not reused; one that failed serves the last page drawn, when there is one.
 */
export const freshFor = (
  page: CachedPage,
  reuseMs: number,
  draw: () => Promise<string | undefined>
): Promise<string | undefined> => {
  const lately = drawnLately.get(page);
  if (lately && Date.now() - lately.at < reuseMs) {
    return lately.fresh;
  }

  const lastDrawn = lately?.lastDrawn;
  const entry: { at: number; fresh: Promise<string | undefined>; lastDrawn?: string } = {
    at: Date.now(),
    fresh: Promise.resolve(undefined),
    ...(lastDrawn === undefined ? {} : { lastDrawn })
  };
  entry.fresh = draw().then(
    drawn => {
      if (drawn === undefined) {
        drawnLately.delete(page);
      } else {
        entry.lastDrawn = drawn;
      }

      return drawn;
    },
    (error: unknown) => {
      drawnLately.delete(page);
      if (lastDrawn === undefined) {
        throw error;
      }

      serverLog.warn(
        LABEL,
        'A kept page could not be drawn for this visit: the last one drawn is served instead',
        error
      );
      // Kept to be served again until a draw comes out — never reused as a fresh one.
      drawnLately.set(page, { at: 0, fresh: Promise.resolve(lastDrawn), lastDrawn });

      return lastDrawn;
    }
  );
  drawnLately.set(page, entry);

  return entry.fresh;
};
