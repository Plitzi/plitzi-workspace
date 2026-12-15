import { describe, expect, it } from 'vitest';

import { reflowed } from './reflow';
import { narrowerVersions } from './responsive';

import type { SketchLayer, SketchLook, SketchObject, SketchObjectKind, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const node = (id: string, parentId: string, box: [number, number, number, number]): SketchLayer => ({
  id,
  parentId,
  type: 'layer',
  box: { x: box[0], y: box[1], width: box[2], height: box[3], rotation: 0 },
  z: 0,
  version: 1,
  look: {},
  arrangement: { mode: 'free' }
});

const object = (
  id: string,
  parentId: string,
  kind: SketchObjectKind,
  box: [number, number, number, number],
  extra: Pick<SketchObject, 'text'> & { look?: SketchLook } = {}
): SketchObject => ({
  id,
  parentId,
  type: 'object',
  kind,
  box: { x: box[0], y: box[1], width: box[2], height: box[3], rotation: 0 },
  z: 0,
  version: 1,
  look: {},
  ...extra
});

// A hero: words on the left, a picture on the right; a row of three cards under it.
const page = (): SketchPage => ({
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
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1,
  nodes: Object.fromEntries(
    [
      node('hero', 'home', [0, 0, 1440, 500]),
      object('title', 'hero', 'heading', [120, 100, 560, 120], {
        text: 'Happy walks for happy dogs',
        look: { fontSize: 56 }
      }),
      object('picture', 'hero', 'image', [760, 100, 560, 300]),
      object('icon', 'hero', 'icon', [120, 400, 24, 24]),
      node('cards', 'home', [0, 500, 1440, 400]),
      object('a', 'cards', 'text', [120, 40, 380, 200], { text: 'One' }),
      object('b', 'cards', 'text', [530, 40, 380, 200], { text: 'Two' }),
      object('c', 'cards', 'text', [940, 40, 380, 200], { text: 'Three' })
    ].map(each => [each.id, each])
  )
});

describe('a page at a narrower width', () => {
  it('keeps side by side what still has room — the cards on a tablet — grown or shrunk with the page', () => {
    const { boxes } = reflowed(page(), 768);

    expect([boxes.a.y, boxes.b.y, boxes.c.y]).toEqual([40, 40, 40]);
    expect(boxes.b.x).toBeGreaterThan(boxes.a.x + boxes.a.width - 1);
    expect(boxes.cards.width).toBe(768);
  });

  it('stacks on a phone what no longer has room, pictures their shape, headings smaller, the page as tall as it comes', () => {
    const { boxes, sizes, height } = reflowed(page(), 390);

    // The words, then the picture under them, each across the hero less the room it left at its side.
    expect(boxes.title).toMatchObject({ x: 32, y: 100, width: 326 });
    expect(boxes.picture).toMatchObject({ x: 32, width: 326, height: Math.round((300 * 326) / 560) });
    expect(boxes.picture.y).toBeGreaterThan(boxes.title.y + boxes.title.height);
    expect(sizes.title).toBe(36);
    // The cards one under another; the icon kept its size.
    expect(boxes.b.y).toBeGreaterThan(boxes.a.y + boxes.a.height);
    expect(boxes.icon).toMatchObject({ width: 24, height: 24 });
    expect(boxes.cards.y).toBe(boxes.hero.height);
    expect(height).toBe(boxes.cards.y + boxes.cards.height);
  });

  it('wraps a row with no room as words wrap: a top bar still across the page, cards sharing their line', () => {
    const bar = page();
    bar.nodes = Object.fromEntries(
      [
        node('top', 'home', [0, 0, 1440, 88]),
        object('logo', 'top', 'heading', [160, 24, 240, 40], { text: 'Patitas' }),
        object('l1', 'top', 'link', [700, 24, 80, 40], { text: 'Inicio' }),
        object('l2', 'top', 'link', [800, 24, 80, 40], { text: 'Precios' }),
        object('go', 'top', 'button', [1120, 20, 160, 48], { text: 'Reservar' }),
        node('cards', 'home', [0, 88, 1440, 300]),
        node('c1', 'cards', [160, 40, 357, 200]),
        node('c2', 'cards', [541, 40, 357, 200]),
        node('c3', 'cards', [923, 40, 357, 200])
      ].map(each => [each.id, each])
    );
    const { boxes } = reflowed(bar, 768);

    // One line, from the bar's side to its other side (the room it keeps, as far as a card's padding): the logo
    // first, the button last.
    expect(new Set([boxes.logo.y, boxes.l1.y, boxes.l2.y, boxes.go.y]).size).toBe(1);
    expect(boxes.logo.x).toBe(32);
    expect(boxes.go.x + boxes.go.width).toBe(768 - 32);
    // The three cards on one line, each as wide.
    expect(new Set([boxes.c1.y, boxes.c2.y, boxes.c3.y]).size).toBe(1);
    expect(new Set([boxes.c1.width, boxes.c2.width, boxes.c3.width]).size).toBe(1);
    expect(boxes.c3.x + boxes.c3.width).toBeLessThanOrEqual(768);
  });

  it('keeps a column of words beside its picture while it has room, and puts the words over it on a phone', () => {
    const hero = page();
    hero.nodes = Object.fromEntries(
      [
        node('hero', 'home', [0, 0, 1440, 640]),
        object('tag', 'hero', 'text', [160, 80, 520, 30], { text: 'Walks in your street' }),
        object('title', 'hero', 'heading', [160, 130, 520, 140], { text: 'Happy walks', look: { fontSize: 56 } }),
        object('line', 'hero', 'text', [160, 290, 520, 60], { text: 'Verified walkers, GPS and photos.' }),
        object('go', 'hero', 'button', [160, 380, 180, 48], { text: 'Book' }),
        object('picture', 'hero', 'image', [760, 60, 520, 520])
      ].map(each => [each.id, each])
    );
    const tablet = reflowed(hero, 768).boxes;
    const phone = reflowed(hero, 390).boxes;

    // On a tablet the words stay one above another, left of the picture.
    expect(tablet.tag.y).toBeLessThan(tablet.title.y);
    expect(tablet.title.x).toBe(tablet.tag.x);
    expect(tablet.picture.x).toBeGreaterThan(tablet.title.x + tablet.title.width - 1);
    // On a phone the words, in their order, then the picture under them, across.
    expect(phone.tag.y).toBeLessThan(phone.title.y);
    expect(phone.title.y).toBeLessThan(phone.line.y);
    expect(phone.go.y).toBeGreaterThan(phone.line.y);
    expect(phone.picture.y).toBeGreaterThan(phone.go.y + phone.go.height - 1);
    expect(phone.picture.width).toBe(390 - 64);
  });

  it('lays what rides on a picture with it — the words beside it never run over each other', () => {
    const hero = page();
    hero.nodes = Object.fromEntries(
      [
        node('hero', 'home', [0, 0, 1440, 740]),
        object('title', 'hero', 'heading', [160, 132, 560, 206], {
          text: 'Del mercado a tu mesa, recién hecho',
          look: { fontSize: 64 }
        }),
        object('line', 'hero', 'text', [160, 362, 520, 118], {
          text: 'Cocineros del barrio preparan cada mañana platos con producto fresco.',
          look: { fontSize: 19 }
        }),
        object('picture', 'hero', 'image', [760, 72, 520, 536]),
        node('dish', 'hero', [700, 500, 300, 92])
      ].map(each => [each.id, each])
    );

    for (const width of [768, 390]) {
      const { boxes } = reflowed(hero, width);

      expect(boxes.title.y + boxes.title.height).toBeLessThanOrEqual(boxes.line.y);
      // The dish of the day still over the photo.
      expect(boxes.dish.y).toBeGreaterThanOrEqual(boxes.picture.y);
      expect(boxes.dish.y).toBeLessThan(boxes.picture.y + boxes.picture.height);
      expect(boxes.dish.x + boxes.dish.width).toBeLessThanOrEqual(width);
      expect(boxes.dish.y + boxes.dish.height).toBeLessThanOrEqual(boxes.picture.y + boxes.picture.height);
    }
  });

  it('shares cards of one kind evenly between lines, and keeps a small picture its size', () => {
    const grid = page();
    grid.nodes = Object.fromEntries(
      [
        node('dishes', 'home', [0, 0, 1440, 500]),
        node('d1', 'dishes', [160, 40, 262, 440]),
        node('d2', 'dishes', [446, 40, 262, 440]),
        node('d3', 'dishes', [732, 40, 262, 440]),
        node('d4', 'dishes', [1018, 40, 262, 440]),
        node('person', 'home', [0, 500, 1440, 300]),
        object('face', 'person', 'image', [160, 28, 88, 88]),
        node('who', 'person', [264, 28, 193, 90])
      ].map(each => [each.id, each])
    );
    const { boxes } = reflowed(grid, 768);

    // Two and two, all as wide — never three and one across the page.
    expect(boxes.d1.y).toBe(boxes.d2.y);
    expect(boxes.d3.y).toBe(boxes.d4.y);
    expect(boxes.d3.y).toBeGreaterThan(boxes.d1.y);
    expect(new Set([boxes.d1.width, boxes.d2.width, boxes.d3.width, boxes.d4.width]).size).toBe(1);
    expect(reflowed(grid, 390).boxes.face).toMatchObject({ width: 88, height: 88 });
  });

  it('makes a tablet and a phone page beside the page, each a copy laid out for its width', () => {
    const made = narrowerVersions(page(), {
      sketch: { pageIds: ['home'], notes: [], references: [] },
      pages: { home: page() }
    });
    const added = made.operations.flatMap(each =>
      each.op === 'addPage' ? [[each.title, each.breakpoint, each.width, each.x]] : []
    );

    expect(added).toEqual([
      ['Home · tablet', 'tablet', 768, 1440 + 160],
      ['Home · phone', 'phone', 390, 1440 + 160 + 768 + 160]
    ]);
    const put = made.operations.find(operation => operation.op === 'put');
    expect(
      put?.op === 'put' && put.nodes.every(each => each.type === 'object' || each.arrangement.mode === 'free')
    ).toBe(true);
  });
});
