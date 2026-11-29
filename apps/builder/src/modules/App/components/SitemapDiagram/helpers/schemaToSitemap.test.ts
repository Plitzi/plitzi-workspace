import { describe, expect, it } from 'vitest';

import schemaToSitemap from './schemaToSitemap';
import searchSitemap from './searchSitemap';

import type { SitemapEntry } from '../types';
import type { Element, PageFolder } from '@plitzi/sdk-shared';

const page = (id: string, attributes: Record<string, unknown>, flag?: Element['definition']['flag']): Element => ({
  id,
  attributes: { name: id, slug: id, ...attributes },
  definition: { label: id, type: 'page', rootId: id, styleSelectors: { base: '' }, ...(flag ? { flag } : {}) }
});

const folders: PageFolder[] = [{ id: 'shop', name: 'Shop', slug: 'shop', parentId: '' }];

describe('schemaToSitemap', () => {
  it('reads who may open a page as the page decides it: unset is anyone, public only guests', () => {
    const entries = schemaToSitemap(
      [page('open', {}), page('login', { accessLevel: 'public' }), page('account', { accessLevel: 'authenticated' })],
      []
    );

    expect(entries.map(entry => entry.type === 'page' && entry.access)).toEqual(['signedIn', 'guests', 'everyone']);
  });

  it('marks the pages the site’s sitemap.xml leaves out, with the server’s own reason', () => {
    const entries = schemaToSitemap(
      [page('pricing', {}), page('account', { accessLevel: 'authenticated' }), page('post', { slug: ':slug' })],
      []
    );

    expect(Object.fromEntries(entries.map(entry => [entry.id, entry.type === 'page' && entry.notInSitemap]))).toEqual({
      account: 'signedIn',
      post: 'parameters',
      pricing: undefined
    });
  });

  it('nests pages in their folder under its address, and names their layout, flag and redirect', () => {
    const [shop] = schemaToSitemap(
      [
        page(
          'cart',
          { folder: 'shop', layout: 'main-layout', layoutContainer: 'main-slot' },
          { name: 'newCart', is: true }
        ),
        page('orders', {
          folder: 'shop',
          accessLevel: 'authenticated',
          unauthorizedBehaviour: 'redirect',
          unauthorizedPageRedirect: 'cart'
        })
      ],
      folders,
      { 'main-layout': 'Main' }
    );

    expect(shop).toMatchObject({ type: 'folder', path: '/shop' });
    expect(shop.type === 'folder' && shop.children).toEqual([
      expect.objectContaining({ id: 'cart', path: '/shop/cart', layout: 'Main', flag: { name: 'newCart', is: true } }),
      expect.objectContaining({ id: 'orders', redirectTo: 'cart' })
    ]);
  });
});

describe('searchSitemap', () => {
  it('finds by name or address, and keeps the folders leading to a match lit', () => {
    const entries = schemaToSitemap([page('cart', { folder: 'shop' }), page('home', {})], folders);

    const found = searchSitemap(entries, 'CART');
    expect(found.matches).toEqual(['cart']);
    expect([...found.visible]).toEqual(['cart', 'shop']);
    expect(searchSitemap(entries, '  ').matches).toEqual([]);
  });

  it('gives every address as the router has it: no slash twice, none after a folder’s own page', () => {
    const groups: PageFolder[] = [
      { id: 'account', name: 'Account', slug: '' },
      { id: 'office', name: 'Back office', slug: 'support' }
    ];
    const paths = (entries: SitemapEntry[]): string[] =>
      entries.flatMap(entry => [entry.path, ...(entry.type === 'folder' ? paths(entry.children) : [])]);

    expect(
      paths(
        schemaToSitemap(
          [
            page('home', { slug: '' }),
            page('sign-in', { folder: 'account' }),
            page('salons', { slug: '', folder: 'office' })
          ],
          groups
        )
      )
    ).toEqual(['/', '/', '/sign-in', '/support', '/support']);
  });

  it('puts a space that serves businesses’ sites at the top: its own, a business’s, and what both share', () => {
    const entries = schemaToSitemap(
      [page('home', { slug: '', tenant: 'none' }), page('today', { folder: 'dashboard' }), page('sign-in', {})],
      [{ id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' }],
      {},
      true
    );

    expect(
      entries.map(entry => entry.type === 'folder' && [entry.site, entry.children.map(child => child.id)])
    ).toEqual([
      ['space', ['home']],
      ['businesses', ['dashboard']],
      ['shared', ['sign-in']]
    ]);
  });
});
