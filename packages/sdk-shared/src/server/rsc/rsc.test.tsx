import { act, render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';

import refreshRsc, { cancelRsc, currentRscLocation, noteRscFailures } from './refreshRsc';
import useRscRefresh from './useRscRefresh';
import useRscSync from './useRscSync';
import { onSpaceMaintenance } from '../../maintenance';

import type { CommonState, Element, SchemaRsc, ServerSSR } from '../../types';
import type { StoreApi } from '@plitzi/nexus';

const element = (id: string, items: string[] = [], runtime?: 'server' | 'client'): Element => ({
  id,
  attributes: {},
  definition: { type: id, label: id, rootId: 'home', items, styleSelectors: { base: '' }, runtime }
});

/**
 * A space with a mix, which is the whole reason the gate exists: `blog` is backed by providers, `home` is not, and
 * `deep` buries its provider under plain containers. Which of them is on screen is what decides whether a refresh
 * has anywhere to land, so every store here states both the schema and the page.
 */
const space = {
  flat: {
    home: element('home', ['homeText']),
    homeText: element('homeText', [], 'client'),
    blog: element('blog', ['blogApi', 'a', 'b']),
    blogApi: element('blogApi', [], 'server'),
    a: element('a', [], 'server'),
    b: element('b', [], 'server'),
    deep: element('deep', ['deepBox']),
    deepBox: element('deepBox', ['deepApi']),
    deepApi: element('deepApi', [], 'server')
  },
  pages: ['home', 'blog', 'deep']
};

const Harness = ({ ssr }: { ssr?: ServerSSR }) => {
  useRscSync(ssr);

  return null;
};

const renderSync = (ssr: ServerSSR | undefined, store: StoreApi<CommonState>) =>
  render(
    <StoreProvider store={store}>
      <Harness ssr={ssr} />
    </StoreProvider>
  );

const makeStore = (rsc?: SchemaRsc, currentPageId = 'blog') =>
  createStore<CommonState>({
    schema: { ...space, rsc },
    navigation: { currentPageId }
  } as unknown as CommonState);

/** A route change as the browser makes it: the address moves, and the navigation provider says where it is now. */
const goTo = (store: StoreApi<CommonState>, location: string, currentPageId: string) => {
  window.history.pushState({}, '', location);
  const [, search = ''] = location.split('?');
  store.set('navigation.currentPageId', currentPageId);
  store.set('navigation.queryParams', Object.fromEntries(new URLSearchParams(search)));
  store.set('navigation.href', `http://localhost${location}`);
};

describe('useRscSync', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.history.pushState({}, '', '/');
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { a: 1 } }) });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // A space an agent wrote says nothing of it: the server drew its articles, and a click on one from the list asked for
  // no data and said "Article not found" (2026-12-24).
  it('is on in a space that says nothing of it, and asks for the page the visitor goes to', async () => {
    const store = makeStore(undefined, 'home');
    renderSync({ rscPath: '/_rsc', rscData: { serverData: {} } }, store);

    expect(store.get('rsc.enabled')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => goTo(store, '/blog', 'blog'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe('/_rsc?location=%2Fblog');
  });

  it('turns RSC on unless the schema turns it off, and only when a server published its endpoint', () => {
    const withServer = makeStore({ enabled: true });
    renderSync({ rscPath: '/_rsc' }, withServer);

    expect(withServer.get('rsc.enabled')).toBe(true);

    // Same schema, client-only render: no endpoint was published, so the feature stays inert.
    const clientOnly = makeStore({ enabled: true });
    renderSync(undefined, clientOnly);

    expect(clientOnly.get('rsc.enabled')).toBe(false);

    const schemaOff = makeStore({ enabled: false });
    renderSync({ rscPath: '/_rsc' }, schemaOff);

    expect(schemaOff.get('rsc.enabled')).toBe(false);
  });

  it('never fetches without a published endpoint', async () => {
    renderSync(undefined, makeStore({ enabled: true }));

    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });

  it('fetches on mount when the server published an endpoint but handed over no payload', async () => {
    renderSync({ rscPath: '/_rsc' }, makeStore({ enabled: true }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect((fetchMock.mock.calls[0][0] as string).startsWith('/_rsc?location=')).toBe(true);
  });

  it('never fetches for a page of its own, even though another page in the space has a provider', async () => {
    renderSync({ rscPath: '/_rsc' }, makeStore({ enabled: true }, 'home'));

    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });

  it('never fetches when the location matched no page — there is nothing to name', async () => {
    renderSync({ rscPath: '/_rsc' }, makeStore({ enabled: true }, ''));

    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });

  it('still fetches when the page buries its provider under plain containers', async () => {
    renderSync({ rscPath: '/_rsc' }, makeStore({ enabled: true }, 'deep'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it('spends nothing on navigating to a page with no provider, and pays again on one that has', async () => {
    const store = makeStore({ enabled: true });
    // Mounted with the payload already in hand, so nothing is owed for the page that was rendered.
    renderSync({ rscPath: '/_rsc', rscData: { serverData: { blogApi: 1 } } }, store);

    act(() => goTo(store, '/home?to=home', 'home'));

    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());

    act(() => goTo(store, '/deep?to=deep', 'deep'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it('fetches again on coming back to the page it was rendered on', async () => {
    const store = makeStore({ enabled: true });
    goTo(store, '/blog?to=blog', 'blog');
    renderSync({ rscPath: '/_rsc', rscData: { serverData: { blogApi: 1 } } }, store);

    act(() => goTo(store, '/deep?to=deep', 'deep'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    // Back where it started — and the payload for it is gone, replaced by the one fetched above. Treating this as
    // "already loaded" is a page that renders its providers empty and asks nobody for the data.
    // The very location this was rendered on, to the byte — the case the old check called "already loaded".
    act(() => goTo(store, '/blog?to=blog', 'blog'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  /**
   * A link asks for its destination before it goes (the navigation's prefetch), and the route change that follows is
   * a location the store already holds the answer for. Asked again, every click cost the server two renders.
   */
  it('asks nothing more on arriving where a navigation already asked for', async () => {
    const store = makeStore({ enabled: true });
    renderSync({ rscPath: '/_rsc', rscData: { serverData: { blogApi: 1 } } }, store);

    await act(() => refreshRsc(store, undefined, undefined, { location: '/deep?window=24h' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    act(() => goTo(store, '/deep?window=24h', 'deep'));

    await waitFor(() => expect(store.get('navigation.currentPageId')).toBe('deep'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  /**
   * The bookkeeping the browser's own route change depends on: a payload knows which location it answers for, so
   * an element can tell "my answer has not arrived yet" from "there is nothing here". Without it a route change
   * paints the new page against the previous page's payload.
   */
  it('records which location the payload it fetched belongs to', async () => {
    const store = makeStore({ enabled: true });
    renderSync({ rscPath: '/_rsc' }, store);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(store.get('rsc.location')).toBe('/'));
  });

  it('seeds the payload the server already resolved and asks for nothing more', async () => {
    const store = makeStore({ enabled: true });
    renderSync({ rscPath: '/_rsc', rscData: { serverData: { a: 1 } } }, store);

    expect(store.get('rsc.loaded')).toBe(true);
    expect(store.get('rsc.data')).toEqual({ a: 1 });

    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });
});

// encore-10's browser logged ~55 "scope collision" warnings a page: two providers' refreshes, each from its own scope,
// delegated `rsc.*` up through their shared parent — the SDK's own paths, nothing a space could act on.
describe('two sibling providers refreshing', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { a: 1 } }) })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('write the payload at the SDK root, never through their scopes', async () => {
    const root = makeStore({ enabled: true });
    const refreshes: ((ids?: string[]) => Promise<void>)[] = [];
    const Provider = () => {
      refreshes.push(useRscRefresh());

      return null;
    };
    render(
      <StoreProvider store={root}>
        <Harness ssr={{ rscPath: '/_rsc', rscData: { serverData: {} } }} />
        <StoreProvider inherit="live" name="Api:a" value={{}}>
          <Provider />
        </StoreProvider>
        <StoreProvider inherit="live" name="Api:b" value={{}}>
          <Provider />
        </StoreProvider>
      </StoreProvider>
    );

    // A collision throws under test: both refreshes land, and the root holds what they wrote.
    await act(() => Promise.all([refreshes[0](['a']), refreshes[1](['b'])]));
    expect(root.get('rsc.data')).toEqual({ a: 1 });
    expect(root.get('rsc.refreshing')).toEqual({});
  });
});

describe('refreshRsc / prefetching a destination', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { deepApi: 2 } }) });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, '', '/');
  });

  const ready = (currentPageId: string) => {
    const store = createStore<CommonState>({
      schema: { ...space, rsc: { enabled: true } },
      navigation: { currentPageId },
      rsc: { enabled: true, endpoint: '/_rsc' }
    } as unknown as CommonState);

    return store;
  };

  /**
   * A navigation asks for where it is GOING, before it goes there — which is the whole point: rendering first and
   * fetching after is the flicker. So the location travels with the request and decides which page is checked for
   * server elements, rather than the one still on screen.
   */
  it('fetches for the destination, not for the page still on screen', async () => {
    const store = ready('home');
    await refreshRsc(store, undefined, undefined, { location: '/blog?page=2' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/_rsc?location=%2Fblog%3Fpage%3D2');
    expect(store.get('rsc.location')).toBe('/blog?page=2');
  });

  /**
   * The server says the destination cannot be served (an essential provider failed) before the visitor is there: the
   * page on screen is not it, so it stays itself, and what was said waits with the payload for the navigation to land.
   */
  it('keeps what the server said of the destination with its payload, the page on screen left as it is', async () => {
    window.history.pushState({}, '', '/home');
    const store = ready('home');
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ serverData: {}, unavailable: { reason: 'providerFailed', providers: ['deepApi'] } })
    });
    await refreshRsc(store, undefined, undefined, { location: '/deep' });

    expect(store.get('rsc.location')).toBe('/deep');
    expect(store.get('rsc.unavailable')).toEqual({ reason: 'providerFailed', providers: ['deepApi'] });
    expect(store.get('render.unavailable')).toBeUndefined();

    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { deepApi: 2 } }) });
    await refreshRsc(store, undefined, undefined, { location: '/deep' });

    expect(store.get('rsc.unavailable')).toBe(false);
  });

  /** A navigation that went without the answer (past its timeout) is there when it lands: the page on screen is it. */
  it('draws the unavailable page when the destination is answered after the visitor got there', async () => {
    window.history.pushState({}, '', '/home');
    const store = ready('home');
    let answer: (value: unknown) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise(resolve => (answer = resolve)));
    const asked = refreshRsc(store, undefined, undefined, { location: '/deep' });
    goTo(store, '/deep', 'deep');
    answer({ ok: true, json: () => Promise.resolve({ serverData: {}, unavailable: { reason: 'providerFailed' } }) });
    await asked;

    expect(store.get('render.unavailable')).toEqual({ reason: 'providerFailed' });
  });

  /** The page being LEFT has a provider and the destination has none: there is nothing to ask for. */
  it('asks for nothing when the destination has no server element', async () => {
    const store = ready('blog');
    await refreshRsc(store, undefined, undefined, { location: '/home' });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('refreshRsc', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const liveStore = (currentPageId = 'blog') =>
    createStore<CommonState>({
      schema: space,
      navigation: { currentPageId },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, data: { a: 1, b: 2 } }
    } as unknown as CommonState);

  it('merges a partial refresh over the existing payload and replaces it on a full one', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { b: 22 } }) });

    await refreshRsc(store, ['b']);

    expect(store.get('rsc.data')).toEqual({ a: 1, b: 22 });
    expect(fetchMock.mock.calls[0][0] as string).toContain('ids=b');

    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { c: 3 } }) });
    await refreshRsc(store);

    expect(store.get('rsc.data')).toEqual({ c: 3 });
  });

  it('passes extra params through — this is how a provider asks for another page window', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: {} }) });

    await refreshRsc(store, ['a'], { page: '2' });

    expect(fetchMock.mock.calls[0][0] as string).toContain('page=2');
  });

  // A page drawn before its space went under maintenance: the refresh is refused, and the page is told so it loads its
  // maintenance page — never left with its sections as they were and no word of why nothing comes.
  it('tells the page its space went under maintenance, keeping what is on screen until it goes', async () => {
    const store = liveStore();
    const heard = vi.fn();
    const stop = onSpaceMaintenance(heard);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      json: () => Promise.resolve({ error: 'Back soon', reason: 'maintenance' })
    });

    await refreshRsc(store, ['a']);
    stop();

    expect(heard).toHaveBeenCalledWith({ url: '/_rsc?location=%2F&ids=a' });
    expect(store.get('rsc.data')).toEqual({ a: 1, b: 2 });
    expect(store.get('rsc.stale')).toBe(true);
  });

  it('tells it nothing of a 503 that is no maintenance — a proxy with no server behind it', async () => {
    const store = liveStore();
    const heard = vi.fn();
    const stop = onSpaceMaintenance(heard);
    fetchMock.mockResolvedValue({ ok: false, status: 503, json: () => Promise.reject(new Error('not JSON')) });

    await refreshRsc(store, ['a']);
    stop();

    expect(heard).not.toHaveBeenCalled();
  });

  it('leaves the payload untouched when the endpoint answers with an error', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.resolve({}) });

    await refreshRsc(store, ['a']);

    expect(store.get('rsc.data')).toEqual({ a: 1, b: 2 });
  });

  /**
   * Keeping what is on screen when a refresh cannot get through is right; saying nothing about it is not.
   *
   * The page goes on showing numbers from before the server went away, and looks exactly as current as it did a
   * second earlier. So the fact is published — `isStale` on every server-driven provider — and an author with
   * somewhere to put it can tell their visitor.
   */
  it('says the payload is stale when the server could not be reached, and takes it back when it can', async () => {
    const store = liveStore();
    fetchMock.mockRejectedValue(new Error('Failed to fetch'));

    await refreshRsc(store, ['a']);
    expect(store.get('rsc.stale')).toBe(true);
    expect(store.get('rsc.data'), 'the page lost the data it was showing').toEqual({ a: 1, b: 2 });

    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { a: 9 } }) });
    await refreshRsc(store, ['a']);

    expect(store.get('rsc.stale')).toBe(false);
    expect(store.get('rsc.data')).toEqual({ a: 9, b: 2 });
  });

  it('says so for an endpoint that answered badly, too', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.resolve({}) });

    await refreshRsc(store, ['a']);

    expect(store.get('rsc.stale')).toBe(true);
  });

  it('does nothing when RSC is not live for this render', async () => {
    const store = createStore<CommonState>({ rsc: { enabled: false, endpoint: '/_rsc' } });

    await refreshRsc(store);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('spends no request on a page with nothing to put the answer in, and keeps what it already had', async () => {
    const store = liveStore('home');

    await refreshRsc(store);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.get('rsc.data')).toEqual({ a: 1, b: 2 });
  });

  it('spends no request on a page it cannot name, nor on a store carrying no schema', async () => {
    await refreshRsc(liveStore(''));
    await refreshRsc(
      createStore<CommonState>({
        navigation: { currentPageId: 'blog' },
        rsc: { enabled: true, endpoint: '/_rsc' }
      } as unknown as CommonState)
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  /** Two windows asked for one after the other, the first answered last: the page shows the second. */
  it('writes the answer of the latest request, whatever order the answers land in', async () => {
    const store = liveStore();
    const answers: ((value: unknown) => void)[] = [];
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((resolve, reject) => {
          answers.push(resolve);
          init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        })
    );
    const answer = (index: number, serverData: Record<string, unknown>) =>
      answers[index]({ ok: true, json: () => Promise.resolve({ serverData }) });

    const first = refreshRsc(store, undefined, { window: '48h' });
    const second = refreshRsc(store, undefined, { window: '6h' });
    answer(1, { a: '6h' });
    answer(0, { a: '48h' });
    await Promise.all([first, second]);

    expect(store.get('rsc.data')).toEqual({ a: '6h' });
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted, 'the older request was not dropped').toBe(true);
    expect(store.get('rsc.stale'), 'a superseded request is no failure').toBe(false);
  });

  it('keeps an element asked for again over a whole payload asked for before it', async () => {
    const store = liveStore();
    const answers: ((value: unknown) => void)[] = [];
    fetchMock.mockImplementation(() => new Promise(resolve => answers.push(resolve)));

    const whole = refreshRsc(store);
    const own = refreshRsc(store, ['b']);
    // An element's own ask goes out at the end of the turn, with whatever else asked in it.
    await vi.waitFor(() => {
      expect(answers).toHaveLength(2);
    });
    answers[1]({ ok: true, json: () => Promise.resolve({ serverData: { b: 'new' } }) });
    await own;
    answers[0]({ ok: true, json: () => Promise.resolve({ serverData: { a: 'whole', b: 'old' } }) });
    await whole;

    expect(store.get('rsc.data')).toEqual({ a: 'whole', b: 'new' });
  });

  // A page's deferred sections each ask as they mount, in one turn: four on Plitzi's home were four requests for one
  // answer (2026-12-07). Asked together, they are one.
  it('asks for the elements that ask in one turn in one request, and says each is refreshing from the start', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { a: 1, b: 2 } }) });

    const asked = [refreshRsc(store, ['a']), refreshRsc(store, ['b'])];
    expect(store.get('rsc.refreshing')).toMatchObject({ a: true, b: true });
    await Promise.all(asked);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [[url]] = fetchMock.mock.calls as [string][];
    expect(new URL(url, 'https://x.test').searchParams.get('ids')?.split(',').sort()).toEqual(['a', 'b']);
    expect(store.get('rsc.data')).toMatchObject({ a: 1, b: 2 });
    expect(store.get('rsc.refreshing')).toEqual({});
  });

  it('sends nothing for an element cancelled before its turn ended', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: {} }) });

    const asked = refreshRsc(store, ['a']);
    cancelRsc(store, ['a']);
    await asked;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.get('rsc.refreshing')).toEqual({});
  });

  /**
   * A refresh because something changed: answered by the browser's cache or the page server's, it was the slice from
   * before the write. The header is what the page server reads; the URL stays the question, nothing added to it.
   */
  it('goes around every cache when asked fresh, without touching the question', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { b: 3 } }) });

    await refreshRsc(store, ['b'], { q: 'x' }, { fresh: true });
    await refreshRsc(store, ['b'], { q: 'x' });

    const [[freshUrl, freshInit], [plainUrl, plainInit]] = fetchMock.mock.calls as [string, RequestInit][];
    expect(freshUrl).toBe(plainUrl);
    expect(freshInit.cache).toBe('no-cache');
    expect(freshInit.headers).toMatchObject({ 'Cache-Control': 'no-cache' });
    expect(plainInit.cache).toBeUndefined();
    expect(plainInit.headers).not.toHaveProperty('Cache-Control');
  });

  it('does not take a cached request in flight for the fresh answer it was asked for', async () => {
    const store = liveStore();
    const answers: ((value: unknown) => void)[] = [];
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((resolve, reject) => {
          answers.push(resolve);
          init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        })
    );

    const cached = refreshRsc(store, ['b']);
    const fresh = refreshRsc(store, ['b'], undefined, { fresh: true });
    const again = refreshRsc(store, ['b']);
    answers[1]({ ok: true, json: () => Promise.resolve({ serverData: { b: 'now' } }) });
    await Promise.all([cached, fresh, again]);

    expect(fetchMock, 'a plain ask is answered by the fresh one in flight').toHaveBeenCalledTimes(2);
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(true);
    expect(store.get('rsc.data')).toEqual({ a: 1, b: 'now' });
  });

  it('asks once for a question already in flight', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { b: 3 } }) });

    await Promise.all([refreshRsc(store, ['b']), refreshRsc(store, ['b'])]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  /** A STOP: the request is dropped — the server hears the abort — and what was on screen stays, not stale. */
  it('cancels an element’s refresh and leaves its data as it was', async () => {
    const store = liveStore();
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        })
    );

    const asked = refreshRsc(store, ['b']);
    expect(store.get('rsc.refreshing')).toEqual({ b: true });

    cancelRsc(store, ['b']);
    await asked;

    expect(store.get('rsc.data')).toEqual({ a: 1, b: 2 });
    expect(store.get('rsc.stale')).toBeFalsy();
    expect(store.get('rsc.refreshing')).toEqual({});
  });

  /**
   * A navigation's last renders of the page it leaves: the route has moved, the old page's provider is still drawn,
   * and its bound input re-resolving against the new route asks for it — about the new address, which holds nothing.
   */
  it('asks nothing for an element of a page that is no longer on screen', async () => {
    const store = liveStore('deep');
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: {} }) });

    await refreshRsc(store, ['blogApi'], { slug: 'a-story' }, { fresh: true });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.get('rsc.data')).toEqual({ a: 1, b: 2 });
    expect(store.get('rsc.refreshing')).toBeUndefined();
  });

  it('names only the elements the page on screen holds', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { b: 3 } }) });

    await refreshRsc(store, ['deepApi', 'b']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(/[?&]ids=b(&|$)/);
    expect(fetchMock.mock.calls[0][0]).not.toContain('deepApi');
  });

  it('does not gate out the element asking for itself on a page that does have a provider', async () => {
    const store = liveStore();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ serverData: { blogApi: 9 } }) });

    await refreshRsc(store, ['blogApi']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.get('rsc.data')).toEqual({ a: 1, b: 2, blogApi: 9 });
  });
});

