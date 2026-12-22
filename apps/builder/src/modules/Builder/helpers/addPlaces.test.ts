import { describe, expect, it } from 'vitest';

import { addPlacesOf } from './addPlaces';

import type { ComponentDefinition, Element } from '@plitzi/sdk-shared';

const element = (id: string, type: string, parentId?: string, items?: string[]): Element => ({
  id,
  attributes: {},
  definition: {
    rootId: 'home',
    label: type,
    type,
    styleSelectors: { base: '' },
    ...(parentId ? { parentId } : {}),
    ...(items ? { items } : {})
  }
});

const flat: Record<string, Element> = {
  home: element('home', 'page', undefined, ['hero', 'test']),
  hero: element('hero', 'container', 'home', ['title']),
  title: element('title', 'heading', 'hero'),
  test: element('test', 'variants', 'home', ['a']),
  a: element('a', 'variantItem', 'test', [])
};

// Only whether a type holds children is read of a definition here.
const definitions = Object.fromEntries(
  ['page', 'container', 'variants', 'variantItem'].map(type => [type, { definition: { type, items: [] } }])
) as unknown as Record<string, ComponentDefinition>;

const places = (type: string, selected?: string) =>
  addPlacesOf(type, { selected, rootId: 'home', flat, definitions }).map(({ toId, position }) => `${position} ${toId}`);

describe('where an element added by a click goes', () => {
  it('is inside the one selected when it holds others, else right after it, else at the end of the page', () => {
    expect(places('image', 'hero')).toEqual(['inside hero', 'bottom hero', 'inside home']);
    expect(places('image', 'title')).toEqual(['bottom title', 'inside home']);
    expect(places('image')).toEqual(['inside home']);
  });

  it('is not beside something selected in another page or component', () => {
    const elsewhere = { ...flat, hero: { ...flat.hero, definition: { ...flat.hero.definition, rootId: 'about' } } };

    expect(addPlacesOf('image', { selected: 'hero', rootId: 'home', flat: elsewhere, definitions })).toEqual([
      { toId: 'home', position: 'inside' }
    ]);
  });

  it('is only under what a part works inside: nowhere else is a place for it', () => {
    expect(places('variantItem', 'a')).toEqual(['inside a', 'bottom a']);
    expect(places('variantItem', 'title')).toEqual([]);
  });
});
