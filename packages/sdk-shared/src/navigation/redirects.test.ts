import { describe, expect, it } from 'vitest';

import {
  isRedirectList,
  keepAddresses,
  openedByIdAlone,
  pageAddresses,
  redirectFor,
  redirectProblems,
  REDIRECTS_LIMIT,
  redirectRules,
  redirectsByPage,
  redirectsFile,
  redirectsRenamed,
  redirectTarget
} from './redirects';

import type { RedirectingSpace } from './redirects';
import type { Element, PageFolder, SpaceRedirect } from '../types';

const page = (id: string, attributes: Record<string, unknown> = {}): Element => ({
  id,
  attributes: { default: false, folder: '', slug: id, ...attributes },
  definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
});

const space = (pages: Element[], redirects?: SpaceRedirect[], pageFolders: PageFolder[] = []): RedirectingSpace => ({
  flat: Object.fromEntries(pages.map(one => [one.id, one])),
  pages: pages.map(({ id }) => id),
  pageFolders,
  settings: redirects ? { redirects } : {}
});

const home = page('home', { slug: '', default: true });
const plans = page('plans');
const article = page('article', { slug: 'articles/{{slug}}' });

const codes = (of: RedirectingSpace): [string, number | undefined][] =>
  redirectProblems(of).map(({ code, index }) => [code, index]);

describe('openedByIdAlone', () => {
  const moved = page('journal', { slug: 'stories' });

  it('is a page asked for by its id, once its address is another', () => {
    expect(openedByIdAlone(space([moved]), '/journal', 'journal', false)).toBe(true);
    expect(openedByIdAlone(space([moved]), '/Journal/', 'journal', false)).toBe(true);
    expect(openedByIdAlone(space([home]), '/home', 'home', false)).toBe(true);
  });

  it('is no page at its own address, nor at the one another page has', () => {
    expect(openedByIdAlone(space([moved]), '/stories', 'journal', false)).toBe(false);
    expect(openedByIdAlone(space([plans]), '/plans', 'plans', false)).toBe(false);
    expect(openedByIdAlone(space([moved, page('news', { slug: 'journal' })]), '/journal', 'journal', false)).toBe(
      false
    );
  });

  it('is no page that has only its id for an address, nor none at all', () => {
    expect(openedByIdAlone(space([page('about', { slug: undefined })]), '/about', 'about', false)).toBe(false);
    expect(openedByIdAlone(space([plans]), '/nowhere', undefined, false)).toBe(false);
  });
});

