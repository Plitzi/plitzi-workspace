import { describe, expect, it } from 'vitest';

import { foldersOfSite, homeOfSite, inSite, isShared } from './sites';

import type { Element, PageFolder } from '@plitzi/sdk-shared';

const page = (id: string, attributes: Record<string, unknown>, type = 'page'): Element => ({
  id,
  attributes: { slug: id, ...attributes },
  definition: { rootId: id, label: id, type, items: [], styleSelectors: { base: '' } }
});

const folders: PageFolder[] = [
  { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
  { id: 'settings', name: 'Settings', slug: 'settings', parentId: 'dashboard' },
  { id: 'account', name: 'Account', slug: '' },
  { id: 'legal', name: 'Legal', slug: 'legal' },
  { id: 'fresh', name: 'Fresh', slug: 'fresh' }
];

const pages = [
  page('product', { tenant: 'none' }),
  page('salon', { tenant: 'required' }),
  page('today', { folder: 'dashboard', tenant: 'none' }),
  page('plan', { folder: 'settings' }),
  page('signIn', { folder: 'account' }),
  page('terms', { folder: 'legal', tenant: 'none' }),
  page('frame', {}, 'layoutContainer')
];

describe('the sites of the Pages panel', () => {
  it("puts each page in its site — its folder's word first — and a shared one in both", () => {
    const of = (site: 'space' | 'businesses') => pages.filter(each => inSite(each, folders, site)).map(each => each.id);

    expect(of('space')).toEqual(['product', 'signIn', 'terms', 'frame']);
    expect(of('businesses')).toEqual(['salon', 'today', 'plan', 'signIn', 'frame']);
    expect(isShared(pages[4], folders)).toBe(true);
    expect(isShared(pages[2], folders)).toBe(false);
    expect(isShared(pages[6], folders)).toBe(false);
  });

  it('shows a folder for both only where it holds something of the site, or nothing yet', () => {
    expect(foldersOfSite(folders, pages, 'space').map(each => each.id)).toEqual(['account', 'legal', 'fresh']);
    expect(foldersOfSite(folders, pages, 'businesses').map(each => each.id)).toEqual([
      'dashboard',
      'settings',
      'account',
      'fresh'
    ]);
  });

  it('opens each site on its own home, a page of both only where the site has none', () => {
    const flat = Object.fromEntries(
      [
        ...pages,
        page('home', { tenant: 'none', default: true }),
        page('salonHome', { tenant: 'required', default: true })
      ].map(each => [each.id, each])
    );

    expect(homeOfSite(flat, folders, 'space')).toBe('home');
    expect(homeOfSite(flat, folders, 'businesses')).toBe('salonHome');
    expect(homeOfSite({ signIn: pages[4] }, folders, 'businesses')).toBe('signIn');
  });
});
