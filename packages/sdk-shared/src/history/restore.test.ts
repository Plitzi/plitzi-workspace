import { describe, expect, it } from 'vitest';

import { diffSchema } from './diff';
import { removalIn, restoreElement, restoreRoot } from './restore';

import type { RestorableSchema } from './restore';
import type { Element } from '../types';

/** An element of the page `home`, under `parent`, holding `items`. */
const el = (id: string, parent: string | undefined, items?: string[], content = id): Element => ({
  id,
  attributes: { content },
  definition: {
    type: parent === undefined ? 'page' : 'container',
    label: id,
    rootId: 'home',
    styleSelectors: { base: '' },
    ...(parent === undefined ? {} : { parentId: parent }),
    ...(items ? { items } : {})
  }
});

const schemaOf = (...elements: Element[]): RestorableSchema => ({
  flat: Object.fromEntries(elements.map(element => [element.id, element])),
  components: {}
});

/** A page: `home` holding `intro`, `hero` and `footer`; `hero` holding `title` and `photo`. */
const page = (): RestorableSchema =>
  schemaOf(
    el('home', undefined, ['intro', 'hero', 'footer']),
    el('intro', 'home'),
    el('hero', 'home', ['title', 'photo']),
    el('title', 'hero', undefined, 'Glow'),
    el('photo', 'hero'),
    el('footer', 'home')
  );

/** The change that made `after` out of `before`, as the history keeps it. */
const changeOf = (before: RestorableSchema, after: RestorableSchema) => diffSchema(before, after);

/** `schema` without `ids`, each taken out of its parent's children too. */
const without = (schema: RestorableSchema, ...ids: string[]): RestorableSchema => {
  const flat = Object.fromEntries(
    Object.entries(structuredClone(schema.flat)).filter(([id]) => !ids.includes(id))
  ) as Record<string, Element>;
  for (const element of Object.values(flat)) {
    if (element.definition.items) {
      element.definition.items = element.definition.items.filter(child => !ids.includes(child));
    }
  }

  return { flat, components: {} };
};

describe('restoreElement, an element still in the space', () => {
  it('gives it back what it was, where it is now and with the children it has now', () => {
    const before = page();
    const edited = structuredClone(before);
    edited.flat.hero.attributes.content = 'Broken';
    edited.flat.hero.definition.styleSelectors = { base: 'h-broken' };
    const entries = changeOf(before, edited);
    // Since then, a child was added to it.
    const now = structuredClone(edited);
    now.flat.hero.definition.items = ['title', 'photo', 'badge'];
    now.flat.badge = el('badge', 'hero');

    const result = restoreElement({ schema: now, entries, elementId: 'hero' });

    expect(result).toMatchObject({ ok: true, updated: ['hero'], restored: [], skipped: [] });
    const hero = result.ok ? result.schema.flat.hero : undefined;
    expect(hero?.attributes.content).toBe('hero');
    expect(hero?.definition.styleSelectors).toEqual({ base: '' });
    expect(hero?.definition.items).toEqual(['title', 'photo', 'badge']);
    // What it was handed is left as it was.
    expect(now.flat.hero.attributes.content).toBe('Broken');
  });

  it('restores one inside a component, in the component’s tree', () => {
    const before: RestorableSchema = {
      flat: {},
      components: {
        card: {
          id: 'card',
          rootId: 'card-root',
          flat: { 'card-root': el('card-root', undefined, ['card-title']), 'card-title': el('card-title', 'card-root') }
        }
      }
    };
    const after = structuredClone(before);
    after.components.card.flat['card-title'].attributes.content = 'New';

    const result = restoreElement({ schema: after, entries: changeOf(before, after), elementId: 'card-title' });

    expect(result.ok && result.schema.components.card.flat['card-title'].attributes.content).toBe('card-title');
  });
});

describe('restoreElement, an element the change removed', () => {
  it('puts it back where it stood, with the children it removed with it', () => {
    const before = page();
    const removed = without(before, 'hero', 'title', 'photo');

    const result = restoreElement({ schema: removed, entries: changeOf(before, removed), elementId: 'hero' });

    expect(result).toMatchObject({ ok: true, updated: [], restored: ['hero', 'title', 'photo'], skipped: [] });
    expect(result.ok && result.schema.flat.home.definition.items).toEqual(['intro', 'hero', 'footer']);
    expect(result.ok && result.schema.flat.hero.definition.items).toEqual(['title', 'photo']);
  });

  it('goes after the nearest sibling still there, or first when none is', () => {
    const before = page();
    const entries = changeOf(before, without(before, 'hero', 'title', 'photo'));
    // Since then, `intro` went too.
    const now = without(before, 'hero', 'title', 'photo', 'intro');

    const result = restoreElement({ schema: now, entries, elementId: 'hero' });

    expect(result.ok && result.schema.flat.home.definition.items).toEqual(['hero', 'footer']);
  });

  it('leaves out a child that is in the space again elsewhere, and says so', () => {
    const before = page();
    const entries = changeOf(before, without(before, 'hero', 'title', 'photo'));
    const now = without(before, 'hero', 'title', 'photo');
    now.flat.photo = el('photo', 'footer');
    now.flat.footer.definition.items = ['photo'];

    const result = restoreElement({ schema: now, entries, elementId: 'hero' });

    expect(result).toMatchObject({
      ok: true,
      restored: ['hero', 'title'],
      skipped: [{ id: 'photo', why: 'it is in the space again, elsewhere' }]
    });
    expect(result.ok && result.schema.flat.hero.definition.items).toEqual(['title']);
    expect(result.ok && result.schema.flat.photo.definition.parentId).toBe('footer');
  });
});

