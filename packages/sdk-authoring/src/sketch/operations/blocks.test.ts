import { describe, expect, it } from 'vitest';

import { SKETCH_BLOCK_ROOT } from '@plitzi/sdk-shared/sketch';

import { applySketchOperations } from './apply';
import { context, layer, object, page, sketch } from '../tests/fixtures';

import type { SketchOperation, SketchState } from './types';

const state = (): SketchState => ({
  sketch: sketch(['home']),
  pages: {
    home: page([
      layer('card', {
        box: { x: 200, y: 300, width: 400, height: 200, rotation: 0 },
        arrangement: { mode: 'column', gap: 8, padding: 16, align: 'stretch' }
      }),
      object('title', { kind: 'heading', parentId: 'card', box: { x: 0, y: 0, width: 300, height: 48, rotation: 0 } }),
      object('note', { parentId: 'home', box: { x: 700, y: 320, width: 200, height: 40, rotation: 0 } })
    ])
  }
});

const apply = (operations: SketchOperation[], from = state()) =>
  applySketchOperations(from, operations, context({ writer: 'person' }));

describe('a kept block', () => {
  it('keeps what is selected whole — each layer with what it holds — placed from its own top left', () => {
    const result = apply([{ op: 'keepBlock', id: 'b1', name: 'Card', pageId: 'home', ids: ['card', 'title', 'note'] }]);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const [block] = result.state.sketch.blocks ?? [];
    expect(block).toMatchObject({ id: 'b1', name: 'Card', width: 700, height: 200 });
    expect(block.nodes.map(node => [node.id, node.parentId])).toEqual([
      ['card', SKETCH_BLOCK_ROOT],
      ['title', 'card'],
      ['note', SKETCH_BLOCK_ROOT]
    ]);
    expect(block.nodes.find(node => node.id === 'note')?.box).toMatchObject({ x: 500, y: 20 });
    expect(result.answers).toContain('block b1 "Card" kept: 3 layers and objects, 700×200');
  });

  it('is pasted from its code, renamed and let go — and undone as any write', () => {
    const kept = apply([{ op: 'keepBlock', id: 'b1', name: 'Card', pageId: 'home', ids: ['card'] }]);
    if (!kept.ok) {
      throw new Error('kept');
    }

    const nodes = kept.state.sketch.blocks?.[0].nodes ?? [];
    const pasted = apply([
      { op: 'pasteBlock', id: 'b2', name: 'From elsewhere', nodes },
      { op: 'updateBlock', id: 'b2', name: 'Plan card' },
      { op: 'deleteBlock', id: 'b2' },
      { op: 'pasteBlock', id: 'b3', name: 'Again', nodes }
    ]);

    expect(pasted.ok && pasted.state.sketch.blocks?.map(block => [block.id, block.name])).toEqual([['b3', 'Again']]);
  });

  it('refuses a code whose layers and objects are not one tree, and a name it does not keep', () => {
    const astray = object('astray', { parentId: 'nowhere' });
    const refused = apply([{ op: 'pasteBlock', name: 'Broken', nodes: [astray] }]);
    const gone = apply([{ op: 'deleteBlock', id: 'never' }]);

    expect(refused.ok ? undefined : refused.problems[0].code).toBe('sketch-parent');
    expect(gone.ok ? undefined : gone.problems[0].message).toBe('the sketch keeps no block `never`');
  });
});
