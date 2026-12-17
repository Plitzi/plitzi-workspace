import { describe, expect, it } from 'vitest';

import { anchorOf, resizeFree } from './anchors';
import { isSketchNode } from './guard';
import { arrangedHeight, placeNodes } from './layout';

import type { SketchArrangement, SketchBox, SketchNode, SketchPage } from './types';

const box = (x: number, y: number, width: number, height: number): SketchBox => ({ x, y, width, height, rotation: 0 });

const object = (id: string, parentId: string, at: SketchBox, extra: Partial<SketchNode> = {}): SketchNode =>
  ({ id, parentId, type: 'object', kind: 'text', box: at, z: 0, version: 1, look: {}, ...extra }) as SketchNode;

const layer = (id: string, parentId: string, at: SketchBox, arrangement: SketchArrangement): SketchNode => ({
  id,
  parentId,
  type: 'layer',
  box: at,
  z: 0,
  version: 1,
  look: {},
  arrangement
});

const pageOf = (width: number, nodes: SketchNode[]): Pick<SketchPage, 'id' | 'nodes' | 'width' | 'height'> => ({
  id: 'p',
  width,
  height: 900,
  nodes: Object.fromEntries(nodes.map(node => [node.id, node]))
});

// A page made narrower took its objects with it only where they were put: everything past the new edge was cut off,
// and a page had to be drawn again for each width.
describe('what a resized page or free layer holds follows it', () => {
  const desktop = { width: 1440, height: 900 };
  const phone = { width: 390, height: 900 };

  it('reads each anchor off where it is: at the start, at the end, stretched, centred', () => {
    expect(anchorOf(box(40, 20, 120, 40), desktop)).toEqual({ x: 'start', y: 'start' });
    expect(anchorOf(box(1280, 20, 120, 40), desktop).x).toBe('end');
    expect(anchorOf(box(0, 0, 1440, 80), desktop).x).toBe('both');
    expect(anchorOf(box(620, 300, 200, 40), desktop).x).toBe('center');
    expect(anchorOf(box(1280, 20, 120, 40), desktop, { x: 'start' }).x).toBe('start');
    // Down, the start unless said: a page grows with what it holds, and nothing on it moves for that.
    expect(anchorOf(box(620, 860, 200, 40), desktop).y).toBe('start');
    expect(anchorOf(box(620, 860, 200, 40), desktop, { y: 'end' }).y).toBe('end');
  });

  it('keeps the logo left, the menu right, the hero stretched and the title centred on a narrower page', () => {
    const page = pageOf(1440, [
      object('logo', 'p', box(40, 20, 120, 40)),
      object('menu', 'p', box(1280, 20, 120, 40)),
      object('hero', 'p', box(0, 100, 1440, 400)),
      object('title', 'p', box(620, 300, 200, 40)),
      object('scaled', 'p', box(720, 600, 360, 100), { anchor: { x: 'scale' } })
    ]);

    const moved = resizeFree(page, 'p', desktop, phone);

    expect(moved.logo).toBeUndefined();
    expect(moved.menu.x).toBe(230);
    expect(moved.hero.width).toBe(390);
    expect(moved.title.x).toBe(95);
    expect([Math.round(moved.scaled.x), Math.round(moved.scaled.width)]).toEqual([195, 98]);
  });

  it('takes a free layer resized with the page through what it holds, and leaves an arranged one to place its own', () => {
    const page = pageOf(1440, [
      layer('band', 'p', box(0, 0, 1440, 200), { mode: 'free' }),
      object('cta', 'band', box(1200, 80, 200, 40)),
      layer('list', 'p', box(0, 300, 1440, 200), { mode: 'column', gap: 8, padding: 0, align: 'stretch' }),
      object('item', 'list', box(0, 0, 1440, 40))
    ]);

    const moved = resizeFree(page, 'p', desktop, phone);

    expect(moved.band.width).toBe(390);
    expect(moved.cta.x).toBe(150);
    expect(moved.list.width).toBe(390);
    expect(moved.item).toBeUndefined();
  });
});

