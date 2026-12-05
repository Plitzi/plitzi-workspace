import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, container, PAGE_SPEC_FIELDS, specFromSpace } from '../index';

import type { PageSpec, SpaceSpec } from '../index';

// The table an edit of a page writes by is the one authoring reads by: every field lands on its attribute.
describe('PAGE_SPEC_FIELDS', () => {
  it('names, for each attribute, the field of the page that writes it', () => {
    const page: PageSpec = {
      id: 'about',
      name: 'About',
      slug: 'about',
      isDefault: true,
      folder: 'company',
      accessLevel: 'authenticated',
      seoTitle: 'About — Example',
      seoDescription: 'Who we are.',
      robots: 'noindex, nofollow',
      structuredData: [{ '@context': 'https://schema.org', '@type': 'Organization', name: 'Example' }],
      seoImage: '/og/about.png',
      seoImageAlt: 'The team',
      seoType: 'profile',
      notFound: '{{ navigation.routeParams.slug == "gone" }}',
      documentScroll: 'locked',
      tenant: 'required',
      body: []
    };
    const { schema } = authorSpace({
      name: 'Fields',
      permanentUrl: 'fields',
      settings: { tenants: { brand: {} } },
      pageFolders: [{ id: 'company', name: 'Company', slug: 'company' }],
      pages: [page]
    });
    const attributes = schema.flat.about.attributes;

    for (const [attribute, field] of Object.entries(PAGE_SPEC_FIELDS)) {
      expect([attribute, attributes[attribute]]).toEqual([attribute, page[field]]);
    }
  });
});

describe('a page’s tenant', () => {
  const write = (tenant: PageSpec['tenant'], tenants = true) =>
    authorSpace({
      name: 'Tenants',
      permanentUrl: 'tenants',
      ...(tenants ? { settings: { tenants: { brand: {} } } } : {}),
      pages: [
        { id: 'home', name: 'Home', slug: '', body: [] },
        { id: 'manage', name: 'Manage', slug: 'manage', tenant, body: [] }
      ]
    });

  it('says where it is served, and is read back the same', () => {
    const { schema, style } = write('required');

    expect(schema.flat.manage.attributes.tenant).toBe('required');
    expect(specFromSpace({ schema, style }).spec.pages.find(page => page.id === 'manage')?.tenant).toBe('required');
  });

  it('is refused in a space that serves no tenants, and in any word but its two', () => {
    expect(() => write('none', false)).toThrow(/serves no tenants/);
    // A word from outside the type, as a hand-written document or an agent's patch could carry.
    expect(() => write('always' as PageSpec['tenant'])).toThrow(/'required' \(only under a tenant\)/);
  });
});

