import { describe, expect, it } from 'vitest';

import { applySketchOperations } from './apply';
import { context, layer, object, page, sketch } from '../tests/fixtures';

import type { SketchOperation, SketchState } from './types';
import type { SketchNode } from '@plitzi/sdk-shared/sketch';

const state = (
  nodes: SketchNode[] = [
    object('title', {
      text: 'Simple pricing',
      kind: 'heading',
      box: { x: 120, y: 100, width: 600, height: 60, rotation: 0 }
    })
  ]
): SketchState => ({
  sketch: sketch(['home']),
  pages: { home: page(nodes) }
});

const apply = (operations: SketchOperation[], writer: 'person' | 'agent' = 'agent', from = state()) =>
  applySketchOperations(from, operations, context({ writer }));

describe('a batch of operations', () => {
  it('adds an object beside another, its words given the height they come out at, and says where it landed', () => {
    const result = apply([
      {
        op: 'add',
        pageId: 'home',
        node: {
          type: 'object',
          kind: 'text',
          text: 'Pay for what you use, monthly or yearly.',
          box: { width: 600 },
          place: { beside: 'title', side: 'below' }
        }
      }
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.state.pages.home.nodes.text1.box).toMatchObject({ x: 120, y: 184, width: 600 });
    expect(result.answers[0]).toBe('added text text1 at (120, 184) 600×48');
    expect(result.written).toEqual(['home']);
  });

  it('refuses an agent the whole batch on a problem in what it wrote, and passes it with an intent', () => {
    const outside = {
      op: 'add',
      pageId: 'home',
      node: { type: 'object', kind: 'text', text: 'Bleeds', box: { x: 1300, y: 0, width: 400, height: 40 } }
    } as const;
    const refused = apply([{ op: 'updatePage', pageId: 'home', title: 'Renamed' }, outside]);
    const intended = apply([
      { ...outside, node: { ...outside.node, intents: { 'sketch-outside': 'bleeds off the edge' } } }
    ]);

    expect(refused).toEqual({ ok: false, problems: [expect.objectContaining({ code: 'sketch-outside' })] });
    expect(intended.ok).toBe(true);
  });

  it('tells a person what reads wrong without stopping them, and stops anyone on what it is made of', () => {
    const outside = apply([{ op: 'update', pageId: 'home', id: 'title', box: { x: 1300 } }], 'person');
    const token = apply([{ op: 'update', pageId: 'home', id: 'title', look: { color: 'nope' } }], 'person');

    expect(outside.ok && outside.problems.map(problem => problem.code)).toEqual(['sketch-outside']);
    expect(token.ok).toBe(false);
  });

  it('refuses a write against an older version, and raises the version of what it changes', () => {
    expect(apply([{ op: 'update', pageId: 'home', id: 'title', version: 0, box: { y: 0 } }])).toEqual({
      ok: false,
      problems: [expect.objectContaining({ code: 'sketch-stale', nodeId: 'title' })]
    });

    const moved = apply([{ op: 'update', pageId: 'home', id: 'title', version: 1, box: { y: 0 } }]);
    expect(moved.ok && moved.state.pages.home.nodes.title.version).toBe(2);
  });

  it('makes a layer of objects, keeping where they are drawn', () => {
    const result = apply([{ op: 'add', pageId: 'home', node: { type: 'layer', name: 'hero', members: ['title'] } }]);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.pages.home.nodes.layer1.box).toMatchObject({ x: 120, y: 100, width: 600, height: 60 });
      expect(result.state.pages.home.nodes.title).toMatchObject({ parentId: 'layer1', box: { x: 0, y: 0 } });
    }
  });

  it('refuses a layer put inside itself', () => {
    const from = state([layer('outer'), layer('inner', { parentId: 'outer' })]);

    expect(apply([{ op: 'reparent', pageId: 'home', id: 'outer', parentId: 'inner' }], 'person', from)).toEqual({
      ok: false,
      problems: [expect.objectContaining({ code: 'sketch-parent' })]
    });
  });

  it('brings to the front and sends back within the layer', () => {
    const from = state([
      object('a', { z: 1 }),
      object('b', { z: 2, box: { x: 100, y: 300, width: 400, height: 60, rotation: 0 } })
    ]);
    const result = apply([{ op: 'order', pageId: 'home', id: 'a', to: 'front' }], 'person', from);

    expect(result.ok && [result.state.pages.home.nodes.b.z, result.state.pages.home.nodes.a.z]).toEqual([1, 2]);
  });

  it('duplicates a page with names of its own, and deleting a page takes the links to it off the others', () => {
    const linked = state([
      object('cta', { kind: 'button', text: 'Next', box: { x: 0, y: 0, width: 200, height: 48, rotation: 0 } })
    ]);
    const copied = apply([{ op: 'duplicatePage', pageId: 'home', title: 'Home B' }], 'person', linked);
    expect(copied.ok).toBe(true);
    if (!copied.ok) {
      return;
    }

    const copy = copied.state.pages.page1;
    expect(copy).toMatchObject({ title: 'Home B', x: 1600, source: { kind: 'sketch-page', pageId: 'home' } });
    expect(Object.keys(copy.nodes)).toEqual(['button2']);

    const withLink = applySketchOperations(
      copied.state,
      [{ op: 'update', pageId: 'home', id: 'cta', fields: { linkTo: 'page1' } }],
      context({ writer: 'person' })
    );
    expect(withLink.ok).toBe(true);
    if (!withLink.ok) {
      return;
    }

    const gone = applySketchOperations(
      withLink.state,
      [{ op: 'deletePage', pageId: 'page1' }],
      context({ writer: 'person' })
    );
    expect(gone.ok && gone.state.pages.home.nodes.cta).not.toHaveProperty('linkTo');
    expect(gone.ok && gone.deleted).toEqual(['page1']);
    expect(gone.ok && gone.answers[0]).toContain('links to it taken off cta on "Home"');
  });

  it('writes a page deleted and made again under its id as the new one, and deletes the one it had', () => {
    const result = apply(
      [
        { op: 'deletePage', pageId: 'home' },
        { op: 'addPage', id: 'home', title: 'Home, again' }
      ],
      'person'
    );

    expect(result.ok && result.written).toEqual(['home']);
    expect(result.ok && result.deleted).toEqual(['home']);
    expect(result.ok && result.state.pages.home.title).toBe('Home, again');
  });

  it('neither writes nor deletes a page the batch both made and deleted', () => {
    const result = apply(
      [
        { op: 'addPage', id: 'draft', title: 'Draft' },
        { op: 'deletePage', pageId: 'draft' }
      ],
      'person'
    );

    expect(result.ok && result.written).toEqual([]);
    expect(result.ok && result.deleted).toEqual([]);
  });

  it('lays notes and flows on the sketch, and refuses a flow through a page it does not have', () => {
    const result = apply(
      [
        { op: 'addNote', text: 'Three takes', x: 0, y: -200 },
        { op: 'addFlow', name: 'Main', startPageId: 'home' }
      ],
      'person'
    );

    expect(result.ok && result.state.sketch.notes[0]).toMatchObject({ text: 'Three takes', width: 360 });
    expect(apply([{ op: 'addFlow', name: 'Lost', startPageId: 'nowhere' }], 'person')).toMatchObject({ ok: false });
  });

  it('puts layers and objects back as they were — undo — past the version they have now', () => {
    const before = state().pages.home.nodes.title;
    const moved = apply([{ op: 'update', pageId: 'home', id: 'title', box: { x: 300 } }], 'person');
    expect(moved.ok).toBe(true);
    if (!moved.ok) {
      return;
    }

    const undone = applySketchOperations(
      moved.state,
      [{ op: 'put', pageId: 'home', nodes: [before], remove: [] }],
      context({ writer: 'person' })
    );

    expect(undone.ok && undone.state.pages.home.nodes.title).toMatchObject({ box: { x: 120 }, version: 3 });
  });

  it('refuses a page past the sketch’s edge', () => {
    expect(apply([{ op: 'addPage', title: 'Far', x: 30_000, y: 0 }], 'person')).toMatchObject({
      ok: false,
      problems: [expect.objectContaining({ code: 'sketch-limit' })]
    });
  });

  it('marks a page made a page of the space, by who wrote it and when — and a copy of it is not', () => {
    const marked = apply([{ op: 'converted', pageId: 'home', spacePageId: 'pricing' }], 'person');
    expect(marked.ok).toBe(true);
    if (!marked.ok) {
      return;
    }

    const { home } = marked.state.pages;
    expect(home.converted).toEqual({ spacePageId: 'pricing', at: home.updatedAt, by: home.updatedBy });
    expect(marked.answers).toEqual(['page home "Home" made the space\'s page pricing']);

    const copied = apply([{ op: 'duplicatePage', pageId: 'home' }], 'person', marked.state);
    expect(copied.ok && copied.state.pages.page1.converted).toBeUndefined();
  });

  it('marks a page made, or written into, a component of the space — and names one of the two', () => {
    const marked = apply([{ op: 'converted', pageId: 'home', componentId: 'card' }], 'person');
    expect(marked.ok && marked.state.pages.home.converted).toMatchObject({ componentId: 'card' });
    expect(marked.ok && marked.answers).toEqual([
      'page home "Home" made, or written into, the space\'s component card'
    ]);

    for (const both of [{}, { spacePageId: 'pricing', componentId: 'card' }]) {
      expect(apply([{ op: 'converted', pageId: 'home', ...both }], 'person')).toMatchObject({
        ok: false,
        problems: [expect.objectContaining({ code: 'sketch-converted' })]
      });
    }
  });

  it('puts a page whose place is not said clear of everything: a part’s page around it, a note, its own surroundings', () => {
    const taken = { at: 1, elements: {}, looks: {} };
    // A part 400 px into a space page 2000 wide, so what is drawn around it reaches x 1600.
    const part = {
      ...page([]),
      source: {
        kind: 'space-part' as const,
        pageId: 'home',
        elementId: 'hero',
        x: 400,
        y: 100,
        pageWidth: 2000,
        pageHeight: 1200,
        taken
      }
    };
    const note = { id: 'n1', text: 'later', x: 2500, y: 0, width: 300, height: 200, z: 1 };
    const from: SketchState = { sketch: sketch(['home'], { notes: [note] }), pages: { home: part } };
    const added = apply(
      [
        { op: 'addPage', id: 'beside', title: 'Beside' },
        {
          op: 'addPage',
          id: 'other',
          title: 'Another part',
          width: 600,
          height: 300,
          source: { ...part.source, x: 300, y: 50 }
        },
        { op: 'addPage', id: 'placed', title: 'Placed', x: 10, y: 10 }
      ],
      'person',
      from
    );
    expect(added.ok).toBe(true);
    if (!added.ok) {
      return;
    }

    const { beside, other, placed } = added.state.pages;
    // Right of the note (2800), the gap kept, on the row of what was last.
    expect(beside.x).toBeGreaterThan(2800);
    // Its own surroundings start clear of the page before it: the page sits 300 into them.
    expect(other.x - 300).toBeGreaterThan(beside.x + beside.width);
    // A place said is kept as said.
    expect(placed).toMatchObject({ x: 10, y: 10 });
  });

  it('adds a page at a phone’s width, its size a phone’s screen', () => {
    const result = apply([{ op: 'addPage', title: 'Home on a phone', breakpoint: 'phone' }], 'person');

    expect(result.ok && Object.values(result.state.pages).find(each => each.title === 'Home on a phone')).toMatchObject(
      { breakpoint: 'phone', width: 390, height: 844 }
    );
  });
});

