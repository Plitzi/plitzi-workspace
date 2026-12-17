import { describe, expect, it } from 'vitest';

import { anchorChoicesOf, anchorWith, holderSizeOf } from './anchors';
import { pageWhileResized } from './pagePlace';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height, rotation: 0 });

const nodes: SketchNode[] = [
  {
    id: 'menu',
    parentId: 'home',
    type: 'object',
    kind: 'text',
    box: box(1280, 20, 120, 40),
    z: 1,
    version: 1,
    look: {}
  },
  {
    id: 'row',
    parentId: 'home',
    type: 'layer',
    box: box(0, 100, 1440, 80),
    z: 2,
    version: 1,
    look: {},
    arrangement: { mode: 'row', gap: 8, padding: 0, align: 'start' }
  },
  { id: 'item', parentId: 'row', type: 'object', kind: 'text', box: box(0, 0, 200, 40), z: 1, version: 1, look: {} }
];

const author = { userId: null, name: 'Ana' };

const page: SketchPage = {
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
  createdAt: 0,
  updatedBy: author,
  updatedAt: 0
};

describe('a node’s anchor in the inspector', () => {
  it('follows its page, or nothing where an arranged layer places it', () => {
    expect(holderSizeOf(page, page.nodes.menu)).toEqual({ width: 1440, height: 900 });
    expect(holderSizeOf(page, page.nodes.item)).toBeUndefined();
  });

  it('offers what it is read off as first, then every anchor', () => {
    const choices = anchorChoicesOf('x', page.nodes.menu, page);

    expect(choices[0]).toEqual({ value: '', label: 'As placed (Right)' });
    expect(choices.map(choice => choice.value)).toEqual(['', 'start', 'end', 'both', 'center', 'scale']);
  });

  it('says one axis and keeps the other, and says none once both are read off again', () => {
    expect(anchorWith(undefined, 'x', 'both')).toEqual({ x: 'both' });
    expect(anchorWith({ x: 'both', y: 'end' }, 'x', '')).toEqual({ y: 'end' });
    expect(anchorWith({ x: 'both' }, 'x', '')).toBeNull();
  });
});

describe('a page while its handles resize it', () => {
  it('draws what it holds where letting it go keeps it, and the page itself while it is only moved', () => {
    const narrow = pageWhileResized(page, { x: 0, y: 0, width: 390, height: 900 });

    expect([narrow.width, narrow.nodes.menu.box.x, narrow.nodes.row.box.width]).toEqual([390, 230, 390]);
    expect(pageWhileResized(page, { x: 40, y: 40, width: 1440, height: 900 })).toBe(page);
    expect(pageWhileResized(page, undefined)).toBe(page);
  });
});
