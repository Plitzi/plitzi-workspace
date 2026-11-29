import { describe, expect, it } from 'vitest';

import { styles } from '../style';
import { authorSpace } from './index';
import { IDENTITY } from './tests/space';

import type { ElementSpec, SpaceSpec } from './index';

const text = (content: string, extra: Partial<ElementSpec> = {}): ElementSpec => ({
  type: 'text',
  attributes: { content },
  ...extra
});

const shell: NonNullable<SpaceSpec['layouts']>[number] = {
  id: 'main-layout',
  label: 'Layout Main',
  css: { display: 'flex' },
  body: [
    { type: 'container', id: 'sidebar', children: [text('nav')] },
    { type: 'container', id: 'main-slot' }
  ]
};

const withLayouts = (overrides: Partial<SpaceSpec> = {}): SpaceSpec => ({
  name: 'Shelled',
  settings: IDENTITY,
  permanentUrl: 'shelled',
  layouts: [shell],
  pages: [
    { id: 'home', name: 'Home', slug: '', layout: { id: 'main-layout', slot: 'main-slot' }, body: [text('hello')] }
  ],
  ...overrides
});

describe('authorSpace / layouts', () => {
  it('writes a layout as a root of its own that no page lists and whose elements it roots', () => {
    const { schema } = authorSpace(withLayouts());
    const layout = schema.flat['main-layout'];

    expect(schema.pages).toEqual(['home']);
    expect(layout.definition).toMatchObject({ type: 'layoutContainer', rootId: 'main-layout', label: 'Layout Main' });
    expect(layout.definition.parentId).toBeUndefined();
    expect(layout.definition.items).toEqual(['sidebar', 'main-slot']);
    expect(schema.flat.sidebar.definition.rootId).toBe('main-layout');
    expect(schema.flat['main-slot'].definition.rootId).toBe('main-layout');
  });

  // The header and the navigation are what a suite reaches for on every page, and they live in the shell: filed
  // nowhere, `locate('sidebar')` threw and a test fell back to spelling the selector by hand.
  it('hands out the shell and its elements, filed under the layout rather than under any page', () => {
    const { handles } = authorSpace(withLayouts());

    expect(handles.element('sidebar')).toMatchObject({ pageId: 'main-layout', selector: '[data-plitzi-el="sidebar"]' });
    expect(handles.layouts['main-layout'].elements).toHaveProperty('sidebar');
    expect(handles.pages.home.elements).not.toHaveProperty('sidebar');
  });

  it('names the shell and its slot on the page, the pair the page reads', () => {
    const { schema } = authorSpace(withLayouts());

    expect(schema.flat.home.attributes).toMatchObject({ layout: 'main-layout', layoutContainer: 'main-slot' });
  });

  it('nests a layout inside another one', () => {
    const { schema } = authorSpace(
      withLayouts({
        pageFolders: [{ id: 'analytics' }],
        layouts: [
          shell,
          {
            id: 'an-layout',
            folder: 'analytics',
            layout: { id: 'main-layout', slot: 'main-slot' },
            body: [{ type: 'container', id: 'an-body' }]
          }
        ],
        pages: [{ name: 'Overview', slug: '', layout: { id: 'an-layout', slot: 'an-body' }, body: [text('x')] }]
      })
    );

    expect(schema.flat['an-layout'].attributes).toMatchObject({
      folder: 'analytics',
      layout: 'main-layout',
      layoutContainer: 'main-slot'
    });
  });

  it('refuses a layout nothing declares, and a slot that is not inside the layout', () => {
    expect(() =>
      authorSpace(
        withLayouts({ pages: [{ name: 'Home', slug: '', layout: { id: 'mian-layout', slot: 'main-slot' }, body: [] }] })
      )
    ).toThrow(/does not declare.*did you mean "main-layout"/is);

    expect(() =>
      authorSpace(
        withLayouts({
          pages: [
            { name: 'Home', slug: '', layout: { id: 'main-layout', slot: 'inner' }, body: [text('x', { id: 'inner' })] }
          ]
        })
      )
    ).toThrow(/not an element inside the layout "main-layout"/);
  });

  it('refuses a layout filed in a folder nothing declares', () => {
    expect(() => authorSpace(withLayouts({ layouts: [{ ...shell, folder: 'nowhere' }] }))).toThrow(/does not declare/);
  });

  it('produces a pair the validator accepts', () => {
    expect(authorSpace(withLayouts()).warnings).toEqual([]);
  });
});