describe('redirectFor', () => {
  it('follows one whose next step is only the id of a page', () => {
    const site = space(
      [page('journal', { slug: 'stories' })],
      [
        { from: '/blog', to: '/journal' },
        { from: '/journal', to: 'journal' }
      ]
    );

    expect(redirectFor(site, '/blog')?.location).toBe('/stories');
  });

  it('sends an old address to its page, for now unless it says for good', () => {
    const site = space(
      [home, plans],
      [
        { from: '/pricing', to: 'plans' },
        { from: '/rates', to: 'plans', status: 301 }
      ]
    );

    expect(redirectFor(site, '/pricing')).toEqual({ location: '/plans', status: 302, external: false });
    expect(redirectFor(site, '/rates')).toEqual({ location: '/plans', status: 301, external: false });
    expect(redirectFor(site, '/nowhere')).toBeUndefined();
  });

  it('reads an address whatever its case or last slash', () => {
    const site = space([plans], [{ from: '/Pricing', to: 'plans' }]);

    expect(redirectFor(site, '/pricing/')?.location).toBe('/plans');
  });

  it('follows a page wherever it moves', () => {
    const redirects: SpaceRedirect[] = [{ from: '/pricing', to: 'plans#yearly' }];
    const moved = page('plans', { slug: 'plans', folder: 'shop' });

    expect(
      redirectFor(space([moved], redirects, [{ id: 'shop', name: 'Shop', slug: 'shop' }]), '/pricing')?.location
    ).toBe('/shop/plans#yearly');
  });

  it('keeps the query, over which its own wins', () => {
    const site = space(
      [plans],
      [
        { from: '/a', to: 'plans#top' },
        { from: '/b', to: '/plans?ref=old' }
      ]
    );

    expect(redirectFor(site, '/a', { search: '?utm=x' })?.location).toBe('/plans?utm=x#top');
    expect(redirectFor(site, '/b', { search: '?utm=x&ref=new' })?.location).toBe('/plans?ref=old&utm=x');
  });

  it('writes the parameters of the old address in, as they were sent', () => {
    const site = space(
      [article],
      [
        { from: '/blog/{{slug}}', to: 'article' },
        { from: '/find/{{q}}', to: '/articles/all?q={{q}}' },
        { from: '/old/*', to: 'https://old.example/{{*}}' }
      ]
    );

    expect(redirectFor(site, '/blog/hello%20you')?.location).toBe('/articles/hello%20you');
    expect(redirectFor(site, '/blog/a%2Fb')?.location).toBe('/articles/a%2Fb');
    expect(redirectFor(site, '/find/tea')?.location).toBe('/articles/all?q=tea');
    expect(redirectFor(site, '/old/x/y')).toEqual({ location: 'https://old.example/x/y', status: 302, external: true });
  });

  it('tries an address written whole before one that takes parameters', () => {
    const site = space(
      [plans, article],
      [
        { from: '/blog/*', to: 'plans' },
        { from: '/blog/{{slug}}', to: 'article' },
        { from: '/blog/pricing', to: 'plans' }
      ]
    );

    expect(redirectFor(site, '/blog/pricing')?.location).toBe('/plans');
    expect(redirectFor(site, '/blog/tea')?.location).toBe('/articles/tea');
    expect(redirectFor(site, '/blog/a/b')?.location).toBe('/plans');
  });

  it('sends a visitor once through several, for good only when every step is', () => {
    const site = space(
      [plans],
      [
        { from: '/a', to: '/b', status: 301 },
        { from: '/b', to: 'plans' }
      ]
    );

    expect(redirectFor(site, '/a')).toEqual({ location: '/plans', status: 302, external: false });
  });

  it('leads nowhere when it comes round', () => {
    const site = space(
      [plans],
      [
        { from: '/a', to: '/b' },
        { from: '/b', to: '/a' },
        { from: '/x/{{id}}', to: '/x/{{id}}' }
      ]
    );

    expect(redirectFor(site, '/a')).toBeUndefined();
    expect(redirectFor(site, '/x/1')).toBeUndefined();
  });

  it('goes to no page a visitor cannot open', () => {
    const site = space(
      [page('off', { enabled: false }), page('lost', { pageType: 'notFound' })],
      [
        { from: '/a', to: 'off' },
        { from: '/b', to: 'lost' },
        { from: '/c', to: 'deleted' }
      ]
    );

    expect(['/a', '/b', '/c'].map(path => redirectFor(site, path))).toEqual([undefined, undefined, undefined]);
  });

  it('is never led to a site the visitor chose', () => {
    const site = space(
      [plans],
      [
        { from: '/go/{{host}}', to: 'https://{{host}}/' },
        { from: '/to/*', to: '/{{*}}' }
      ]
    );

    expect(redirectFor(site, '/go/evil.example')).toBeUndefined();
    expect(redirectFor(site, '/to//evil.example')?.location).toBe('/evil.example');
    expect(redirectFor(site, '/to/%2F%2Fevil.example')?.location).toBe('/evil.example');
  });

  it('goes only to a page of the site asked for, in a space that serves tenants', () => {
    const site = space(
      [page('product', { slug: 'plans', tenant: 'none' }), page('desk', { slug: 'desk', tenant: 'required' })],
      [
        { from: '/old', to: 'product' },
        { from: '/old', to: 'desk' }
      ]
    );

    expect(redirectFor(site, '/old')?.location).toBe('/plans');
    expect(redirectFor(site, '/old', { underTenant: true })?.location).toBe('/desk');
    expect(redirectProblems(site)).toEqual([]);
  });
});

