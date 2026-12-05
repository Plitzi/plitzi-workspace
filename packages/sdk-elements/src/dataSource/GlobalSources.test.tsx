import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { AuthContext } from '@plitzi/sdk-auth';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import { setThemeMode } from '@plitzi/sdk-shared/theme/react';

import GlobalSources from './GlobalSources';
import useElementDataSource from '../Element/hooks/useElementDataSource';

import type { AuthContextValue } from '@plitzi/sdk-shared';

const navigation = {
  routeParams: {},
  queryParams: {},
  hostname: 'example.test',
  currentPageId: 'page-1'
};

const authValue = {
  authenticated: true,
  user: { accessToken: 'token-abc', details: { username: 'ada', email: 'ada@example.test' } }
} as unknown as AuthContextValue;

/** `provider` is the auth context's: the space's own, or the one the server that rendered it serves. */
const publishedSource = (
  path: 'runtime.sources.auth' | 'runtime.sources.theme',
  provider = 'basic'
): Record<string, unknown> => {
  let published: Record<string, unknown> = {};
  const Probe = () => {
    const [value = {}] = useCommonStore(path);
    published = value;

    return null;
  };

  render(
    <StoreProvider value={{ schema: { flat: {}, settings: {}, variables: [] }, pageDefinitions: {}, navigation }}>
      <AuthContext value={{ ...authValue, provider }}>
        <GlobalSources>
          <Probe />
        </GlobalSources>
      </AuthContext>
    </StoreProvider>
  );

  return published;
};

const authSourceFor = (provider: string): Record<string, unknown> => publishedSource('runtime.sources.auth', provider);

describe('GlobalSources — the theme source', () => {
  afterEach(() => {
    setThemeMode('system');
  });

  it('publishes the chosen theme and the colour it resolves to', () => {
    setThemeMode('dark');

    expect(publishedSource('runtime.sources.theme')).toEqual({ mode: 'dark', resolved: 'dark' });
  });

  /** `system` is not a colour: a URL built from `mode` would carry a word the API has no picture for. */
  it('resolves `system` to the scheme the machine reports', () => {
    expect(publishedSource('runtime.sources.theme')).toEqual({ mode: 'system', resolved: 'light' });
  });
});

describe('GlobalSources — the auth source', () => {
  it('publishes the signed-in identity on the built-in provider', () => {
    const auth = authSourceFor('basic');

    expect(auth.isAuthenticated).toBe(true);
    expect(auth.accessToken).toBe('token-abc');
    expect(auth.details).toMatchObject({ username: 'ada', email: 'ada@example.test' });
  });

  // The regression this pins: the source used to be built only for the literal provider name `basic`, so a space on
  // a registered provider bound `{{user.*}}` against an empty object while its visitor was signed in.
  it('publishes it the same way whatever provider the space declared', () => {
    for (const provider of ['custom', 'acme-oidc']) {
      const auth = authSourceFor(provider);

      expect(auth.isAuthenticated).toBe(true);
      expect(auth.accessToken).toBe('token-abc');
      expect(auth.details).toMatchObject({ username: 'ada' });
    }
  });

  it('publishes nothing when the space does not authenticate', () => {
    expect(authSourceFor('')).toEqual({});
  });
});

describe('GlobalSources — the computed source', () => {
  /**
   * Every computed value is evaluated again whenever the state changes, and a list comes out a new array each time.
   * Published as it came, every element reading one rendered again for a change to another value — on a whiteboard,
   * the hundred and sixty stars reading the favourites, for the tool in hand changing. This pins that it does not.
   */
  it('keeps a value that came out the same, so what reads it does not render again', () => {
    type Page = {
      schema: { flat: Record<string, never>; settings: { computed: Record<string, string> }; variables: unknown[] };
      pageDefinitions: Record<string, unknown>;
      navigation: typeof navigation;
      runtime: { state: { favourites: string[]; tool: string }; sources: Record<string, unknown> };
    };
    const store = createStore<Page>({
      schema: {
        flat: {},
        settings: { computed: { picked: '{{ state.favourites|sort }}', tool: '{{ state.tool }}' } },
        variables: []
      },
      pageDefinitions: {},
      navigation,
      runtime: { state: { favourites: ['b', 'a'], tool: 'pen' }, sources: {} }
    });
    let renders = 0;
    let picked: unknown;
    const Star = () => {
      renders += 1;
      picked = (useElementDataSource({ sources: ['computed.picked'] }).computed as { picked?: unknown } | undefined)
        ?.picked;

      return null;
    };

    render(
      <StoreProvider store={store}>
        <AuthContext value={authValue}>
          <GlobalSources>
            <Star />
          </GlobalSources>
        </AuthContext>
      </StoreProvider>
    );
    const first = picked;
    const before = renders;

    act(() => store.setState('runtime.state', { favourites: ['b', 'a'], tool: 'laser' }));

    expect(store.getPath('runtime.sources.computed.tool')).toBe('laser');
    expect(picked).toBe(first);
    expect(renders).toBe(before);

    act(() => store.setState('runtime.state', { favourites: ['c', 'a'], tool: 'laser' }));

    expect(picked).toEqual(['a', 'c']);
  });
});

describe('GlobalSources — the maintenance source', () => {
  const maintenanceOf = (render_: Record<string, unknown>) => {
    // What GlobalSources writes, typed as the store keeps it: one entry per global.
    const sources: Record<string, unknown> = {};
    const store = createStore({
      schema: { flat: {}, settings: {}, variables: [] },
      pageDefinitions: {},
      navigation,
      render: render_,
      runtime: { sources }
    });
    render(
      <StoreProvider store={store}>
        <AuthContext value={authValue}>
          <GlobalSources>{null}</GlobalSources>
        </AuthContext>
      </StoreProvider>
    );

    return store.getPath('runtime.sources.maintenance');
  };

  it('says what the space’s owner told its visitors, and when it is expected back — and only that it is open, when it is', () => {
    expect(
      maintenanceOf({
        maintenance: {
          since: '2026-12-05T10:00:00.000Z',
          until: '2026-12-05T11:00:00.000Z',
          message: 'Moving the oven'
        }
      })
    ).toEqual({
      on: true,
      since: '2026-12-05T10:00:00.000Z',
      until: '2026-12-05T11:00:00.000Z',
      message: 'Moving the oven'
    });
    expect(maintenanceOf({ maintenance: false })).toEqual({ on: false });
  });
});
