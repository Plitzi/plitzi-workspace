import { describe, expect, it } from 'vitest';

import { applySchema, applyStyle, entryKey } from './apply';
import { diffSchema, diffStyle } from './diff';

import type { HistorySchema, HistoryStyle } from './diff';
import type { Element } from '../types';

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

describe('a change carried forward', () => {
  it('makes a schema what the change left it, on a document that moved on elsewhere', () => {
    const base: Partial<HistorySchema> = {
      flat: { home: el('home', undefined, ['hero']), hero: el('hero', 'home', undefined, 'Glow') },
      pages: ['home'],
      components: {}
    };
    const branch = structuredClone(base) as HistorySchema;
    branch.flat.hero.attributes.content = 'Bigger';
    branch.flat.home.definition.items = ['hero', 'cta'];
    branch.flat.cta = el('cta', 'home');
    // The draft changed something else meanwhile: it stays.
    const draft = structuredClone(base) as HistorySchema;
    draft.pages = ['home', 'about'];
    draft.flat.about = el('about', undefined);

    const merged = applySchema(draft, diffSchema(base, branch));
    expect(merged.flat.hero.attributes.content).toBe('Bigger');
    expect(merged.flat.cta).toEqual(branch.flat.cta);
    expect(merged.flat.about).toEqual(draft.flat.about);
    expect(applySchema(base, diffSchema(base, branch))).toEqual(branch);
  });

  it('makes a style what the change left it, and names each entity alike across documents', () => {
    const before: Partial<HistoryStyle> = {
      platform: { desktop: { btn: { type: 'class', style: { color: 'red' } } as never }, mobile: {}, tablet: {} }
    };
    const after = structuredClone(before) as HistoryStyle;
    after.platform.desktop.btn = { type: 'class', style: { color: 'blue' } } as never;

    const entries = diffStyle(before, after);
    expect(applyStyle(before, entries)).toEqual(after);
    expect(entries.map(entryKey)).toEqual(['selector:btn']);
  });
});
