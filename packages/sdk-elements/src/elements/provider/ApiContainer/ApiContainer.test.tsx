import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider, createStoreHook } from '@plitzi/nexus/react';
import { pConsole } from '@plitzi/sdk-shared/devTools';
import { invalidateAfterWrite, invalidateQueries } from '@plitzi/sdk-shared/queries';
import { RSC_FAILED_STATUS, RSC_FAILURE } from '@plitzi/sdk-shared/schema';

import { ApiContainer } from './ApiContainer';
import ElementContext from '../../../Element/ElementContext';
import useElementDataSource from '../../../Element/hooks/useElementDataSource';
import { elementEntry } from '../../../tests/elementTestUtils';

import type { CommonState, Log } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true },
    root: { baseElementId: '' }
  })
}));

/** What the provider says to its flows — `onApiSuccess` and `onApiError`, with what each carries. */
const interactionTrigger = vi.hoisted(() =>
  vi.fn<(id: string, action: string, payload: unknown) => Promise<void>>(() => Promise.resolve())
);

vi.mock('@plitzi/sdk-interactions', async importOriginal => {
  const { createContext } = await import('react');

  return {
    ...(await importOriginal<typeof import('@plitzi/sdk-interactions')>()),
    InteractionsContext: createContext({
      useInteractions: () => ({}),
      interactionsManager: { interactionTrigger }
    })
  };
});

describe('ApiContainer Tests', () => {
  it('Render Component', () => {
    const { baseElement } = render(
      <StoreProvider value={{}}>
        <ElementContext value={elementEntry('')}>
          <ApiContainer />
        </ElementContext>
      </StoreProvider>
    );

    expect(baseElement).toBeTruthy();
  });
});

/**
 * A server provider is answered through the RSC payload, never through the query cache — so a write that refreshed
 * only the cache (`runServerAction`, `webHook`, the `invalidateQueries` step) left it showing what it held before.
 */
