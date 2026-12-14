import { describe, expect, it } from 'vitest';

import {
  flowPlanOf,
  freeHoldersOf,
  insertionOf,
  linkTargetsOf,
  pageNamesFor,
  spaceClassesOf,
  takenBy,
  withPart
} from './convert';

import type { Element, Snippet, Style } from '@plitzi/sdk-shared';
import type { SketchLayer, SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const layer = (id: string, mode: 'free' | 'row', parentId = 'home'): SketchLayer => ({
  id,
  parentId,
  type: 'layer',
  name: id,
  arrangement: mode === 'free' ? { mode } : { mode, gap: 8, padding: 0, align: 'start' },
  box: { x: 0, y: 0, width: 400, height: 200, rotation: 0 },
  z: 1,
  version: 1,
  look: {}
});

const page = (id: string, nodes: SketchNode[] = [], converted?: string): SketchPage => ({
  id,
  sketchId: 's1',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(node => [node.id, node])),
  ...(converted ? { converted: { spacePageId: converted, at: 1, by: author } } : {}),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

const element = (id: string, parentId?: string): Element => ({
  id,
  attributes: {},
  definition: {
    type: 'container',
    label: id,
    rootId: id,
    ...(parentId ? { parentId } : {}),
    items: [],
    styleSelectors: { base: '' }
  }
});

describe('making a sketch page a page of the space', () => {
  it('reads the space’s classes by their rules at desktop width, as CSS names them', () => {
    const platform = {
      desktop: {
        'plan-card': {
          name: 'plan-card',
          type: 'class',
          attributes: { base: { default: { backgroundColor: '#fff', borderTopLeftRadius: '8px' } } },
          cache: ''
        },
        heading: { name: 'heading', type: 'element', attributes: {}, cache: '' }
      },
      tablet: {},
      mobile: {}
    } as unknown as Style['platform']; // Only the fields a class is read by; a whole StyleItem carries its cache too.

    expect(spaceClassesOf(platform)).toEqual({
      'plan-card': { 'background-color': '#fff', 'border-top-left-radius': '8px' }
    });
  });

  it('lists the free layers that convert, the page first, in what was chosen', () => {
    const drawn = page('home', [layer('hero', 'free'), layer('plans', 'row'), layer('inner', 'free', 'plans')]);

    expect(freeHoldersOf(drawn, []).map(holder => holder.id)).toEqual(['home', 'hero', 'inner']);
    expect(freeHoldersOf(drawn, ['plans']).map(holder => holder.id)).toEqual(['home', 'inner']);
  });

  it('links to the pages already made, while they are still in the space', () => {
    const pages = { home: page('home'), pricing: page('pricing', [], 'pricing-page'), gone: page('gone', [], 'old') };

    expect(linkTargetsOf(pages, new Set(['pricing-page']))).toEqual({ pricing: 'pricing-page' });
  });

  it('names the new page from the sketch page’s title, its address and id free in the space', () => {
    const schema = {
      flat: { pricing: { ...element('pricing'), attributes: { slug: 'pricing' } } },
      components: {},
      pages: ['pricing']
    };
    const taken = takenBy(schema);

    expect(taken.slugs).toEqual(new Set(['pricing']));
    expect(pageNamesFor('  Pricing ', taken)).toEqual({ name: 'Pricing', slug: 'pricing-2', id: 'pricing-2' });
  });

  it('names a flow’s pages before any is made, free of the space and of each other', () => {
    const plan = flowPlanOf([page('a'), page('b')], { ids: new Set(['home']), slugs: new Set(['home']) });

    expect(plan.map(each => each.names)).toEqual([
      { name: 'Home', slug: 'home-2', id: 'home-2' },
      { name: 'Home', slug: 'home-3', id: 'home-3' }
    ]);
  });

  it('keeps structure on whatever is switched', () => {
    expect(withPart(['structure', 'style'], 'structure', false)).toEqual(['structure', 'style']);
    expect(withPart(['structure'], 'links', true)).toEqual(['structure', 'links']);
    expect(withPart(['structure', 'links'], 'links', false)).toEqual(['structure']);
  });

  it('roots every element of the snippet at the page it goes into, its top under it', () => {
    const snippet: Snippet = {
      definition: { name: 'Home', description: '', baseElementId: 'top' },
      schema: { flat: { top: element('top'), child: element('child', 'top') }, variables: [] },
      style: { platform: { desktop: {}, tablet: {}, mobile: {} }, variables: {} } as unknown as Snippet['style'] // The insertion reads none of it.
    };

    const inserted = insertionOf(snippet, 'pricing-2');

    expect(inserted?.baseElement.definition).toMatchObject({ parentId: 'pricing-2', rootId: 'pricing-2' });
    expect(inserted?.elements.child.definition.rootId).toBe('pricing-2');
    expect(snippet.schema.flat.child.definition.rootId).toBe('child');
  });
});