// A conversation's provider failed on the page server on every load, and the refresh the browser asked answered it:
// what the first paint lacked is kept, for a check to say.
describe('refreshRsc / deferred server elements', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const deferred = (id: string): Element => {
    const base = element(id, [], 'server');

    return { ...base, definition: { ...base.definition, defer: true } };
  };

  /** `news` waits for its record and not for its stars; `stars` waits for nothing. */
  const deferredSpace = {
    flat: {
      news: element('news', ['record', 'newsStars']),
      record: element('record', [], 'server'),
      newsStars: deferred('newsStars'),
      stars: element('stars', ['onlyStars']),
      onlyStars: deferred('onlyStars')
    },
    pages: ['news', 'stars']
  };

  const storeOn = (currentPageId: string, data: Record<string, unknown>) =>
    createStore<CommonState>({
      schema: deferredSpace,
      navigation: { currentPageId },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, data, location: currentRscLocation() }
    } as unknown as CommonState);

  const answering = (serverData: Record<string, unknown>) => (): Promise<unknown> =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({ serverData }) });

  it('keeps a deferred slice through a whole payload about the same address, which never answers it', async () => {
    const store = storeOn('news', { record: 'old', newsStars: 120 });
    fetchMock.mockImplementation(answering({ record: 'new' }));

    await refreshRsc(store);

    expect(store.get('rsc.data')).toEqual({ record: 'new', newsStars: 120 });
  });

  it('drops a deferred slice with the rest on a payload about another address', async () => {
    const store = storeOn('news', { record: 'old', newsStars: 120 });
    fetchMock.mockImplementation(answering({ record: 'other' }));

    await refreshRsc(store, undefined, undefined, { location: '/news?id=2' });

    expect(store.get('rsc.data')).toEqual({ record: 'other' });
    expect(store.get('rsc.location')).toBe('/news?id=2');
  });

  it('lets a deferred element’s own answer land though a whole payload about the same address was asked after it', async () => {
    const store = storeOn('news', {});
    const answers: ((value: unknown) => void)[] = [];
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((resolve, reject) => {
          answers.push(resolve);
          init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        })
    );

    const own = refreshRsc(store, ['newsStars']);
    const whole = refreshRsc(store);
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted, 'the whole payload cut it off').toBe(false);

    answers[1]({ ok: true, json: () => Promise.resolve({ serverData: { record: 'r' } }) });
    await whole;
    answers[0]({ ok: true, json: () => Promise.resolve({ serverData: { newsStars: 120 } }) });
    await own;

    expect(store.get('rsc.data')).toEqual({ record: 'r', newsStars: 120 });
  });

  it('drops an element’s answer about an address a newer whole payload has left, and keeps where the payload is for', async () => {
    const store = storeOn('news', {});
    const answers: ((value: unknown) => void)[] = [];
    fetchMock.mockImplementation(() => new Promise(resolve => answers.push(resolve)));
    const here = currentRscLocation();

    const own = refreshRsc(store, ['newsStars']);
    const away = refreshRsc(store, undefined, undefined, { location: '/news?id=3' });
    answers[1]({ ok: true, json: () => Promise.resolve({ serverData: { record: 'there' } }) });
    await away;
    answers[0]({ ok: true, json: () => Promise.resolve({ serverData: { newsStars: 120 } }) });
    await own;

    expect(store.get('rsc.data')).toEqual({ record: 'there' });
    expect(store.get('rsc.location'), `moved back to ${here}`).toBe('/news?id=3');
  });

  it('asks nothing for a page whose every server element is deferred, and says the payload is for here', async () => {
    const store = storeOn('stars', { onlyStars: 7, record: 'from before' });

    await refreshRsc(store);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.get('rsc.data'), 'the deferred slice of this address is kept').toEqual({ onlyStars: 7 });

    await refreshRsc(store, undefined, undefined, { location: '/stars?page=2' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.get('rsc.data')).toEqual({});
    expect(store.get('rsc.location')).toBe('/stars?page=2');
    expect(store.get('rsc.loaded')).toBe(true);
  });

  it('asks a deferred element by id like any other', async () => {
    const store = storeOn('stars', {});
    fetchMock.mockImplementation(answering({ onlyStars: 9 }));

    await refreshRsc(store, ['onlyStars']);

    expect(fetchMock.mock.calls[0][0] as string).toContain('ids=onlyStars');
    expect(store.get('rsc.data')).toEqual({ onlyStars: 9 });
  });
});

describe('a server element the page server could not resolve', () => {
  it('is kept with why, its first failure, though later answers come', () => {
    const store = createStore<CommonState>(() => ({}));
    noteRscFailures(store, { dmThread: { $failed: 'invalid_input — Invalid input: with' }, rooms: { list: [] } });
    noteRscFailures(store, { dmThread: { $failed: 'another' }, rooms: { $failed: 'down' } });

    expect(store.get('rsc.failures')).toEqual({ dmThread: 'invalid_input — Invalid input: with', rooms: 'down' });
  });
});
