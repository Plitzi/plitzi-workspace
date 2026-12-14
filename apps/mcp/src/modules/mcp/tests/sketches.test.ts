import { describe, expect, it, vi } from 'vitest';

import { sketchesTool, sketchTool } from '../tools/sketches';

import type { ToolContext } from '../tools/shared/tool';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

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
  nodes: {
    title: {
      id: 'title',
      parentId: 'home',
      type: 'object',
      kind: 'heading',
      text: 'Simple pricing',
      box: { x: 120, y: 100, width: 600, height: 60, rotation: 0 },
      z: 1,
      version: 3,
      look: {}
    }
  },
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

const sketch = {
  id: 's1',
  title: 'Ideas',
  pageIds: ['home'],
  notes: [],
  references: [],
  flows: [],
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

// Only what the sketch tools read of a context: its sketches, and the space's pages and style a conversion is made against.
const context = (sketches: ToolContext['sketches']): ToolContext =>
  ({
    sketches,
    space: {
      schema: { pages: [] },
      style: { platform: { desktop: {}, tablet: {}, mobile: {} }, variables: {} }
    }
  }) as unknown as ToolContext;

const adapter = () => ({
  list: vi.fn(() =>
    Promise.resolve({
      sketches: [{ ...sketch, pages: 1, flows: 0, pictureBytes: 0 }],
      usage: { sketches: 1, pictureBytes: 0, allowance: { sketches: 10, pictureBytes: null } }
    })
  ),
  read: vi.fn(() => Promise.resolve({ sketch, pages: { home: page }, problems: { home: [] } })),
  create: vi.fn(),
  write: vi.fn(() =>
    Promise.resolve({
      done: true as const,
      sketch,
      pages: [page],
      deletedPages: [],
      answers: ['title now at (120, 0) 600×60'],
      problems: []
    })
  ),
  remove: vi.fn()
});

describe('the sketch tools', () => {
  it('read a sketch’s page as lines, every id and version with it', async () => {
    const result = await sketchesTool.execute({ sketchId: 's1', pageId: 'home' }, context(adapter()));

    expect(JSON.stringify(result)).toContain('- title heading \\"Simple pricing\\" at (120, 100) 600×60 [z 1; v3]');
  });

  it('write operations checked whole before the deployment is asked, and say what landed', async () => {
    const sketches = adapter();
    const refused = await sketchTool.execute(
      {
        action: 'write',
        sketchId: 's1',
        operations: [{ op: 'update', pageId: 'home', id: 'title', look: { colour: 'x' } }]
      },
      context(sketches)
    );
    const written = await sketchTool.execute(
      {
        action: 'write',
        sketchId: 's1',
        operations: [{ op: 'update', pageId: 'home', id: 'title', version: 3, box: { y: 0 } }]
      },
      context(sketches)
    );

    expect(refused).toMatchObject({ done: false, issues: [expect.stringContaining('0.look')] });
    expect(sketches.write).toHaveBeenCalledTimes(1);
    expect(written).toMatchObject({ done: true, answers: ['title now at (120, 0) 600×60'] });
  });

  it('gives a page as the space’s elements, an addSpec to write, with the steps after it', async () => {
    const result = await sketchesTool.execute(
      { sketchId: 's1', pageId: 'home', convert: { parts: ['structure', 'content'] } },
      context(adapter())
    );

    expect(result).toMatchObject({
      addSpec: {
        type: 'addSpec',
        spec: { type: 'container', children: [{ type: 'heading', attributes: { content: 'Simple pricing' } }] }
      },
      positioned: []
    });
    expect(JSON.stringify(result)).toContain("op: 'converted', pageId: 'home'");
  });

  it('deletes a sketch only with the person’s words', async () => {
    const sketches = adapter();

    expect(await sketchTool.execute({ action: 'delete', sketchId: 's1' }, context(sketches))).toMatchObject({
      done: false
    });
    expect(sketches.remove).not.toHaveBeenCalled();
  });

  it('says a deployment keeps no sketches when it wired none', async () => {
    expect(await sketchesTool.execute({}, context(undefined))).toMatchObject({ done: false });
  });
});
