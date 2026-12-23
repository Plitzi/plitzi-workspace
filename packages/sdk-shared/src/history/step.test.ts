import { describe, expect, it } from 'vitest';

import { diffSchema } from './diff';
import { readEntries, schemaClashes, stepSchema } from './step';

import type { HistorySchema } from './diff';
import type { Element } from '../types';

const el = (id: string, parentId: string | undefined, items?: string[], attributes = {}): Element => ({
  id,
  attributes,
  definition: {
    type: parentId === undefined ? 'page' : 'container',
    label: id,
    rootId: 'home',
    styleSelectors: { base: '' },
    ...(parentId === undefined ? {} : { parentId }),
    ...(items ? { items } : {})
  }
});

const schema = (): Partial<HistorySchema> & Pick<HistorySchema, 'flat'> => ({
  flat: {
    home: el('home', undefined, ['hero', 'footer']),
    hero: el('hero', 'home', ['title'], { gap: 'small', words: 'Hi' }),
    title: el('title', 'hero', undefined, { content: 'One' }),
    footer: el('footer', 'home', [])
  },
  pages: ['home']
});

type Edited = ReturnType<typeof schema>;

const edited = (from: Edited, edit: (next: Edited) => void): Edited => {
  const next = structuredClone(from);
  edit(next);

  return next;
};

const add = (parent: string, id: string, at?: number) => (next: Edited) => {
  next.flat[id] = el(id, parent);
  next.flat[parent].definition.items?.splice(at ?? 99, 0, id);
};

const drop = (parent: string, id: string) => (next: Edited) => {
  Reflect.deleteProperty(next.flat, id);
  const { definition } = next.flat[parent];
  definition.items = definition.items?.filter(item => item !== id);
};

/** Mine made, then theirs on top: what undoing mine leaves, or what it would take from them. */
const undoMine = (mine: (next: Edited) => void, theirs: (next: Edited) => void) => {
  const before = schema();
  const after = edited(before, mine);
  const now = edited(after, theirs);
  const entries = diffSchema(after, before);

  return { clashes: schemaClashes(now, entries).map(entry => entry.id), schema: stepSchema(now, entries) };
};

describe('undoing a change others went on from', () => {
  it('is the document before it, when nobody changed anything since', () => {
    const undone = undoMine(add('hero', 'cta'), () => undefined);

    expect(undone.clashes).toEqual([]);
    expect(undone.schema).toEqual(schema());
  });

  it('takes back only its own words, on the element somebody else styled', () => {
    const undone = undoMine(
      next => (next.flat.hero.attributes.words = 'Hello'),
      next => {
        next.flat.hero.attributes.gap = 'large';
        next.flat.title.attributes.content = 'Two';
      }
    );

    expect(undone.clashes).toEqual([]);
    expect(undone.schema.flat.hero.attributes).toEqual({ gap: 'large', words: 'Hi' });
    expect(undone.schema.flat.title.attributes.content).toBe('Two');
  });

  it('takes out what it added, and leaves what somebody else added beside it', () => {
    const undone = undoMine(add('home', 'mine', 1), add('home', 'theirs', 1));

    expect(undone.clashes).toEqual([]);
    expect(undone.schema.flat.home.definition.items).toEqual(['hero', 'theirs', 'footer']);
    expect(undone.schema.flat).not.toHaveProperty('mine');
  });

  it('gives back what it removed where it stood, among what was added since', () => {
    const undone = undoMine(drop('home', 'footer'), add('home', 'theirs'));

    expect(undone.schema.flat.home.definition.items).toEqual(['hero', 'footer', 'theirs']);
    expect(undone.schema.flat).toHaveProperty('footer');
  });

  it('puts an order back with what was added since', () => {
    const undone = undoMine(next => next.flat.home.definition.items?.reverse(), add('home', 'theirs'));

    expect(undone.clashes).toEqual([]);
    expect(undone.schema.flat.home.definition.items).toEqual(['hero', 'theirs', 'footer']);
  });

  it.each<[string, (next: Edited) => void, (next: Edited) => void, string[]]>([
    [
      'the same words were changed again',
      next => (next.flat.title.attributes.content = 'Two'),
      next => (next.flat.title.attributes.content = 'Three'),
      ['title']
    ],
    ['somebody put an element inside the one it added', add('home', 'box'), next => add('box', 'theirs')(next), []],
    [
      'what it changed was removed',
      next => (next.flat.title.attributes.content = 'Two'),
      drop('hero', 'title'),
      ['title']
    ]
  ])('says what it would take: %s', (_what, mine, theirs, clashes) => {
    const box = (next: Edited) => {
      mine(next);
      if (Object.hasOwn(next.flat, 'box')) {
        next.flat.box.definition.items = [];
      }
    };

    expect(undoMine(box, theirs).clashes).toEqual(clashes.length > 0 ? clashes : ['box']);
  });

  it('never leaves two elements inside each other', () => {
    const move = (id: string, from: string, to: string) => (next: Edited) => {
      const [was, is] = [next.flat[from].definition, next.flat[to].definition];
      was.items = was.items?.filter(item => item !== id);
      is.items = [...(is.items ?? []), id];
      next.flat[id].definition.parentId = to;
    };
    const before = edited(schema(), move('hero', 'home', 'footer'));
    const after = edited(before, move('hero', 'footer', 'home'));
    const now = edited(after, move('footer', 'home', 'hero'));

    expect(schemaClashes(now, diffSchema(after, before)).map(entry => entry.id)).toContain('hero');
  });

  it('adds no component to a space that has none', () => {
    expect(undoMine(add('hero', 'cta'), () => undefined).schema).not.toHaveProperty('components');
  });
});

describe('entries as a request sends them', () => {
  const entries = diffSchema(schema(), edited(schema(), add('hero', 'cta')));

  it('are read as they were made', () => {
    expect(readEntries(JSON.parse(JSON.stringify(entries)), 'schema')).toEqual(entries);
  });

  it.each([
    ['not a list', {}],
    ['a kind the document has not', [{ kind: 'selector', id: 'a', after: {} }]],
    ['an element under another name', [{ kind: 'element', id: 'a', after: el('b', 'home') }]],
    ['nothing said of it', [{ kind: 'element', id: 'a' }]]
  ])('are refused whole: %s', (_what, value) => {
    expect(readEntries(value, 'schema')).toBeUndefined();
  });
});