describe('redirectProblems', () => {
  it('has nothing to say of redirects that work', () => {
    expect(
      redirectProblems(
        space(
          [home, plans, article],
          [
            { from: '/pricing', to: 'plans' },
            { from: '/blog/{{slug}}', to: 'article' },
            { from: '/menu', to: '/files/menu.pdf' },
            { from: '/news/{{slug}}', to: '/articles/{{slug}}?from=news' },
            { from: '/old/*', to: 'https://old.example/{{*}}' }
          ]
        )
      )
    ).toEqual([]);
  });

  it.each([
    'pricing',
    '//pricing',
    '/a b',
    '/a?x=1',
    '/a#b',
    '/a/*/b',
    '/a/{{x',
    '/api/x',
    '/_rsc',
    `/${'a'.repeat(3000)}`
  ])('refuses "%s" as an old address', from => {
    expect(codes(space([plans], [{ from, to: 'plans' }]))).toEqual([['redirect-invalid', 0]]);
  });

  it.each([
    'https://{{x}}.example',
    'https://me@evil.example',
    'https://',
    '//evil.example',
    '/a b',
    'article',
    '/x?q={{q}}'
  ])('refuses "%s" as a destination', to => {
    expect(codes(space([article], [{ from: '/a', to }]))).toEqual([['redirect-invalid', 0]]);
  });

  it('says a page that is gone, one covered, one said twice and one that comes round', () => {
    expect(
      codes(
        space(
          [plans],
          [
            { from: '/gone', to: 'deleted' },
            { from: '/typo', to: '/plan' },
            { from: '/plans', to: 'https://example.com' },
            { from: '/a', to: 'plans' },
            { from: '/A/', to: 'plans' },
            { from: '/b', to: '/c' },
            { from: '/c', to: '/b' }
          ]
        )
      )
    ).toEqual([
      ['redirect-target-missing', 0],
      ['redirect-target-missing', 1],
      ['redirect-shadowed', 2],
      ['redirect-invalid', 4],
      ['redirect-circle', 5],
      ['redirect-circle', 6]
    ]);
  });

  it('says when a space has more than it keeps', () => {
    const many = Array.from({ length: REDIRECTS_LIMIT + 1 }, (_, index) => ({ from: `/old-${index}`, to: 'plans' }));

    expect(codes(space([plans], many))).toEqual([['redirect-invalid', undefined]]);
  });
});

describe('keepAddresses', () => {
  const move = (before: RedirectingSpace, after: RedirectingSpace) => keepAddresses(pageAddresses(before), after);

  it('leaves a redirect where a page was', () => {
    const kept = move(space([home, plans]), space([home, page('plans', { slug: 'prices' })]));

    expect(kept.added).toEqual([{ from: '/plans', to: 'plans' }]);
    expect(kept.redirects).toEqual(kept.added);
  });

  it('says its status only when it is not the usual one, and makes none when none is wanted', () => {
    const after = space([page('plans', { slug: 'prices' })]);
    const was = { plans: '/plans' };

    expect(keepAddresses(was, after, () => 301).added).toEqual([{ from: '/plans', to: 'plans', status: 301 }]);
    expect(keepAddresses(was, after, () => false).added).toEqual([]);
  });

  it('takes the redirect away when the page is back', () => {
    const moved = space([page('plans', { slug: 'prices' })], [{ from: '/plans', to: 'plans' }]);
    const kept = move(moved, { ...space([plans]), settings: moved.settings });

    expect(kept.dropped).toEqual([{ from: '/plans', to: 'plans' }]);
    expect(kept.redirects).toEqual([{ from: '/prices', to: 'plans' }]);
  });

  it('keeps every page of a folder that moves', () => {
    const inShop = [page('a', { folder: 'shop' }), page('b', { folder: 'shop' })];
    const folder = (slug: string): PageFolder[] => [{ id: 'shop', name: 'Shop', slug }];

    expect(move(space(inShop, [], folder('shop')), space(inShop, [], folder('store'))).added).toEqual([
      { from: '/shop/a', to: 'a' },
      { from: '/shop/b', to: 'b' }
    ]);
  });

  it('makes none where another page answers now, from the home, or for a page that is gone', () => {
    expect(move(space([plans]), space([page('plans', { slug: 'p' }), page('other', { slug: 'plans' })])).added).toEqual(
      []
    );
    expect(move(space([home]), space([page('home', { slug: 'start' })])).added).toEqual([]);
    expect(move(space([home, plans]), space([home])).added).toEqual([]);
  });

  it('says the address it could not keep', () => {
    const kept = move(space([plans]), space([page('plans', { slug: 'plans/{{id}}' })]));

    expect(kept.added).toEqual([]);
    expect(kept.lost).toEqual([{ from: '/plans', pageId: 'plans', why: expect.stringContaining('"id"') as string }]);
  });

  it('replaces a redirect kept from that address to somewhere else', () => {
    const redirects: SpaceRedirect[] = [{ from: '/plans', to: 'home' }];

    expect(
      move(space([home, plans], redirects), space([home, page('plans', { slug: 'p' })], redirects)).redirects
    ).toEqual([{ from: '/plans', to: 'plans' }]);
  });
});

