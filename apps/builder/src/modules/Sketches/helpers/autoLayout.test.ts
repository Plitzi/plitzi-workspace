import { describe, expect, it } from 'vitest';

import { autoLayout, freeLayer } from './autoLayout';

import type { SketchLayer, SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height, rotation: 0 });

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

const layer = (arrangement: SketchLayer['arrangement']): SketchNode => ({
  id: 'card',
  parentId: 'home',
  type: 'layer',
  arrangement,
  box: box(100, 100, 400, 100),
  z: 1,
  version: 1,
  look: {}
});

const object = (id: string, x: number, y: number, z: number): SketchNode => ({
  id,
  parentId: 'card',
  type: 'object',
  kind: 'text',
  text: id,
  box: box(x, y, 200, 40),
  z,
  version: 1,
  look: {}
});

describe('auto-layout, applied once', () => {
  it('lays the members out in a column and leaves them — and the layer — free, the layer as tall as they are', () => {
    const operations = autoLayout(
      page([layer({ mode: 'free' }), object('a', 50, 70, 1), object('b', 10, 0, 2)]),
      'card',
      {
        mode: 'column',
        gap: 10,
        padding: 20,
        align: 'start'
      }
    );

    expect(operations).toEqual([
      { op: 'update', pageId: 'home', id: 'a', box: { x: 20, y: 20, width: 200, height: 40 } },
      { op: 'update', pageId: 'home', id: 'b', box: { x: 20, y: 70, width: 200, height: 40 } },
      { op: 'update', pageId: 'home', id: 'card', box: { width: 400, height: 130 } }
    ]);
    expect(operations.some(operation => operation.op === 'update' && 'arrangement' in operation)).toBe(false);
  });

  it('frees a column with each member where it is drawn', () => {
    const operations = freeLayer(
      page([
        layer({ mode: 'column', gap: 10, padding: 0, align: 'start' }),
        object('a', 0, 0, 1),
        object('b', 0, 0, 2)
      ]),
      'card'
    );

    expect(operations).toEqual([
      { op: 'update', pageId: 'home', id: 'card', arrangement: { mode: 'free' } },
      { op: 'update', pageId: 'home', id: 'a', box: { x: 0, y: 0, width: 200, height: 40 } },
      { op: 'update', pageId: 'home', id: 'b', box: { x: 0, y: 50, width: 200, height: 40 } }
    ]);
  });
});
