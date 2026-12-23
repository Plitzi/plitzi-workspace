import { describe, expect, it } from 'vitest';

import FlatMap from './FlatMap';

import type { Element, Schema } from '@plitzi/sdk-shared';

const node = (id: string, parentId: string | undefined, items: string[], attributes = {}): Element => ({
  id,
  attributes,
  definition: { label: id, type: 'container', parentId, rootId: 'home', items, styleSelectors: { base: '' } }
});

const page = (): Schema['flat'] => ({
  home: node('home', undefined, ['left', 'right']),
  left: node('left', 'home', ['card'], { title: 'Left' }),
  right: node('right', 'home', []),
  card: node('card', 'left', [])
});

describe('FlatMap, with somebody else on the document', () => {
  it('puts on an element only what its editor changed of it', () => {
    const flat = page();
    const seen = structuredClone(flat.left);
    flat.left.definition.items?.push('added-since');
    flat.left.attributes.note = 'Theirs';

    const edited = { ...seen, attributes: { title: 'Mine' } };

    expect(FlatMap.getInstance({ flat }).updateElement(edited, seen)).toBe(true);
    expect(flat.left.attributes).toEqual({ title: 'Mine', note: 'Theirs' });
    expect(flat.left.definition.items).toEqual(['card', 'added-since']);
  });

  it('takes an element from where it is, not from where its mover saw it', () => {
    const flat = page();
    FlatMap.moveElement(flat, 'left', 'right', 'card');
    FlatMap.moveElement(flat, 'left', 'home', 'card');

    expect(flat.right.definition.items).toEqual([]);
    expect(flat.home.definition.items).toEqual(['left', 'right', 'card']);
    expect(flat.card.definition.parentId).toBe('home');
  });
});
