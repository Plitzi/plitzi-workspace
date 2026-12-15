import { describe, expect, it } from 'vitest';

import { borderOperation, nodeFieldOperation } from './inspector';

import type { SketchLook, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

const object = (look: SketchLook): SketchObject => ({
  id: 'card',
  parentId: 'home',
  type: 'object',
  kind: 'shape',
  box: { x: 0, y: 0, width: 100, height: 40, rotation: 0 },
  z: 1,
  version: 1,
  look
});

const page: Pick<SketchPage, 'id'> = { id: 'home' };

describe('the inspector’s writes', () => {
  it('sets where words sit, takes it away emptied, and refuses what is no alignment', () => {
    expect(nodeFieldOperation(page, object({}), 'textAlign', 'center')).toMatchObject({
      look: { textAlign: 'center' }
    });
    expect(nodeFieldOperation(page, object({}), 'textAlign', '')).toMatchObject({
      look: { textAlign: null }
    });
    expect(nodeFieldOperation(page, object({}), 'textAlign', 'justify')).toBeUndefined();
  });

  it('gives a border its width and its colour together, keeps the other when one changes, and takes it off at 0', () => {
    expect(borderOperation(page, object({}), { width: '2' }, 'border')).toMatchObject({
      look: { border: { width: 2, color: 'border' } }
    });
    expect(
      borderOperation(page, object({ border: { width: 3, color: 'ink' } }), { color: 'primary' }, 'border')
    ).toMatchObject({ look: { border: { width: 3, color: 'primary' } } });
    expect(
      borderOperation(page, object({ border: { width: 3, color: 'ink' } }), { width: '0' }, 'border')
    ).toMatchObject({
      look: { border: null }
    });
    expect(borderOperation(page, object({}), { width: '' }, 'border')).toBeUndefined();
    expect(borderOperation(page, object({}), { width: 'thick' }, 'border')).toBeUndefined();
  });
});
