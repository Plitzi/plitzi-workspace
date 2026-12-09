import { describe, expect, it } from 'vitest';

import { attributesAsType, freeSlugFor, notFoundPageIn, slugOfName } from './notFoundPages';
import { isNotFoundPage } from './pageTypes';

import type { Element } from '../types';

const page = (id: string, attributes: Record<string, unknown>): Element => ({
  id,
  attributes,
  definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
});

const space = (...list: Element[]) => ({
  flat: Object.fromEntries(list.map(each => [each.id, each])),
  pages: list.map(each => each.id)
});

describe('the page for the addresses nothing answers, one per place', () => {
  const pages = space(
    page('home', { name: 'Home', slug: '' }),
    page('lost', { name: 'Not found', pageType: 'notFound' }),
    page('docs-lost', { name: 'Docs not found', pageType: 'notFound', folder: 'docs' }),
    page('not-found-old', { name: 'Old', slug: 'not-found' })
  );

  it('is the page of type notFound, in the place asked about — never read off a slug', () => {
    expect(isNotFoundPage({ pageType: 'notFound' })).toBe(true);
    expect(isNotFoundPage({ slug: '*' })).toBe(false);
    expect(isNotFoundPage({ slug: 'blog/*' })).toBe(false);
    expect(isNotFoundPage({ pageType: 'lost' })).toBe(false);
    expect(notFoundPageIn(pages, '')).toBe('lost');
    expect(notFoundPageIn(pages, 'docs')).toBe('docs-lost');
    expect(notFoundPageIn(pages, 'blog')).toBeUndefined();
    expect(notFoundPageIn(pages, '', 'lost')).toBeUndefined();
  });

  it('gives a page that stops being one a slug of its name nobody beside it has', () => {
    expect(slugOfName(' Not   found! ')).toBe('not-found');
    expect(freeSlugFor(pages, 'lost')).toBe('not-found-2');
    expect(freeSlugFor(pages, 'docs-lost')).toBe('docs-not-found');
  });
});

describe('a page made another type', () => {
  const pages = space(
    page('home', { name: 'Home', slug: '' }),
    page('lost', { name: 'Not found', pageType: 'notFound' }),
    page('about', { name: 'About', slug: 'about' }),
    page('old', { name: 'Old', slug: '*' }),
    page('down', { name: 'Down', slug: 'down', pageType: 'unavailable', unavailableWhen: ['serverDown'] })
  );

  it('is a 404 or maintenance page with no home in it, its slug kept for if it is a page again', () => {
    expect(attributesAsType(pages, 'about', 'maintenance')).toMatchObject({
      pageType: 'maintenance',
      default: false,
      slug: 'about'
    });
  });

  // When it is drawn is the unavailable page's alone: kept while it is that page, never left on another.
  it('keeps when the unavailable page is drawn only while it is that page', () => {
    expect(attributesAsType(pages, 'down', 'unavailable')).toMatchObject({ unavailableWhen: ['serverDown'] });
    expect(attributesAsType(pages, 'down', 'maintenance')).not.toHaveProperty('unavailableWhen');
    expect(attributesAsType(pages, 'down', 'page')).toEqual({ name: 'Down', slug: 'down' });
  });

  it('is a page again at its own slug, or at one of its name nobody beside it has', () => {
    expect(attributesAsType(pages, 'lost', 'page')).toEqual({ name: 'Not found', slug: 'not-found' });
    expect(attributesAsType(pages, 'old', 'page')).toMatchObject({ slug: 'old' });
    expect(attributesAsType(pages, 'about', 'page')).toMatchObject({ slug: 'about' });
    expect(attributesAsType(pages, 'about', 'page')).not.toHaveProperty('pageType');
  });
});
