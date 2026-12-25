import { describe, expect, it } from 'vitest';

import { matchPath } from './matchPath';
import {
  getPageFullPath,
  getPaths,
  getSlugParams,
  matchRoutePath,
  navigationTarget,
  notFoundPageFor,
  pageChoices,
  routeParamsOf
} from './routes';

import type { Path } from './routes';
import type { Element, PageFolder } from '../types';

const page = (id: string, attributes: Record<string, unknown>): Element => ({
  id,
  attributes: { default: false, folder: '', ...attributes },
  definition: { rootId: id, label: 'Page', type: 'page', items: [], styleSelectors: { base: '' } }
});

const folders: PageFolder[] = [
  { id: 'analytics', name: 'Analytics', slug: 'analytics', parentId: '' },
  { id: 'reports', name: 'Reports', slug: 'reports', parentId: 'analytics' }
];

const pages: Record<string, Element> = {
  home: page('home', { slug: '', default: true }),
  overview: page('overview', { slug: '', folder: 'analytics' }),
  audience: page('audience', { slug: 'audience', folder: 'analytics' }),
  run: page('run', { slug: ':runId', folder: 'reports' }),
  reportsIndex: page('reportsIndex', { slug: '', folder: 'reports' })
};

describe('routes', () => {
  it('addresses a page with no slug inside a folder at the folder itself', () => {
    expect(getPageFullPath(pages, folders, 'overview', true)).toBe('/analytics');
    expect(getPageFullPath(pages, folders, 'reportsIndex', true)).toBe('/analytics/reports');
    expect(getPageFullPath(pages, folders, 'audience', true)).toBe('/analytics/audience');
  });

  it('routes the folder address to its index page and a deeper one to its own', () => {
    const paths = getPaths(pages, folders);

    expect(matchRoutePath(paths, '/analytics', false).pageId).toBe('overview');
    expect(matchRoutePath(paths, '/analytics/audience', false).pageId).toBe('audience');
    expect(matchRoutePath(paths, '/analytics/reports', false).pageId).toBe('reportsIndex');
    expect(matchRoutePath(paths, '/analytics/reports/42', false).pageId).toBe('run');
  });

  const sloppySlug = page('sloppy', { slug: 'au//dience', folder: 'analytics' });

  it('reads a page id written as a path, never as a protocol-relative URL', () => {
    expect(getPageFullPath(pages, folders, '/audience', true)).toBe('/analytics/audience');
    expect(getPageFullPath(pages, folders, '//audience', true)).toBe('/analytics/audience');
    // Not a page id at all: taken as the path it already is, slashes collapsed.
    expect(getPageFullPath(pages, folders, '/analytics/audience', true)).toBe('/analytics/audience');
    expect(getPageFullPath(pages, folders, '//nowhere', true)).toBe('/nowhere');
    // The memory of the home page is the same: `/` must stay `/`, the router's home, not leave as `//`.
    expect(getPageFullPath(pages, folders, '/', true)).toBe('/');
  });

  it('collapses runaway slashes in the folder branch too', () => {
    expect(getPageFullPath({ ...pages, sloppy: sloppySlug }, folders, 'sloppy', true)).toBe('/analytics/au/dience');
    expect(getPageFullPath(pages, folders, '/run/42', true)).toBe('/run/42');
  });

  // The string form is an address somebody reads — the builder shows it — so a dynamic segment stays as written;
  // `:param` is the router's spelling, and only the route table is for the router.
  it('keeps a dynamic segment as authored in the string form, and as the router reads it in the table', () => {
    const post = page('post', { slug: 'post/{{slug}}' });

    expect(getPageFullPath({ ...pages, post }, folders, 'post', true)).toBe('/post/{{slug}}');
    expect(getPageFullPath({ ...pages, post }, folders, 'post')).toEqual({ '/post/:slug': 'post', '/post': 'post' });
  });

  it('keeps the object form on normalized paths', () => {
    expect(getPageFullPath(pages, folders, 'audience')).toEqual({
      '/analytics/audience': 'audience',
      '/audience': 'audience'
    });
  });

  it('routes a page whose slug declares more than one param', () => {
    const archive = page('archive', { slug: 'blog/{{year}}/{{slug}}' });
    const match = matchRoutePath(getPaths({ ...pages, archive }, folders), '/blog/2026/hello', false);

    expect(match.pageId).toBe('archive');
    expect(match.pathMatch?.params).toEqual({ year: '2026', slug: 'hello' });
  });

  it('reads the params a slug declares, in either spelling', () => {
    expect(getSlugParams('blog/{{year}}/{{slug}}')).toEqual(['year', 'slug']);
    expect(getSlugParams(':spaceId/update/*')).toEqual(['spaceId']);
    expect(getSlugParams('about')).toEqual([]);
  });
});

