import { authFailureFromResponse, reportAuthFailure } from '../../auth';
import { maintenanceAnswered, reportSpaceMaintenance } from '../../maintenance';
import { getPaths, matchRoutePath } from '../../navigation';
import {
  awaitedServerElements,
  collectServerElements,
  hasServerElements,
  isDeferred,
  rscFailedStatusOf,
  rscFailureOf
} from '../../schema/serverElements';
// The recorder itself rather than the barrel, which also exports a React hook this module has no business loading.
import { recordRenderActionRuns } from '../../store/actionRuns/actionRunsRecorder';
import { withoutTenantBase } from '../../tenants/pagePath';
import { withServerCredential } from '../credential';

import type { UnavailableFacts } from '../../navigation/pageTypes';
import type { ActionRunSummary, CommonState, Schema } from '../../types';
import type { PathOf, StoreApi } from '@plitzi/nexus';

/** The page a URL addresses, matched the way the router matches it — so a prefetch asks about the right page. */
const matchRscPageId = (
  schema: Schema | undefined,
  location: string,
  authenticated: boolean,
  underTenant: boolean
): string | undefined => {
  if (!schema) {
    return undefined;
  }

  // The pages, by id — which is what the matcher takes. The flat map's type promises an element for every key, so
  // asking whether one is really there is the only way to skip a page id the schema no longer carries.
  const pages = schema.pages.reduce<Record<string, (typeof schema.flat)[string]>>((acum, pageId) => {
    if (pageId in schema.flat) {
      acum[pageId] = schema.flat[pageId];
    }

    return acum;
  }, {});

  return matchRoutePath(
    getPaths(pages, schema.pageFolders, authenticated, true, underTenant),
    location.split('?')[0],
    authenticated
  ).pageId;
};

/**
 * Of `ids`, the ones the server resolves on `pageId` — the same walk it makes — in the order they were named.
 *
 * An element of the page a navigation is leaving is still drawn for a render or two after the route moved, and
 * whatever it asks for then — a bound `input` re-resolving against the new route, an invalidation, a timer — is asked
 * about the NEW address: a story's provider asking `/writers` for itself, to be answered with nothing.
 */
const servedIds = (
  schema: Schema,
  pageId: string | undefined,
  ids: readonly string[],
  flags: Record<string, boolean> | undefined
): string[] => {
  const served = new Set(collectServerElements(schema, pageId, [...ids], flags).map(({ id }) => id));

  return ids.filter(id => served.has(id));
};

// `PathOf` bottoms out at `rsc.data` — a `Record<string, unknown>` leaf contributes no dynamic key to the union — so
// the element-keyed path is asserted once here instead of at every call site.
export const rscDataPath = (id: string) => `rsc.data.${id}` as PathOf<CommonState>;

/** Where the visitor is, spelled the way the server reads it back. */
export const currentRscLocation = (): string =>
  typeof window === 'undefined' ? '' : withoutTenantBase(`${window.location.pathname}${window.location.search}`);

/** The key a whole-payload request is asked for under, among the element ids a partial one names. */
const WHOLE = '*';

/** One request to the endpoint, while it is in flight. */
type RscRequest = {
  /** The request's URL: two asks for the same URL are one request. */
  url: string;
  /** The address it asks about. */
  target: string;
  /** The elements it asks for; absent for the whole payload. */
  ids?: readonly string[];
  /** Whether it asks about where the visitor is now — a navigation's prefetch asks about somewhere else. */
  here: boolean;
  /** Whether it went around every cache on its way — see {@link RscRefreshOptions.fresh}. */
  fresh: boolean;
  seq: number;
  controller: AbortController;
  promise: Promise<void>;
};

/** What one SDK root has asked its endpoint for, and in which order. */
type RscRequests = {
  seq: number;
  inFlight: Set<RscRequest>;
  /** The last request that asked for each element (or for the whole payload): only its answer is written. */
  asked: Map<string, number>;
  /** The address the last whole payload was asked about. */
  wholeTarget?: string;
  /**
   * Elements asking for their own answer in this same turn, sent together once it ends (`batched`): already said to be
   * refreshing, so an element marks itself asking in the render that asked.
   */
  queued?: QueuedAsk;
};

