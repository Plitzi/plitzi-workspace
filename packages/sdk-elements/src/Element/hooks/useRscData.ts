import { use, useCallback, useEffect, useRef, useState } from 'react';

import { useStoreById } from '@plitzi/nexus/react';
import { isDeferred, rscDeferredOf, rscPostponedOf } from '@plitzi/sdk-shared/schema';
import { cancelRsc, currentRscLocation, rscDataPath, useRscRefresh } from '@plitzi/sdk-shared/server';
import { useCommonStore } from '@plitzi/sdk-shared/store';

import useElement from './useElement';

import type { CommonState } from '@plitzi/sdk-shared';

// Returns the current element's RSC data: its own slice of `rsc.data`, keyed by the ambient element id read from
// `ElementContext`. Lives here (not in sdk-shared, where the rest of the RSC plumbing is) because resolving "the
// current element" needs `useElement`, which is an sdk-elements concern. Subscribing to the element's own path — not
// to the whole payload — is what keeps a refresh of one provider from re-rendering every other server element.
// `elementData` is `null` (not `undefined`) when the element is registered as a server element but carries no extra
// payload; `isServerElement` is the distinction for callers that want to know whether the key was there at all.
// `pending` is the third case and the one a route change creates: the payload in the store is for another page.
// `awaiting` is the fourth, a deferred element's (`definition.defer`): the page was sent without its answer, which it
// asks for itself once the page is up.
export type UseRscDataOptions = {
  /**
   * Whether a deferred element may ask for its answer now — a provider whose `when` does not hold yet waits for it, and
   * is meanwhile what an awaited one left out for its `when` is: not loading. Absent, it asks as soon as it can.
   */
  ask?: boolean;
  /**
   * How a deferred element asks for its own answer: a provider asks with the input it holds now, so that its first
   * request is the right one instead of one a second asks over. Absent, by its id alone.
   */
  askOwn?: () => Promise<void>;
};

/** What the page server's prerender of a kept shell waits on for a postponed element: never answered, so it is left. */
const POSTPONED = new Promise<never>(() => undefined);

const isServer = typeof window === 'undefined';

const useRscData = <T>({ ask = true, askOwn }: UseRscDataOptions = {}) => {
  const { id, rootId, definition } = useElement();
  const [[enabled = false, loaded = false, stale = false, location, slice, currentPageId, pages, refreshing]] =
    useCommonStore([
      'rsc.enabled',
      'rsc.loaded',
      'rsc.stale',
      'rsc.location',
      rscDataPath(id),
      'navigation.currentPageId',
      'schema.pages',
      'rsc.refreshing'
    ]);
  /**
   * The page server's word that it went without this element (`RSC_DEFERRED`) — it was slower than the page waits for —
   * is no answer: the element is deferred as if it said so, and asks. Each such word is asked for once.
   */
  /**
   * The page server drawing the page's kept shell without this element (`RSC_POSTPONED`): its render suspends here,
   * inside the element's own boundary, and each visit draws the branch with its answer (`resume`). A browser never
   * has it — the page brings the answer beside it — and one that did would ask, as for a deferred element.
   */
  const postponed = rscPostponedOf(slice);
  if (postponed && isServer) {
    use(POSTPONED);
  }

  const marker = rscDeferredOf(slice) || postponed ? slice : undefined;
  const value = marker === undefined ? slice : undefined;
  const deferred = isDeferred({ definition }) || marker !== undefined;
  const refresh = useRscRefresh();
  const store = useStoreById<CommonState>();
  const cancel = useCallback(() => cancelRsc(store, [id]), [store, id]);

  /**
   * Whether the payload in the store is somebody else's: resolved for another address, or this element is on a page
   * that is no longer the one on screen.
   *
   * A navigation asks for its destination's payload BEFORE it leaves, so the page it leaves is still drawn — first
   * while the answer lands, then for the moment the next page takes to render — over a payload with no slice for
   * anything on it. Read as an answer, every section of the page on its way out drew itself empty: a list of boards
   * turned into "nothing here yet" on the click that opened one of them. A layout's element is on every page, and is
   * never on its way out.
   */
  const elsewhere =
    (location !== undefined && location !== currentRscLocation()) ||
    // `Array.isArray`, not the type's word for it: a render with no schema in its store (a widget, a test) has none.
    (rootId !== undefined && rootId !== currentPageId && Array.isArray(pages) && pages.includes(rootId));
  /** The last answer this element had for where it is — what it keeps showing while the payload is somebody else's. */
  const kept = useRef<unknown>(undefined);
  if (!elsewhere && value !== undefined) {
    kept.current = value;
  }

  const answer = elsewhere && kept.current !== undefined ? kept.current : value;

  /**
   * A deferred element asks for its own answer once the payload is for where it is: once per address, after the page
   * is up — the server drew it waiting, and the first render here draws it the same, so hydration matches. Asked again
   * on the next address, since a whole payload about another one drops it with everything else.
   */
  const mayAsk = enabled && loaded && !elsewhere && ask;
  /** The address it last asked for its own answer about, and the page server's word it asked over. */
  const [askedFor, setAskedFor] = useState<{ location: string | undefined; marker: unknown } | undefined>(undefined);
  const askedHere = askedFor !== undefined && askedFor.location === location && askedFor.marker === marker;
  const ownRefreshing = refreshing?.[id] === true;
  useEffect(() => {
    if (!deferred || !mayAsk || value !== undefined || askedHere) {
      return;
    }

    // Written with the request it starts — its `rsc.refreshing` — so both are one render, not two.
    setAskedFor({ location, marker });
    void (askOwn ? askOwn() : refresh([id]));
  }, [deferred, mayAsk, value, askedHere, location, marker, askOwn, refresh, id]);
  /**
   * Waiting until it has asked here, then while any request for it is in flight: one asked over it — an input that
   * changed — aborts it, and the wait goes on to the newer answer instead of ending empty between the two.
   */
  const awaiting = deferred && mayAsk && value === undefined && (!askedHere || ownRefreshing);

  return {
    enabled,
    /** Whether a payload has arrived at all — the builder and client-only renders never see one. */
    loaded,
    /** True when the last refresh could not reach the server: what is on screen is from before that. */
    stale,
    /**
     * The location the payload in the store was resolved for.
     *
     * A caller compares it with where the visitor is now: a route change renders the new page long before its
     * data can arrive, and an element that cannot tell "nobody has asked for me yet" from "there is nothing here"
     * paints the second one. Compared by whoever already re-renders on navigation, which this hook does not.
     */
    location,
    elementData: (answer as T | undefined) ?? null,
    /**
     * Whether the page was sent without this element's answer — declared (`definition.defer`), or slower than the page
     * waits for (`RSC_DEFERRED`): it asks for it itself.
     */
    deferred,
    /**
     * A deferred element whose answer for where it is has not arrived yet: loading, as a provider is while a navigation's
     * payload is on its way. Once it is over with no answer, the element is where an awaited one with no slice is.
     */
    awaiting,
    isServerElement: answer !== undefined,
    /** A refresh asking about this element — or about the whole payload of this page — is in flight. */
    refreshing: refreshing?.[id] === true || refreshing?.['*'] === true,
    refresh,
    /** Stops this element's refresh in flight, here and on the server; what it shows stays. */
    cancel
  };
};

export default useRscData;
