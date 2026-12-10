import { describe, expect, it } from 'vitest';

import {
  awaitedServerElements,
  collectServerElements,
  essentialServerElementsOf,
  hasServerElements,
  headServerElements,
  isDeferred,
  notFoundProvider,
  pageServerContext,
  pageSeoText,
  pageStructuredData,
  postponableServerElements,
  RSC_DEFERRED,
  RSC_POSTPONED,
  rscDeferredOf,
  rscPostponedOf
} from './serverElements';

import type { Element, Schema } from '../types';

const element = (id: string, items: string[] = [], runtime?: 'server' | 'client'): Element => ({
  id,
  attributes: {},
  definition: { type: id, label: id, rootId: 'root', items, styleSelectors: { base: '' }, runtime }
});

const schema = {
  flat: {
    home: element('home', ['homeBox']),
    homeBox: element('homeBox', ['homeApi']),
    homeApi: element('homeApi', [], 'server'),
    post: element('post', ['postApi', 'postText']),
    postApi: element('postApi', [], 'server'),
    postText: element('postText', [], 'client'),
    loop: element('loop', ['loop'])
  },
  pages: ['home', 'post']
} as unknown as Schema;

describe('collectServerElements', () => {
  it('finds a server element nested under plain containers', () => {
    expect(collectServerElements(schema, 'home').map(e => e.id)).toEqual(['homeApi']);
  });

  it('stays inside the page it was asked about', () => {
    expect(collectServerElements(schema, 'post').map(e => e.id)).toEqual(['postApi']);
  });

  it('narrows to the requested ids', () => {
    expect(collectServerElements(schema, 'post', ['postText']).map(e => e.id)).toEqual([]);
  });

  it('answers nothing for a page it cannot find, or for no page at all', () => {
    expect(collectServerElements(schema, 'ghost')).toEqual([]);
    expect(collectServerElements(schema, undefined)).toEqual([]);
  });

  it('terminates on a schema whose items cycle', () => {
    expect(collectServerElements(schema, 'loop')).toEqual([]);
  });

  // The walk is kept per schema and read again for each request's flags: a gate anywhere above an element is one on it.
  it('skips what a flag gates off, by the gate on it or on any ancestor, read anew for each set of flags', () => {
    const gated = (item: Element, name: string): Element => ({
      ...item,
      definition: { ...item.definition, flag: { name, is: true } }
    });
    const flagged = {
      flat: {
        page: element('page', ['beta', 'plainApi']),
        beta: gated(element('beta', ['betaBox']), 'beta'),
        betaBox: element('betaBox', ['betaApi']),
        betaApi: element('betaApi', [], 'server'),
        plainApi: gated(element('plainApi', [], 'server'), 'plain')
      },
      pages: ['page']
    } as unknown as Schema;
    const ids = (flags?: Record<string, boolean>) =>
      collectServerElements(flagged, 'page', undefined, flags)
        .map(each => each.id)
        .sort();

    expect(ids()).toEqual(['betaApi', 'plainApi']);
    expect(ids({ beta: true, plain: true })).toEqual(['betaApi', 'plainApi']);
    expect(ids({ beta: false, plain: true })).toEqual(['plainApi']);
    expect(ids({})).toEqual([]);
    expect(ids({ beta: true })).toEqual(['betaApi']);
  });
});

