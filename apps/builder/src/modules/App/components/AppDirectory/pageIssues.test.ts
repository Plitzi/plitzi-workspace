import { describe, expect, it } from 'vitest';

import { folderIssues, issuesByPage } from './pageIssues';

import type { Element, PageFolder } from '@plitzi/sdk-shared';

const element = (id: string, rootId: string = id) =>
  ({
    id,
    attributes: {},
    definition: { type: 'text', rootId, items: [], styleSelectors: { base: '' } }
  }) as unknown as Element;

const issue = (elementId: string | null) => ({
  code: 'x',
  message: 'x',
  elementId,
  fixable: false,
  fix: null,
  plain: null
});

// A page whose elements were warned of looked like every other in the Pages panel: the warning was in the header only.
describe('issuesByPage', () => {
  it('counts each error and warning on the page its element is in, and leaves out what is on no page', () => {
    const flat = { home: element('home'), title: element('title', 'home'), menu: element('menu', 'shell') };
    const byPage = issuesByPage(
      {
        errors: [issue('title')],
        warnings: [issue('home'), issue('menu'), issue(null), issue('gone')],
        suggestions: []
      },
      flat
    );

    expect(byPage.get('home')).toEqual({ count: 2, broken: true });
    expect(byPage.get('shell')).toEqual({ count: 1, broken: false });
    expect(byPage.size).toBe(2);
  });
});

// A closed folder hid the page its warning was on: the folder says what the pages in it hold.
describe('folderIssues', () => {
  it('sums what the pages at any depth under a folder hold', () => {
    const folders = [
      { id: 'office', name: 'Office', slug: 'office' },
      { id: 'billing', name: 'Billing', slug: 'billing', parentId: 'office' }
    ] as PageFolder[];
    const pages = [
      { ...element('desk'), attributes: { folder: 'office' } },
      { ...element('invoices'), attributes: { folder: 'billing' } },
      { ...element('home'), attributes: {} }
    ] as Element[];
    const byPage = new Map([
      ['desk', { count: 1, broken: false }],
      ['invoices', { count: 2, broken: true }],
      ['home', { count: 5, broken: false }]
    ]);

    expect(folderIssues('office', folders, pages, byPage)).toEqual({ count: 3, broken: true });
    expect(folderIssues('billing', folders, pages, byPage)).toEqual({ count: 2, broken: true });
  });
});
