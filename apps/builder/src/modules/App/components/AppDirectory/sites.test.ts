import { describe, expect, it } from 'vitest';

import { elementSection, findInPages, folderSection, homeOfSite, siteMarkOf } from './sites';

import type { Element, PageFolder } from '@plitzi/sdk-shared';

const page = (id: string, attributes: Record<string, unknown>, type = 'page'): Element => ({
  id,
  attributes: { slug: id, ...attributes },
  definition: { rootId: id, label: id, type, items: [], styleSelectors: { base: '' } }
});

const folders: PageFolder[] = [
  { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
  { id: 'settings', name: 'Settings', slug: 'settings', parentId: 'dashboard', tenant: 'none' },
  { id: 'account', name: 'Account', slug: '' }
];

describe('the sections of the Pages panel', () => {
  it('lists a page or a layout under its site — its folder’s when it is in one — and what says none under both', () => {
    expect(elementSection(page('product', { tenant: 'none' }), folders)).toBe('space');
    expect(elementSection(page('salon', { tenant: 'required' }), folders)).toBe('businesses');
    expect(elementSection(page('today', { folder: 'dashboard' }), folders)).toBe('businesses');
    expect(elementSection(page('signIn', { folder: 'account' }), folders)).toBe('shared');
    expect(elementSection(page('frame', { tenant: 'required' }, 'layoutContainer'), folders)).toBe('businesses');
    expect(elementSection(page('plain', {}, 'layoutContainer'), folders)).toBe('shared');
  });

  it('keeps a folder’s tree whole: a folder inside another is listed where the top one is', () => {
    expect(folderSection('settings', folders)).toBe('businesses');
    expect(folderSection('account', folders)).toBe('shared');
  });

  it('marks what is listed apart from its own site, and nothing else', () => {
    expect(siteMarkOf(page('terms', { folder: 'account', tenant: 'none' }), folders, 'shared')).toBe('space');
    expect(siteMarkOf(page('signIn', { folder: 'account' }), folders, 'shared')).toBeUndefined();
    expect(siteMarkOf(page('today', { folder: 'dashboard' }), folders, 'businesses')).toBeUndefined();
  });

  it('opens each site on its own home', () => {
    const flat = {
      home: page('home', { tenant: 'none', default: true }),
      salon: page('salon', { tenant: 'required', default: true }),
      book: page('book', { tenant: 'required' })
    };

    expect(homeOfSite(flat, folders, 'none')).toBe('home');
    expect(homeOfSite(flat, folders, 'required')).toBe('salon');
    expect(homeOfSite({ book: flat.book }, folders, 'required')).toBe('book');
  });

  it('finds a page by its name or its address, with the folders it is in — and lists everything for no query', () => {
    const pages = [
      page('today', { name: 'Today', slug: '', folder: 'settings' }),
      page('book', { name: 'Book', slug: 'book', tenant: 'required' }),
      page('signIn', { name: 'Sign in', slug: 'sign-in', folder: 'account' })
    ];

    expect(findInPages(pages, folders, '  ')).toBeUndefined();
    const byAddress = findInPages(pages, folders, '/MANAGE/settings');
    expect(byAddress?.elements.map(each => each.id)).toEqual(['today']);
    expect([...(byAddress?.folders ?? [])]).toEqual(['settings', 'dashboard']);
    expect(findInPages(pages, folders, 'sign')?.elements.map(each => each.id)).toEqual(['signIn']);
    expect([...(findInPages(pages, folders, 'account')?.folders ?? [])]).toEqual(['account']);
  });
});
