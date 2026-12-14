import { describe, expect, it } from 'vitest';

import { dragTo, isArrangedMember, isMovable, reorderTo, startDrag } from './drag';

import type { SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

const object = (id: string, x: number, y: number, parentId = 'home'): SketchObject => ({
  id,
  parentId,
  type: 'object',
  kind: 'shape',
  box: { x, y, width: 100, height: 100, rotation: 0 },
  z: 1,
  version: 1,
  look: {}
});

const author = { userId: 1, name: 'ana' };

const page = (nodes: SketchNode[]): SketchPage => ({
  id: 'home',
  sketchId: 's1',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1000,
  height: 800,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(node => [node.id, node])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

const hero: SketchNode = {
  id: 'hero',
  parentId: 'home',
  type: 'layer',
  arrangement: { mode: 'free' },
  box: { x: 200, y: 100, width: 600, height: 400, rotation: 0 },
  z: 1,
  version: 1,
  look: {}
};

describe('a drag on a sketch page', () => {
  it('moves what is selected together, by the pointer over the zoom, each in what holds it', () => {
    const session = startDrag(
      page([hero, object('a', 10, 10, 'hero'), object('b', 400, 300)]),
      ['a', 'b'],
      { x: 0, y: 0 },
      2,
      'move'
    );
    const { boxes, drawn } = dragTo(session, { x: 33, y: 47 }, true);

    expect(boxes.a).toMatchObject({ x: 27, y: 34 });
    expect(drawn.a).toMatchObject({ x: 227, y: 134 });
    expect(boxes.b).toMatchObject({ x: 417, y: 324 });
  });

  it('lines up with what is drawn on the page, unless ⌘ is held', () => {
    const session = startDrag(page([object('a', 100, 100), object('c', 700, 600)]), ['a'], { x: 0, y: 0 }, 1, 'move');

    expect(dragTo(session, { x: 597, y: 0 }, false).boxes.a.x).toBe(700);
    expect(dragTo(session, { x: 597, y: 0 }, true).boxes.a.x).toBe(697);
  });

  it('resizes the one node by the side its handle pulls, keeping its turn', () => {
    const turned = { ...object('a', 100, 100), box: { x: 100, y: 100, width: 100, height: 100, rotation: 12 } };
    const session = startDrag(page([turned]), ['a'], { x: 0, y: 0 }, 1, 'resize', { x: 'start', y: 'end' });

    expect(dragTo(session, { x: 40, y: 50 }, true).boxes.a).toEqual({
      x: 140,
      y: 100,
      width: 60,
      height: 150,
      rotation: 12
    });
  });

  it('leaves alone what a column places and what is locked', () => {
    const column: SketchNode = { ...hero, arrangement: { mode: 'column', gap: 8, padding: 0, align: 'start' } };
    const locked = { ...object('l', 0, 0), locked: true };

    expect(isMovable(page([column, object('m', 0, 0, 'hero')]), 'm')).toBe(false);
    expect(isMovable(page([locked]), 'l')).toBe(false);
  });
});

describe('what a layer holds, and what a column places', () => {
  it('goes with the layer while it is dragged, drawn there and never written', () => {
    const session = startDrag(page([hero, object('a', 10, 10, 'hero')]), ['hero'], { x: 0, y: 0 }, 1, 'move');
    const { boxes, drawn } = dragTo(session, { x: 50, y: 20 }, true);

    expect(Object.keys(boxes)).toEqual(['hero']);
    expect(drawn.hero).toMatchObject({ x: 250, y: 120 });
    expect(drawn.a).toMatchObject({ x: 260, y: 130 });
  });

  it('is carried to another place in its column by where it is let go', () => {
    const column: SketchNode = {
      id: 'hero',
      parentId: 'home',
      type: 'layer',
      arrangement: { mode: 'column', gap: 0, padding: 0, align: 'start' },
      box: { x: 200, y: 100, width: 600, height: 400, rotation: 0 },
      z: 1,
      version: 1,
      look: {}
    };
    const members = ['one', 'two', 'three'].map((id, index) => ({ ...object(id, 0, 0, 'hero'), z: index + 1 }));
    const arranged = page([column, ...members]);

    expect(isArrangedMember(arranged, 'one')).toBe(true);
    expect(isMovable(arranged, 'one')).toBe(false);
    // Dropped below the last: two steps forward, one place each.
    expect(reorderTo(arranged, 'one', { x: 250, y: 1000 })).toEqual([
      { op: 'order', pageId: 'home', id: 'one', to: 'forward' },
      { op: 'order', pageId: 'home', id: 'one', to: 'forward' }
    ]);
    // Dropped above the first: where it is, nothing to write.
    expect(reorderTo(arranged, 'one', { x: 250, y: 0 })).toEqual([]);
  });
});
