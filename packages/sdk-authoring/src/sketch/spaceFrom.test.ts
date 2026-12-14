import { describe, expect, it } from 'vitest';

import { blankSpace } from '../index';
import { sketchSpaceFrom } from './spaceFrom';
import { object, page } from './tests/fixtures';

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
    expect(made.style.variables.color?.primary).toBe('#0f766e');
    expect(made.style.cache).not.toBe('');
  });
});