/**
 * A flow's `navigate` to a page, which has to land where a link to the same page does.
 *
 * It resolved the page's own slug and nothing else, so a page in a folder lost the folder — `/audience` rather than
 * `/analytics/audience` — and a folder's index page, whose slug is empty, went to the home page.
 */
describe('the maintenance page', () => {
  const space: Record<string, Element> = {
    home: page('home', { slug: '', default: true }),
    closed: page('closed', { slug: 'closed', pageType: 'maintenance' }),
    missing: page('missing', { pageType: 'notFound' })
  };

  it('is no page to visit where visitors are served: its address is answered as an unknown one', () => {
    const served = getPaths(space, [], false, true);

    expect(served.map(path => path.pageId)).not.toContain('closed');
    expect(matchRoutePath(served, '/closed', false).pageId).toBe('missing');
  });

  it('is opened by the builder’s canvas, to be designed', () => {
    expect(matchRoutePath(getPaths(space, [], false, false), '/closed', false).pageId).toBe('closed');
  });
});

describe('navigationTarget', () => {
  it('goes to a page in a folder at its full path, as a link to it does', () => {
    expect(navigationTarget(pages, folders, 'audience')).toBe('/analytics/audience');
    expect(navigationTarget(pages, folders, 'audience')).toBe(getPageFullPath(pages, folders, 'audience', true));
  });

  it('goes to a folder\u2019s index page at the folder, not at the home page', () => {
    expect(navigationTarget(pages, folders, 'overview')).toBe('/analytics');
    expect(navigationTarget(pages, folders, 'reportsIndex')).toBe('/analytics/reports');
  });

  it('goes home for the home page, and takes anything that is not a page as the path it is', () => {
    expect(navigationTarget(pages, folders, 'home')).toBe('/');
    expect(navigationTarget(pages, folders, '/somewhere/else')).toBe('/somewhere/else');
  });

  it('goes to a section of a page, the fragment kept for the router to scroll to', () => {
    expect(navigationTarget(pages, folders, 'audience#plans')).toBe('/analytics/audience#plans');
    expect(navigationTarget(pages, folders, 'home#plans')).toBe('/#plans');
    expect(navigationTarget(pages, folders, '/somewhere#plans')).toBe('/somewhere#plans');
  });
});

/**
 * Which page a visitor gets, decided from `authenticated` — once on the server, which answers with a 302 or the page,
 * and again in the browser, which must reach the same answer or the page it hydrates is not the one it shows.
 *
 * `public` is a GUEST page, not "anyone": a signed-in visitor is refused it, and sent on where the page says.
 */
