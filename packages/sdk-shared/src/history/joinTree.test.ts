import { describe, expect, it } from 'vitest';

import { diffSchema, elementsOf, sameValue } from './diff';
import { joinSchema } from './joinTree';

import type { HistorySchema } from './diff';
import type { JoinSide } from './join';
import type { Element } from '../types';

type Doc = Pick<HistorySchema, 'flat' | 'pages'> & Partial<HistorySchema>;

const el = (id: string, parentId?: string, items?: string[], attributes: Record<string, unknown> = {}): Element => ({
  id,
  attributes,
  definition: {
    type: parentId === undefined ? 'page' : items ? 'container' : 'text',
    label: id,
    rootId: 'home',
    styleSelectors: { base: '' },
    ...(parentId === undefined ? {} : { parentId }),
    ...(items ? { items } : {})
  }
});

const start = (): Doc => ({
  flat: {
    home: el('home', undefined, ['hero', 'side', 'footer'], { default: true }),
    hero: el('hero', 'home', ['title', 'lede']),
    title: el('title', 'hero', undefined, { content: 'One', subType: 'h2' }),
    lede: el('lede', 'hero', undefined, { content: 'Words' }),
    side: el('side', 'home', []),
    footer: el('footer', 'home', [])
  },
  pages: ['home']
});

type Edit = (doc: Doc) => void;

const edited = (edit: Edit, from: Doc = start()): Doc => {
  const doc = structuredClone(from);
  edit(doc);

  return doc;
};

const itemsOf = (doc: Doc, id: string): string[] => (doc.flat[id].definition.items ??= []);

const add =
  (parent: string, id: string, attributes = {}): Edit =>
  doc => {
    doc.flat[id] = { ...el(id, parent, [], attributes) };
    doc.flat[id].definition.rootId = doc.flat[parent].definition.rootId;
    itemsOf(doc, parent).push(id);
  };

const under = (doc: Doc, id: string): string[] => [
  id,
  ...(doc.flat[id].definition.items ?? []).flatMap(child => under(doc, child))
];

const out = (doc: Doc, id: string): void => {
  const parent = doc.flat[id].definition.parentId;
  if (parent) {
    doc.flat[parent].definition.items = itemsOf(doc, parent).filter(item => item !== id);
  }
};

const drop =
  (id: string): Edit =>
  doc => {
    out(doc, id);
    under(doc, id).forEach(each => Reflect.deleteProperty(doc.flat, each));
    doc.pages = doc.pages.filter(page => page !== id);
  };

const move =
  (id: string, to: string): Edit =>
  doc => {
    out(doc, id);
    itemsOf(doc, to).push(id);
    doc.flat[id].definition.parentId = to;
    under(doc, id).forEach(each => (doc.flat[each].definition.rootId = doc.flat[to].definition.rootId));
  };

const write =
  (id: string, attributes: Record<string, unknown>): Edit =>
  doc =>
    Object.assign(doc.flat[id].attributes, attributes);

const page =
  (id: string, attributes = {}): Edit =>
  doc => {
    doc.flat[id] = el(id, undefined, [], attributes);
    doc.flat[id].definition.rootId = id;
    doc.pages.push(id);
  };

const all =
  (...edits: Edit[]): Edit =>
  doc =>
    edits.forEach(edit => edit(doc));

const join = (mine: Edit, theirs: Edit, side: JoinSide = 'mine') => {
  const { document, clashes } = joinSchema(start(), edited(mine), edited(theirs), () => side);

  return { doc: document, keys: clashes.map(({ kind, id }) => `${kind}:${id}`), clashes };
};

/** What the platform refuses to save: a child without its parent, a list that does not hold it, a page of its own. */
const faults = (doc: Partial<HistorySchema>): string[] => {
  const elements = elementsOf(doc);
  const roots = new Set([
    ...(doc.pages ?? []),
    ...Object.values(doc.components ?? {}).map(component => component.rootId)
  ]);

  return [
    ...(doc.pages ?? []).filter(id => !(id in elements)).map(id => `page ${id} is not there`),
    ...Object.entries(elements).flatMap(([id, { definition }]) => {
      const { parentId, items = [], rootId } = definition;
      const found = [
        ...items.filter(item => !(item in elements)).map(item => `${id} lists ${item}, gone`),
        ...items
          .filter(item => item in elements && elements[item].definition.parentId !== id)
          .map(item => `${id} lists ${item} of another`),
        ...(new Set(items).size === items.length ? [] : [`${id} lists one twice`])
      ];
      if (parentId === undefined) {
        return roots.has(id) ? found : [...found, `${id} is under nothing`];
      }

      if (!(parentId in elements)) {
        return [...found, `${id} has no parent`];
      }

      let top = id;
      for (let left = 50; top in elements && elements[top].definition.parentId !== undefined; left--) {
        if (left === 0) {
          return [...found, `${id} is inside itself`];
        }

        top = elements[top].definition.parentId ?? '';
      }

      return [
        ...found,
        ...(elements[parentId].definition.items?.includes(id) ? [] : [`${parentId} does not list ${id}`]),
        ...(rootId === top ? [] : [`${id} says ${rootId}, is in ${top}`])
      ];
    })
  ];
};

