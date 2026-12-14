import { describe, expect, it } from 'vitest';

import { arrangeOperations } from './arrange';
import { clearSpot } from './placing';
import { searchSketch } from './search';

import type { SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const object = (id: string, x: number, y: number, width = 100, text = id): SketchObject => ({
  id,
  parentId: 'home',
  type: 'object',
  kind: 'text',
  text,
  box: { x, y, width, height: 50, rotation: 0 },
  z: 1,
  version: 1,
  look: {}
});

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

describe('arranging what is selected', () => {
  it('aligns left edges to the leftmost', () => {
    expect(arrangeOperations(page([object('a', 10, 0), object('b', 60, 100)]), ['a', 'b'], 'left')).toEqual([
      { op: 'update', pageId: 'home', id: 'b', box: { x: 10, y: 100 } }
    ]);
  });

  it('spreads across to equal gaps', () => {
    const ops = arrangeOperations(
      page([object('a', 0, 0), object('b', 150, 0), object('c', 400, 0)]),
      ['a', 'b', 'c'],
      'spread-across'
    );

    expect(ops).toEqual([{ op: 'update', pageId: 'home', id: 'b', box: { x: 200, y: 0 } }]);
  });
});

describe('a clear spot', () => {
  it('is where it was asked when nothing is there, else the nearest one clear', () => {
    const busy = page([object('a', 400, 300, 200)]);

    expect(clearSpot(page([]), { width: 100, height: 50 }, { x: 400, y: 300 })).toEqual({ x: 400, y: 300 });
    expect(clearSpot(busy, { width: 100, height: 50 }, { x: 400, y: 300 })).not.toEqual({ x: 400, y: 300 });
  });
});

describe('searching a sketch', () => {
  it('finds by words, kind and tokens, in reading order', () => {
    const found = searchSketch(
      [page([object('b', 0, 200, 100, 'Get started'), object('a', 0, 0, 100, 'Start here')])],
      'start'
    );

    expect(found.map(hit => hit.nodeId)).toEqual(['a', 'b']);
    expect(searchSketch([page([object('a', 0, 0)])], '')).toEqual([]);
  });
});