describe('who may see a page', () => {
  const access: Record<string, Element> = {
    home: page('home', { slug: '', default: true }),
    signIn: page('signIn', {
      slug: 'sign-in',
      accessLevel: 'public',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: 'dashboard'
    }),
    dashboard: page('dashboard', {
      slug: 'dashboard',
      folder: 'analytics',
      accessLevel: 'authenticated',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: 'signIn'
    }),
    welcome: page('welcome', { slug: 'welcome', accessLevel: 'public' }),
    account: page('account', {
      slug: 'account',
      accessLevel: 'authenticated',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: '{{authUrl}}/'
    })
  };

  const match = (pathName: string, authenticated: boolean, previewMode = true) =>
    matchRoutePath(getPaths(access, folders, authenticated, previewMode), pathName, authenticated);

  // Two pages for members naming each other sent a guest round until the browser gave up.
  it('refuses, rather than send a visitor round in a circle', () => {
    const members = (to: string) => ({
      accessLevel: 'authenticated',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: to
    });
    const pages = {
      one: page('one', { slug: 'one', ...members('two') }),
      two: page('two', { slug: 'two', ...members('one') }),
      self: page('self', { slug: 'self', ...members('self') }),
      into: page('into', { slug: 'into', ...members('one') }),
      out: page('out', { slug: 'out', ...members('gate') }),
      gate: page('gate', { slug: 'gate', ...members('open') }),
      open: page('open', { slug: 'open' })
    };
    const ask = (path: string) => matchRoutePath(getPaths(pages, [], false), path, false).action;

    ['/one', '/two', '/self', '/into'].forEach(path => {
      expect(ask(path).type, path).toBe('accessDenied');
    });
    expect(ask('/out')).toEqual({ type: 'redirect', path: '/gate' });
  });

  it('walks folders inside each other in a circle once', () => {
    const circle = [
      { id: 'a', name: 'A', slug: 'a', parentId: 'b' },
      { id: 'b', name: 'B', slug: 'b', parentId: 'a' }
    ];

    expect(getPageFullPath({ in: page('in', { slug: 'in', folder: 'a' }) }, circle, 'in', true)).toBe('/b/a/in');
  });

  it('sends a signed-in visitor away from a guest page, to the full path of the page it names', () => {
    expect(match('/sign-in', true).action).toEqual({ type: 'redirect', path: '/analytics/dashboard' });
  });

  it('shows a guest page to a guest', () => {
    expect(match('/sign-in', false)).toMatchObject({ action: { type: 'normal' }, pageId: 'signIn' });
  });

  it('refuses a guest page that names nowhere to go, rather than showing it to a signed-in visitor', () => {
    expect(match('/welcome', true).action).toEqual({ type: 'accessDenied', path: undefined });
    expect(match('/welcome', false)).toMatchObject({ action: { type: 'normal' }, pageId: 'welcome' });
  });

  it('sends a guest away from a signed-in page, and lets a signed-in visitor through', () => {
    expect(match('/analytics/dashboard', false).action).toEqual({ type: 'redirect', path: '/sign-in' });
    expect(match('/analytics/dashboard', true)).toMatchObject({ action: { type: 'normal' }, pageId: 'dashboard' });
  });

  // Resolved by the provider against the space's variables; run through the page resolver it became `/{{authUrl}}`.
  it('keeps an off-site destination as written, for the provider to resolve', () => {
    expect(match('/account', false).action).toEqual({ type: 'redirect', path: '{{authUrl}}/' });
  });

  it('opens every page in the builder, where nobody is being kept out', () => {
    expect(match('/sign-in', true, false)).toMatchObject({ action: { type: 'normal' }, pageId: 'signIn' });
    expect(match('/analytics/dashboard', false, false)).toMatchObject({
      action: { type: 'normal' },
      pageId: 'dashboard'
    });
  });

  /**
   * One address, two pages: the guest's landing and the signed-in home. Neither redirects — the address picks between
   * them — so what decides the page is `authenticated` alone, and the server and the browser have to agree on it.
   */
  it('picks between two pages at one address without redirecting either visitor', () => {
    const shared: Record<string, Element> = {
      landing: page('landing', {
        slug: '',
        default: true,
        accessLevel: 'public',
        unauthorizedBehaviour: 'redirect',
        unauthorizedPageRedirect: 'app'
      }),
      app: page('app', {
        slug: '',
        accessLevel: 'authenticated',
        unauthorizedBehaviour: 'redirect',
        unauthorizedPageRedirect: '{{authUrl}}/'
      })
    };
    const at = (authenticated: boolean) => matchRoutePath(getPaths(shared, [], authenticated), '/', authenticated);

    expect(at(false)).toMatchObject({ action: { type: 'normal' }, pageId: 'landing' });
    expect(at(true)).toMatchObject({ action: { type: 'normal' }, pageId: 'app' });
  });
});

/**
 * A space serving tenants has two sites at its addresses: the product's, at its own address, and each tenant's,
 * under the tenant's. Each page says which it is of (`tenant`, or its folder's), and an address draws the page of
 * the site asked for — the product's home and a tenant's home are both `/`.
 */