describe('authorSpace / kept state', () => {
  const space = (settings: SpaceSpec['settings'], page: Record<string, unknown> = {}): SpaceSpec => ({
    name: 'Stateful',
    permanentUrl: 'stateful',
    settings: { ...IDENTITY, ...settings },
    pages: [{ id: 'home', name: 'Home', slug: '', body: [], ...page }]
  });

  // A page never kept anything: the runtime reads `keepState` from the space's settings and nowhere else, so a page
  // that said it did was a promise nothing kept.
  it('refuses keepState on a page, and says where it goes', () => {
    expect(() => authorSpace(space({}, { keepState: true }))).toThrow(/settings: \{ keepState: true \}/u);
  });

  // The hint is for the field written: a page's search fields are named for what they are, and nothing else is told
  // about keeping state.
  it('says where a page field nobody takes goes, and only that', () => {
    expect(() => authorSpace(space({}, { seo: { title: 'Kinetic' } }))).toThrow(/`seoTitle` and `seoDescription`\.$/u);
    expect(() => authorSpace(space({}, { seo: { title: 'Kinetic' } }))).not.toThrow(/keepState/u);
  });

  it('writes the keys never to keep into the settings', () => {
    const { schema, warnings } = authorSpace(space({ keepState: true, transientState: ['tourStep'] }));

    expect(schema.settings.transientState).toEqual(['tourStep']);
    expect(warnings).toEqual([]);
  });

  it('refuses a dotted key, naming the top-level one', () => {
    expect(() => authorSpace(space({ keepState: true, transientState: ['tour.step'] }))).toThrow(/write "tour"/u);
  });

  it('refuses a transientState that is not a list of names', () => {
    const notAList = { keepState: true, transientState: 'tourStep' } as unknown as SpaceSpec['settings'];

    expect(() => authorSpace(space(notAList))).toThrow(/as a list/u);
    expect(() => authorSpace(space({ keepState: true, transientState: [''] }))).toThrow(/not a state key/u);
  });

  it('warns when nothing is kept in the first place', () => {
    const { warnings } = authorSpace(space({ transientState: ['tourStep'] }));

    expect(warnings.map(warning => warning.code)).toEqual(['transient-state-without-keep-state']);
  });

  // The kept keys the first paint shows, which the server renders with from a cookie.
  it('writes the painted keys into the settings', () => {
    const { schema, warnings } = authorSpace(space({ keepState: true, paintedState: ['toolPick', 'name'] }));

    expect(schema.settings.paintedState).toEqual(['toolPick', 'name']);
    expect(warnings).toEqual([]);
  });

  it('refuses a painted key that is not a top-level state key', () => {
    expect(() => authorSpace(space({ keepState: true, paintedState: ['tool.pick'] }))).toThrow(/write "tool"/u);
    expect(() => authorSpace(space({ keepState: true, paintedState: [''] }))).toThrow(/not a state key/u);
  });

  it('refuses a key that is both painted and transient', () => {
    expect(() =>
      authorSpace(space({ keepState: true, paintedState: ['toolPick'], transientState: ['toolPick', 'demo'] }))
    ).toThrow(/both name "toolPick"/u);
  });

  it('warns when nothing is kept to paint with', () => {
    const { warnings } = authorSpace(space({ paintedState: ['toolPick'] }));

    expect(warnings.map(warning => warning.code)).toEqual(['painted-state-without-keep-state']);
  });

  // The cookie consent was asked again whenever somebody else signed in on the browser.
  it('writes the browser’s keys, and refuses one the space does not keep', () => {
    const { schema, warnings } = authorSpace(space({ keepState: true, browserState: ['consent'] }));
    expect(schema.settings.browserState).toEqual(['consent']);
    expect(warnings).toEqual([]);

    expect(() =>
      authorSpace(space({ keepState: true, browserState: ['consent'], transientState: ['consent'] }))
    ).toThrow(/names "consent", which the space does not keep/u);
    expect(() => authorSpace(space({ keepState: true, browserState: ['consent'], keptState: ['dismissed'] }))).toThrow(
      /names "consent", which the space does not keep/u
    );
    expect(() => authorSpace(space({ keepState: true, browserState: ['cookie.consent'] }))).toThrow(/write "cookie"/u);
    expect(authorSpace(space({ browserState: ['consent'] })).warnings.map(warning => warning.code)).toEqual([
      'browser-state-without-keep-state'
    ]);
  });

  // Keeping one key — a dismissed notice — meant listing every other key the space writes as transient.
  it('writes the only keys kept, and refuses them beside transient keys or a painted key they do not keep', () => {
    const { schema, warnings } = authorSpace(space({ keepState: true, keptState: ['dismissed'] }));
    expect(schema.settings.keptState).toEqual(['dismissed']);
    expect(warnings).toEqual([]);

    expect(() => authorSpace(space({ keepState: true, keptState: ['dismissed'], transientState: ['demo'] }))).toThrow(
      /say one of the two/u
    );
    expect(() => authorSpace(space({ keepState: true, keptState: ['dismissed'], paintedState: ['toolPick'] }))).toThrow(
      /names "toolPick", which `settings.keptState` does not keep/u
    );
    expect(authorSpace(space({ keptState: ['dismissed'] })).warnings.map(warning => warning.code)).toEqual([
      'kept-state-without-keep-state'
    ]);
  });
});