/** Elements waiting to be asked together, and how their one request is handed to everyone who asked. */
type QueuedAsk = {
  ids: Set<string>;
  promise: Promise<void>;
  /** Hands the request sent for them — or nothing to wait for — to everyone waiting on `promise`. */
  settle: (sent: Promise<void>) => void;
};

/**
 * The requests of each SDK root, by the token `useRscSync` seeds in `rsc.instance`.
 *
 * Keyed by that token rather than by the store: an element writes through a scoped store of its own, which delegates
 * `rsc` to the root, so two elements of one page hold different store objects and must still see each other's
 * requests. A store with no token — one built by hand, a test — is its own root.
 */
const requestsByInstance = new Map<string, RscRequests>();
const requestsByStore = new WeakMap<StoreApi<CommonState>, RscRequests>();

/**
 * The store each SDK root seeds `rsc` in, by the same token: where a refresh writes, whichever scope asked. Delegated up
 * from an element's own scope, two sibling providers' refreshes were "scope collisions" — ~55 warnings a page in a
 * run's browser, about the SDK's own `rsc.*`, that hid the ones a space could act on.
 */
const rootsByInstance = new Map<string, StoreApi<CommonState>>();

/** Held by `useRscSync` as it renders — before any element below it can refresh — and let go with its requests. */
export const holdRscRoot = (instance: string, store: StoreApi<CommonState>): void => {
  rootsByInstance.set(instance, store);
};

/** The root `store` reaches `rsc` through; a store with no token, or one whose root is gone, is its own. */
const rootOf = (store: StoreApi<CommonState>): StoreApi<CommonState> => {
  const instance = store.get('rsc.instance');

  return (typeof instance === 'string' && rootsByInstance.get(instance)) || store;
};

const newRequests = (): RscRequests => ({ seq: 0, inFlight: new Set(), asked: new Map() });

const requestsOf = (store: StoreApi<CommonState>): RscRequests => {
  const instance = store.get('rsc.instance');
  if (typeof instance === 'string' && instance) {
    const known = requestsByInstance.get(instance);
    if (known) {
      return known;
    }

    const created = newRequests();
    requestsByInstance.set(instance, created);

    return created;
  }

  const known = requestsByStore.get(store);
  if (known) {
    return known;
  }

  const created = newRequests();
  requestsByStore.set(store, created);

  return created;
};

/** The elements a refresh in flight is refreshing right now, for the page on screen — published as `rsc.refreshing`. */
const publishRefreshing = (store: StoreApi<CommonState>, requests: RscRequests) => {
  const refreshing: Record<string, boolean> = {};
  requests.queued?.ids.forEach(id => {
    refreshing[id] = true;
  });
  requests.inFlight.forEach(request => {
    if (!request.here) {
      return;
    }

    (request.ids ?? [WHOLE]).forEach(id => {
      refreshing[id] = true;
    });
  });

  store.set('rsc.refreshing', refreshing);
};

/** Whether an element of `schema` is one the page is sent without (`isDeferred`). */
const deferredIn =
  (schema: Schema) =>
  (id: string): boolean => {
    const element = schema.flat[id] as Schema['flat'][string] | undefined;

    return element !== undefined && isDeferred(element);
  };

/**
 * Whether `older` asks for nothing `newer` does not ask for again — so its answer can only ever be overwritten.
 *
 * A whole payload is the page's AWAITED elements: a deferred element's own request about the same address asks for what
 * it never answers, and is left to land. About another address everything is overwritten — a deferred section never
 * shows the last address's answer.
 */