describe('the product and its tenants at one address', () => {
  const sites: PageFolder[] = [
    { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
    { id: 'account', name: 'Account', slug: '' }
  ];
  const twoSites: Record<string, Element> = {
    product: page('product', { slug: '', default: true, tenant: 'none' }),
    salon: page('salon', { slug: '', default: true, tenant: 'required' }),
    today: page('today', { slug: '', folder: 'dashboard' }),
    signIn: page('signIn', { slug: 'sign-in', folder: 'account' }),
    salonSignIn: page('salonSignIn', { slug: 'sign-in', tenant: 'required' }),
    join: page('join', { slug: 'join', tenant: 'none' }),
    notFound: page('notFound', { pageType: 'notFound' })
  };
  const at = (address: string, underTenant: boolean) =>
    matchRoutePath(getPaths(twoSites, sites, false, true, underTenant), address, false);

  it("draws the tenant's home under a tenant, and the product's at the space's own address", () => {
    expect(at('/', true)).toMatchObject({ action: { type: 'normal' }, pageId: 'salon' });
    expect(at('/', false)).toMatchObject({ action: { type: 'normal' }, pageId: 'product' });
  });

  it("serves a folder's pages to its folder's audience alone, and the other site answers its 404", () => {
    expect(at('/manage', true).pageId).toBe('today');
    expect(at('/manage', false)).toMatchObject({ action: { type: 'notFound' }, pageId: 'notFound' });
    expect(at('/join', true)).toMatchObject({ action: { type: 'notFound' }, pageId: 'notFound' });
  });

  it("draws a shared page at both, and a tenant's own over it where it has one", () => {
    expect(at('/sign-in', false).pageId).toBe('signIn');
    expect(at('/sign-in', true).pageId).toBe('salonSignIn');
  });

  it('routes every page where nobody says where the request is — the canvas, which opens a page by its id', () => {
    expect(matchRoutePath(getPaths(twoSites, sites), '/join', false).pageId).toBe('join');
    expect(matchRoutePath(getPaths(twoSites, sites), '/today', false).pageId).toBe('today');
  });
});

/**
 * An address no page answers is not found: answered with a 404, and with the space's own page for it — one whose slug
 * is `*` — when it declares one. It used to be sent to the home page, which told a crawler every typo was the home page.
 */
describe('an address no page answers', () => {
  it('is not found, with no page, in a space that declares none', () => {
    expect(matchRoutePath(getPaths(pages, folders), '/nope', false)).toEqual({
      action: { type: 'notFound', path: undefined },
      pathMatch: undefined
    });
  });

  const withNotFound: Record<string, Element> = {
    ...pages,
    notFound: page('notFound', { pageType: 'notFound' }),
    reportsNotFound: page('reportsNotFound', { pageType: 'notFound', folder: 'reports' })
  };
  const paths = getPaths(withNotFound, folders);

  it('is the space’s own page, after every other — `/*` matches `/` too', () => {
    expect(matchRoutePath(paths, '/', false)).toMatchObject({ action: { type: 'normal' }, pageId: 'home' });
    expect(matchRoutePath(paths, '/analytics/audience', false).pageId).toBe('audience');
    expect(matchRoutePath(paths, '/nope', false)).toMatchObject({ action: { type: 'notFound' }, pageId: 'notFound' });
  });

  it('is the deepest folder’s own, when it has one', () => {
    expect(matchRoutePath(paths, '/analytics/reports/42', false).pageId).toBe('run');
    expect(matchRoutePath(paths, '/analytics/reports/42/x', false)).toMatchObject({
      action: { type: 'notFound' },
      pageId: 'reportsNotFound'
    });
    expect(matchRoutePath(paths, '/analytics/nope', false).pageId).toBe('notFound');
  });

  // A back-office's path told whoever probed it that something was there: refused, it answers as a typo does.
  it('is what a page answers whoever it is not for, when it says to answer as if it did not exist', () => {
    const hiding: Record<string, Element> = {
      ...withNotFound,
      staff: page('staff', { slug: 'staff', accessLevel: 'authenticated', unauthorizedBehaviour: 'notFound' })
    };

    expect(matchRoutePath(getPaths(hiding, folders, false), '/staff', false)).toMatchObject({
      action: { type: 'notFound' },
      pageId: 'notFound'
    });
    expect(matchRoutePath(getPaths(hiding, folders, true), '/staff', true)).toMatchObject({
      action: { type: 'normal' },
      pageId: 'staff'
    });
  });

  it('is never what a page the visitor may not see answers with: that one still sends them on', () => {
    const guarded = getPaths(
      {
        ...withNotFound,
        studio: page('studio', {
          slug: 'studio',
          accessLevel: 'authenticated',
          unauthorizedBehaviour: 'redirect',
          unauthorizedPageRedirect: 'home'
        })
      },
      folders,
      false
    );

    expect(matchRoutePath(guarded, '/studio', false).action).toEqual({ type: 'redirect', path: '/' });
  });

  // `update/*` answers a whole subtree as a page of its own: only a slug that IS `*` is the "not found" page.
  it('leaves a page answering a subtree by its own `*` a page like any other', () => {
    const editor = getPaths({ ...withNotFound, editor: page('editor', { slug: 'spaces/:spaceId/update/*' }) }, folders);

    expect(matchRoutePath(editor, '/spaces/7/update/pages', false)).toMatchObject({
      action: { type: 'normal' },
      pageId: 'editor'
    });
    expect(editor.find(path => path.pageId === 'editor')?.notFound).toBeUndefined();
  });

  it('answers with its status at its own address too', () => {
    expect(matchRoutePath(paths, '/notFound', false)).toMatchObject({
      action: { type: 'notFound' },
      pageId: 'notFound'
    });
  });

  it('is what a page that exists but is not shown sends a visitor to', () => {
    expect(notFoundPageFor(paths, '/analytics/audience')).toBe('notFound');
    expect(notFoundPageFor(paths, '/analytics/reports/42')).toBe('reportsNotFound');
    expect(notFoundPageFor(getPaths(pages, folders), '/analytics/audience')).toBeUndefined();
  });
});

/**
 * A page the server withheld (its `access` not met) routes like any page — it draws its refusal in place — except for a
 * signed-out visitor where the page says where signing in is: they are sent there, as for a signed-in-only page.
 */
describe('a page the server withheld', () => {
  const withheld: Record<string, Element> = {
    home: page('home', { slug: '', default: true }),
    staff: page('staff', {
      slug: 'staff',
      withheld: 'unauthenticated',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: '{{authUrl}}/'
    }),
    plans: page('plans', {
      slug: 'plans',
      withheld: 'forbidden',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: '{{authUrl}}/'
    }),
    quiet: page('quiet', { slug: 'quiet', withheld: 'unauthenticated' })
  };
  const match = (pathName: string, authenticated: boolean) =>
    matchRoutePath(getPaths(withheld, [], authenticated), pathName, authenticated);

  it('sends a signed-out visitor to sign in, when the page says where', () => {
    expect(match('/staff', false).action).toEqual({ type: 'redirect', path: '{{authUrl}}/' });
  });

  it('draws its refusal in place for a visitor signed in without the access, and where no sign-in is named', () => {
    expect(match('/plans', true)).toMatchObject({ action: { type: 'normal' }, pageId: 'plans' });
    expect(match('/quiet', false)).toMatchObject({ action: { type: 'normal' }, pageId: 'quiet' });
  });
});

describe('routeParamsOf', () => {
  const path = (pageId: string, value: string, isRaw = false): Path => ({
    pageId,
    path: value,
    isRaw,
    hasAccess: true
  });
  const paths = [path('post', '/posts/{{slug}}', true), path('post', '/posts/:slug/:part'), path('home', '/')];
  const match = (params: Record<string, string>) => matchPath({ path: '/posts/:slug/*' }, `/posts/${params.slug}/x`);

  it('gives a param the address has not as an empty one: the page knows it takes it', () => {
    expect(routeParamsOf(paths, 'post')).toEqual({ slug: '', part: '' });
    expect(routeParamsOf(paths, 'post', match({ slug: 'spring' }) ?? undefined)).toMatchObject({
      slug: 'spring',
      part: ''
    });
  });

  it('gives only what matched for a page of no path, and nothing with neither', () => {
    expect(routeParamsOf(paths, 'gone', match({ slug: 'spring' }) ?? undefined)).toMatchObject({ slug: 'spring' });
    expect(routeParamsOf(paths, undefined)).toEqual({});
  });
});

describe('pageChoices', () => {
  it('lists the pages by name in the space’s order, one with no name by its id, and leaves out what is gone', () => {
    const pages = {
      b: { attributes: { name: 'About' } },
      a: { attributes: { name: 'Home', default: true } },
      c: { attributes: {} }
    };

    expect(pageChoices(pages, ['a', 'gone', 'b', 'c'])).toEqual([
      { key: 'a', label: 'Home', defaultPage: true },
      { key: 'b', label: 'About', defaultPage: false },
      { key: 'c', label: 'c', defaultPage: false }
    ]);
  });
});
