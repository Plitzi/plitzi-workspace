import { describe, expect, it } from 'vitest';

import { containerAt, landing } from './landing';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height, rotation: 0 });

const author = { userId: 1, name: 'ana' };

const nodes: SketchNode[] = [
  {
    id: 'band',
    parentId: 'home',
    type: 'layer',
    arrangement: { mode: 'free' },
    box: box(0, 0, 1000, 300),
    z: 1,
    version: 1,
    look: {}
  },
  {
    id: 'title',
    parentId: 'band',
    type: 'object',
    kind: 'heading',
    text: 'Hi',
    box: box(100, 100, 300, 50),
    z: 1,
    version: 1,
    look: {}
  },
  {
    id: 'row',
    parentId: 'home',
    type: 'layer',
    arrangement: { mode: 'row', gap: 0, padding: 0, align: 'start' },
    box: box(0, 400, 1000, 100),
    z: 2,
    version: 1,
    look: {}
  },
  {
    id: 'a',
    parentId: 'row',
    type: 'object',
    kind: 'button',
    text: 'A',
    box: box(0, 0, 200, 100),
    z: 1,
    version: 1,
    look: {}
  },
  {
    id: 'b',
    parentId: 'row',
    type: 'object',
    kind: 'button',
    text: 'B',
    box: box(0, 0, 200, 100),
    z: 2,
    version: 1,
    look: {}
  }
];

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
  nodes: Object.fromEntries(nodes.map(node => [node.id, node])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

describe('where something dragged lands', () => {
  it('is the innermost layer under its middle, not one it moves, else the page', () => {
    expect(containerAt(page, { x: 50, y: 50 }, ['title'])).toBe('band');
    expect(containerAt(page, { x: 50, y: 50 }, ['band'])).toBe('home');
    expect(containerAt(page, { x: 50, y: 700 }, ['title'])).toBe('home');
  });

  it('stays in what holds it when let go over it', () => {
    expect(landing(page, { title: box(200, 120, 300, 50) }, { title: box(200, 120, 300, 50) })).toEqual([
      { op: 'update', pageId: 'home', id: 'title', box: box(200, 120, 300, 50) }
    ]);
  });

  it('leaves its layer for the page when let go outside it, drawn where it was let go', () => {
    expect(landing(page, { title: box(100, 600, 300, 50) }, { title: box(100, 600, 300, 50) })).toEqual([
      { op: 'reparent', pageId: 'home', id: 'title', parentId: 'home' },
      { op: 'update', pageId: 'home', id: 'title', box: { x: 100, y: 600, width: 300, height: 50 } }
    ]);
  });

  it('joins a row at the place its middle reached', () => {
    expect(landing(page, { title: box(150, 425, 100, 50) }, {})).toEqual([
      { op: 'reparent', pageId: 'home', id: 'title', parentId: 'row' },
      { op: 'order', pageId: 'home', id: 'title', to: 'backward' }
    ]);
  });
});