const covers = (
  newer: { ids?: readonly string[]; target: string },
  older: Pick<RscRequest, 'ids' | 'target'>,
  deferred: (id: string) => boolean
): boolean => {
  if (newer.ids) {
    return !!older.ids && older.ids.every(id => newer.ids?.includes(id));
  }

  return !older.ids || older.target !== newer.target || !older.ids.every(deferred);
};

/**
 * Stops what a refresh in flight is asking the server for — the request, and the work behind it on the server — and
 * leaves the payload as it is.
 *
 * `ids` cancels the refreshes of those elements; nothing cancels every refresh in flight, a navigation's included.
 * What a STOP button is: the visitor is done waiting, and what is on screen stays.
 */
export const cancelRsc = (store: StoreApi<CommonState>, ids?: readonly string[]): void => {
  const requests = requestsOf(store);
  // What has not been sent yet is simply not sent.
  const queued = requests.queued;
  if (queued) {
    (ids ?? [...queued.ids]).forEach(id => queued.ids.delete(id));
    if (queued.ids.size === 0) {
      requests.queued = undefined;
      queued.settle(Promise.resolve());
    }

    publishRefreshing(store, requests);
  }

  requests.inFlight.forEach(request => {
    if (!ids || request.ids?.some(id => ids.includes(id))) {
      request.controller.abort();
    }
  });
};

/** Every refresh of this root aborted and forgotten — the SDK root that owned them is going away. */
export const releaseRscRequests = (instance: string): void => {
  requestsByInstance.get(instance)?.inFlight.forEach(request => request.controller.abort());
  requestsByInstance.delete(instance);
  rootsByInstance.delete(instance);
};

/** Each element of a payload the page server could not resolve, kept with why — its first failure, not overwritten. */
export const noteRscFailures = (store: StoreApi<CommonState>, serverData: Record<string, unknown>): void => {
  const failed = Object.entries(serverData).flatMap(([id, value]) => {
    const status = rscFailedStatusOf(value);
    const why = rscFailureOf(value) ?? (status === undefined ? undefined : `its address answered ${String(status)}`);

    return why === undefined ? [] : [[id, why] as const];
  });
  if (failed.length === 0) {
    return;
  }

  const kept = store.get('rsc.failures') ?? {};
  store.set('rsc.failures', { ...Object.fromEntries(failed), ...kept });
};

/**
 * The answer written, unless a later request asked for the same thing.
 *
 * Answers do not arrive in the order they were asked for: a window asked for second can be answered first. Written as
 * they land, the last to ARRIVE won — a page showing 48 hours under an address that says 6. So each element takes
 * only the answer of the last request that asked for it; a whole-payload answer keeps, for an element asked for
 * again after it, what that element has.
 */
const writeAnswer = (
  store: StoreApi<CommonState>,
  requests: RscRequests,
  request: Pick<RscRequest, 'ids' | 'seq'>,
  serverData: Record<string, unknown>,
  target: string,
  schema: Schema,
  unavailable: UnavailableFacts | false = false
) => {
  const { ids, seq } = request;
  const deferred = deferredIn(schema);
  // A whole payload about the address the deferred slices were answered for leaves them: it never answers them.
  const sameAddress = store.get('rsc.location') === target;
  const wholeSince = (requests.asked.get(WHOLE) ?? 0) > seq;
  // A whole payload asked since about another address: this answer is for a page being left.
  if (ids?.length && wholeSince && requests.wholeTarget !== target) {
    return;
  }

  store.batch(() => {
    noteRscFailures(store, serverData);
    if (ids?.length) {
      Object.entries(serverData).forEach(([id, value]) => {
        // A whole payload asked since answers every element but a deferred one, whose own answer still lands.
        if ((requests.asked.get(id) ?? 0) <= seq && (!wholeSince || deferred(id))) {
          store.set(rscDataPath(id), value);
        }
      });
    } else {
      const current = store.get('rsc.data') ?? {};
      const askedSince = (id: string) => id !== WHOLE && (requests.asked.get(id) ?? 0) > seq;
      const kept = (id: string) => askedSince(id) || (sameAddress && deferred(id) && !(id in serverData));
      const next = Object.fromEntries([
        ...Object.entries(serverData).filter(([id]) => !askedSince(id)),
        ...Object.entries(current).filter(([id]) => kept(id))
      ]);
      store.set('rsc.data', next);
      store.set('rsc.unavailable', unavailable);
    }

    store.set('rsc.loaded', true);
    store.set('rsc.stale', false);
    // What the payload is FOR. An element on a page this does not name knows its own answer has not arrived
    // yet, instead of reading a missing slice as an answer of "nothing".
    store.set('rsc.location', target);
  });
};