describe('collectServerElements with layouts', () => {
  const shell = (id: string, items: string[], attributes: Record<string, string> = {}): Element => ({
    id,
    attributes,
    definition: { type: 'layoutContainer', label: id, rootId: id, items, styleSelectors: { base: '' } }
  });

  const withShells = {
    flat: {
      // The dashboard's shape: a page inside a section shell, inside the app shell with the sidebar.
      dashboard: {
        ...element('dashboard', ['dashApi']),
        attributes: { layout: 'section', layoutContainer: 'sectionBody' }
      },
      dashApi: element('dashApi', [], 'server'),
      section: shell('section', ['sectionTabs', 'sectionBody'], { layout: 'app', layoutContainer: 'appBody' }),
      sectionTabs: element('sectionTabs', ['tabsApi']),
      tabsApi: element('tabsApi', [], 'server'),
      sectionBody: element('sectionBody'),
      app: shell('app', ['sidebar', 'appBody']),
      sidebar: element('sidebar', ['sidebarApi']),
      sidebarApi: element('sidebarApi', [], 'server'),
      appBody: element('appBody'),
      // A page that names a shell the document does not hold renders without it, and so is walked without it.
      orphan: { ...element('orphan', ['orphanApi']), attributes: { layout: 'nowhere', layoutContainer: 'x' } },
      orphanApi: element('orphanApi', [], 'server')
    },
    pages: ['dashboard', 'orphan']
  } as unknown as Schema;

  // A provider in the sidebar is on every page the sidebar wraps — resolved, or it renders with nothing.
  it('finds the server elements of every shell around the page', () => {
    expect(
      collectServerElements(withShells, 'dashboard')
        .map(e => e.id)
        .sort()
    ).toEqual(['dashApi', 'sidebarApi', 'tabsApi']);
  });

  it('narrows the shells to the requested ids too', () => {
    expect(collectServerElements(withShells, 'dashboard', ['sidebarApi']).map(e => e.id)).toEqual(['sidebarApi']);
  });

  it('ignores a shell the document does not hold', () => {
    expect(collectServerElements(withShells, 'orphan').map(e => e.id)).toEqual(['orphanApi']);
  });

  it('counts a page as consuming server data when only its shell does', () => {
    const onlyShell = {
      flat: {
        ...withShells.flat,
        bare: { ...element('bare'), attributes: { layout: 'app', layoutContainer: 'appBody' } }
      },
      pages: ['bare']
    } as unknown as Schema;

    expect(hasServerElements(onlyShell, 'bare')).toBe(true);
  });
});

describe('hasServerElements', () => {
  it('separates a page that consumes server data from one that does not', () => {
    expect(hasServerElements(schema, 'home')).toBe(true);
    expect(hasServerElements(schema, 'ghost')).toBe(false);
  });
});

/** A server provider that says when its answer means the address shows nothing: the page then answers 404. */
describe('awaitedServerElements', () => {
  const deferred = (id: string): Element => {
    const base = element(id, [], 'server');

    return { ...base, definition: { ...base.definition, defer: true } };
  };
  const withDeferred = {
    flat: {
      page: element('page', ['recordApi', 'starsApi', 'clientBox']),
      recordApi: element('recordApi', [], 'server'),
      starsApi: deferred('starsApi'),
      clientBox: {
        ...element('clientBox', [], 'client'),
        definition: { ...element('clientBox').definition, defer: true }
      }
    },
    pages: ['page']
  } as unknown as Schema;

  // A deferred one is still a server element of the page — the browser asks for it by id — but the page is sent
  // without it.
  it('leaves out the deferred server elements, and only those', () => {
    expect(
      collectServerElements(withDeferred, 'page')
        .map(e => e.id)
        .sort()
    ).toEqual(['recordApi', 'starsApi']);
    expect(awaitedServerElements(withDeferred, 'page').map(e => e.id)).toEqual(['recordApi']);
  });

  it('defers only a server element: `defer` on one the browser draws means nothing', () => {
    expect(isDeferred(withDeferred.flat.starsApi)).toBe(true);
    expect(isDeferred(withDeferred.flat.clientBox)).toBe(false);
    expect(isDeferred(withDeferred.flat.recordApi)).toBe(false);
  });

  it('is empty for a page whose every server element is deferred', () => {
    const onlyDeferred = {
      flat: { page: element('page', ['starsApi']), starsApi: deferred('starsApi') },
      pages: ['page']
    } as unknown as Schema;

    expect(hasServerElements(onlyDeferred, 'page')).toBe(true);
    expect(awaitedServerElements(onlyDeferred, 'page')).toEqual([]);
  });
});

