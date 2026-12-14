import { describe, expect, it } from 'vitest';

import { groupAligned, groupDeleted, groupMoved, groupSaid, itemsOf, marqueeGroup, selectionOfGroup } from './group';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const page = (id: string, x: number, y: number, source: SketchPage['source'] = { kind: 'empty' }): SketchPage => ({
  id,
  sketchId: 's1',
  title: id,
  x,
  y,
  width: 100,
  height: 100,
  breakpoint: 'desktop',
  source,
  tries: {},
  nodes: {},
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

const home = page('home', 0, 0);
const about = page('about', 300, 50);
const loose = {
  ...page('loose', 0, 400, { kind: 'loose' }),
  nodes: {
    title: {
      id: 'title',
      parentId: 'loose',
      type: 'object',
      kind: 'heading',
      box: { x: 0, y: 0, width: 100, height: 40, rotation: 0 },
      z: 1,
      version: 1,
      look: {}
    }
  }
} satisfies SketchPage;
const pages = { home, about, loose };
const items = itemsOf(
  { notes: [{ id: 'n1', text: 'hi', x: 200, y: 200, width: 50, height: 50, z: 1 }], references: [] },
  [home, about, loose]
);

describe('several of the sketch’s things at once', () => {
  it('takes what a rectangle over the ground touches, ⇧ adding to what was', () => {
    const group = marqueeGroup(items, { x: 50, y: 50, width: 200, height: 200 });

    expect(group).toEqual({ pageIds: ['home'], noteIds: ['n1'], referenceIds: [] });
    expect(marqueeGroup(items, { x: 350, y: 60, width: 10, height: 10 }, group).pageIds).toEqual(['home', 'about']);
  });

  it('selects one thing as a click does, a loose element by what it holds, and several as many', () => {
    expect(selectionOfGroup({ pageIds: ['loose'], noteIds: [], referenceIds: [] }, items, pages)).toEqual({
      kind: 'page',
      pageId: 'loose',
      nodeIds: ['title']
    });
    expect(selectionOfGroup({ pageIds: ['home'], noteIds: ['n1'], referenceIds: [] }, items, pages)?.kind).toBe('many');
    expect(selectionOfGroup({ pageIds: [], noteIds: [], referenceIds: [] }, items, pages)).toBeUndefined();
  });

  it('moves them together, lines them up writing only what moves, and deletes them in one write', () => {
    const two = items.filter(item => item.id === 'home' || item.id === 'about');

    expect(groupMoved(two, 10.4, -5)).toEqual([
      { op: 'updatePage', pageId: 'home', x: 10, y: -5 },
      { op: 'updatePage', pageId: 'about', x: 310, y: 45 }
    ]);
    expect(groupAligned(two, 'top')).toEqual([{ op: 'updatePage', pageId: 'about', x: 300, y: 0 }]);
    expect(groupAligned(two, 'right')).toEqual([{ op: 'updatePage', pageId: 'home', x: 300, y: 0 }]);
    expect(groupDeleted({ pageIds: ['home'], noteIds: ['n1'], referenceIds: [] })).toEqual([
      { op: 'deletePage', pageId: 'home' },
      { op: 'deleteNote', id: 'n1' }
    ]);
  });

  it('says what it holds', () => {
    expect(groupSaid({ pageIds: ['a', 'b'], noteIds: ['n'], referenceIds: [] })).toBe('2 pages and 1 note');
  });
});
