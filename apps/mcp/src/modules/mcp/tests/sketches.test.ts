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
const context = (sketches: ToolContext['sketches'], schema: Record<string, unknown> = {}): ToolContext =>
  ({
    sketches,
    space: {
      schema: { flat: {}, pages: [], components: {}, pageFolders: [], ...schema },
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
  // Said by its pages alone, the next write asked for an id only a list of the space's sketches gave.
  it('say the id of the sketch they make, which every write to it names', async () => {
    const sketches = adapter();
    sketches.create.mockResolvedValue({
      done: true,
      sketch,
      pages: [page],
      deletedPages: [],
      answers: [],
      problems: []
    });

    expect(await sketchTool.execute({ action: 'create', title: 'Ideas' }, context(sketches))).toMatchObject({
      done: true,
      sketchId: 's1',
      pages: ['home "Home"']
    });
  });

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

  // Converted with no question asked, a page came out at a slug nobody chose, inside a layout that drew its header
  // again, with a link the space's own page of that title could have taken.
  it('asks the person what the sketch does not say before the page is written', async () => {
    const drawn: SketchPage = {
      ...page,
      nodes: {
        ...page.nodes,
        header: {
          id: 'header',
          parentId: 'home',
          type: 'layer',
          name: 'Header',
          arrangement: { mode: 'free' },
          box: { x: 0, y: 0, width: 1440, height: 80, rotation: 0 },
          z: 0,
          version: 1,
          look: {}
        },
        join: {
          id: 'join',
          parentId: 'home',
          type: 'object',
          kind: 'link',
          text: 'Community',
          linkTo: 'community',
          box: { x: 120, y: 200, width: 200, height: 30, rotation: 0 },
          z: 2,
          version: 1,
          look: {}
        }
      }
    };
    const community = { ...page, id: 'community', title: 'Community', nodes: {} };
    const sketches = {
      ...adapter(),
      read: vi.fn(() => Promise.resolve({ sketch, pages: { home: drawn, community }, problems: {} }))
    };
    const element = (id: string, type: string, name: string) => ({
      id,
      attributes: { name },
      definition: { rootId: id, label: type, type, items: [], styleSelectors: { base: '' } }
    });

    const result = (await sketchesTool.execute(
      { sketchId: 's1', pageId: 'home', convert: {} },
      context(sketches, {
        flat: { site: element('site', 'layoutContainer', 'Site'), people: element('people', 'page', 'Community') },
        pages: ['people']
      })
    )) as { ask: string[]; notLinked: unknown[] };

    expect(result.ask[0]).toContain('slug');
    expect(result.ask[1]).toContain('site ("Site")');
    expect(result.ask[1]).toContain('header ("Header")');
    expect(result.notLinked).toEqual([{ nodeId: 'join', to: 'Community', maybe: 'people' }]);
  });

  // A sketch is the space's: converted while a branch was open, its page went to the draft with nobody asked.
  it('asks whether the page goes on the draft or an open branch, naming them — and nothing of it when none is open', async () => {
    const sketches = adapter();
    const withBranches = {
      ...context(sketches),
      space: {
        ...context(sketches).space,
        branches: [{ name: 'spring-menu', environment: 'branch:spring-menu', underReview: false }]
      }
    } as unknown as ToolContext;

    const asked = (await sketchesTool.execute({ sketchId: 's1', pageId: 'home', convert: {} }, withBranches)) as {
      ask: string[];
    };
    const plain = (await sketchesTool.execute({ sketchId: 's1', pageId: 'home', convert: {} }, context(sketches))) as {
      ask: string[];
    };

    expect(asked.ask[0]).toContain('the draft, or an open branch (spring-menu)');
    expect(asked.ask[0]).toContain('`branch`');
    expect(plain.ask.some(line => line.includes('branch'))).toBe(false);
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