export type RscRefreshOptions = {
  /**
   * Resolve for somewhere the visitor is not yet.
   *
   * A route change that renders first and fetches after paints a page whose sections have no answer, so the
   * navigation asks for the destination BEFORE it commits. Absent means where the visitor already is, which is
   * every other caller: the initial load, a pager, an element refreshing itself.
   */
  location?: string;
  /**
   * Ask the server itself, around the browser's cache and the page server's.
   *
   * Outside `main` an answer is kept for a while on both — the same question from many visitors is resolved once —
   * which is right for a page window and wrong for a refresh that exists because something changed: a write, an
   * explicit reload. Asked through either cache, that refresh is answered with the slice from before the write. A
   * header rather than a query parameter, because every parameter of the request is input to what it resolves.
   */
  fresh?: boolean;
};

/**
 * Re-fetches RSC data into the store.
 *
 * Plain function over a store rather than a context method: the payload lives in `rsc.data`, so every caller already
 * has what it needs through the store it can reach, and an element buried under any number of scopes writes to the
 * root its token names (nothing but the root owns `rsc`).
 *
 * Pass `requestedIds` to refresh only those elements — the response is merged over the existing payload; of them,
 * only the ones the server resolves at that location are asked for, and none is no request. Omit them for a full
 * refresh, which replaces it. `params` ride along on the query string; that is how a provider asks for a different
 * page window.
 *
 * One request per question, and the newest question wins: asking again for what is already in flight is answered by
 * the request in flight, and a request whose answer a newer one would overwrite anyway — a whole payload asked for
 * again, an element asked for again — is aborted, here and on the server. Before this a click on a link asked twice
 * (its prefetch, then the route change), and a slow answer could land over a newer one.
 */
export const refreshRsc = (
  from: StoreApi<CommonState>,
  requestedIds?: string[],
  params?: Record<string, string>,
  options: RscRefreshOptions = {}
): Promise<void> => {
  // Elements asking for their own answer about where the visitor is, with nothing of their own to say, are asked
  // together: a page's deferred sections each ask as they mount, in one turn — four of them on Plitzi's home were four
  // requests for one answer, and four runs of its action on whichever page servers they reached (2026-12-07).
  if (requestedIds?.length && !params && options.location === undefined && !options.fresh) {
    return batched(rootOf(from), requestedIds);
  }

  // Anything else is asked after what was queued before it, never ahead of it: the newer question is the one that wins.
  sendQueued(rootOf(from));

  return refreshNow(from, requestedIds, params, options);
};

/** Sends the elements queued in this turn now, as one request — the turn's end, or a question that must come after. */
const sendQueued = (store: StoreApi<CommonState>): void => {
  const requests = requestsOf(store);
  const queued = requests.queued;
  if (!queued) {
    return;
  }

  requests.queued = undefined;
  const sent = refreshNow(store, [...queued.ids]);
  // What was said to be refreshing while it waited is said again as it stands: sent, or nothing to ask.
  publishRefreshing(store, requests);
  queued.settle(sent);
};

