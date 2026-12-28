import { act, render } from '@testing-library/react';
import { createRef, useEffect } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { AuthContext } from '@plitzi/sdk-auth';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';

import NavigationProvider from './NavigationProvider';
import { SpacePartsContext } from '../Network/spaceParts';

import type { SpaceParts } from '../Network/spaceParts';
import type { AuthContextValue, SdkState, SpaceRedirect } from '@plitzi/sdk-shared';
import type { NetworkContextValue } from '@plitzi/sdk-shared/network/react';
import type { RefObject } from 'react';
import type { NavigateFunction } from 'react-router-dom';

const page = (id: string, attributes: Record<string, unknown>) => ({
  id,
  definition: { type: 'page' },
  attributes: { name: id, ...attributes }
});

/** A space's pages, as the router reads them: a sign-in, and its "not found" page. */
const spaceStore = (settings: Record<string, unknown>) =>
  createStore<Partial<SdkState>>({
    pageDefinitions: {
      'sign-in': page('sign-in', { slug: 'sign-in' }),
      'old-name': page('old-name', { slug: 'renamed' }),
      missing: page('missing', { pageType: 'notFound' })
    },
    schema: { pageFolders: [], variables: {}, flags: {}, settings }
  } as unknown as Partial<SdkState>); // The parts of the state the navigation reads.

/** Hands the test the router's `navigate`: what a link or a redirect after signing in calls. */
const Mover = ({ to }: { to: RefObject<NavigateFunction | null> }) => {
  const navigate = useNavigate();
  useEffect(() => {
    to.current = navigate;
  }, [to, navigate]);

  return null;
};

const visit = (settings: Record<string, unknown>, at = '/sign-in') => {
  const to = createRef<NavigateFunction>();
  render(
    <MemoryRouter initialEntries={[at]}>
      <StoreProvider store={spaceStore(settings)}>
        <NavigationProvider>
          <Mover to={to} />
        </NavigationProvider>
      </StoreProvider>
    </MemoryRouter>
  );

  return (path: string) => act(() => void to.current?.(path));
};

/** The browser's address, as far as the navigation reads it: where it is, and `assign` to load another. */
const browserAt = (assign: () => void) =>
  vi.stubGlobal('location', { href: 'http://localhost/sign-in', pathname: '/sign-in', search: '', hash: '', assign });

/**
 * A salon's owner signed in on the space's own page and was sent to her dashboard, `/eva/manage`: the router drew
 * "not found" — a tenant's pages are not the space's router's — for a page the server serves.
 */
