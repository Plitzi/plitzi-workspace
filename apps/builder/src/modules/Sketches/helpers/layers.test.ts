import { describe, expect, it } from 'vitest';

import { treeMove } from './layers';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const box = { x: 0, y: 0, width: 100, height: 40, rotation: 0 };

const author = { userId: 1, name: 'ana' };

const object = (id: string, parentId: string, z: number): SketchNode => ({
  id,
  parentId,
  type: 'object',
  kind: 'text',
  text: id,
  box,
  z,
  version: 1,
  look: {}
});

const card: SketchNode = {
  id: 'card',
  parentId: 'home',
  type: 'layer',
  arrangement: { mode: 'free' },
  box: { ...box, width: 400, height: 300 },
  z: 1,
  version: 1,
  look: {}
};

const page: SketchPage = {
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
  // The tree lists, top first: c, b, a, card (and in card: inner).
  nodes: Object.fromEntries(
    [card, object('a', 'home', 2), object('b', 'home', 3), object('c', 'home', 4), object('inner', 'card', 1)].map(
      node => [node.id, node]
    )
  ),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

describe('a row of the layers tree let go on another', () => {
  it('goes down or up among its siblings, a place a step', () => {
    expect(treeMove(page, 'c', 'a', 'bottom')).toEqual([
      { op: 'order', pageId: 'home', id: 'c', to: 'backward' },
      { op: 'order', pageId: 'home', id: 'c', to: 'backward' }
    ]);
    expect(treeMove(page, 'a', 'c', 'top')).toEqual([
      { op: 'order', pageId: 'home', id: 'a', to: 'forward' },
      { op: 'order', pageId: 'home', id: 'a', to: 'forward' }
    ]);
  });

  it('goes into a layer, on top of what it holds — or beside what a layer holds, into it there', () => {
    expect(treeMove(page, 'a', 'card', 'inside')).toEqual([
      { op: 'reparent', pageId: 'home', id: 'a', parentId: 'card' }
    ]);
    expect(treeMove(page, 'a', 'inner', 'bottom')).toEqual([
      { op: 'reparent', pageId: 'home', id: 'a', parentId: 'card' },
      { op: 'order', pageId: 'home', id: 'a', to: 'backward' }
    ]);
  });

  it('never goes into an object, nor a layer into itself', () => {
    expect(treeMove(page, 'a', 'b', 'inside')).toEqual([]);
    expect(treeMove(page, 'card', 'inner', 'top')).toEqual([]);
  });
});
