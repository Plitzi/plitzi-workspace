import { describe, expect, it } from 'vitest';

import { distancesOf } from './distances';

const page = { x: 0, y: 0, width: 1000, height: 800 };

describe('⌥ held', () => {
  it('says how far it is from its nearest neighbour on each side, else from the edge of what holds it', () => {
    const box = { x: 200, y: 100, width: 100, height: 50 };
    const others = [
      { x: 20, y: 110, width: 60, height: 20 },
      { x: 120, y: 90, width: 40, height: 40 },
      // Above it but off to the side: not across from it.
      { x: 600, y: 0, width: 50, height: 50 },
      { x: 250, y: 400, width: 100, height: 10 }
    ];

    expect(distancesOf(box, others, page)).toEqual([
      { axis: 'x', from: 160, to: 200, at: 125, value: 40 },
      { axis: 'x', from: 300, to: 1000, at: 125, value: 700 },
      { axis: 'y', from: 0, to: 100, at: 250, value: 100 },
      { axis: 'y', from: 150, to: 400, at: 250, value: 250 }
    ]);
  });

  it('says nothing on a side it touches', () => {
    expect(distancesOf({ x: 0, y: 0, width: 1000, height: 100 }, [], page)).toEqual([
      { axis: 'y', from: 100, to: 800, at: 500, value: 700 }
    ]);
  });
});
