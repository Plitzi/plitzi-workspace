import { describe, expect, it } from 'vitest';

import { carriedOut, containerAt, landing, offPage } from './landing';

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
    // Larger than the layer under it: the page, never left reaching out of what holds it.
    expect(containerAt(page, { x: 50, y: 250, width: 300, height: 100 }, ['title'])).toBe('home');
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

  it('never joins a row, which would place it elsewhere: it stays where it is let go, over it', () => {
    expect(containerAt(page, { x: 200, y: 450 }, ['title'])).toBe('home');
    expect(landing(page, { title: box(150, 425, 100, 50) }, {})).toEqual([
      { op: 'reparent', pageId: 'home', id: 'title', parentId: 'home' },
      { op: 'update', pageId: 'home', id: 'title', box: { x: 150, y: 425, width: 100, height: 50 } }
    ]);
  });

  it('frees the row it is taken out of first, so what stays in it does not move', () => {
    expect(landing(page, { a: box(100, 650, 200, 100) }, {})).toEqual([
      { op: 'update', pageId: 'home', id: 'row', arrangement: { mode: 'free' } },
      { op: 'update', pageId: 'home', id: 'a', box: { x: 0, y: 0, width: 200, height: 100 } },
      { op: 'update', pageId: 'home', id: 'b', box: { x: 200, y: 0, width: 200, height: 100 } },
      { op: 'reparent', pageId: 'home', id: 'a', parentId: 'home' },
      { op: 'update', pageId: 'home', id: 'a', box: { x: 100, y: 650, width: 200, height: 100 } }
    ]);
  });

  it('is off the page when its middle is', () => {
    expect(offPage(page, [box(900, 100, 300, 50)])).toBe(true);
    expect(offPage(page, [box(800, 100, 300, 50)])).toBe(false);
  });

  it('let go off the page onto another, goes to it where it was let go; on the ground, to a page of its own', () => {
    const other: SketchPage = { ...page, id: 'other', x: 1200, y: 0, nodes: {} };
    const ontoOther = carriedOut(page, { band: box(1300, 50, 1000, 300) }, [page, other], () => 'made');
    const onGround = carriedOut(page, { title: box(1100, 2000, 300, 50) }, [page, other], () => 'made');

    expect(ontoOther?.pageId).toBe('other');
    expect(ontoOther?.operations.at(-1)).toEqual({ op: 'delete', pageId: 'home', ids: ['band'] });
    const put = ontoOther?.operations.find(operation => operation.op === 'put');
    const nodesPut = put?.op === 'put' ? put.nodes : [];
    expect(nodesPut).toHaveLength(2);
    expect(nodesPut[0]).toMatchObject({ parentId: 'other', box: { x: 100, y: 50, width: 1000, height: 300 } });
    expect(nodesPut[1].parentId).toBe(nodesPut[0].id);

    expect(onGround?.pageId).toBe('made');
    expect(onGround?.operations[0]).toMatchObject({
      op: 'addPage',
      id: 'made',
      x: 1100,
      y: 2000,
      width: 300,
      height: 50
    });
  });

  it('let go over a layer of another page, goes into it', () => {
    const holder: SketchNode = {
      id: 'holder',
      parentId: 'other',
      type: 'layer',
      arrangement: { mode: 'free' },
      box: box(100, 100, 600, 400),
      z: 1,
      version: 1,
      look: {}
    };
    const other: SketchPage = { ...page, id: 'other', x: 1200, y: 0, nodes: { holder } };
    const out = carriedOut(page, { title: box(1500, 300, 300, 50) }, [page, other], () => 'made');
    const put = out?.operations.find(operation => operation.op === 'put');

    expect(put?.op === 'put' ? put.nodes[0] : undefined).toMatchObject({
      parentId: 'holder',
      box: { x: 200, y: 200, width: 300, height: 50 }
    });
  });
});