// A grid of three cards on a phone is three rows: drawn around them, it grows to hold them, and what is below it moves
// down by as much — and back up once the page is wide again.
describe('an arranged layer drawn around what it holds', () => {
  const desktop = { width: 1440, height: 900 };
  const phone = { width: 390, height: 900 };
  const grid: SketchArrangement = { mode: 'grid', columns: 3, gap: 20, padding: 0, align: 'stretch' };
  const nodes = [
    layer('cards', 'p', box(0, 100, 1440, 100), grid),
    object('c0', 'cards', box(0, 0, 400, 100)),
    object('c1', 'cards', box(0, 0, 400, 100)),
    object('c2', 'cards', box(0, 0, 400, 100)),
    object('footer', 'p', box(0, 260, 1440, 80))
  ];

  it('grows to hold its members, and moves what is below it', () => {
    const page = pageOf(1440, nodes);
    expect(arrangedHeight(page, { id: 'cards', arrangement: grid }, 1440)).toBe(100);

    const moved = resizeFree(page, 'p', desktop, phone);

    expect(moved.cards.height).toBe(340);
    expect(moved.footer.y).toBe(260 + 240);
  });

  it('gives the height back once it is wide again', () => {
    const narrow = pageOf(390, nodes);
    const shrunk = resizeFree(narrow, 'p', desktop, phone);
    const resized = pageOf(
      390,
      nodes.map(node => ({ ...node, box: shrunk[node.id] ?? node.box }))
    );

    const back = resizeFree(resized, 'p', phone, desktop);

    expect([back.cards.height, back.footer.y]).toEqual([100, 260]);
  });
});

// An arranged layer narrower than it was drawn: a row goes on to the next line, a grid takes fewer columns, and none of
// its members is wider than its room — and all of it back as drawn once it is wide again.
describe('an arranged layer at another width', () => {
  const cards = (count: number, width: number) =>
    Array.from({ length: count }, (_, index) => object(`c${String(index)}`, 'grid', box(0, 0, width, 100)));

  it('gives a grid fewer columns where its members would be narrower than they were drawn', () => {
    const grid = (width: number) =>
      placeNodes(
        pageOf(width, [
          layer('grid', 'p', box(0, 0, width, 400), {
            mode: 'grid',
            columns: 3,
            gap: 20,
            padding: 0,
            align: 'stretch'
          }),
          ...cards(3, 400)
        ])
      );

    expect([grid(1440).c1.y, grid(1440).c2.y, Math.round(grid(1440).c2.x)]).toEqual([0, 0, 973]);
    expect([grid(390).c1.y, grid(390).c0.width]).toEqual([120, 390]);
  });

  it('wraps a row that no longer fits onto a next line', () => {
    const row = (width: number) =>
      placeNodes(
        pageOf(width, [
          layer('row', 'p', box(0, 0, width, 100), { mode: 'row', gap: 10, padding: 0, align: 'start' }),
          object('a', 'row', box(0, 0, 200, 40)),
          object('b', 'row', box(0, 0, 200, 60))
        ])
      );

    expect([row(1440).b.x, row(1440).b.y]).toEqual([210, 0]);
    expect([row(300).b.x, row(300).b.y]).toEqual([0, 50]);
  });
});

// A node put back whole — undo, redo — is read as what it is: an anchor of another shape was taken as it came.
describe('a node’s anchor, read back', () => {
  const node = object('menu', 'p', box(1280, 20, 120, 40));

  it('is an axis or both, each one of the anchors there are', () => {
    expect(isSketchNode({ ...node, anchor: { x: 'end' } })).toBe(true);
    expect(isSketchNode({ ...node, anchor: { x: 'right' } })).toBe(false);
    expect(isSketchNode({ ...node, anchor: { z: 'start' } })).toBe(false);
    expect(isSketchNode({ ...node, anchor: 'end' })).toBe(false);
  });
});
