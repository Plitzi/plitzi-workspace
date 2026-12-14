import { describe, expect, it } from 'vitest';

import { applySketchOperations } from './operations';
import { sketchClearSpot, sketchPageOverlaps, sketchTidy } from './placing';
import { context } from './tests/fixtures';
import { page, sketch } from './tests/fixtures';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

const taken = { at: 1, elements: {}, looks: {} };

// A part 400 px into a space page 2000×1200: what is drawn around it runs from x -400 to 1600.
const part: SketchPage = {
  ...page([]),
  id: 'part',
  source: {
    kind: 'space-part',
    pageId: 'home',
    elementId: 'hero',
    x: 400,
    y: 100,
    pageWidth: 2000,
    pageHeight: 1200,
    taken
  }
};

const at = (id: string, x: number, y: number): SketchPage => ({ ...page([]), id, x, y, width: 600, height: 300 });

describe('where pages sit on a sketch', () => {
  it('says the pages a page sits on, the page drawn around a part included', () => {
    const placing = {
      sketch: sketch(['part', 'on', 'apart']),
      pages: { part, on: at('on', 1500, 50), apart: at('apart', 5000, 0) }
    };

    expect(sketchPageOverlaps(placing, 'on').map(each => each.id)).toEqual(['part']);
    expect(sketchPageOverlaps(placing, 'apart')).toEqual([]);
  });

  it('moves a page clear of the rest, never in its own way', () => {
    const placing = { sketch: sketch(['part', 'on']), pages: { part, on: at('on', 1500, 50) } };
    const spot = sketchClearSpot(placing, { width: 600, height: 300 }, { kind: 'empty' }, 'on');
    const moved = { sketch: placing.sketch, pages: { ...placing.pages, on: { ...placing.pages.on, ...spot } } };

    expect(spot.x).toBeGreaterThan(1600);
    expect(sketchPageOverlaps(moved, 'on')).toEqual([]);
  });

  it('tidies the sketch into rows, nothing on anything, and moves nothing already in its place', () => {
    const note = { id: 'n1', text: 'later', x: 100, y: 100, width: 300, height: 200, z: 1 };
    const placing = {
      sketch: sketch(['part', 'on', 'apart'], { notes: [note] }),
      pages: { part, on: at('on', 1500, 50), apart: at('apart', -9000, 4000) }
    };
    const moves = sketchTidy(placing);
    const tidied = applySketchOperations(placing, moves, context({ writer: 'person' }));
    expect(tidied.ok).toBe(true);
    if (!tidied.ok) {
      return;
    }

    for (const id of ['part', 'on', 'apart']) {
      expect(sketchPageOverlaps(tidied.state, id)).toEqual([]);
    }

    // The part's page drawn around it starts where the row does.
    expect(tidied.state.pages.part).toMatchObject({ x: 400, y: 100 });
    expect(sketchTidy(tidied.state)).toEqual([]);
  });
});