describe('two schemas that went their own way, joined', () => {
  it('keeps both sides’ work, and asks nothing, when they changed different parts', () => {
    const { doc, keys } = join(
      all(write('title', { content: 'Two' }), add('hero', 'mine'), page('promo')),
      all(write('title', { subType: 'h1' }), add('hero', 'theirs'), page('news'))
    );

    expect(keys).toEqual([]);
    expect(doc.flat.title.attributes).toEqual({ content: 'Two', subType: 'h1' });
    expect([...itemsOf(doc, 'hero')].sort()).toEqual(['lede', 'mine', 'theirs', 'title']);
    expect([...doc.pages].sort()).toEqual(['home', 'news', 'promo']);
    expect(faults(doc)).toEqual([]);
  });

  it('puts what a side adds in a container the other moved in the page it is in now', () => {
    const { doc, keys } = join(add('side', 'box'), all(page('news'), move('side', 'news')));

    expect(keys).toEqual([]);
    expect(doc.flat.box.definition.rootId).toBe('news');
    expect(faults(doc)).toEqual([]);
  });

  it('says the part both changed, with what each left, and keeps the rest of the side not chosen', () => {
    const mine = write('title', { content: 'Two', level: 1 });
    const theirs = write('title', { content: 'Three', subType: 'h1' });
    const { doc, clashes } = join(mine, theirs, 'theirs');

    expect(clashes[0].parts).toEqual([{ path: 'attributes.content', mine: 'Two', theirs: 'Three' }]);
    expect(doc.flat.title.attributes).toEqual({ content: 'Three', level: 1, subType: 'h1' });
    expect(join(mine, theirs, 'mine').doc.flat.title.attributes).toEqual({ content: 'Two', level: 1, subType: 'h1' });
  });

  it.each<[string, Edit, Edit, string, string[], string[]]>([
    ['edited against removed', write('title', { content: 'Two' }), drop('hero'), 'element:hero', ['title'], []],
    ['added inside against removed', add('hero', 'box'), drop('hero'), 'element:hero', ['hero', 'box'], []],
    [
      'moved inside against removed',
      move('footer', 'hero'),
      drop('hero'),
      'element:hero',
      ['hero', 'footer'],
      ['footer']
    ],
    ['moved out against removed', move('title', 'side'), drop('hero'), 'element:title', ['title'], []],
    [
      'made under one name',
      all(add('hero', 'box', { a: 1 }), add('box', 'in')),
      add('side', 'box', { a: 2 }),
      'element:box',
      ['box', 'in'],
      ['box']
    ],
    [
      'pages made under one name',
      all(page('promo', { slug: 'a' }), add('promo', 'in')),
      page('promo', { slug: 'b' }),
      'element:promo',
      ['promo', 'in'],
      ['promo']
    ]
  ])('is one thing to choose, whole, either way: %s', (_what, mine, theirs, key, ifMine, ifTheirs) => {
    const ids = [...new Set([...ifMine, ...ifTheirs])];
    for (const [left, right, sides] of [
      [mine, theirs, ['mine', 'theirs']],
      [theirs, mine, ['theirs', 'mine']]
    ] as const) {
      const [first, second] = sides.map(side => join(left, right, side));

      expect(first.keys).toEqual([key]);
      expect(faults(first.doc)).toEqual([]);
      expect(ids.filter(id => id in first.doc.flat)).toEqual(ifMine);
      expect(faults(second.doc)).toEqual([]);
      expect(ids.filter(id => id in second.doc.flat)).toEqual(ifTheirs);
    }
  });

  it('leaves what moved to two places in the one chosen', () => {
    for (const [side, place] of [
      ['mine', 'side'],
      ['theirs', 'footer']
    ] as const) {
      const { doc, keys } = join(move('title', 'side'), move('title', 'footer'), side);

      expect(keys).toEqual(['element:title']);
      expect(doc.flat.title.definition.parentId).toBe(place);
      expect(faults(doc)).toEqual([]);
    }
  });

  it('never leaves two things inside each other', () => {
    for (const side of ['mine', 'theirs'] as const) {
      const { doc, keys } = join(move('side', 'footer'), move('footer', 'side'), side);

      expect(keys).toEqual(['element:side']);
      expect(faults(doc)).toEqual([]);
    }
  });

  it('has one home, the one chosen, when each side made another', () => {
    const base = edited(all(page('carta'), page('contacto')));
    const homeAt = (id: string): Edit => all(write('home', { default: false }), write(id, { default: true }));
    for (const [side, home] of [
      ['mine', 'carta'],
      ['theirs', 'contacto']
    ] as const) {
      const { document, clashes } = joinSchema(
        base,
        edited(homeAt('carta'), base),
        edited(homeAt('contacto'), base),
        () => side
      );

      expect(clashes.map(({ id }) => id)).toEqual(['home']);
      expect(document.pages.filter(id => document.flat[id].attributes.default === true)).toEqual([home]);
    }
  });

  it('takes a component made on both sides whole, its tree with it', () => {
    const card = (words: string): Edit => {
      return doc => {
        const root = el('card-root', undefined, ['card-text']);
        root.definition.rootId = 'card-root';
        const text = el('card-text', 'card-root', undefined, { content: words });
        text.definition.rootId = 'card-root';
        doc.components = {
          card: { id: 'card', name: 'Card', rootId: 'card-root', flat: { 'card-root': root, 'card-text': text } }
        } as unknown as HistorySchema['components'];
      };
    };
    for (const [side, words] of [
      ['mine', 'A'],
      ['theirs', 'B']
    ] as const) {
      const { doc, keys } = join(card('A'), card('B'), side);

      expect(keys).toEqual(['component:card']);
      expect(doc.components?.card.flat['card-text'].attributes.content).toBe(words);
      expect(doc.flat).not.toHaveProperty('card-text');
      expect(faults(doc)).toEqual([]);
    }
  });
});

