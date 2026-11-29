import { describe, expect, it } from 'vitest';

import { homeReplacedBy } from './home';

import type { Element } from '../types';

const page = (id: string, attributes: Record<string, unknown>): Element => ({
  id,
  attributes: { slug: id, default: false, ...attributes },
  definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
});

const schema = (flat: Record<string, Element>) => ({
  flat,
  pages: Object.keys(flat),
  pageFolders: [{ id: 'salon', name: 'Salon', slug: '', tenant: 'required' as const }]
});

describe('the home a page made the home replaces', () => {
  it("is the space's one home, where it serves no businesses", () => {
    expect(homeReplacedBy(schema({ home: page('home', { default: true }), about: page('about', {}) }), 'about')).toBe(
      'home'
    );
  });

  it("is its own site's home alone — a business's page leaves the product's", () => {
    const space = schema({
      product: page('product', { default: true, tenant: 'none' }),
      salon: page('salon', { folder: 'salon' }),
      book: page('book', { folder: 'salon', default: true }),
      join: page('join', { tenant: 'none' })
    });

    expect(homeReplacedBy(space, 'salon')).toBe('book');
    expect(homeReplacedBy(space, 'join')).toBe('product');
    expect(homeReplacedBy(space, 'product')).toBeUndefined();
  });
});
