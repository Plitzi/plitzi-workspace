import { describe, expect, it } from 'vitest';

import { expectedOf, sentenceOf, titleFrom } from './sentences';

// A press on a map's canvas lands on a point of it: said, where a centre is said by the element alone.
describe('a click as a person reads it', () => {
  it('says where in the element it lands, when not its centre', () => {
    expect(sentenceOf({ kind: 'click', element: 'map', point: { x: 30, y: 60 } }).parts).toEqual([
      { text: 'Click' },
      { element: 'map' },
      { text: 'at' },
      { value: '30% across, 60% down' }
    ]);
    expect(sentenceOf({ kind: 'click', element: 'add' }).parts).toEqual([{ text: 'Click' }, { element: 'add' }]);
  });
});

const nameOf = (id: string): string => ({ add: 'Add to basket', count: 'Basket' })[id] ?? id;

describe('what a test says of itself', () => {
  it('is titled by what it does first and what it checks last, when its author gave it none', () => {
    expect(
      titleFrom(
        [
          { kind: 'expectShown', element: 'add' },
          { kind: 'click', element: 'add' },
          { kind: 'expectText', element: 'count', text: '1' }
        ],
        nameOf
      )
    ).toBe('Click Add to basket, then check Basket shows “1”');
    expect(titleFrom([], nameOf)).toBe('');
  });

  it('says once the words an element is known by', () => {
    expect(expectedOf({ kind: 'expectText', element: 'add', text: 'Add to basket' }, nameOf)).toBe(
      'The page shows “Add to basket”'
    );
  });

  it('says what a check expected, and nothing of something done', () => {
    expect(expectedOf({ kind: 'expectCount', element: 'count', count: 2, at: '>=' }, nameOf)).toBe(
      'There are at least “2” of Basket'
    );
    expect(expectedOf({ kind: 'click', element: 'add' }, nameOf)).toBeUndefined();
  });
});
