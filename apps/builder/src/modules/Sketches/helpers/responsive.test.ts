import { describe, expect, it } from 'vitest';

import { narrowerVersions } from './responsive';

import type { SketchLayer, SketchLook, SketchObject, SketchObjectKind, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const node = (id: string, parentId: string, box: [number, number, number, number]): SketchLayer => ({
  id,
  parentId,
  type: 'layer',
  box: { x: box[0], y: box[1], width: box[2], height: box[3], rotation: 0 },
  z: 0,
  version: 1,
  look: {},
  arrangement: { mode: 'free' }
});

const object = (
  id: string,
  parentId: string,
  kind: SketchObjectKind,
  box: [number, number, number, number],
  extra: Pick<SketchObject, 'text'> & { look?: SketchLook } = {}
): SketchObject => ({
  id,
  parentId,
  type: 'object',
  kind,
  box: { x: box[0], y: box[1], width: box[2], height: box[3], rotation: 0 },
  z: 0,
  version: 1,
  look: {},
  ...extra
});

// A hero: words on the left, a picture on the right; a row of three cards under it.
const page = (): SketchPage => ({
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
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1,
  nodes: Object.fromEntries(
    [
      node('hero', 'home', [0, 0, 1440, 500]),
      object('title', 'hero', 'heading', [120, 100, 560, 120], {
        text: 'Happy walks for happy dogs',
        look: { fontSize: 56 }
      }),
      object('picture', 'hero', 'image', [760, 100, 560, 300]),
      object('icon', 'hero', 'icon', [120, 400, 24, 24]),
      node('cards', 'home', [0, 500, 1440, 400]),
      object('a', 'cards', 'text', [120, 40, 380, 200], { text: 'One' }),
      object('b', 'cards', 'text', [530, 40, 380, 200], { text: 'Two' }),
      object('c', 'cards', 'text', [940, 40, 380, 200], { text: 'Three' })
    ].map(each => [each.id, each])
  )
});

describe('a page at a narrower width', () => {
  it('makes a tablet and a phone page beside the page, each a copy laid out for its width', () => {
    const made = narrowerVersions(page(), {
      sketch: { pageIds: ['home'], notes: [], references: [] },
      pages: { home: page() }
    });
    const added = made.operations.flatMap(each =>
      each.op === 'addPage' ? [[each.title, each.breakpoint, each.width, each.x]] : []
    );

    expect(added).toEqual([
      ['Home · tablet', 'tablet', 768, 1440 + 160],
      ['Home · phone', 'phone', 390, 1440 + 160 + 768 + 160]
    ]);
    const put = made.operations.find(operation => operation.op === 'put');
    expect(put?.op === 'put' && put.nodes.length).toBe(Object.keys(page().nodes).length);
  });
});