/** The same numbers for a seed, so a failure is found again. */
const numbers = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;

  return seed / 2147483648;
};

const wander =
  (next: () => number, name: string, steps: number): Edit =>
  doc => {
    const pick = (ids: string[]): string => ids[Math.floor(next() * ids.length)];
    for (let step = 0; step < steps; step++) {
      const inside = Object.keys(doc.flat).filter(id => doc.flat[id].definition.parentId !== undefined);
      const holders = Object.keys(doc.flat).filter(id => doc.flat[id].definition.items);
      const chance = next();
      if (chance < 0.3) {
        add(pick(holders), next() < 0.3 ? `both-${String(step)}` : `${name}-${String(step)}`, { by: name })(doc);
      } else if (chance < 0.4) {
        page(next() < 0.5 ? 'shared' : `${name}-page-${String(step)}`, { by: name })(doc);
      } else if (inside.length === 0) {
        continue;
      } else if (chance < 0.6) {
        drop(pick(inside))(doc);
      } else if (chance < 0.8) {
        const id = pick(inside);
        const to = pick(holders.filter(holder => !under(doc, id).includes(holder)));
        move(id, to)(doc);
      } else {
        write(pick(Object.keys(doc.flat)), { [pick(['content', 'subType'])]: `${name} ${String(step)}` })(doc);
      }
    }
  };

/** An edit that names what is there already is one nobody could make: it is left out of the round. */
const sound = (edit: Edit): Doc | undefined => {
  const doc = edited(edit);

  return faults(doc).length === 0 && new Set(doc.pages).size === doc.pages.length ? doc : undefined;
};

describe('whatever both sides did', () => {
  it('comes to a whole tree whichever side is kept, and to each side’s own when the other did nothing', () => {
    let rounds = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const next = numbers(seed);
      const [mine, theirs] = [sound(wander(next, 'm', 6)), sound(wander(next, 't', 6))];
      if (!mine || !theirs) {
        continue;
      }

      rounds++;
      for (const side of ['mine', 'theirs'] as const) {
        const mixed = numbers(seed);
        const { document } = joinSchema(start(), mine, theirs, () => (mixed() < 0.5 ? side : 'mine'));

        expect({ seed, side, faults: faults(document) }).toEqual({ seed, side, faults: [] });
      }

      expect(diffSchema(mine, joinSchema(start(), mine, start(), () => 'theirs').document)).toEqual([]);
      expect(sameValue(joinSchema(start(), start(), theirs, () => 'mine').document.flat, theirs.flat)).toBe(true);
    }

    expect(rounds).toBeGreaterThan(1000);
  });
});

describe('a save nobody else wrote beside', () => {
  const read = start();
  const mine = edited(doc => {
    add('hero', 'cta')(doc);
    doc.variables = [{ category: 'color', name: 'brand', type: 'text', subType: 'text', value: '#fff' }];
  }, read);

  it('is the document as this side made it, asking nothing', () => {
    const keep = (): JoinSide => {
      throw new Error('nothing to choose');
    };
    const { document, clashes } = joinSchema(read, mine, structuredClone(read), keep);

    expect(clashes).toEqual([]);
    expect(diffSchema(mine, document)).toEqual([]);
    // Its own copy: an edit of the joined document never reaches the one it was joined from.
    expect(document.flat.hero).not.toBe(mine.flat.hero);
  });

  it('takes out what this side took out whole', () => {
    const { document } = joinSchema(mine, read, structuredClone(mine), () => 'mine');

    expect(document.flat.cta).toBeUndefined();
    expect(document.variables ?? []).toEqual([]);
  });
});
