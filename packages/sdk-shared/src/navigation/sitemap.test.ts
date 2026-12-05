import { describe, expect, it } from 'vitest';

import { sitemapExclusion, sitemapPaths } from './sitemap';

import type { Element, ElementFlagGate, PageFolder } from '../types';

const page = (id: string, attributes: Record<string, unknown>, flag?: ElementFlagGate): Element => ({
  id,
  attributes: { default: false, folder: '', ...attributes },
  definition: {
    rootId: id,
    label: 'Page',
    type: 'page',
    items: [],
    styleSelectors: { base: '' },
    ...(flag ? { flag } : {})
  }
});

const PAGES = [
  page('home', { slug: '', default: true, accessLevel: 'public' }),
  page('dashboard', { slug: '', default: true, accessLevel: 'authenticated' }),
  page('pricing', { slug: 'pricing' }),
  page('terms', { slug: 'terms' }),
  page('post', { slug: ':slug', folder: 'blog' }),
  page('blog', { slug: '', folder: 'blog' }),
  page('missing', { pageType: 'notFound' }),
  page('closed', { slug: 'closed', pageType: 'maintenance' }),
  page('test', { slug: 'test', seoEnabled: true, seoRobots: 'noindex, nofollow' }),
  page('admin', { slug: 'admin', access: { permissions: ['adminManage'] } }),
  page('beta', { slug: 'beta' }, { name: 'newPricing', is: true })
];

const FOLDERS: PageFolder[] = [{ id: 'blog', name: 'Blog', slug: 'blog' }];

const schema = {
  pages: PAGES.map(each => each.id),
  flat: Object.fromEntries(PAGES.map(each => [each.id, each])),
  pageFolders: FOLDERS
};

describe('the sitemap of a space', () => {
  it('lists every page a search engine may read, at the address a link to it resolves to, once each', () => {
    expect(sitemapPaths(schema)).toEqual(['/', '/blog', '/pricing', '/terms']);
  });

  it('says why each page it leaves out is left out', () => {
    const why = Object.fromEntries(PAGES.map(each => [each.id, sitemapExclusion(each)]));

    expect(why).toEqual({
      home: undefined,
      dashboard: 'signedIn',
      pricing: undefined,
      terms: undefined,
      post: 'parameters',
      blog: undefined,
      missing: 'notFound',
      closed: 'maintenance',
      test: 'noindex',
      admin: 'restricted',
      beta: 'flagged'
    });
  });

  it('reads a page’s robots only while its SEO is on, as the head does', () => {
    expect(sitemapExclusion(page('quiet', { slug: 'quiet', seoEnabled: false, seoRobots: 'noindex' }))).toBeUndefined();
  });

  it('lists, at a tenant, the pages served under one — and at the space’s own address the product’s', () => {
    const sites = {
      pages: ['product', 'salon', 'book', 'join', 'terms'],
      flat: {
        product: page('product', { slug: '', default: true, tenant: 'none' }),
        salon: page('salon', { slug: '', default: true, folder: 'salon' }),
        book: page('book', { slug: 'book', folder: 'salon' }),
        join: page('join', { slug: 'join', tenant: 'none' }),
        terms: page('terms', { slug: 'terms' })
      },
      pageFolders: [{ id: 'salon', name: 'Salon', slug: '', tenant: 'required' as const }]
    };

    expect(sitemapPaths(sites, true)).toEqual(['/', '/book', '/terms']);
    expect(sitemapPaths(sites, false)).toEqual(['/', '/join', '/terms']);
  });
});
