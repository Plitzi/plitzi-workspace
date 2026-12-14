import { describe, expect, it } from 'vitest';

import { takenTreeOf } from './trees';

import type { Element, SpaceComponent } from '@plitzi/sdk-shared';

const element = (id: string, rootId: string, parentId?: string): Element => ({
  id,
  attributes: {},
  definition: {
    type: 'container',
    label: id,
    rootId,
    ...(parentId ? { parentId } : {}),
    items: [],
    styleSelectors: { base: '' }
  }
});

const card: SpaceComponent = {
  id: 'card',
  rootId: 'card-root',
  flat: { 'card-root': element('card-root', 'card-root') }
};

const schema = {
  flat: { home: element('home', 'home'), hero: element('hero', 'home', 'home') },
  components: { card }
};

const taken = { at: 1, elements: {}, looks: {} };

describe('the tree a taken page is written back to', () => {
  it('is the pages’ for a page or a part, its elements naming the page', () => {
    expect(takenTreeOf(schema, { kind: 'space-page', pageId: 'home', taken })).toMatchObject({
      rootId: 'home',
      treeRootId: 'home',
      into: { spacePageId: 'home' }
    });
    expect(
      takenTreeOf(schema, {
        kind: 'space-part',
        pageId: 'home',
        elementId: 'hero',
        x: 0,
        y: 0,
        pageWidth: 1280,
        pageHeight: 800,
        taken
      })
    ).toMatchObject({ rootId: 'hero', treeRootId: 'home' });
  });

  it('is the component’s own for a component, marked as made into it', () => {
    const tree = takenTreeOf(schema, { kind: 'space-component', componentId: 'card', taken });

    expect(tree).toMatchObject({ rootId: 'card-root', treeRootId: 'card-root', into: { componentId: 'card' } });
    expect(tree?.flat).toBe(card.flat);
  });

  it('is nothing when what it was taken from is gone', () => {
    expect(takenTreeOf(schema, { kind: 'space-component', componentId: 'gone', taken })).toBeUndefined();
    expect(takenTreeOf(schema, { kind: 'space-page', pageId: 'gone', taken })).toBeUndefined();
  });
});
