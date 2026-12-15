import { describe, expect, it } from 'vitest';

import { applySketchOperations, sketchSpaceOf } from '@plitzi/sdk-authoring';

import { pagesLinted } from './problems';

import type { SketchOperation, SketchState } from '@plitzi/sdk-authoring';

const space = sketchSpaceOf(
  { components: {} },
  { variables: {}, fonts: [], platform: { desktop: {}, tablet: {}, mobile: {} } }
);
const author = { userId: 1, name: 'ana' };
let counter = 0;
const context = {
  space,
  pictures: new Set<string>(),
  author,
  writer: 'person' as const,
  now: 1,
  newId: (prefix: string) => `${prefix}-${String((counter += 1))}`
};

const empty: SketchState = {
  sketch: {
    id: 's1',
    title: 'Ideas',
    pageIds: [],
    notes: [],
    references: [],
    flows: [],
    createdBy: author,
    createdAt: 1,
    updatedBy: author,
    updatedAt: 1
  },
  pages: {}
};

/** A button too small to press, one of the checks a person is told and not stopped by. */
const smallButton = (id: string, x: number): SketchOperation => ({
  op: 'add',
  pageId: 'home',
  node: { type: 'object', kind: 'button', id, text: 'Go', box: { x, y: 40, width: 60, height: 20 } }
});

const write = (state: SketchState, operations: SketchOperation[]) => {
  const result = applySketchOperations(state, operations, context);
  if (!result.ok) {
    throw new Error(result.problems.map(problem => problem.message).join('; '));
  }

  return result;
};

describe('pagesLinted', () => {
  it('keeps what reads wrong on every layer of a page written, not only on the one the write touched', () => {
    const made = write(empty, [
      { op: 'addPage', id: 'home', title: 'Home', width: 800, height: 600, x: 0, y: 0 },
      smallButton('first', 40),
      smallButton('second', 400)
    ]);
    const before = pagesLinted({}, made.state, made.written, made.deleted, space, context.pictures);
    const isOn = (problems: Record<string, { nodeId?: string }[]>, nodeId: string) =>
      Object.hasOwn(problems, 'home') && problems.home.some(problem => problem.nodeId === nodeId);

    expect(isOn(before, 'first') && isOn(before, 'second')).toBe(true);

    // The second one written again: what the write answers is the second's alone, and the first's is kept all the same.
    const moved = write(made.state, [{ op: 'update', pageId: 'home', id: 'second', fields: { text: 'Go now' } }]);
    expect(moved.problems.some(problem => problem.nodeId === 'first')).toBe(false);
    const after = pagesLinted(before, moved.state, moved.written, moved.deleted, space, context.pictures);

    expect(isOn(after, 'first')).toBe(true);
    expect(isOn(after, 'second')).toBe(true);
  });

  it('drops a page deleted, and leaves the pages a write did not touch as they were', () => {
    const kept = { home: [{ code: 'sketch-small-control', message: 'small' }], menu: [] };
    const state = { sketch: empty.sketch, pages: {} };

    expect(pagesLinted(kept, state, [], ['menu'], space, context.pictures)).toEqual({ home: kept.home });
  });
});