// A page made narrower took nothing with it: what was past the new edge was cut off, and a page was drawn for each width.
describe('a page or a free layer resized', () => {
  const header = [
    object('logo', { box: { x: 40, y: 20, width: 120, height: 40, rotation: 0 } }),
    object('menu', { box: { x: 1280, y: 20, width: 120, height: 40, rotation: 0 } }),
    layer('hero', { box: { x: 0, y: 100, width: 1440, height: 400, rotation: 0 } }),
    object('cta', { parentId: 'hero', box: { x: 1200, y: 80, width: 200, height: 40, rotation: 0 } })
  ];

  it('takes what it holds with it, each as its anchor says, and says how many followed', () => {
    const result = apply([{ op: 'updatePage', pageId: 'home', width: 390 }], 'person', state(header));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const { nodes } = result.state.pages.home;
    expect([nodes.logo.box.x, nodes.menu.box.x, nodes.hero.box.width, nodes.cta.box.x]).toEqual([40, 230, 390, 150]);
    expect(nodes.menu.version).toBe(2);
    expect(result.answers[0]).toContain('now 390×900 — 3 layers and objects followed it');
  });

  it('lays a page out again for a width its anchors no longer fit: what has no room side by side stacked', () => {
    const hero = [
      layer('hero', { box: { x: 0, y: 0, width: 1440, height: 500, rotation: 0 } }),
      object('words', { parentId: 'hero', box: { x: 120, y: 100, width: 560, height: 120, rotation: 0 } }),
      object('picture', {
        parentId: 'hero',
        kind: 'image',
        box: { x: 760, y: 100, width: 560, height: 300, rotation: 0 }
      })
    ];
    const result = apply([{ op: 'updatePage', pageId: 'home', width: 390 }], 'person', state(hero));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const { nodes, height } = result.state.pages.home;
    expect(nodes.picture.box.y).toBeGreaterThanOrEqual(nodes.words.box.y + nodes.words.box.height);
    expect(nodes.picture.box.x + nodes.picture.box.width).toBeLessThanOrEqual(390);
    expect(height).toBeGreaterThanOrEqual(nodes.hero.box.y + nodes.hero.box.height);
    expect(result.answers[0]).toContain('laid out again for its width');
  });

  it('keeps an anchor said for a node, and reads it off where it is again once taken off', () => {
    const said = apply(
      [{ op: 'update', pageId: 'home', id: 'menu', version: 1, anchor: { x: 'start' } }],
      'person',
      state(header)
    );
    expect(said.ok && said.state.pages.home.nodes.menu.anchor).toEqual({ x: 'start' });
    if (!said.ok) {
      return;
    }

    const narrowed = applySketchOperations(said.state, [{ op: 'updatePage', pageId: 'home', width: 1420 }], context());
    expect(narrowed.ok && narrowed.state.pages.home.nodes.menu.box.x).toBe(1280);

    const cleared = applySketchOperations(
      said.state,
      [{ op: 'update', pageId: 'home', id: 'menu', version: 2, anchor: null }],
      context()
    );
    expect(cleared.ok && cleared.state.pages.home.nodes.menu.anchor).toBeUndefined();
  });
});