describe('the sites of a space that serves tenants', () => {
  const sites = (extra: Partial<SpaceSpec> = {}) =>
    authorSpace({
      name: 'Sites',
      permanentUrl: 'sites',
      settings: { tenants: { brand: {} } },
      pageFolders: [
        { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
        { id: 'account', name: 'Account', slug: '' }
      ],
      pages: [
        { id: 'product', name: 'Product', slug: '', tenant: 'none', body: [] },
        { id: 'salon', name: 'Salon', slug: '', tenant: 'required', body: [] },
        { id: 'today', name: 'Today', slug: '', folder: 'dashboard', body: [] },
        { id: 'sign-in', name: 'Sign in', slug: 'sign-in', folder: 'account', body: [] }
      ],
      ...extra
    });

  it('gives each site its home, both at `/`, and keeps whom a folder serves', () => {
    const { schema, style } = sites();

    expect(schema.flat.product.attributes.default).toBe(true);
    expect(schema.flat.salon.attributes.default).toBe(true);
    expect(schema.flat.today.attributes.default).toBe(false);
    expect(schema.pageFolders.find(folder => folder.id === 'dashboard')).toMatchObject({
      slug: 'manage',
      tenant: 'required'
    });
    expect(schema.pageFolders.find(folder => folder.id === 'account')).toEqual({
      id: 'account',
      name: 'Account',
      slug: ''
    });
    expect(specFromSpace({ schema, style }).spec.pageFolders?.find(folder => folder.id === 'dashboard')?.tenant).toBe(
      'required'
    );
  });

  it('refuses a page or a folder saying the other site inside a folder of one', () => {
    expect(() =>
      sites({
        pages: [{ id: 'today', name: 'Today', slug: '', folder: 'dashboard', tenant: 'none', body: [] }]
      })
    ).toThrow(/its folder says it for every page in it/);
    expect(() =>
      sites({
        pageFolders: [
          { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
          { id: 'admin', name: 'Admin', slug: 'admin', parent: 'dashboard', tenant: 'none' }
        ],
        pages: [{ id: 'home', name: 'Home', slug: '', body: [] }]
      })
    ).toThrow(/a folder of one site holds only that site's/);
  });

  it('keeps each site in its own layouts, a layout both share for what both share', () => {
    const layouts = (pageLayout: string, pageTenant?: 'none' | 'required') =>
      sites({
        layouts: [
          { id: 'product-frame', tenant: 'none', body: [container({ id: 'product-frame-slot' })] },
          { id: 'salon-frame', tenant: 'required', body: [container({ id: 'salon-frame-slot' })] },
          { id: 'plain-frame', body: [container({ id: 'plain-frame-slot' })] }
        ],
        pages: [
          {
            id: 'page',
            name: 'Page',
            slug: '',
            ...(pageTenant ? { tenant: pageTenant } : {}),
            layout: { id: pageLayout, slot: `${pageLayout}-slot` },
            body: []
          }
        ]
      });

    expect(() => layouts('salon-frame', 'required')).not.toThrow(/page-layout-other-site/);
    expect(() => layouts('plain-frame', 'required')).not.toThrow(/page-layout-other-site/);
    expect(() => layouts('product-frame', 'required')).toThrow(/page-layout-other-site/);
    expect(() => layouts('salon-frame')).toThrow(/page-layout-other-site/);
  });

  it('lets each site have its own 404 page in one place', () => {
    expect(() =>
      sites({
        pages: [
          { id: 'missing', name: 'Missing', type: 'notFound', tenant: 'none', body: [] },
          { id: 'salon-missing', name: 'Salon missing', type: 'notFound', tenant: 'required', body: [] }
        ]
      })
    ).not.toThrow();
  });
});

describe('a page’s seoTitle and seoDescription', () => {
  const write = (seo: Pick<PageSpec, 'seoTitle' | 'seoDescription'>, runtime: 'server' | 'client' | 'deferred') => () =>
    authorSpace({
      name: 'Seo',
      permanentUrl: 'seo',
      pages: [
        {
          id: 'capsule',
          name: 'Capsule',
          slug: 'c/:slug',
          ...seo,
          body: [
            apiContainer({
              id: 'capsule-data',
              query: '/data/capsules.json',
              runtime: runtime === 'deferred' ? 'server' : runtime,
              ...(runtime === 'deferred' ? { defer: true } : {})
            })
          ]
        }
      ]
    });

  it('reads the page’s server providers and the address, which the server has when it writes the head', () => {
    expect(
      write(
        {
          seoTitle: '{{ apiContainer_capsule-data.title }} — Shop',
          seoDescription: 'Capsule {{ navigation.routeParams.slug }}'
        },
        'server'
      )
    ).not.toThrow();
  });

  it('refuses what is not there yet: a browser provider, or a template it cannot read', () => {
    expect(write({ seoTitle: '{{ apiContainer_capsule-data.title }} — Shop' }, 'client')).toThrow(
      /`seoTitle` reads `apiContainer_capsule-data`, which is not there when the server answers/
    );
    expect(write({ seoDescription: '{{ state.title }}' }, 'server')).toThrow(/`seoDescription` reads `state`/);
  });

  // The head is written before a deferred provider answers: named as such, since dropping `defer` is the fix.
  it('refuses a deferred server provider, which answers after the head is written', () => {
    expect(write({ seoTitle: '{{ apiContainer_capsule-data.title }} — Shop' }, 'deferred')).toThrow(
      /`seoTitle` reads `apiContainer_capsule-data`, deferred \(`defer: true`\).*drop `defer` from it/
    );
  });

  it('takes a notFound of the page itself over the same answers, and refuses one that is never true', () => {
    expect(write({ seoTitle: 'Capsule' }, 'server')).not.toThrow();
    const notFound = (template: string) => () =>
      authorSpace({
        name: 'Seo',
        permanentUrl: 'seo',
        pages: [
          {
            id: 'capsule',
            name: 'Capsule',
            slug: 'c/:slug',
            notFound: template,
            body: [apiContainer({ id: 'capsule-data', query: '/data/capsules.json', runtime: 'server' })]
          }
        ]
      });

    expect(
      notFound('{{ not (apiContainer_capsule-data.data|find("slug", navigation.routeParams.slug)) }}')
    ).not.toThrow();
    expect(notFound('true')).toThrow(/which is never `true`/);
    expect(notFound('{{ not state.capsule }}')).toThrow(/`notFound` reads `state`/);
  });
});

describe('a page’s robots and structured data', () => {
  const write =
    (page: Pick<PageSpec, 'robots' | 'structuredData'>, settings: Record<string, string | boolean> = {}) =>
    () =>
      authorSpace({
        name: 'Seo',
        permanentUrl: 'seo',
        settings,
        pages: [{ id: 'home', name: 'Home', slug: '', ...page, body: [] }]
      });

  it('writes them for the head, the page searched as it says', () => {
    const { schema } = write({
      robots: 'NoIndex,  nofollow',
      structuredData: { '@context': 'https://schema.org', '@type': 'SportsEvent', name: 'Acme Night' }
    })();

    expect(schema.flat.home.attributes).toMatchObject({
      seoEnabled: true,
      seoRobots: 'noindex, nofollow',
      seoStructuredData: [{ '@context': 'https://schema.org', '@type': 'SportsEvent', name: 'Acme Night' }]
    });
  });

  it('refuses a directive no search engine reads, and JSON-LD with no type or vocabulary', () => {
    expect(write({ robots: 'noindx' })).toThrow(/\[robots-unknown\].*did you mean "noindex"/s);
    expect(write({ structuredData: { name: 'Acme Night' } })).toThrow(/\[structured-data-shape\]/);
    expect(write({ structuredData: { '@context': 'https://schema.org', '@type': 'Event', at: new Date() } })).toThrow(
      /what JSON cannot carry/
    );
  });

  it('reads back as it was written, the space’s robots.txt too', () => {
    const { schema, style } = write(
      { robots: 'noindex', structuredData: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Seo' } },
      { robotsTxt: 'User-agent: *\nAllow: /\n', viewTransitions: true }
    )();
    const { spec } = specFromSpace({ schema, style });

    expect(spec.pages[0]).toMatchObject({
      robots: 'noindex',
      structuredData: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Seo' }
    });
    expect(spec.settings?.robotsTxt).toBe('User-agent: *\nAllow: /\n');
    expect(spec.settings?.viewTransitions).toBe(true);
  });

  it('holds the space’s robots.txt to the rules crawlers read', () => {
    expect(write({}, { robotsTxt: 'User-agent: *\nDisallow: /overlay\n# kept out' })).not.toThrow();
    expect(write({}, { robotsTxt: 'User-agent: *\nDisalow: /overlay' })).toThrow(/\[robots-txt-line\].*line 2/s);
    expect(write({}, { robotsTxt: 'Disallow: /overlay' })).toThrow(/names no `User-agent:`/);
  });
});

// A link to a space pasted in a chat showed no picture: a page says one now, and the space its name, icon and language.
describe('a page’s share picture, and the space’s identity', () => {
  const write =
    (page: Pick<PageSpec, 'seoImage' | 'seoImageAlt' | 'seoType'>, settings: Record<string, unknown> = {}) =>
    () =>
      authorSpace({
        name: 'Share',
        permanentUrl: 'share',
        settings,
        pages: [{ id: 'home', name: 'Home', slug: '', ...page, body: [] }]
      });

  it('writes the picture, its words and the page’s kind for the head, and reads them back', () => {
    const settings = {
      siteName: 'Acme',
      language: 'en',
      favicon: '/favicon.svg',
      shareImage: 'https://cdn.example.com/og.png',
      themeColor: { light: '#fbf7f0', dark: '#0b0a10' }
    };
    const { schema, style } = write(
      { seoImage: '/og/home.png', seoImageAlt: 'A room listening', seoType: 'music.playlist' },
      settings
    )();

    expect(schema.flat.home.attributes).toMatchObject({
      seoEnabled: true,
      seoImage: '/og/home.png',
      seoImageAlt: 'A room listening',
      seoType: 'music.playlist'
    });
    const { spec } = specFromSpace({ schema, style });
    expect(spec.pages[0]).toMatchObject({
      seoImage: '/og/home.png',
      seoImageAlt: 'A room listening',
      seoType: 'music.playlist'
    });
    expect(spec.settings).toMatchObject(settings);
  });

  it('takes a picture written as a template over the page’s server providers, and refuses one it cannot read', () => {
    const room = (runtime: 'server' | 'client') => () =>
      authorSpace({
        name: 'Share',
        permanentUrl: 'share',
        pages: [
          {
            id: 'room',
            name: 'Room',
            slug: 'r/:slug',
            seoImage: '{{ apiContainer_room-data.cover }}',
            body: [apiContainer({ id: 'room-data', query: '/data/rooms.json', runtime })]
          }
        ]
      });

    expect(room('server')).not.toThrow();
    expect(room('client')).toThrow(/seoImage/);
  });

  it('refuses a picture no preview reaches, words for no picture, a kind Open Graph lacks and a broken identity', () => {
    expect(write({ seoImage: 'og.png' })).toThrow(/\[share-image-invalid\].*neither a file of the site/s);
    expect(write({ seoImageAlt: 'Nothing' })).toThrow(/\[share-image-invalid\].*names no seoImage/s);
    // A kind no type has, as a document written by hand may hold: what the check is for.
    expect(write({ seoType: 'podcast' as never })).toThrow(/\[og-type-unknown\]/);
    expect(write({}, { language: 'English', favicon: 'favicon.svg' })).toThrow(
      /\[space-identity-invalid\].*language "English".*favicon "favicon.svg"/s
    );
  });
});
