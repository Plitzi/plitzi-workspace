import { describe, expect, it } from 'vitest';

import { blockCode, readBlockCode } from './blockCode';

import type { SketchNode } from '@plitzi/sdk-shared/sketch';

const node: SketchNode = {
  id: 'title',
  parentId: 'block',
  type: 'object',
  kind: 'heading',
  text: 'Precios — ¿cuál eliges?',
  box: { x: 0, y: 0, width: 400, height: 48, rotation: 0 },
  z: 1,
  version: 1,
  look: {}
};

describe('a block’s code', () => {
  it('carries its name and its layers and objects, words in any script included', () => {
    expect(readBlockCode(blockCode({ name: 'Título', nodes: [node] }))).toEqual({
      ok: true,
      name: 'Título',
      nodes: [node]
    });
  });

  it('says what is wrong with what is not one', () => {
    const notOne = readBlockCode('hello');
    const cut = readBlockCode('plitzi-block:%%%');

    expect(notOne.ok ? '' : notOne.reason).toContain('plitzi-block:');
    expect(cut.ok ? '' : cut.reason).toContain('incomplete');
  });
});