describe('the list', () => {
  it('takes only redirects', () => {
    expect(
      isRedirectList([
        { from: '/a', to: 'b' },
        { from: '/a', to: 'b', status: 301 }
      ])
    ).toBe(true);
    expect(isRedirectList([{ from: '/a', to: 'b', status: 307 }])).toBe(false);
    expect(isRedirectList([{ from: '/a' }])).toBe(false);
    expect(isRedirectList({ '/a': 'b' })).toBe(false);
  });

  it('names a page by its id where its address was written', () => {
    const site = space([home, plans]);

    expect(redirectTarget(site, '/plans')).toBe('plans');
    expect(redirectTarget(site, '/Plans/#yearly')).toBe('plans#yearly');
    expect(redirectTarget(site, '/files/menu.pdf')).toBe('/files/menu.pdf');
    expect(redirectTarget(site, 'https://example.com/plans')).toBe('https://example.com/plans');
  });

  it('says which old addresses lead to each page, those that answer alone', () => {
    const byPage = redirectsByPage(
      space(
        [home, plans],
        [
          { from: '/pricing', to: 'plans' },
          { from: '/prices', to: '/plans#yearly' },
          { from: '/plans', to: 'plans' },
          { from: '/x', to: 'gone' },
          { from: '/y', to: 'https://example.com' }
        ]
      )
    );

    expect([...byPage].map(([id, list]) => [id, list.map(({ from }) => from)])).toEqual([
      ['plans', ['/pricing', '/prices']]
    ]);
  });

  it('names a page still when its id changes', () => {
    const redirects: SpaceRedirect[] = [
      { from: '/a', to: 'plans#yearly', status: 301 },
      { from: '/b', to: '/plans' }
    ];

    expect(redirectsRenamed(redirects, 'plans', 'prices')).toEqual([
      { from: '/a', to: 'prices#yearly', status: 301 },
      { from: '/b', to: '/plans' }
    ]);
    expect(redirectsRenamed(redirects, 'other', 'x')).toBeUndefined();
  });

  it('is written as the file a static host reads, without what a page answers', () => {
    const site = space(
      [home, plans, article],
      [
        { from: '/pricing', to: 'plans' },
        { from: '/blog/{{slug}}', to: 'article', status: 301 },
        { from: '/old/*', to: 'https://old.example/{{*}}' },
        { from: '/plans', to: 'home' }
      ]
    );

    expect(redirectsFile(redirectRules(site))).toBe(
      '/pricing /plans 302\n/blog/:slug /articles/:slug 301\n/old/* https://old.example/:splat 302\n'
    );
    expect(redirectsFile(redirectRules(space([home])))).toBe('');
  });
});