describe('authorSpace / states, variants and element defaults', () => {
  const spaceWith = (body: ElementSpec[], extra: Partial<SpaceSpec> = {}): SpaceSpec => ({
    name: 'Stated',
    settings: IDENTITY,
    permanentUrl: 'stated',
    pages: [{ name: 'Home', slug: '', body }],
    ...extra
  });

  it('writes a class hover and its variants into the one selector and its cache', () => {
    const card = styles('card', {
      css: { color: 'black' },
      states: { hover: { color: 'blue' } },
      variants: { active: { 'font-weight': '700' } }
    });
    const { style } = authorSpace(spaceWith([{ type: 'container', class: card }]));

    expect(style.platform.desktop.card.attributes.base).toEqual({
      default: { color: 'black' },
      states: { hover: { color: 'blue' } },
      variants: { active: { default: { 'font-weight': '700' } } }
    });
    expect(style.platform.desktop.card.cache).toBe(
      '.card{color:black;&:hover{color:blue;}&[data-variant="active"],&.card--active{font-weight:700;}}'
    );
  });

  it('writes the states of an element own rules beside them', () => {
    const { schema, style } = authorSpace(
      spaceWith([{ type: 'container', id: 'box', css: { color: 'black' }, states: { hover: { color: 'red' } } }])
    );
    const selector = schema.flat.box.definition.styleSelectors.base;

    expect(style.platform.desktop[selector].attributes.base.states).toEqual({ hover: { color: 'red' } });
  });

  it('refuses states of its own on an element that names a shared class', () => {
    expect(() =>
      authorSpace(
        spaceWith([{ type: 'container', class: 'card', states: { hover: { color: 'red' } } }], {
          classes: { card: { color: 'black' } }
        })
      )
    ).toThrow(/declares both a shared class \("card"\) and states/);
  });

  it('dresses the other selectors of an element type, with its base states', () => {
    const { style } = authorSpace(
      spaceWith([], {
        elements: {
          modalContainer: { slots: { rootContainer: { 'background-color': 'var(--card)' } } },
          button: { base: { display: 'flex' }, states: { hover: { opacity: '0.9' } } }
        }
      })
    );

    expect(style.platform.desktop.modalContainer.attributes).toEqual({
      base: { default: {} },
      rootContainer: { default: { 'background-color': 'var(--card)' } }
    });
    expect(style.platform.desktop.button.attributes.base.states).toEqual({ hover: { opacity: '0.9' } });
  });

  it('starts an element hidden with visible: false, binding nothing', () => {
    const { schema } = authorSpace(spaceWith([text('panel', { id: 'panel', visible: false })]));

    expect(schema.flat.panel.definition.initialState?.visibility).toBe(false);
    expect(schema.flat.panel.definition.bindings).toBeUndefined();
  });

  it('carries an element load strategy', () => {
    const { schema } = authorSpace(spaceWith([{ type: 'container', id: 'lazy-box', loadStrategy: 'lazy' }]));

    expect(schema.flat['lazy-box'].definition.loadStrategy).toBe('lazy');
  });
});
