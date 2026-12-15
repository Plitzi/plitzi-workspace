import { describe, expect, it } from 'vitest';

import { sketchBlock } from '@plitzi/sdk-authoring';

import { bandGaps, bandSwapped, bandsOf, blockInserted, swapsFor } from './bands';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const layer = (id: string, y: number, height: number, name: string, width = 1440): SketchNode => ({
  id,
  parentId: 'home',
  type: 'layer',
  name,
  box: { x: 0, y, width, height, rotation: 0 },
  z: 0,
  version: 0,
  look: {},
  arrangement: { mode: 'free' }
});

const author = { userId: 1, name: 'ana' };

const page = (): SketchPage => ({
  id: 'home',
  sketchId: 's1',
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1,
  title: 'Home',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: {
    top: layer('top', 0, 80, 'top bar'),
    hero: layer('hero', 80, 500, 'hero'),
    badge: layer('badge', 100, 40, 'badge', 200),
    end: layer('end', 580, 320, 'footer')
  }
});

const space = { colors: {} };

describe('a page in bands', () => {
  it('reads its bands top to bottom — what spans its width — and the gaps between them', () => {
    expect(bandsOf(page()).map(band => band.id)).toEqual(['top', 'hero', 'end']);
    expect(bandGaps(page())).toEqual([0, 80, 580, 900]);
    // Two too close on the screen: the later one kept, under the top bar.
    expect(bandGaps(page(), 100)).toEqual([80, 580, 900]);
  });

  it('puts a block between two bands, what is under it moved down and the page as much taller', () => {
    const block = sketchBlock('newsletter');
    if (!block) {
      throw new Error('the newsletter block');
    }

    const { operations, id } = blockInserted(page(), block, space, 580);
    const grown = operations.find(operation => operation.op === 'updatePage');
    const added = operations.find(operation => operation.op === 'add' && operation.node.id === id);
    const tall = added?.op === 'add' ? (added.node.box?.height ?? 0) : 0;
    const moved = operations.flatMap(operation =>
      operation.op === 'update' ? [[operation.id, operation.box?.y]] : []
    );

    expect(added?.op === 'add' && added.node.box?.y).toBe(580);
    expect(grown?.op === 'updatePage' && grown.height).toBe(900 + Math.ceil(tall));
    // The footer, under it, moved down; the hero and the badge on it, above, left where they are.
    expect(moved).toEqual([['end', 580 + Math.ceil(tall)]]);
  });

  it('swaps a band for another block in its place, what is under it moved by what the two differ', () => {
    const block = sketchBlock('steps');
    if (!block) {
      throw new Error('the steps block');
    }

    const swapped = bandSwapped(page(), 'hero', block, space);
    const added = swapped?.operations.find(operation => operation.op === 'add' && operation.node.id === swapped.id);
    const tall = added?.op === 'add' ? Math.ceil(added.node.box?.height ?? 0) : 0;

    expect(swapped?.operations[0]).toEqual({ op: 'delete', pageId: 'home', ids: ['hero'] });
    expect(added?.op === 'add' && added.node.box?.y).toBe(80);
    expect(swapped?.operations).toContainEqual({
      op: 'update',
      pageId: 'home',
      id: 'end',
      box: { y: 580 + tall - 500 }
    });
    expect(bandSwapped(page(), 'badge', block, space)).toBeDefined();
    expect(bandSwapped(page(), 'nothing', block, space)).toBeUndefined();
  });

  it('offers a band the blocks of its own kind first', () => {
    const hero = layer('h', 0, 500, 'hero');
    const offered = swapsFor(hero, 1440, space);
    const own = sketchBlock(offered[0].id);

    expect(offered.length).toBeGreaterThan(1);
    expect(own?.section).toBe('Heroes');
  });
});