/** Joins the elements asking in this turn, and sends them as one request once it ends. */
const batched = (store: StoreApi<CommonState>, ids: string[]): Promise<void> => {
  const requests = requestsOf(store);
  if (requests.queued) {
    ids.forEach(id => requests.queued?.ids.add(id));
    publishRefreshing(store, requests);

    return requests.queued.promise;
  }

  let settle: (sent: Promise<void>) => void = () => undefined;
  const promise = new Promise<void>(resolve => {
    settle = sent => {
      void sent.finally(resolve);
    };
  });
  const queued: QueuedAsk = { ids: new Set(ids), promise, settle };
  requests.queued = queued;
  publishRefreshing(store, requests);
  queueMicrotask(() => {
    if (requests.queued === queued) {
      sendQueued(store);
    }
  });

  return promise;
};

/** One refresh, sent now — see {@link refreshRsc}. */
const refreshNow = async (
  from: StoreApi<CommonState>,
  requestedIds?: string[],
  params?: Record<string, string>,
  { location, fresh = false }: RscRefreshOptions = {}
): Promise<void> => {
  const store = rootOf(from);
  const { enabled, endpoint } = store.get('rsc') ?? {};
  if (!enabled || !endpoint || typeof window === 'undefined') {
    return;
  }

  // Nothing on this page consumes a payload, so the request would be answered and thrown away — and answering it
  // costs the server a resolution pass it only has to make because someone asked. The page id comes from the same
  // route match the server resolves with, so a page the client cannot name is one the server would have resolved
  // nothing for either. Whatever `rsc.data` still holds is left alone: no element here reads it, and the next
  // refresh that does run replaces it wholesale.
  const target = location ?? currentRscLocation();
  const schema = store.get('schema');
  // Which page the payload would be for: the one being navigated TO when a destination was named, and the one on
  // screen otherwise. Asking about the current page while prefetching another is how a link into the first
  // server-driven page of a space ends up fetching nothing.
  // Which half of an access-controlled pair a URL resolves to depends on whether there is a session, and that is
  // what the auth source says. Read here rather than passed in: every caller would have to look it up otherwise.
  const auth = store.get('runtime.sources.auth') as { details?: unknown } | undefined;
  // Under a tenant or at the space's own address — which of two pages at one address it is — as the `tenant` source says.
  const tenant = store.get('runtime.sources.tenant') as { slug?: unknown } | undefined;
  const pageId = location
    ? matchRscPageId(schema, location, Boolean(auth?.details), typeof tenant?.slug === 'string' && tenant.slug !== '')
    : store.get('navigation.currentPageId');
  // The flags as they resolved for the page on screen, so a server element gated off asks for nothing. Not for a page
  // being navigated to: a flag's rule may read the route, and the server — which decides anyway — resolves them there.
  const flags = location ? undefined : store.get('runtime.sources.flags');
  if (!schema) {
    return;
  }

  const ids = requestedIds?.length ? servedIds(schema, pageId, requestedIds, flags) : undefined;
  if (ids ? !ids.length : !hasServerElements(schema, pageId, flags)) {
    return;
  }

  const requests = requestsOf(store);
  const deferred = deferredIn(schema);
  const supersede = (asked: { ids?: readonly string[]; target: string }) =>
    requests.inFlight.forEach(request => {
      if (covers(asked, request, deferred)) {
        request.controller.abort();
      }
    });

  // The request goes to `/_rsc`, so the server cannot see which page the visitor is on: route params and the
  // page parameter both come from the location travelling with it.
  const search = new URLSearchParams({ location: target });
  if (ids?.length) {
    search.set('ids', ids.join(','));
  }

  Object.entries(params ?? {}).forEach(([key, value]) => search.set(key, value));
  const url = `${endpoint}?${search.toString()}`;

  // A request already out answers this one unless this one must go around the caches and that one did not.
  const asking = [...requests.inFlight].find(request => request.url === url && (request.fresh || !fresh));
  if (asking) {
    return asking.promise;
  }

  supersede({ ...(ids ? { ids } : {}), target });

  const seq = ++requests.seq;
  if (ids?.length) {
    ids.forEach(id => requests.asked.set(id, seq));
  } else {
    requests.asked.clear();
    requests.asked.set(WHOLE, seq);
    requests.wholeTarget = target;
  }

  /**
   * A page whose every server element is deferred waits for nothing: its whole payload is known to be empty without
   * asking. Still written — for where it is — so each deferred element sees the payload is for here and asks for its own.
   */
  if (!ids && awaitedServerElements(schema, pageId, flags).length === 0) {
    writeAnswer(store, requests, { seq }, {}, target, schema);

    return;
  }

  const controller = new AbortController();
  const request: RscRequest = {
    url,
    target,
    ...(ids?.length ? { ids } : {}),
    here: target === currentRscLocation(),
    fresh,
    seq,
    controller,
    promise: Promise.resolve()
  };

  /** One ask — and, after a refusal that renewed the session, the one second ask. */
  const ask = async (retried: boolean): Promise<void> => {
    // `cache` keeps the browser from answering it; the header is what tells the page server.
    const init: RequestInit = fresh
      ? { cache: 'no-cache', headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' } }
      : { headers: { Accept: 'application/json' } };
    // Named by the page's key where it renders the space itself on another origin (`withServerCredential`).
    const res = await fetch(
      url,
      withServerCredential(store.get('serverCredential'), { ...init, signal: controller.signal })
    );
    if (!res.ok) {
      // A refused credential is the earliest evidence a session ended, and this is the request a server-driven page
      // makes most often — so it is usually the first thing to find out. Told here, auth renews or signs the visitor
      // out at once instead of leaving it for the next revalidation timer. Refusals from a backend that is not its
      // own are ignored on the other side.
      // Renewed because of it, the refresh is asked again, once: a section refreshed as the tab came back is not left
      // stale over a credential that had only expired.
      const body: unknown = await res.json().catch(() => undefined);
      // Its space went under maintenance since the page was drawn: the page is told, and loads its maintenance page.
      if (maintenanceAnswered(res.status, body)) {
        reportSpaceMaintenance({ url });
        store.set('rsc.stale', true);

        return;
      }

      const reason = authFailureFromResponse(res.status, body);
      if (reason && (await reportAuthFailure({ reason, url: endpoint })) && !retried) {
        return ask(true);
      }

      store.set('rsc.stale', true);

      return;
    }

    const { serverData, actionRuns, unavailable } = (await res.json()) as {
      serverData?: Record<string, unknown>;
      actionRuns?: ActionRunSummary[];
      unavailable?: UnavailableFacts;
    };
    // An essential provider of the page on screen failed: the space's unavailable page stands in for it, here. Answered
    // again — the service back — the page is itself again; a server that could not be reached is the browser's to say.
    // Where the visitor is as it answers: a navigation's prefetch the page went without (past its timeout) is here now.
    // One answered before the visitor got there is kept with its payload (`rsc.unavailable`) for when they do.
    if (request.target === currentRscLocation()) {
      const standing = store.get('render.unavailable');
      if (unavailable) {
        store.set('render.unavailable', unavailable);
      } else if (standing && standing.reason !== 'down') {
        store.set('render.unavailable', false);
      }
    }

    // What the server ran to answer this, for a page allowed to debug it — it only ever sends them to one. Recorded
    // before the payload lands, so the dev-tools show the run beside the section it just changed.
    if (actionRuns?.length) {
      recordRenderActionRuns(actionRuns);
    }

    writeAnswer(store, requests, request, serverData ?? {}, target, schema, unavailable);
  };

  request.promise = ask(false)
    .catch(() => {
      // Cancelled, or asked again since: the newer question is the one with something to say.
      if (controller.signal.aborted) {
        return;
      }

      /**
       * A refresh that could not reach the server is not an error: the payload is supplemental, and what is on the
       * page keeps working. But keeping the old data with no way to say so is a page that looks current and is not —
       * so the fact is published, and an element with somewhere to show it can.
       */
      store.set('rsc.stale', true);
    })
    .finally(() => {
      requests.inFlight.delete(request);
      publishRefreshing(store, requests);
    });
  requests.inFlight.add(request);
  publishRefreshing(store, requests);

  return request.promise;
};

export default refreshRsc;
