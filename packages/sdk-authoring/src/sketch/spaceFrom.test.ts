import { describe, expect, it } from 'vitest';

import { blankSpace } from '../index';
import { sketchRepeatedBlocks } from './repeated';
import { sketchSpaceFrom } from './spaceFrom';
import { layer, object, page } from './tests/fixtures';

describe('a new space from pages of a sketch', () => {
  it('makes each page one of the space’s, linked to the others, on the source’s design, pictures left empty', () => {
    const source = blankSpace();
    const home = page(
      [
        object('title', { kind: 'heading', text: 'Lumen' }),
        object('go', {
          kind: 'button',
          text: 'Pricing',
          linkTo: 'p2',
          box: { x: 100, y: 200, width: 160, height: 44, rotation: 0 }
        }),
        object('photo', {
          kind: 'image',
          picture: { id: 'pic1', width: 10, height: 10, preview: '' },
          box: { x: 100, y: 300, width: 400, height: 300, rotation: 0 }
        })
      ],
      { title: 'Home', tries: { primary: '#0f766e' } }
    );
    // A second take shares the first's names: each page keeps its own apart.
    const pricing = page([object('title', { parentId: 'p2', kind: 'heading', text: 'Pricing' })], {
      id: 'p2',
      title: 'Pricing'
    });

    const made = sketchSpaceFrom({ pages: [home, pricing], source, takeTries: true });

    expect(made.made.map(each => [each.sketchPageId, each.pageId, each.slug])).toEqual([
      ['home', 'home', 'home'],
      ['p2', 'pricing', 'pricing']
    ]);
    expect(made.schema.pages).toEqual(['home', 'pricing']);
    expect(made.schema.flat.home.attributes).toMatchObject({ default: true, slug: 'home', name: 'Home' });
    const titles = Object.values(made.schema.flat).filter(element => element.definition.type === 'heading');
    expect(new Set(titles.map(element => element.id)).size).toBe(2);
    expect(titles.map(element => element.definition.rootId).sort()).toEqual(['home', 'pricing']);
    expect(made.imagesToSet).toBe(1);
    expect(made.style.variables.color?.primary).toEqual({ default: '#0f766e' });
    expect(made.style.cache).not.toBe('');
  });

  it('finds a block drawn on several pages, and makes it one component only when chosen', () => {
    const header = (pageId: string) => [
      layer(`${pageId}-header`, {
        parentId: pageId,
        name: 'Header',
        arrangement: { mode: 'row', gap: 16, padding: 0, align: 'center' },
        box: { x: 0, y: 0, width: 1440, height: 80, rotation: 0 }
      }),
      object(`${pageId}-logo`, {
        parentId: `${pageId}-header`,
        kind: 'heading',
        text: 'Lumen',
        box: { x: 0, y: 0, width: 200, height: 40, rotation: 0 }
      })
    ];
    const home = page([...header('home'), object('lead', { text: 'Welcome' })], { title: 'Home' });
    const about = page(header('p2'), { id: 'p2', title: 'About' });

    const blocks = sketchRepeatedBlocks([home, about]);
    expect(blocks.map(block => [block.label, block.occurrences.map(each => each.nodeId)])).toEqual([
      ['Header', ['home-header', 'p2-header']]
    ]);

    const without = sketchSpaceFrom({ pages: [home, about], source: blankSpace(), takeTries: false });
    expect(without.schema.components).toEqual({});

    const made = sketchSpaceFrom({ pages: [home, about], source: blankSpace(), takeTries: false, components: blocks });
    expect(Object.keys(made.schema.components)).toEqual(['header']);
    const instances = Object.values(made.schema.flat).filter(element => element.definition.type === 'reference');
    expect(instances.map(element => [element.definition.rootId, element.attributes.referenceId])).toEqual([
      ['home', 'header'],
      ['about', 'header']
    ]);
  });
});