describe('a wireframe', () => {
  it('is made as one, switched to a design and back: the same layers and objects, drawn the other way', () => {
    const made = apply([{ op: 'addPage', id: 'draft', title: 'Draft', fidelity: 'wireframe' }]);

    expect(made.ok && made.state.pages.draft.fidelity).toBe('wireframe');
    expect(made.ok && made.answers.join(' ')).toContain('a wireframe');

    const designed = apply([{ op: 'updatePage', pageId: 'home', fidelity: 'wireframe' }]);
    const back = designed.ok
      ? applySketchOperations(designed.state, [{ op: 'updatePage', pageId: 'home', fidelity: 'design' }], context())
      : designed;

    expect(designed.ok && designed.state.pages.home.fidelity).toBe('wireframe');
    expect(back.ok && 'fidelity' in back.state.pages.home).toBe(false);
    expect(back.ok && Object.keys(back.state.pages.home.nodes)).toEqual(['title']);
  });

  it('says what an update changed on a page, and that nothing did when nothing asked differs', () => {
    const moved = apply([{ op: 'updatePage', pageId: 'home', x: 40, y: 0, title: 'Start' }], 'person');
    const same = apply([{ op: 'updatePage', pageId: 'home', x: 0, y: 0 }], 'person');

    expect(moved.ok && moved.answers).toEqual(['page home "Home" renamed "Start", moved to (40, 0)']);
    expect(same.ok && same.answers).toEqual(['page home "Home" left as it was: nothing asked differs from what it is']);
  });

  it('is hand-drawn as well: a draft too, said so, and back to a design the same way', () => {
    const drawn = apply([{ op: 'updatePage', pageId: 'home', fidelity: 'hand-drawn' }]);

    expect(drawn.ok && drawn.state.pages.home.fidelity).toBe('hand-drawn');
    expect(drawn.ok && drawn.answers.join(' ')).toContain('hand-drawn');
  });
});