describe('restoreElement, an element whose parent is gone', () => {
  it('asks for the cascade, naming the ancestors that would come back', () => {
    const before = page();
    const removed = without(before, 'hero', 'title', 'photo');

    const result = restoreElement({ schema: removed, entries: changeOf(before, removed), elementId: 'title' });

    expect(result).toEqual({
      ok: false,
      code: 'ancestors-missing',
      message: 'Its parent is gone too: restore it with it (hero).',
      missing: ['hero']
    });
  });

  it('in cascade, brings the chain back holding only the next one down', () => {
    const before = page();
    const removed = without(before, 'hero', 'title', 'photo');

    const result = restoreElement({
      schema: removed,
      entries: changeOf(before, removed),
      elementId: 'title',
      cascade: true
    });

    expect(result).toMatchObject({ ok: true, restored: ['hero', 'title'] });
    expect(result.ok && result.schema.flat.hero.definition.items).toEqual(['title']);
    expect(result.ok && result.schema.flat.home.definition.items).toEqual(['intro', 'hero', 'footer']);
    expect(result.ok && result.schema.flat.photo).toBeUndefined();
  });

  it('names an ancestor nothing says how it was, and takes it once given', () => {
    const before = page();
    // `hero` went in an earlier change; `title` in this one, from a space that no longer had its parent.
    const earlier = without(before, 'hero', 'photo');
    earlier.flat.title = el('title', 'hero', undefined, 'Glow');
    const entries = changeOf(earlier, without(earlier, 'title'));
    const now = without(earlier, 'title');

    expect(restoreElement({ schema: now, entries, elementId: 'title', cascade: true })).toMatchObject({
      ok: false,
      code: 'ancestor-unknown',
      missing: ['hero']
    });

    const result = restoreElement({
      schema: now,
      entries,
      elementId: 'title',
      cascade: true,
      ancestors: { hero: { element: before.flat.hero, siblings: ['intro', 'hero', 'footer'] } }
    });

    expect(result).toMatchObject({ ok: true, restored: ['hero', 'title'] });
    expect(result.ok && result.schema.flat.home.definition.items).toEqual(['intro', 'hero', 'footer']);
  });
});

describe('restoreElement, what it refuses', () => {
  const before = page();
  const added = structuredClone(before);
  added.flat.badge = el('badge', 'home');
  added.flat.home.definition.items = ['intro', 'hero', 'footer', 'badge'];

  it('an element the change did not touch, or added', () => {
    const entries = changeOf(before, added);

    expect(restoreElement({ schema: added, entries, elementId: 'intro' })).toMatchObject({ code: 'not-in-change' });
    expect(restoreElement({ schema: added, entries, elementId: 'badge' })).toMatchObject({
      code: 'added-by-change',
      message: 'Element "badge" did not exist before this change, which added it: delete it to undo it.'
    });
  });

  it('a change kept without its values, and a page', () => {
    expect(
      restoreElement({ schema: added, entries: [{ kind: 'element', id: 'hero', op: 'update' }], elementId: 'hero' })
    ).toMatchObject({ code: 'no-values' });

    const renamed = structuredClone(before);
    renamed.flat.home.attributes.content = 'Start';

    expect(restoreElement({ schema: renamed, entries: changeOf(before, renamed), elementId: 'home' })).toMatchObject({
      code: 'root'
    });
  });
});

describe('removalIn', () => {
  it('reads an element as the change that removed it says, with where it stood among its siblings', () => {
    const before = page();
    const entries = changeOf(before, without(before, 'hero', 'title', 'photo'));

    expect(removalIn(entries, 'hero')).toEqual({ element: before.flat.hero, siblings: ['intro', 'hero', 'footer'] });
    expect(removalIn(entries, 'intro')).toBeUndefined();
  });
});

describe('restoreRoot', () => {
  it('gives a page back the values it had before a change, its children as they are now', () => {
    const before = page();
    const renamed = structuredClone(before);
    renamed.flat.home.attributes.content = 'Renamed';
    const later = without(renamed, 'footer');

    const result = restoreRoot({ schema: later, entries: changeOf(before, renamed), elementId: 'home' });

    expect(result).toMatchObject({ ok: true, updated: ['home'] });
    if (result.ok) {
      expect(result.schema.flat.home.attributes.content).toBe('home');
      expect(result.schema.flat.home.definition.items).toEqual(['intro', 'hero']);
    }
  });

  it('leaves alone what is not a root, or a root the change did not touch', () => {
    const before = page();
    const after = structuredClone(before);
    after.flat.title.attributes.content = 'Bigger';

    expect(restoreRoot({ schema: after, entries: changeOf(before, after), elementId: 'title' })).toMatchObject({
      ok: false,
      code: 'root'
    });
    expect(restoreRoot({ schema: after, entries: changeOf(before, after), elementId: 'home' })).toMatchObject({
      ok: false,
      code: 'not-in-change'
    });
  });
});
