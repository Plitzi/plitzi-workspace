import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { RSC_DEFERRED } from '@plitzi/sdk-shared/schema';

import useRscData from './useRscData';
import { elementEntry } from '../../tests/elementTestUtils';
import ElementContext from '../ElementContext';

import type { StoreApi } from '@plitzi/nexus';
import type { CommonState, Element } from '@plitzi/sdk-shared';

/** The home page's list of boards, and a navigation to one of them — the order a navigation does things in. */
const HOME_ANSWER = { boards: ['one', 'two'] };

const makeStore = () =>
  createStore<CommonState>({
    schema: { pages: ['home', 'board'] },
    navigation: { currentPageId: 'home' },
    rsc: { enabled: true, loaded: true, location: '/', data: { gallery: HOME_ANSWER } }
  } as unknown as CommonState);

let seen: unknown[] = [];

const Probe = () => {
  const { elementData } = useRscData<{ boards: string[] }>();
  seen.push(elementData);

  return null;
};

const renderOn = (store: StoreApi<CommonState>, rootId: string) =>
  render(
    <StoreProvider store={store}>
      <ElementContext value={elementEntry('gallery', { rootId })}>
        <Probe />
      </ElementContext>
    </StoreProvider>
  );

const goTo = (path: string) => window.history.pushState({}, '', path);

describe('useRscData', () => {
  afterEach(() => {
    seen = [];
    goTo('/');
  });

  it('keeps what the page on its way out showed, while the payload is the destination’s', () => {
    goTo('/');
    const store = makeStore();
    renderOn(store, 'home');
    expect(seen.at(-1)).toEqual(HOME_ANSWER);

    // The destination's payload lands first, while the visitor is still here.
    act(() => {
      store.batch(() => {
        store.set('rsc.data', { board: { id: 'one' } });
        store.set('rsc.location', '/b/one');
      });
    });
    expect(seen.at(-1)).toEqual(HOME_ANSWER);

    // Then the route changes, and for a moment this page is still drawn under the next one's id.
    act(() => {
      goTo('/b/one');
      store.set('navigation.currentPageId', 'board');
    });
    expect(seen.at(-1)).toEqual(HOME_ANSWER);
    expect(seen).not.toContain(null);
  });

  it('shows a fresh answer for where it is, and nothing where the server answered nothing', () => {
    goTo('/');
    const store = makeStore();
    renderOn(store, 'home');

    act(() => {
      store.set('rsc.data', { gallery: { boards: ['three'] } });
    });
    expect(seen.at(-1)).toEqual({ boards: ['three'] });

    act(() => {
      store.set('rsc.data', {});
    });
    expect(seen.at(-1)).toBeNull();
  });

  it('never holds a layout’s element back: it is on every page', () => {
    goTo('/');
    const store = makeStore();
    renderOn(store, 'shell');

    act(() => {
      goTo('/b/one');
      store.batch(() => {
        store.set('navigation.currentPageId', 'board');
        store.set('rsc.location', '/b/one');
        store.set('rsc.data', { gallery: { boards: ['from the board page'] } });
      });
    });
    expect(seen.at(-1)).toEqual({ boards: ['from the board page'] });
  });
});

describe('useRscData / a deferred element', () => {
  const fetchMock = vi.fn();
  let states: { awaiting: boolean; elementData: unknown }[] = [];

  beforeEach(() => {
    goTo('/');
    states = [];
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const starsDefinition = (defer: boolean): Element['definition'] => ({
    rootId: 'home',
    label: 'stars',
    type: 'apiContainer',
    styleSelectors: { base: '' },
    runtime: 'server',
    ...(defer ? { defer: true } : {})
  });

  const storeWith = (defer: boolean) =>
    createStore<CommonState>({
      schema: {
        pages: ['home'],
        flat: {
          home: {
            id: 'home',
            attributes: {},
            definition: { rootId: 'home', label: 'home', type: 'page', items: ['stars'], styleSelectors: { base: '' } }
          },
          stars: { id: 'stars', attributes: {}, definition: starsDefinition(defer) }
        }
      },
      navigation: { currentPageId: 'home' },
      // The payload the page was sent with: for here, and without the deferred element.
      rsc: { enabled: true, endpoint: '/_rsc', loaded: true, location: '/', data: {} }
    } as unknown as CommonState);

  const StateProbe = () => {
    const { awaiting, elementData } = useRscData();
    states.push({ awaiting, elementData });

    return null;
  };

  const renderStars = (store: StoreApi<CommonState>, defer: boolean) =>
    render(
      <StoreProvider store={store}>
        <ElementContext value={elementEntry('stars', { rootId: 'home', definition: starsDefinition(defer) })}>
          <StateProbe />
        </ElementContext>
      </StoreProvider>
    );

  const answer = (serverData: Record<string, unknown>) =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({ serverData }) });

  it('is drawn waiting — as the server drew it — asks for itself once, and draws its answer when it lands', async () => {
    fetchMock.mockImplementation(() => answer({ stars: { count: 120 } }));
    const store = storeWith(true);
    renderStars(store, true);

    expect(states[0]).toEqual({ awaiting: true, elementData: null });
    await waitFor(() => expect(states.at(-1)).toEqual({ awaiting: false, elementData: { count: 120 } }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0] as string).toContain('ids=stars');
  });

  // Failed, or its `when` did not hold: from then on it is where an awaited element with no slice is — and it does not
  // ask again for the same address.
  it('stops waiting on an answer with nothing for it, and asks no more', async () => {
    fetchMock.mockImplementation(() => answer({}));
    renderStars(storeWith(true), true);

    await waitFor(() => expect(states.at(-1)).toEqual({ awaiting: false, elementData: null }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks again on the next address, which drops its last answer', async () => {
    fetchMock.mockImplementation(() => answer({ stars: { count: 1 } }));
    const store = storeWith(true);
    renderStars(store, true);
    await waitFor(() => expect(states.at(-1)?.elementData).toEqual({ count: 1 }));

    fetchMock.mockImplementation(() => answer({ stars: { count: 2 } }));
    act(() => {
      goTo('/?page=2');
      store.batch(() => {
        store.set('rsc.data', {});
        store.set('rsc.location', '/?page=2');
      });
    });
    expect(states.at(-1)?.awaiting).toBe(true);

    await waitFor(() => expect(states.at(-1)).toEqual({ awaiting: false, elementData: { count: 2 } }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // Slower than the page waits for, the page server sent the page without it and said so: it is deferred as one
  // declared so is, though it says nothing of its own.
  it('waits for, and asks for, an element the page server went without', async () => {
    fetchMock.mockImplementation(() => answer({ stars: { count: 120 } }));
    const store = storeWith(false);
    store.set('rsc.data', { stars: { [RSC_DEFERRED]: true } });
    renderStars(store, false);

    expect(states[0]).toEqual({ awaiting: true, elementData: null });
    await waitFor(() => expect(states.at(-1)).toEqual({ awaiting: false, elementData: { count: 120 } }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // A whole payload about the same address that went without it again is a new word: asked for again, once.
  it('asks again for each time the page server says it went without it', async () => {
    fetchMock.mockImplementation(() => answer({}));
    const store = storeWith(false);
    store.set('rsc.data', { stars: { [RSC_DEFERRED]: true } });
    renderStars(store, false);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(states.at(-1)?.awaiting).toBe(false));

    act(() => {
      store.set('rsc.data', { stars: { [RSC_DEFERRED]: true } });
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('never waits nor asks for itself when the page waits for it', () => {
    renderStars(storeWith(false), false);

    expect(states.every(state => !state.awaiting)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