describe('notFoundProvider', () => {
  const provider = (id: string, notFound: unknown): Element => ({
    ...element(id, [], 'server'),
    attributes: { notFound }
  });
  const navigation = { routeParams: { slug: 'gone' }, queryParams: {} };

  it('names the provider whose template is true against its answer', () => {
    const post = provider('post', '{{ source.found == false }}');

    expect(notFoundProvider([post], { post: { found: false } }, navigation)).toBe('post');
    expect(notFoundProvider([post], { post: { found: true } }, navigation)).toBeUndefined();
  });

  it('reads the address too', () => {
    const post = provider('post', '{{ source|filter(p => p.slug == navigation.routeParams.slug)|length == 0 }}');

    expect(notFoundProvider([post], { post: [{ slug: 'here' }] }, navigation)).toBe('post');
    expect(notFoundProvider([post], { post: [{ slug: 'gone' }] }, navigation)).toBeUndefined();
  });

  it('takes only true: a template that does not evaluate, an answer missing, no template — the page is found', () => {
    expect(notFoundProvider([provider('post', 'found == false')], { post: {} }, navigation)).toBeUndefined();
    expect(notFoundProvider([provider('post', '{{ source.found == false }}')], {}, navigation)).toBeUndefined();
    expect(notFoundProvider([provider('post', '')], { post: { found: false } }, navigation)).toBeUndefined();
  });
});

describe('pageSeoText', () => {
  const capsule: Element = {
    ...element('capsule', [], 'server'),
    definition: { ...element('capsule', [], 'server').definition, type: 'apiContainer' }
  };
  const context = pageServerContext(
    [capsule],
    { capsule: { title: 'Montaña nº 37' } },
    {
      routeParams: { slug: 'montana-numero-37' },
      queryParams: {}
    }
  );

  it('reads the tenant the page was asked for, and nothing where there is none', () => {
    const forSalon = pageServerContext(
      [],
      {},
      { routeParams: {}, queryParams: {} },
      { slug: 'lola', name: 'Lola Nails' }
    );
    const forProduct = pageServerContext([], {}, { routeParams: {}, queryParams: {} });
    const title = '{{ tenant.slug ? tenant.name ~ " — book" : "Turnero" }}';

    expect(pageSeoText(title, forSalon)).toBe('Lola Nails — book');
    expect(pageSeoText(title, forProduct)).toBe('Turnero');
  });

  it('reads each server provider by the name its descendants read it by, and the address', () => {
    expect(pageSeoText('{{ apiContainer_capsule.title }} — Shop', context)).toBe('Montaña nº 37 — Shop');
    expect(pageSeoText('Capsule {{ navigation.routeParams.slug }}', context)).toBe('Capsule montana-numero-37');
  });

  it('keeps words as they are written, and gives nothing for a blank one', () => {
    expect(pageSeoText('  About — Shop ', context)).toBe('About — Shop');
    expect(pageSeoText('   ', context)).toBeUndefined();
    expect(pageSeoText(undefined, context)).toBeUndefined();
  });

  it('never gives braces: a template that does not evaluate is nothing', () => {
    expect(pageSeoText('{{ apiContainer_capsule.title ', context)).toBeUndefined();
  });
});

describe('pageStructuredData', () => {
  const boxer: Element = {
    ...element('boxer', [], 'server'),
    definition: { ...element('boxer', [], 'server').definition, type: 'apiContainer' }
  };
  const context = pageServerContext(
    [boxer],
    { boxer: { name: 'Alondrissa', wins: 3, editions: ['V', 'VI'] } },
    { routeParams: { id: 'alondrissa' }, queryParams: {} }
  );

  it('evaluates each text template, deep, and keeps a whole expression’s value', () => {
    expect(
      pageStructuredData(
        [
          {
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: '{{ apiContainer_boxer.name }}',
            url: 'https://example.com/boxeadores/{{ navigation.routeParams.id }}',
            award: '{{ apiContainer_boxer.editions }}',
            knows: [{ '@type': 'Person', name: '{{ apiContainer_boxer.name }} II' }]
          }
        ],
        context
      )
    ).toEqual([
      {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: 'Alondrissa',
        url: 'https://example.com/boxeadores/alondrissa',
        award: ['V', 'VI'],
        knows: [{ '@type': 'Person', name: 'Alondrissa II' }]
      }
    ]);
  });

  it('leaves out a field whose template does not evaluate, and what is not an object', () => {
    expect(
      pageStructuredData(
        [{ '@type': 'Person', name: '{{ apiContainer_boxer.name ', alias: '{{ missing }}' }, 'x'],
        context
      )
    ).toEqual([{ '@type': 'Person' }]);
    expect(pageStructuredData(undefined, context)).toEqual([]);
  });
});

