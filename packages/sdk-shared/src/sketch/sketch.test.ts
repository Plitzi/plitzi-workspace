import { describe, expect, it } from 'vitest';

import { placeNodes, readSketch, readSketchPage, childrenOf, ancestorsOf, isPaintValue } from '.';

import type { SketchLayer, SketchNode, SketchObject, SketchPage } from '.';

const author = { userId: 1, name: 'Ana' };

const object = (id: string, parentId: string, box: Partial<SketchObject['box']> = {}, z = 1): SketchObject => ({
  id,
  parentId,
  type: 'object',
  kind: 'text',
  text: id,
  box: { x: 0, y: 0, width: 100, height: 40, rotation: 0, ...box },
  z,
  version: 1,
  look: {}
});

const layer = (
  id: string,
  parentId: string,
  arrangement: SketchLayer['arrangement'],
  box: Partial<SketchLayer['box']> = {}
): SketchLayer => ({
  id,
  parentId,
  type: 'layer',
  arrangement,
  box: { x: 0, y: 0, width: 400, height: 300, rotation: 0, ...box },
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
  width: 1440,
  height: 900,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(node => [node.id, node])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 2
});

describe('a page’s tree', () => {
  it('lists what a layer holds bottom first, and the layers a node is in', () => {
    const tree = page([
      layer('hero', 'home', { mode: 'free' }),
      object('b', 'hero', {}, 2),
      object('a', 'hero', {}, 1)
    ]);

    expect(childrenOf(tree, 'hero').map(node => node.id)).toEqual(['a', 'b']);
    expect(ancestorsOf(tree, 'a').map(node => node.id)).toEqual(['hero']);
  });

  it('stops at a loop instead of following it', () => {
    const loop = page([layer('x', 'y', { mode: 'free' }), layer('y', 'x', { mode: 'free' })]);

    expect(ancestorsOf(loop, 'x').map(node => node.id)).toEqual(['y']);
  });
});

describe('where each node is drawn', () => {
  it('moves what a free layer holds with it', () => {
    const placed = placeNodes(
      page([layer('hero', 'home', { mode: 'free' }, { x: 100, y: 50 }), object('t', 'hero', { x: 10, y: 20 })])
    );

    expect(placed.t).toMatchObject({ x: 110, y: 70, width: 100 });
  });

  it('stacks a column with its gap and padding, its members stretched when asked', () => {
    const placed = placeNodes(
      page([
        layer('list', 'home', { mode: 'column', gap: 10, padding: 20, align: 'stretch' }, { x: 0, y: 0, width: 400 }),
        object('a', 'list', { x: 999, y: 999 }, 1),
        object('b', 'list', {}, 2)
      ])
    );

    expect(placed.a).toMatchObject({ x: 20, y: 20, width: 360 });
    expect(placed.b).toMatchObject({ x: 20, y: 70 });
  });

  it('lays a grid in rows of its columns', () => {
    const placed = placeNodes(
      page([
        layer('cards', 'home', { mode: 'grid', columns: 2, gap: 20, padding: 0, align: 'stretch' }, { width: 420 }),
        object('a', 'cards', {}, 1),
        object('b', 'cards', { height: 80 }, 2),
        object('c', 'cards', {}, 3)
      ])
    );

    expect(placed.b).toMatchObject({ x: 220, y: 0, width: 200 });
    expect(placed.c).toMatchObject({ x: 0, y: 100 });
  });
});

describe('reading a sketch back', () => {
  it('reads a page whole, and refuses one with a node filed under another id', () => {
    const written = page([object('t', 'home')]);

    expect(readSketchPage(JSON.parse(JSON.stringify(written)))).toEqual(written);
    expect(readSketchPage({ ...written, nodes: { other: written.nodes.t } })).toBeUndefined();
    expect(readSketchPage({ ...written, fidelity: 'wireframe' })?.fidelity).toBe('wireframe');
    expect(readSketchPage({ ...written, fidelity: 'sketchy' })).toBeUndefined();
    expect(readSketchPage({ ...written, nodes: { t: { ...written.nodes.t, kind: 'video' } } })).toBeUndefined();

    const converted = { ...written, converted: { spacePageId: 'pricing', at: 2, by: written.createdBy } };
    expect(readSketchPage(converted)).toEqual(converted);
    expect(readSketchPage({ ...written, converted: { spacePageId: 'pricing' } })).toBeUndefined();
  });

  it('reads a sketch whole', () => {
    const sketch = {
      id: 's1',
      title: 'Pricing ideas',
      pageIds: ['home'],
      notes: [{ id: 'n1', text: 'Three takes', x: 0, y: -200, width: 400, height: 80, z: 1 }],
      references: [],
      flows: [{ id: 'f1', name: 'Checkout', startPageId: 'home', pageIds: ['home'] }],
      createdBy: author,
      createdAt: 1,
      updatedBy: author,
      updatedAt: 1
    };

    expect(readSketch(sketch)).toEqual(sketch);
    expect(readSketch({ ...sketch, flows: [{ id: 'f1' }] })).toBeUndefined();
  });
});

describe('a paint', () => {
  it('is a token by its name, or a value picked by hand', () => {
    expect(isPaintValue('primary')).toBe(false);
    expect(['#1e3a8a', 'rgb(0, 0, 0)', 'oklch(0.7 0.1 200)'].every(isPaintValue)).toBe(true);
  });
});

describe('operations read off a request', () => {
  it('reads a batch whole, and says where each one is wrong', async () => {
    const { readSketchOperations } = await import('.');

    expect(
      readSketchOperations([
        { op: 'add', pageId: 'home', node: { type: 'object', kind: 'heading', text: 'Hi', look: { color: 'primary' } } }
      ])
    ).toMatchObject({ ok: true });
    expect(
      readSketchOperations([{ op: 'add', pageId: 'home', node: { type: 'object', kind: 'video' } }])
    ).toMatchObject({
      ok: false,
      issues: [expect.stringContaining('0.node')]
    });
    expect(readSketchOperations([{ op: 'update', pageId: 'home', id: 't', look: { fill: null } }])).toMatchObject({
      ok: true
    });
    expect(readSketchOperations([])).toMatchObject({ ok: false });
  });

  it('takes a new layer that says only how it places what it holds, and an arrangement written over whole', async () => {
    const { readSketchOperations } = await import('.');
    const read = (operation: object) => readSketchOperations([operation]);

    expect(
      read({ op: 'add', pageId: 'home', node: { type: 'layer', arrangement: { mode: 'column', gap: 16 } } })
    ).toMatchObject({
      ok: true,
      operations: [{ node: { arrangement: { mode: 'column', gap: 16, padding: 0, align: 'start' } } }]
    });
    expect(read({ op: 'update', pageId: 'home', id: 'l', arrangement: { mode: 'column', gap: 16 } }).ok).toBe(false);
  });
});
