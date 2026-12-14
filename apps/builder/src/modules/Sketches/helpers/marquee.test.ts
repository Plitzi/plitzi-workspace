import { describe, expect, it } from 'vitest';

import { areaBetween, marqueeSelection } from './marquee';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const node = (id: string, parentId: string, x: number, y: number, extra: Partial<SketchNode> = {}): SketchNode =>
  ({
    id,
    parentId,
    type: 'object',
    kind: 'text',
    text: id,
    box: { x, y, width: 100, height: 40, rotation: 0 },
    z: 1,
    version: 1,
    look: {},
    ...extra
  }) as SketchNode;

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
  nodes: Object.fromEntries(
    [
      node('card', 'home', 100, 100, {
        type: 'layer',
        arrangement: { mode: 'free' },
        box: { x: 100, y: 100, width: 300, height: 200, rotation: 0 }
      }),
      node('inside', 'card', 10, 10),
      node('a', 'home', 500, 100),
      node('locked', 'home', 500, 200, { locked: true }),
      node('far', 'home', 800, 600)
    ].map(each => [each.id, each])
  ),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

describe('a marquee', () => {
  it('selects the outermost of what it touches, never what is locked', () => {
    expect(marqueeSelection(page, areaBetween({ x: 700, y: 260 }, { x: 50, y: 50 }))).toEqual(['card', 'a']);
  });

  it('selects nothing where nothing is', () => {
    expect(marqueeSelection(page, areaBetween({ x: 0, y: 700 }, { x: 50, y: 750 }))).toEqual([]);
  });
});