describe('headServerElements', () => {
  const provider = (id: string, attributes: Record<string, unknown> = {}): Element => ({
    ...element(id, [], 'server'),
    attributes,
    definition: { ...element(id, [], 'server').definition, type: 'apiContainer' }
  });
  const page = (attributes: Record<string, unknown>): Element => ({ ...element('page'), attributes });

  // The server writes them before the page leaves: never sent after it on their own.
  it('names what the title, the picture, the JSON-LD or the page’s notFound read, and a provider’s own notFound', () => {
    const elements = [
      provider('post'),
      provider('cover'),
      provider('org'),
      provider('gone'),
      provider('missing', { notFound: '{{ source.found == false }}' }),
      provider('stars')
    ];
    const heads = headServerElements(
      page({
        seoPageTitle: '{{ apiContainer_post.title }} — Blog',
        seoImage: '{{ apiContainer_cover.url }}',
        seoStructuredData: [{ '@type': 'Organization', name: '{{ apiContainer_org.name }}' }],
        notFound: '{{ not apiContainer_gone.found }}'
      }),
      elements
    );

    expect([...heads].sort()).toEqual(['cover', 'gone', 'missing', 'org', 'post']);
  });

  it('names none for a page whose head reads no provider', () => {
    expect(headServerElements(page({ seoPageTitle: 'Home' }), [provider('stars')]).size).toBe(0);
    expect(headServerElements(undefined, [provider('stars')]).size).toBe(0);
  });
});

describe('rscDeferredOf', () => {
  it('reads the page server’s word that it went without an element, and nothing else', () => {
    expect(rscDeferredOf({ [RSC_DEFERRED]: true })).toBe(true);
    expect(rscDeferredOf({ deferred: true })).toBe(false);
    expect(rscDeferredOf(undefined)).toBe(false);
  });
});

// A page kept as a shell without its providers, each visit drawing their branches: never one whose answer is written
// before the page leaves, and all of them or none — an answer kept in the shell is an answer kept.
describe('postponableServerElements', () => {
  const provider = (id: string, attributes: Record<string, unknown> = {}): Element => ({
    ...element(id, [], 'server'),
    attributes,
    definition: { ...element(id, [], 'server').definition, type: 'apiContainer' }
  });
  const page = (attributes: Record<string, unknown>): Element => ({ ...element('page'), attributes });

  it('names every provider the page waits for, when its head and status read none', () => {
    expect(postponableServerElements(page({ seoPageTitle: 'Menu' }), [provider('dishes'), provider('stars')])).toEqual([
      'dishes',
      'stars'
    ]);
  });

  it('names none when the head or the status reads one of them', () => {
    const title = page({ seoPageTitle: '{{ apiContainer_dishes.title }}' });

    expect(postponableServerElements(title, [provider('dishes'), provider('stars')])).toEqual([]);
    expect(postponableServerElements(page({}), [provider('gone', { notFound: '{{ not source.found }}' })])).toEqual([]);
  });

  it('names none for a page that waits for none', () => {
    expect(postponableServerElements(page({}), [])).toEqual([]);
  });

  it('is said by a slice of its own, apart from a deferred one', () => {
    expect(rscPostponedOf({ [RSC_POSTPONED]: true })).toBe(true);
    expect(rscPostponedOf({ [RSC_DEFERRED]: true })).toBe(false);
    expect(rscPostponedOf(['a story'])).toBe(false);
  });
});

describe('essentialServerElementsOf', () => {
  // What the unavailable page's settings list: the providers the two provider cases are about, and where each is.
  it('lists the server providers marked essential, with the page each is on — no browser one, nor one not marked', () => {
    const marked = (id: string, runtime: 'server' | 'client', rootId: string): Element => ({
      ...element(id, [], runtime),
      attributes: { essential: true },
      definition: { ...element(id, [], runtime).definition, rootId }
    });
    const flat = {
      payments: marked('payments', 'server', 'checkout'),
      feed: element('feed', [], 'server'),
      widget: marked('widget', 'client', 'checkout')
    };

    expect(essentialServerElementsOf(flat)).toEqual([{ id: 'payments', rootId: 'checkout' }]);
  });
});
