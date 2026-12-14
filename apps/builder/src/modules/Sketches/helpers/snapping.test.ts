import { describe, expect, it } from 'vitest';

import { MIN_SIZE, snapMove, snapResize, stopsOf } from './snapping';

const page = { x: 0, y: 0, width: 1000, height: 800 };
const card = { x: 100, y: 100, width: 200, height: 100 };

describe('where a moved box stops', () => {
  it('lines its left edge up with another’s, within reach, and draws the guide across both', () => {
    const stops = stopsOf([card], page);
    const { box, guides } = snapMove({ x: 104, y: 400, width: 50, height: 50 }, stops, 6);

    expect(box.x).toBe(100);
    expect(guides).toContainEqual({ axis: 'x', at: 100, from: 100, to: 450 });
  });

  it('lines its middle up with the page’s middle', () => {
    const stops = stopsOf([], page);
    const { box } = snapMove({ x: 448, y: 300, width: 100, height: 40 }, stops, 6);

    expect(box.x + box.width / 2).toBe(500);
  });

  // Down a page something is always just above: its edge or a gap from it was nearer, and nothing ever centred.
  it('centres before an edge or a gap that is nearer, and draws the centre’s guide', () => {
    const band = { x: 0, y: 100, width: 1000, height: 200 };
    const above = { x: 100, y: 120, width: 200, height: 52 };
    const stops = stopsOf([band, above], page);
    // Its middle 4px off the band's (200); its top 1px off a gap of 8 below the one above (180).
    const { box, guides } = snapMove({ x: 400, y: 181, width: 100, height: 46 }, stops, 6);

    expect(box.y + box.height / 2).toBe(200);
    expect(guides).toContainEqual(expect.objectContaining({ axis: 'y', at: 200 }));
  });

  it('keeps a standard distance from a neighbour', () => {
    const stops = stopsOf([card], page);
    const { box } = snapMove({ x: 330, y: 100, width: 80, height: 100 }, stops, 6);

    // The card ends at 300: 24 past it.
    expect(box.x).toBe(324);
  });

  it('stays where it is put when nothing is in reach', () => {
    const stops = stopsOf([card], page);
    const moved = { x: 613, y: 517, width: 31, height: 29 };

    expect(snapMove(moved, stops, 6)).toEqual({ box: moved, guides: [] });
  });
});

describe('where a resized box stops', () => {
  it('snaps the side it is pulled by to another’s edge, the other side kept', () => {
    const stops = stopsOf([card], page);
    const { box } = snapResize({ x: 400, y: 300, width: 96, height: 50 }, { x: 'start' }, stops, 6);

    // Its left edge was at 400; the card's right edge, 300 + 24 gap = 324, is out of reach; 400 itself matches nothing.
    expect(box).toEqual({ x: 400, y: 300, width: 96, height: 50 });

    const pulled = snapResize({ x: 120, y: 300, width: 182, height: 50 }, { x: 'end' }, stops, 6);
    expect(pulled.box).toEqual({ x: 120, y: 300, width: 180, height: 50 });
  });

  it('never makes a box smaller than its minimum', () => {
    const stops = stopsOf([], page);
    const { box } = snapResize({ x: 500, y: 300, width: 2, height: 50 }, { x: 'end' }, stops, 0);

    expect(box.width).toBe(MIN_SIZE);
  });
});
