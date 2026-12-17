import { describe, expect, it } from 'vitest';

import { diffSchema, diffStyle } from './diff';
import { revertSchema, revertStyle, RevertRefusedError } from './revert';

import type { HistorySchema, HistoryStyle } from './diff';
import type { Element } from '../types';

const el = (id: string, parent: string | undefined, rootId: string, items?: string[], content = id): Element => ({
  id,
  attributes: { content },
  definition: {
    type: parent === undefined ? 'page' : 'container',
    label: id,
    rootId,
    styleSelectors: { base: '' },
    ...(parent === undefined ? {} : { parentId: parent }),
    ...(items ? { items } : {})
  }
});

const schema = (): Partial<HistorySchema> => ({
  flat: {
    home: el('home', undefined, 'home', ['hero', 'footer']),
    hero: el('hero', 'home', 'home', ['title']),
    title: el('title', 'hero', 'home', undefined, 'Glow'),
    footer: el('footer', 'home', 'home')
  },
  pages: ['home'],
  pageFolders: [{ id: 'f1', name: 'Main' } as never],
  variables: [{ name: 'brand', value: 'pink', type: 'string', category: 'custom' } as never],
  flags: { beta: { enabled: false } as never },
  settings: { keepState: false, customCss: '' },
  definition: { name: 'Shop', permanentUrl: 'shop' },
  components: {
    card: {
      id: 'card',
      label: 'Card',
      rootId: 'card-root',
      flat: { 'card-root': el('card-root', undefined, 'card-root') }
    }
  }
});

describe('revertSchema', () => {
  it('takes a schema back through every kind of change, to what it was', () => {
    const before = schema();
    const after = structuredClone(before) as HistorySchema;
    // An element changed, one removed with its child, one added; a page added and ordered.
    after.flat.title.attributes.content = 'Bigger';
    Reflect.deleteProperty(after.flat, 'footer');
    after.flat.home.definition.items = ['hero', 'cta'];
    after.flat.cta = el('cta', 'home', 'home');
    after.flat.about = el('about', undefined, 'about');
    after.pages = ['home', 'about'];
    // A component's declaration changed, another added with its tree, a folder, a variable, a flag, a setting.
    after.components.card.label = 'Product card';
    after.components.badge = {
      id: 'badge',
      rootId: 'badge-root',
      flat: { 'badge-root': el('badge-root', undefined, 'badge-root') }
    };
    after.pageFolders = [];
    after.variables = [{ name: 'brand', value: 'teal', type: 'string', category: 'custom' } as never];
    after.flags = { beta: { enabled: true } as never, gamma: { enabled: false } as never };
    after.settings = { keepState: true, stateStorage: 'localStorage', customCss: 'body {}' };
    after.definition = { name: 'Shop 2', permanentUrl: 'shop' };

    expect(revertSchema(after, diffSchema(before, after))).toEqual(before);
  });

  it('gives back a whole subtree a change removed, each element where it stood', () => {
    const before = schema();
    const after = structuredClone(before) as HistorySchema;
    Reflect.deleteProperty(after.flat, 'hero');
    Reflect.deleteProperty(after.flat, 'title');
    after.flat.home.definition.items = ['footer'];

    expect(revertSchema(after, diffSchema(before, after))).toEqual(before);
  });

  it('refuses a change whose values the history did not keep', () => {
    const before = schema();
    expect(() => revertSchema(before, [{ kind: 'element', id: 'title', op: 'update' }])).toThrow(RevertRefusedError);
  });
});

describe('revertStyle', () => {
  it('takes a style back through its selectors on every mode, tokens, fonts, keyframes and theme', () => {
    const before: Partial<HistoryStyle> = {
      platform: {
        desktop: { btn: { type: 'class', style: { color: 'red' } } as never },
        mobile: { btn: { type: 'class', style: { color: 'blue' } } as never },
        tablet: {}
      },
      variables: { colors: { brand: '#f0f' } } as never,
      fonts: [{ family: 'Inter' } as never],
      keyframes: { spin: { to: { transform: 'rotate(360deg)' } }, fade: { to: { opacity: 0 } } },
      theme: 'light' as never
    };
    const after = structuredClone(before) as HistoryStyle;
    after.platform.desktop = { card: { type: 'class', style: { padding: '4px' } } as never };
    after.platform.mobile = {};
    (after.variables as Record<string, Record<string, string>>).colors.accent = '#0ff';
    after.fonts = [];
    after.keyframes = { spin: { to: { transform: 'rotate(90deg)' } }, rise: { from: { opacity: 0 } } };
    after.theme = 'dark' as never;

    expect(revertStyle(after, diffStyle(before, after))).toEqual(before);
  });
});
