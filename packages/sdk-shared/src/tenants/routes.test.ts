import { describe, expect, it } from 'vitest';

import { routeSegmentsOf } from './routes';

import type { Element, PageFolder } from '../types';

const page = (id: string, attributes: Record<string, unknown>) =>
  ({ id, definition: { type: 'page' }, attributes }) as unknown as Element; // The attributes the router reads of a page.

const flat = {
  home: page('home', { slug: '', default: true }),
  join: page('join', { slug: 'join' }),
  salons: page('admin-salons', { slug: '', folder: 'back-office' }),
  salon: page('a-salon', { slug: 'salon', folder: 'back-office' }),
  today: page('today', { slug: '', folder: 'dashboard' }),
  missing: page('not-found', { pageType: 'notFound' })
};
const pageFolders: PageFolder[] = [
  { id: 'back-office', name: 'Back office', slug: 'admin' },
  { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' }
];

/**
 * A tenant reached by its path is named by the address's first segment, before any page: one named as a route of the
 * space's own hid it — Turnero's back office (`/admin`) was a 404 for everybody once a salon signed up as `admin`.
 */
describe('the addresses no tenant may be named after', () => {
  const segments = routeSegmentsOf({ flat, pages: Object.keys(flat), pageFolders });

  it('are every page’s first segment, as the router reads it — its folder’s slug, never the folder’s id', () => {
    expect(segments).toContain('join');
    expect(segments).toContain('admin');
    expect(segments).toContain('manage');
    expect(segments).not.toContain('back-office');
  });

  it('are every page’s id too, which the router answers as well', () => {
    expect(segments).toContain('salon');
    expect(segments).toContain('today');
  });

  it('are the server’s own addresses, which no page declares', () => {
    for (const own of ['auth', 'fn', 'health']) {
      expect(segments).toContain(own);
    }
  });

  it('leave every other name free', () => {
    expect(segments).not.toContain('lola');
    expect(segments).not.toContain('*');
  });
});