describe('ApiContainer — a server provider refreshed by a write', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.history.pushState({}, '', '/');
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ serverData: { orders: { records: [2] } } })
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const element = (id: string, items: string[], runtime?: 'server') => ({
    id,
    attributes: {},
    definition: { type: id, label: id, rootId: 'home', items, styleSelectors: { base: '' }, runtime }
  });

  const renderProvider = (visible = true, refreshSeconds = 0, children?: ReactNode) => {
    // The slice of the common state a server provider reads: the page it is on, and the payload that answered it.
    const store = createStore<CommonState>({
      schema: { pages: ['home'], flat: { home: element('home', ['orders']), orders: element('orders', [], 'server') } },
      navigation: { currentPageId: 'home', routeParams: {}, queryParams: {} },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: { orders: { records: [1] } } }
    } as unknown as CommonState);
    const view = render(
      <StoreProvider store={store}>
        <ElementContext
          value={elementEntry('orders', {
            rootId: 'home',
            visible,
            definition: {
              rootId: 'home',
              label: 'Orders',
              type: 'apiContainer',
              styleSelectors: { base: '' },
              runtime: 'server'
            }
          })}
        >
          <ApiContainer connector="cms" resource="orders" refreshSeconds={refreshSeconds}>
            {children}
          </ApiContainer>
        </ElementContext>
      </StoreProvider>
    );

    return { store, view };
  };

  it('asks the server again, around its caches, for the containers a write names', async () => {
    const { store, view } = renderProvider();

    await act(() => invalidateAfterWrite({ mode: 'elements', fallback: 'all', elements: 'orders' }));

    await waitFor(() => expect(store.get('rsc.data')).toEqual({ orders: { records: [2] } }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('ids=orders');
    expect(init.cache).toBe('no-cache');
    view.unmount();
  });

  // Its template read what the visitor has just changed — a painted key, another workspace — so the server is asked
  // for the new address; the page as it hydrates, with the address it was drawn with, asks nothing.
  it('asks the server again when the address it is written to comes to another, and not before', async () => {
    const store = createStore<CommonState>({
      schema: { pages: ['home'], flat: { home: element('home', ['orders']), orders: element('orders', [], 'server') } },
      navigation: { currentPageId: 'home', routeParams: {}, queryParams: {} },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: { orders: { records: [1] } } }
    } as unknown as CommonState);
    const tree = (query: string) => (
      <StoreProvider store={store}>
        <ElementContext
          value={elementEntry('orders', {
            rootId: 'home',
            definition: {
              rootId: 'home',
              label: 'Orders',
              type: 'apiContainer',
              styleSelectors: { base: '' },
              runtime: 'server'
            }
          })}
        >
          <ApiContainer query={query} />
        </ElementContext>
      </StoreProvider>
    );
    const view = render(tree('https://api.example.test/orders?workspace=1'));
    view.rerender(tree('https://api.example.test/orders?workspace=1'));
    expect(fetchMock).not.toHaveBeenCalled();

    view.rerender(tree('https://api.example.test/orders?workspace=2'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain('ids=orders');
    view.unmount();
  });

  // A refresh answers a new object whether the data changed or not: what is drawn from the parts that did not change
  // must be handed the same objects, or every row of a list under the provider draws again for nothing.
  it('keeps what did not change of an answer as the same objects across a refresh', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ serverData: { orders: { records: [1] } } })
    });
    const seen: unknown[] = [];
    const Reader = () => {
      const dataSource = useElementDataSource({ sources: ['apiContainer_orders'] });
      seen.push((dataSource.apiContainer_orders as { records?: unknown } | undefined)?.records);

      return null;
    };
    const { view } = renderProvider(true, 0, <Reader />);
    const before = seen.at(-1);

    await act(() => invalidateAfterWrite({ mode: 'elements', fallback: 'all', elements: 'orders' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(async () => {
      await Promise.resolve();
    });

    expect(before).toEqual([1]);
    expect(
      seen.every(records => records === before),
      'every read of the records was the same array'
    ).toBe(true);
    view.unmount();
  });

  // A provider whose action had no render trigger said only "could not be reached"; the page server, while
  // developing, says why where the provider reads it.
  it('says why the page server could not resolve it, when it said', () => {
    const { useStore } = createStoreHook<{
      runtime?: { sources?: { apiContainer_orders?: { errorMessage?: string } } };
    }>();
    const Said = () => {
      const [message = ''] = useStore('runtime.sources.apiContainer_orders.errorMessage');

      return <span>{message}</span>;
    };
    const { store, view } = renderProvider(true, 0, <Said />);

    act(() => {
      store.set('rsc.data', { orders: { [RSC_FAILURE]: 'Action "orders" has no "render" trigger' } });
    });

    expect(view.queryByText('Action "orders" has no "render" trigger')).not.toBeNull();
    view.unmount();
  });

  // A dashboard's space page asks its space on the server: deleted, the address answered 404 and the flow that cleans
  // up after one never knew — `onApiError` said no status, where a browser request says it.
  it('says the status its address answered when it failed, to its flow, its bindings and its message', () => {
    const { useStore } = createStoreHook<{
      runtime?: { sources?: { apiContainer_orders?: { errorMessage?: string; status?: number } } };
    }>();
    const Said = () => {
      const [message = ''] = useStore('runtime.sources.apiContainer_orders.errorMessage');
      const [status] = useStore('runtime.sources.apiContainer_orders.status');

      return <span>{`${message} · ${String(status)}`}</span>;
    };
    const { store, view } = renderProvider(true, 0, <Said />);
    const logs: Log[] = [];
    const stopListening = pConsole.addListener(log => logs.push(log));
    interactionTrigger.mockClear();

    act(() => {
      store.set('rsc.data', { orders: { [RSC_FAILED_STATUS]: 404 } });
    });

    expect(interactionTrigger).toHaveBeenCalledWith('orders', 'onApiError', expect.objectContaining({ status: 404 }));
    expect(interactionTrigger).not.toHaveBeenCalledWith('orders', 'onApiSuccess', expect.anything());
    expect(view.queryByText('The data provider answered 404 · 404')).not.toBeNull();
    expect(logs).toEqual([
      expect.objectContaining({
        logType: 'warning',
        category: 'network',
        message: '"Orders" was left without its data',
        params: { event: 'orders', issues: [{ path: 'orders', message: 'The data provider answered 404' }] }
      })
    ]);
    stopListening();
    view.unmount();
  });

  // Why, while developing, and the status, everywhere: both said, why first.
  it('says why before the status when the page server said both', () => {
    const { useStore } = createStoreHook<{
      runtime?: { sources?: { apiContainer_orders?: { errorMessage?: string } } };
    }>();
    const Said = () => {
      const [message = ''] = useStore('runtime.sources.apiContainer_orders.errorMessage');

      return <span>{message}</span>;
    };
    const { store, view } = renderProvider(true, 0, <Said />);

    act(() => {
      store.set('rsc.data', { orders: { [RSC_FAILURE]: '/orders answered 404', [RSC_FAILED_STATUS]: 404 } });
    });

    expect(view.queryByText('/orders answered 404')).not.toBeNull();
    view.unmount();
  });

  it('keeps its children on the page being left while the next page’s payload is fetched', () => {
    const { store, view } = renderProvider(true, 0, <span>The orders</span>);
    expect(view.queryByText('The orders')).not.toBeNull();

    // The destination's payload lands before the route changes: this page is still the one on screen.
    act(() => {
      store.set('rsc.location', '/fighters/alondrissa');
      store.set('rsc.data', { fighter: { name: 'Alondrissa' } });
    });

    expect(view.queryByText('The orders')).not.toBeNull();
    view.unmount();
  });

  it('leaves one nobody can see for when it is shown', async () => {
    const { view } = renderProvider(false);

    await act(() => invalidateQueries());

    expect(fetchMock).not.toHaveBeenCalled();
    view.unmount();
  });

  it('polls through the caches: their lifetime is the staleness a deployment allows', async () => {
    vi.useFakeTimers();
    try {
      const { view } = renderProvider(true, 1);

      await act(() => vi.advanceTimersByTimeAsync(1000));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(init.cache).toBeUndefined();
      view.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  // A guest's page left out a provider waiting on `auth.isAuthenticated`; it said "could not be reached", and once the
  // visitor signed in nobody asked for it. Its `when` was read against the route and query params alone.
  it('waits on its `when`, read from the sources it names, and asks once it holds', async () => {
    const { useStore } = createStoreHook<{
      runtime?: { sources?: { apiContainer_orders?: { hasError?: boolean } } };
    }>();
    const Said = () => {
      const [hasError = false] = useStore('runtime.sources.apiContainer_orders.hasError');

      return <span>{hasError ? 'failed' : 'waiting'}</span>;
    };
    const store = createStore<CommonState>({
      schema: { pages: ['home'], flat: { home: element('home', ['orders']), orders: element('orders', [], 'server') } },
      navigation: { currentPageId: 'home', routeParams: {}, queryParams: {} },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: {} },
      runtime: { sources: { auth: { isAuthenticated: false } } }
    } as unknown as CommonState);
    const view = render(
      <StoreProvider store={store}>
        <ElementContext
          value={elementEntry('orders', {
            rootId: 'home',
            definition: {
              rootId: 'home',
              label: 'Orders',
              type: 'apiContainer',
              styleSelectors: { base: '' },
              runtime: 'server'
            }
          })}
        >
          <ApiContainer
            connector="cms"
            resource="orders"
            when={{ combinator: 'and', rules: [{ field: 'auth.isAuthenticated', operator: '=', value: true }] }}
          >
            <Said />
          </ApiContainer>
        </ElementContext>
      </StoreProvider>
    );

    expect(view.queryByText('waiting')).not.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => {
      store.set('runtime.sources.auth.isAuthenticated', true);
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain('ids=orders');
    view.unmount();
  });

  // The page was sent without it (`defer`): it draws as it does while a navigation's payload is on its way, asks for
  // its own answer once it is up, and draws its children with it.
  it('waits for its own answer when deferred, asks for it, and draws its children once it lands', async () => {
    const deferred = {
      ...element('orders', [], 'server'),
      definition: { ...element('orders', [], 'server').definition, defer: true }
    };
    const store = createStore<CommonState>({
      schema: { pages: ['home'], flat: { home: element('home', ['orders']), orders: deferred } },
      navigation: { currentPageId: 'home', routeParams: {}, queryParams: {} },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: {} }
    } as unknown as CommonState);
    const view = render(
      <StoreProvider store={store}>
        <ElementContext value={elementEntry('orders', { rootId: 'home', definition: deferred.definition })}>
          <ApiContainer connector="cms" resource="orders">
            <span>The orders</span>
          </ApiContainer>
        </ElementContext>
      </StoreProvider>
    );

    expect(view.queryByText('The orders')).toBeNull();
    await waitFor(() => expect(view.queryByText('The orders')).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain('ids=orders');
    expect(store.get('rsc.data')).toEqual({ orders: { records: [2] } });
    view.unmount();
  });

  // What its `when` waits on is the browser's to know — the visitor signed in — so a deferred provider asks only once it
  // holds, and until then is what the page server leaves out for it: not loading.
  it('asks for itself, deferred, only once its `when` holds', async () => {
    const deferred = {
      ...element('orders', [], 'server'),
      definition: { ...element('orders', [], 'server').definition, defer: true }
    };
    const store = createStore<CommonState>({
      schema: { pages: ['home'], flat: { home: element('home', ['orders']), orders: deferred } },
      navigation: { currentPageId: 'home', routeParams: {}, queryParams: {} },
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: {} },
      runtime: { sources: { auth: { isAuthenticated: false } } }
    } as unknown as CommonState);
    const view = render(
      <StoreProvider store={store}>
        <ElementContext value={elementEntry('orders', { rootId: 'home', definition: deferred.definition })}>
          <ApiContainer
            connector="cms"
            resource="orders"
            when={{ combinator: 'and', rules: [{ field: 'auth.isAuthenticated', operator: '=', value: true }] }}
          >
            <span>The orders</span>
          </ApiContainer>
        </ElementContext>
      </StoreProvider>
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => {
      store.set('runtime.sources.auth.isAuthenticated', true);
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain('ids=orders');
    view.unmount();
  });

  describe('deferred, with an input', () => {
    const deferred = {
      ...element('orders', [], 'server'),
      definition: { ...element('orders', [], 'server').definition, defer: true }
    };
    const storeFor = () =>
      createStore<CommonState>({
        schema: { pages: ['home'], flat: { home: element('home', ['orders']), orders: deferred } },
        navigation: { currentPageId: 'home', routeParams: {}, queryParams: {} },
        rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: {} }
      } as unknown as CommonState);
    const tree = (store: ReturnType<typeof storeFor>, country: string) => (
      <StoreProvider store={store}>
        <ElementContext value={elementEntry('orders', { rootId: 'home', definition: deferred.definition })}>
          <ApiContainer action="orders" input={{ country }}>
            <span>The orders</span>
          </ApiContainer>
        </ElementContext>
      </StoreProvider>
    );
    /** Requests answered by hand, each with what it was asked: `answer(i, data)`. */
    const held = () => {
      const answers: ((serverData: Record<string, unknown>) => void)[] = [];
      fetchMock.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((resolve, reject) => {
            answers.push(serverData => {
              resolve({ ok: true, json: () => Promise.resolve({ serverData }) });
            });
            init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
          })
      );

      return answers;
    };
    const asked = (index: number) =>
      new URL((fetchMock.mock.calls[index] as [string])[0], 'http://x.test').searchParams;

    // Asked by id alone, the page server read the input without the visitor's state, and it was asked again at once.
    it('asks once, with the input it holds', async () => {
      const answers = held();
      const view = render(tree(storeFor(), 'FR'));

      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      expect(asked(0).get('ids')).toBe('orders');
      expect(asked(0).get('country')).toBe('FR');

      await act(async () => {
        answers[0]({ orders: { country: 'FR' } });
        await Promise.resolve();
      });
      await waitFor(() => expect(view.queryByText('The orders')).not.toBeNull());
      expect(fetchMock).toHaveBeenCalledTimes(1);
      view.unmount();
    });

    // The request it replaces is aborted — here and on the server — and it waits for the newer answer, never drawing
    // empty between the two.
    it('asks over the request in flight when the input changes, and waits for the newer answer', async () => {
      held();
      const store = storeFor();
      const view = render(tree(store, 'FR'));
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

      view.rerender(tree(store, 'ES'));

      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      expect(asked(1).get('country')).toBe('ES');
      expect((fetchMock.mock.calls[0] as [string, RequestInit])[1].signal?.aborted, 'the first went on').toBe(true);
      await act(async () => {
        await Promise.resolve();
      });
      expect(view.queryByText('The orders'), 'drawn empty between the two requests').toBeNull();
      view.unmount();
    });
  });

  it('is not refreshed after it unmounts', async () => {
    const { view } = renderProvider();
    view.unmount();

    await act(() => invalidateQueries());

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