describe('an address this router has no page for', () => {
  const assign = vi.fn();
  afterEach(() => {
    assign.mockReset();
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  it('is asked of the server, once, in a space that serves tenants', () => {
    browserAt(assign);
    const go = visit({ tenants: { brand: {} } });

    go('/eva/manage');
    go('/sign-in');
    go('/eva/manage');

    expect(assign.mock.calls).toEqual([['/eva/manage']]);
  });

  it('is drawn as "not found" here in a space that serves none', () => {
    browserAt(assign);
    visit({})('/nowhere');

    expect(assign).not.toHaveBeenCalled();
  });

  it('is the server’s own answer where the server sent it: never asked again', () => {
    browserAt(assign);
    visit({ tenants: { brand: {} } }, '/gone');

    expect(assign).not.toHaveBeenCalled();
  });
});

/**
 * Plitzi's own staff pages answer "not found" to whoever may not see them. Opened with a session past its time, the
 * server found nobody and sent that; the page renewed the session as it started, and stayed at "not found" until
 * somebody reloaded it.
 */
describe('an address the server answered "not found" to a visitor whose session the page then renewed', () => {
  const assign = vi.fn();
  beforeEach(() => {
    browserAt(assign);
  });

  afterEach(() => {
    assign.mockReset();
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  const openAt = (at: string, { sentTo, state = 'authenticated' }: { sentTo: 'nobody' | 'them'; state?: string }) =>
    render(
      <MemoryRouter initialEntries={[at]}>
        <StoreProvider store={spaceStore({})}>
          <NetworkContext
            value={
              { server: { authenticated: sentTo === 'them' } } as NetworkContextValue /* What the navigation reads. */
            }
          >
            <AuthContext
              value={
                {
                  authenticated: state === 'authenticated',
                  state,
                  user: { details: { id: 7 } }
                } as unknown as AuthContextValue /* What the navigation reads of a session. */
              }
            >
              <NavigationProvider>
                <i />
              </NavigationProvider>
            </AuthContext>
          </NetworkContext>
        </StoreProvider>
      </MemoryRouter>
    ).unmount();

  it('is asked of the server again, once', () => {
    openAt('/staff?tab=runs', { sentTo: 'nobody' });
    openAt('/staff?tab=runs', { sentTo: 'nobody' });

    expect(assign.mock.calls).toEqual([['/staff?tab=runs']]);
  });

  it('is not when the server knew them, nor while nobody is signed in', () => {
    openAt('/staff', { sentTo: 'them' });
    openAt('/staff', { sentTo: 'nobody', state: 'guest' });
    openAt('/staff', { sentTo: 'nobody', state: 'initLoading' });

    expect(assign).not.toHaveBeenCalled();
  });

  it('may be asked another time once the server has answered it with its page', () => {
    window.sessionStorage.setItem('plitzi:visitor-load:7:/sign-in', '1');
    openAt('/sign-in', { sentTo: 'them' });

    expect(window.sessionStorage.getItem('plitzi:visitor-load:7:/sign-in')).toBeNull();
  });
});

/** Where a test opens the space, and what it does there. */
type VisitAt = { from?: string; follow?: string; builder?: boolean };

/** Where the router is: what the visitor sees in the address bar. */
const Where = ({ at }: { at: { path: string } }) => {
  const { pathname } = useLocation();
  useEffect(() => {
    at.path = pathname;
  }, [at, pathname]);

  return null;
};

const members = {
  accessLevel: 'authenticated',
  unauthorizedBehaviour: 'redirect',
  unauthorizedPageRedirect: 'sign-in'
};

/** A visitor who just signed out on a page for members: where the router sends them. */
const signedOutOn = (homeFor: 'everyone' | 'members', signIn = 'sign-in') => {
  const at = { path: '' };
  const store = createStore<Partial<SdkState>>({
    pageDefinitions: {
      home: {
        id: 'home',
        definition: { type: 'page' },
        attributes: { name: 'home', slug: '', default: true, ...(homeFor === 'members' ? members : {}) }
      },
      account: {
        id: 'account',
        definition: { type: 'page' },
        attributes: { name: 'account', slug: 'account', ...members, unauthorizedPageRedirect: signIn }
      },
      'sign-in': page('sign-in', { slug: 'sign-in' })
    },
    schema: { pageFolders: [], variables: {}, flags: {}, settings: {} }
  } as unknown as Partial<SdkState>); // The parts of the state the navigation reads.
  render(
    <MemoryRouter initialEntries={['/account']}>
      <StoreProvider store={store}>
        <AuthContext
          value={
            {
              authenticated: false,
              signedOutHere: true
            } as AuthContextValue /* What the navigation reads of a session that just ended here. */
          }
        >
          <NavigationProvider>
            <Where at={at} />
          </NavigationProvider>
        </AuthContext>
      </StoreProvider>
    </MemoryRouter>
  );

  return at.path;
};

/**
 * Signing out on a members' page sent the visitor to sign in again — the page's own redirect, meant for a guest who
 * asked for it — instead of the site they now visit as a guest.
 */
describe('a visitor who signs out on a page for members', () => {
  it('goes home, a guest', () => {
    expect(signedOutOn('everyone')).toBe('/');
  });

  // Plitzi's website: its members' pages send a guest to the shared sign-in, on another origin.
  it('goes home too where the page sends guests to a sign-in on another site', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { href: 'http://localhost/account', pathname: '/account', search: '', hash: '', assign });

    expect(signedOutOn('everyone', 'https://auth.example.com/')).toBe('/');
    expect(assign).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('is sent where the page says when the home is for members too', () => {
    expect(signedOutOn('members')).toBe('/sign-in');
  });
});

/**
 * A space sent in parts, under maintenance: a link followed on its maintenance page fetched the parts and the server
 * data of the page it names — refused, nothing of the space runs — and drew the maintenance page without its data.
 */
describe('a space under maintenance', () => {
  /** The space opened at `from`, under maintenance or not; `follow` is a link followed once it is on screen. */
  const visitAt = (maintenance: boolean, { from = '/', follow, builder = false } = {} as VisitAt) => {
    const at = { path: '' };
    // Only the maintenance page is held, as a page server sends it: every other page's parts are fetched first.
    const held = new Set(['closed']);
    const ensure = vi.fn((pageId: string) => {
      held.add(pageId);

      return Promise.resolve(true);
    });
    const parts: SpaceParts = { need: pageId => (held.has(pageId) ? 'held' : 'fetch'), ensure };
    const store = createStore<Partial<SdkState>>({
      pageDefinitions: {
        home: page('home', { slug: '', default: true }),
        'sign-in': page('sign-in', { slug: 'sign-in' }),
        closed: page('closed', { pageType: 'maintenance' })
      },
      schema: { pageFolders: [], variables: {}, flags: {}, settings: {} },
      render: { builder, ...(maintenance ? { maintenance: { since: '2026-12-05T10:00:00.000Z' } } : {}) },
      rsc: { enabled: false }
    } as unknown as Partial<SdkState>); // The parts of the state the navigation reads.
    render(
      <MemoryRouter initialEntries={[from]}>
        <StoreProvider store={store}>
          <SpacePartsContext value={parts}>
            <NavigationProvider>
              <Where at={at} />
            </NavigationProvider>
          </SpacePartsContext>
        </StoreProvider>
      </MemoryRouter>
    );
    if (follow) {
      act(() => {
        (store.get('navigation.navigate') as (url: string) => void)(follow);
      });
    }

    return { at: at.path, where: at, ensure, shown: store.get('navigation.currentPageId') };
  };

  it('is drawn at the home’s address, whatever address was asked', () => {
    expect(visitAt(true, { from: '/sign-in?next=%2Faccount#form' })).toMatchObject({ at: '/', shown: 'closed' });
  });

  it('keeps the address where it is when a link is followed, fetching nothing of the page it names', () => {
    const followed = visitAt(true, { follow: '/sign-in' });

    expect(followed).toMatchObject({ at: '/', shown: 'closed' });
    expect(followed.ensure).not.toHaveBeenCalled();
  });

  // The builder draws every page to work on them, at their own addresses.
  it('moves nothing in the builder’s canvas', () => {
    expect(visitAt(true, { from: '/sign-in', builder: true }).at).toBe('/sign-in');
  });

  it('out of maintenance, opens where it was asked and fetches a page’s parts before it goes', async () => {
    // Drawn once its parts arrived: the address is read then.
    const { where } = visitAt(false, { from: '/sign-in' });
    await act(() => Promise.resolve());

    expect(where.path).toBe('/sign-in');

    const { ensure } = visitAt(false, { follow: '/sign-in' });
    await act(() => Promise.resolve());

    expect(ensure).toHaveBeenCalledWith('sign-in');
  });
});

/**
 * A link to a section of the page on screen that says how it scrolls is the router's, not the browser's: it lands at
 * once — never after a view transition or the page's server data, neither of which a section brings.
 */
describe('a section of the page on screen', () => {
  const At = ({ at }: { at: { address: string } }) => {
    const { pathname, hash } = useLocation();
    at.address = `${pathname}${hash}`;

    return null;
  };

  const spaceAt = ({ maintenance = false, viewTransitions = false, rsc = false } = {}) =>
    createStore<Partial<SdkState>>({
      pageDefinitions: {
        home: page('home', { slug: '', default: true }),
        pricing: page('pricing', { slug: 'pricing' }),
        closed: page('closed', { pageType: 'maintenance' })
      },
      schema: { pageFolders: [], variables: {}, flags: {}, settings: { viewTransitions } },
      render: maintenance ? { maintenance: { since: '2026-12-05T10:00:00.000Z' } } : {},
      rsc: { enabled: rsc }
    } as unknown as Partial<SdkState>); // The parts of the state the navigation reads.

  const go = (store: ReturnType<typeof spaceAt>, url: string) =>
    act(() => {
      (store.get('navigation.navigate') as (url: string, how?: object) => void)(url, {
        scroll: { behavior: 'smooth', block: 'center' }
      });
    });

  const followAt = (from: string, url: string, options: Parameters<typeof spaceAt>[0]) => {
    const at = { address: '' };
    const store = spaceAt(options);
    render(
      <MemoryRouter initialEntries={[from]}>
        <StoreProvider store={store}>
          <NavigationProvider>
            <At at={at} />
          </NavigationProvider>
        </StoreProvider>
      </MemoryRouter>
    );
    go(store, url);

    return { at: at.address, pending: store.get('navigation.pendingLocation') };
  };

  const startViewTransition = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    Object.assign(document, { startViewTransition });
    startViewTransition.mockClear();
  });

  afterEach(() => {
    Reflect.deleteProperty(document, 'startViewTransition');
    vi.unstubAllGlobals();
  });

  it.each([
    ['by its fragment', '/pricing', '#plans', '/pricing#plans'],
    ['by the page’s own address', '/pricing', '/pricing#plans', '/pricing#plans'],
    ['on the home', '/', '#plans', '/#plans']
  ])('is landed on at once, named %s', (_name, from, url, at) => {
    expect(followAt(from, url, { viewTransitions: true, rsc: true })).toEqual({ at, pending: '' });
    expect(startViewTransition).not.toHaveBeenCalled();
  });

  it('is landed on under maintenance too, on the page that says so', () => {
    expect(followAt('/', '#contact', { maintenance: true }).at).toBe('/#contact');
  });

  it('another page’s section is still a move between pages', () => {
    followAt('/', '/pricing#plans', { viewTransitions: true });

    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });

  it('is scrolled to in a widget, which has no router', () => {
    const store = createStore<Partial<SdkState>>({
      pageDefinitions: { home: page('home', { slug: '', default: true }) },
      schema: { pageFolders: [], variables: {}, flags: {}, settings: {} },
      render: { renderMode: 'widget' }
    } as unknown as Partial<SdkState>); // The parts of the state the navigation reads.
    render(
      <StoreProvider store={store}>
        <NavigationProvider>
          <section id="plans" />
        </NavigationProvider>
      </StoreProvider>
    );
    const scrollIntoView = vi.fn();
    Object.assign(document.getElementById('plans') ?? {}, { scrollIntoView });
    go(store, '#plans');

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
  });
});

/** A page that moved: a link kept in the space, or the address typed, opens it where it is now. */
describe("an address one of the space's redirects leads on from", () => {
  const At = ({ seen }: { seen: string[] }) => {
    const { pathname, search, hash } = useLocation();
    useEffect(() => {
      seen.push(`${pathname}${search}${hash}`);
    }, [seen, pathname, search, hash]);

    return null;
  };

  const drawAt = (at: string, redirects: SpaceRedirect[]) => {
    const seen: string[] = [];
    const store = spaceStore({ redirects });
    const { container } = render(
      <MemoryRouter initialEntries={[at]}>
        <StoreProvider store={store}>
          <NavigationProvider>
            <At seen={seen} />
          </NavigationProvider>
        </StoreProvider>
      </MemoryRouter>
    );

    return { seen, store, container };
  };

  const replace = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('location', {
      href: 'http://localhost/',
      pathname: '/',
      search: '',
      hash: '',
      assign: vi.fn(),
      replace
    });
  });

  afterEach(() => {
    replace.mockReset();
    vi.unstubAllGlobals();
  });

  it('opens the page where it is now, with the query and the section asked for', () => {
    expect(drawAt('/login?utm=x#form', [{ from: '/login', to: 'sign-in' }]).seen).toEqual(['/sign-in?utm=x#form']);
    expect(replace).not.toHaveBeenCalled();
  });

  it('follows a link there at once, never through the old address', async () => {
    const { seen, store } = drawAt('/sign-in', [{ from: '/login', to: 'sign-in#form' }]);
    await act(async () => {
      store.get('navigation.navigate')?.('/login');
      await Promise.resolve();
    });

    expect(seen).toEqual(['/sign-in', '/sign-in#form']);
  });

  it('leaves the router for another site, and for an address of this one it has no page for', () => {
    drawAt('/docs/a', [{ from: '/docs/*', to: 'https://docs.example/{{*}}' }]);
    drawAt('/menu', [{ from: '/menu', to: '/files/menu.pdf' }]);

    expect(replace.mock.calls).toEqual([['https://docs.example/a'], ['/files/menu.pdf']]);
  });

  it('draws the page of an address that has one, whatever a redirect says', () => {
    expect(drawAt('/sign-in', [{ from: '/sign-in', to: 'https://other.example' }]).seen).toEqual(['/sign-in']);
    expect(replace).not.toHaveBeenCalled();
  });

  it('opens a page that moved at its address, asked for by the id it shares with the old one', async () => {
    const renamed = [{ from: '/old-name', to: 'old-name' }];
    expect(drawAt('/old-name', renamed).seen).toEqual(['/renamed']);
    expect(drawAt('/old-name', [{ from: '/login', to: 'sign-in' }]).seen).toEqual(['/old-name']);

    const { seen, store } = drawAt('/sign-in', renamed);
    await act(async () => {
      store.get('navigation.navigate')?.('/old-name');
      await Promise.resolve();
    });

    expect(seen).toEqual(['/sign-in', '/renamed']);
  });

  it("leaves an address nothing leads from to the space's 404 page", () => {
    expect(drawAt('/nowhere', [{ from: '/login', to: 'sign-in' }]).seen).toEqual(['/nowhere']);
  });
});
