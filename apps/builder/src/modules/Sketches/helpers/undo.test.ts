import { describe, expect, it } from 'vitest';

import { operationsBack } from './undo';

import type { Sketch, SketchPage } from '@plitzi/sdk-shared/sketch';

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
});
