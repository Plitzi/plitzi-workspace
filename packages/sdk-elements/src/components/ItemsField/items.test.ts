import { describe, expect, it } from 'vitest';

import { copyOf, fieldLabel, itemFields, itemTitle, movedItem, newItem } from './items';

const DISHES = [
  { id: 'eggs', name: 'Eggs Mirabel', price: 9, vegan: false, tags: ['brunch'] },
  { id: 'toast', name: 'Tomato toast', price: 7, vegan: true, tags: ['quick'], note: 'Heirloom tomato' }
];

describe('the fields of a list’s items', () => {
  it('are every field any item has, each written as what it holds', () => {
    expect(itemFields(DISHES)).toEqual([
      { name: 'id', label: 'Id', kind: 'text' },
      { name: 'name', label: 'Name', kind: 'text' },
      { name: 'price', label: 'Price', kind: 'number' },
      { name: 'vegan', label: 'Vegan', kind: 'switch' },
      { name: 'tags', label: 'Tags', kind: 'other' },
      { name: 'note', label: 'Note', kind: 'text' }
    ]);
  });

  it('give long words several lines', () => {
    expect(itemFields([{ body: 'word '.repeat(20) }])).toEqual([{ name: 'body', label: 'Body', kind: 'long' }]);
  });

  it('are said as words', () => {
    expect(['firstName', 'opening-hours', 'plan_price'].map(fieldLabel)).toEqual([
      'First name',
      'Opening hours',
      'Plan price'
    ]);
  });
});

describe('what an item is called', () => {
  it('is the field that names it, else its first words, else its place', () => {
    expect(itemTitle(DISHES[0], 0)).toBe('Eggs Mirabel');
    expect(itemTitle({ id: 'x', day: 'Monday' }, 0)).toBe('Monday');
    expect(itemTitle({ price: 3 }, 2)).toBe('Item 3');
    expect(itemTitle('Mon', 0)).toBe('Mon');
  });
});

describe('a new item', () => {
  it('has the fields of the others, empty, and a name of its own', () => {
    expect(newItem(DISHES, '')).toEqual({
      id: 'toast-2',
      name: '',
      price: 0,
      vegan: false,
      tags: ['quick'],
      note: ''
    });
  });

  it('is a word in a list of words, and has a title in an empty list', () => {
    expect(newItem(['Mon'], '')).toBe('');
    expect(newItem([], '')).toEqual({ title: '' });
  });

  it('copied, never shares the name its row is known by', () => {
    const slugged = [{ slug: 'a' }, { slug: 'a-2' }];

    expect(copyOf(slugged[0], slugged, 'slug')).toEqual({ slug: 'a-3' });
    expect(copyOf({ id: 4 }, [{ id: 4 }, { id: 9 }], '')).toEqual({ id: 10 });
  });
});

describe('an item moved', () => {
  it('lands where it was sent, the others in their order', () => {
    expect(movedItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(movedItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});
