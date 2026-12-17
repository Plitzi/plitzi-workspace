import { describe, expect, it } from 'vitest';

import { applySketchOperations, sketchSpaceOf } from '@plitzi/sdk-authoring';

import { operationsBack } from './undo';

import type { Sketch, SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const phone: SketchPage = {
  id: 'phone',
  sketchId: 's1',
  title: 'Home on a phone',
  x: 40,
  y: 60,
  width: 390,
  height: 1200,
  breakpoint: 'phone',
  source: { kind: 'empty' },
  tries: {},
  nodes: {},
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

const sketch = (pageIds: string[]): Sketch => ({
  id: 's1',
  title: 'Ideas',
  pageIds,
  notes: [],
  references: [],
  flows: [],
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

describe('operationsBack', () => {
  it('brings a deleted page back at its width, where it was and as large', () => {
    const back = operationsBack({ sketch: sketch([]), pages: {} }, { sketch: sketch(['phone']), pages: { phone } });

    expect(back).toContainEqual(
      expect.objectContaining({
        op: 'addPage',
        id: 'phone',
        breakpoint: 'phone',
        x: 40,
        y: 60,
        width: 390,
        height: 1200
      })
    );
  });

  // A page resized takes what it holds with it: its size put back after its layers and objects moved them again, and
  // undoing a phone width left the desktop's menu and cards where the phone had them.
  it('puts a resized page back with what it holds where it was', () => {
    const box = (x: number, width: number) => ({ x, y: 20, width, height: 40, rotation: 0 });
    const node = (id: string, x: number, width: number): SketchNode => ({
      id,
      parentId: 'desk',
      type: 'object',
      kind: 'text',
      text: id,
      box: box(x, width),
      z: 1,
      version: 1,
      look: {}
    });
    const desk: SketchPage = {
      ...phone,
      id: 'desk',
      width: 1440,
      breakpoint: 'desktop',
      nodes: { logo: node('logo', 40, 160), menu: node('menu', 1240, 160) }
    };
    const before = { sketch: sketch(['desk']), pages: { desk } };
    const context = {
      space: sketchSpaceOf(
        { components: {} },
        { variables: {}, fonts: [], platform: { desktop: {}, tablet: {}, mobile: {} } }
      ),
      pictures: new Set<string>(),
      author,
      writer: 'person' as const,
      now: 1,
      newId: (prefix: string) => prefix
    };
    const narrowed = applySketchOperations(before, [{ op: 'updatePage', pageId: 'desk', width: 390 }], context);
    expect(narrowed.ok).toBe(true);
    if (!narrowed.ok) {
      return;
    }

    const undone = applySketchOperations(narrowed.state, operationsBack(narrowed.state, before), context);

    expect(undone.ok && [undone.state.pages.desk.width, undone.state.pages.desk.nodes.menu.box]).toEqual([
      1440,
      box(1240, 160)
    ]);
  });
});
