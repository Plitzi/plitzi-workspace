import { describe, expect, it } from 'vitest';

import * as authoring from './index';
import { IDENTITY } from './schema/tests/space';

import type { ElementSpec, SpaceSpec } from './index';

/**
 * Declarations that used to author without a word and then render wrong.
 *
 * Each one was found building a real space: the document validated, the page rendered, and what was on screen was not
 * what was written — a card linking to its own template text, a heading that said "Heading", a list fed a string. An
 * agent reads a silent failure as a platform limitation and works around it, so every case here is refused or warned
 * about, with the fix in the message.
 */

const space = (body: ElementSpec[], extra: Partial<SpaceSpec> = {}): SpaceSpec => ({
  name: 'Silent',
  settings: IDENTITY,
  permanentUrl: 'silent',
  ...extra,
  pages: [
    { id: 'home', name: 'Home', slug: '', isDefault: true, body },
    { id: 'game', name: 'Game', slug: 'games/{{slug}}', body: [authoring.text('', { id: 'game-slug' })] }
  ]
});

const author = (body: ElementSpec[], extra?: Partial<SpaceSpec>) => authoring.authorSpace(space(body, extra));

const rows = (children: ElementSpec[]): ElementSpec =>
  authoring.list({ id: 'rows', source: 'controlled', items: [{ slug: 'alpha' }], children });

describe('children on a type that holds none', () => {
  it('refuses them, and points a heading made of parts at a container with its tag', () => {
    expect(() =>
      author([authoring.heading({ id: 'title', subType: 'h2', children: [authoring.text('Space')] })])
    ).toThrow(/holds none.*container\(\{ subType: 'h2'/);
    expect(() => author([authoring.text('x', { id: 'tx', children: [authoring.text('y')] })])).toThrow(/holds none/);
  });

  it('accepts the heading built as a container', () => {
    expect(() =>
      author([authoring.container({ id: 'title', subType: 'h1', children: [authoring.text('Space')] })])
    ).not.toThrow();
  });
});

describe('a default content rendered beside children', () => {
  // The builder places a button with its placeholder word; code writes none, so only a word kept beside
  // children is warned.
  it('warns when the placeholder word would print next to them', () => {
    const { warnings } = author([
      authoring.button({ id: 'go', content: 'Button', children: [authoring.text('Launch')] })
    ]);

    expect(warnings.map(warning => warning.code)).toContain('default-content-beside-children');
  });

  it('writes no placeholder word for an element written with no words', () => {
    const { schema, warnings } = author([
      authoring.button({ id: 'go', children: [authoring.text('Launch')] }),
      authoring.text({ id: 'bound', bind: [authoring.bindTemplate('content', 'state.now', '{{ source }}')] })
    ]);

    expect(warnings.map(warning => warning.code)).not.toContain('default-content-beside-children');
    expect(schema.flat.go.attributes.content).toBeUndefined();
    expect(schema.flat.bound.attributes.content).toBeUndefined();
  });

  it('says nothing once the content is the author’s', () => {
    const { warnings } = author([authoring.button({ id: 'go', content: '', children: [authoring.text('Launch')] })]);

    expect(warnings.map(warning => warning.code)).not.toContain('default-content-beside-children');
  });
});

describe('templates the interpreter cannot read', () => {
  const computed = (template: string) =>
    author([authoring.text('', { id: 't', bind: [authoring.bindTemplate('content', 'state.q', template)] })]);

  it.each([
    ["{{ source matches '/^a/' ? 'y' : 'n' }}", /`matches` is not supported/],
    ['{{ source|defualt }}', /Unknown filter "defualt"/],
    ['{{ source @ 2 }}', /Unexpected "@ 2"/],
    ['{{ now() }}', /Unknown function/]
  ])('refuses %s', (template, reason) => {
    expect(() => computed(template)).toThrow(reason);
  });

  it('accepts the operators Twig has', () => {
    expect(() => computed("{{ source starts with 'a' ? '%02d'|format(2 ** 3 // 2) : source ?: '—' }}")).not.toThrow();
  });
});

describe('names a template reads', () => {
  it('accepts a list row read from inside the row, as an attribute token', () => {
    expect(() =>
      author([rows([authoring.link({ id: 'go', mode: 'internal', href: '/games/{{ list_rows.item.slug }}' })])])
    ).not.toThrow();
  });

  it('refuses a list row read from outside the list', () => {
    expect(() =>
      author([rows([authoring.text('row')]), authoring.text('{{ list_rows.item.slug }}', { id: 'outside' })])
    ).toThrow(/"rows" is not around it/);
  });

  it('refuses a name nothing answers to, and says how a query parameter is spelled', () => {
    expect(() => author([authoring.link({ id: 'back', mode: 'internal', href: '/?r={{ redirect }}' })])).toThrow(
      /nothing here answers to.*navigation\.queryParams\.redirect/
    );
  });

  it('accepts a route param on the page that declares it, and a variable of the space', () => {
    expect(() =>
      authoring.authorSpace({
        name: 'Params',
        settings: IDENTITY,
        permanentUrl: 'params',
        schemaVariables: [{ name: 'apiUrl', category: 'api', type: 'text', value: 'https://x', subValues: [] }],
        pages: [
          {
            id: 'game',
            name: 'Game',
            slug: 'games/{{slug}}',
            isDefault: true,
            body: [authoring.link({ id: 'api', mode: 'external', href: '{{ apiUrl }}/games/{{ slug }}' })]
          }
        ]
      })
    ).not.toThrow();
  });

  it('reads an id with a hyphen inside a template as the name it is', () => {
    expect(() =>
      author([
        authoring.apiContainer({
          id: 'tn-data',
          query: '/x.json',
          children: [
            authoring.text('', {
              id: 'total',
              bind: [authoring.bindTemplate('content', 'tn-data.data', '{{ apiContainer_tn-data.data|length }}')]
            })
          ]
        })
      ])
    ).not.toThrow();
  });
});

describe('a template feeding a list', () => {
  const feeding = (returns?: 'value') =>
    author([
      authoring.list({
        id: 'filtered',
        source: 'controlled',
        bind: [
          authoring.bindTemplate('items', 'state.games', '{{ source|filter(g => g.new) }}', returns ? { returns } : {})
        ],
        children: [authoring.text('row')]
      })
    ]);

  it('refuses the text a template renders by default', () => {
    expect(() => feeding()).toThrow(/renders text — and "items" holds a list.*returnMode: 'value'/);
  });

  it('accepts the template handing over its value', () => {
    const { schema } = feeding('value');
    const [binding] = schema.flat.filtered.definition.bindings?.attributes ?? [];

    expect(binding.transformers?.[0].params).toEqual({
      template: '{{ source|filter(g => g.new) }}',
      returnMode: 'value'
    });
  });
});

describe('visible, computed by a template', () => {
  it('binds the template and starts the element hidden', () => {
    const { schema } = author([
      authoring.text('Nothing matches', {
        id: 'empty',
        visible: { source: 'state.query', template: "{{ source != '' ? 'true' : 'false' }}" }
      })
    ]);
    const element = schema.flat.empty;

    expect(element.definition.initialState?.visibility).toBe(false);
    expect(element.definition.bindings?.initialState?.[0]).toMatchObject({
      to: 'visibility',
      source: 'state.query',
      transformers: [{ action: 'twigTemplate', params: { template: "{{ source != '' ? 'true' : 'false' }}" } }]
    });
  });
});

describe('compact: tablet and phone at once', () => {
  it('writes the rules to both, under what either says for itself', () => {
    const { style } = author([
      authoring.container({
        id: 'grid',
        selector: 'grid',
        css: {
          desktop: { display: 'grid', 'grid-template-columns': 'repeat(3, 1fr)' },
          compact: { 'grid-template-columns': '1fr', gap: '12px' },
          mobile: { gap: '8px' }
        }
      })
    ]);

    expect(style.platform.tablet.grid.attributes.base.default).toMatchObject({
      'grid-template-columns': '1fr',
      'row-gap': '12px'
    });
    expect(style.platform.mobile.grid.attributes.base.default).toMatchObject({
      'grid-template-columns': '1fr',
      'row-gap': '8px'
    });
  });
});

describe('handles a generic visual test can trust', () => {
  it('marks what renders once per row and what renders no element of its own', () => {
    const { handles } = author([
      authoring.apiContainer({
        id: 'feed',
        query: '/feed.json',
        children: [rows([authoring.text('x', { id: 'cell' })])]
      })
    ]);

    expect(handles.element('feed').boxless).toBe(true);
    expect(handles.element('cell').repeated).toBe(true);
    expect(handles.element('rows').repeated).toBeUndefined();
  });

  it('takes an element whose every child is conditional — a list of flyouts at rest — as conditional too', () => {
    const { handles } = author([
      authoring.container({
        id: 'nav-shell',
        children: [
          authoring.list({
            id: 'nav-flyouts',
            items: [{ key: 'products' }, { key: 'solutions' }],
            css: { display: 'contents' },
            row: () => authoring.container({ visible: 'state.menu', children: [authoring.text('Menu')] })
          })
        ]
      }),
      authoring.container({
        id: 'mixed',
        children: [authoring.text('Always'), authoring.text('Sometimes', { visible: 'state.open' })]
      })
    ]);

    expect(handles.element('nav-flyouts').conditional).toBe(true);
    // A wrapper of nothing but that is the same.
    expect(handles.element('nav-shell').conditional).toBe(true);
    // One child that always shows is enough to be owed.
    expect(handles.element('mixed').conditional).toBeUndefined();
  });

  it('finds a component’s instance by its own name, which its root carries — it has no node of its own', () => {
    const { handles } = authoring.authorSpace(
      space([authoring.component('card', { id: 'first' })], {
        components: [{ id: 'card', root: authoring.container({ id: 'card-root', children: [authoring.text('Hi')] }) }]
      })
    );

    expect(handles.element('first').selector).toBe('[data-plitzi-instance="first"]');
  });

  it('marks a plugin that declares it draws nothing, hosted by `custom` or by its own type, and no other', () => {
    const ticker = { type: 'ticker', drawsNothing: true, content: { attributes: { interval: 5000 } } };
    const badge = { type: 'badge', content: { attributes: { tone: 'info' } } };
    const { handles } = authoring.authorSpace(
      space([
        authoring.custom({ id: 'autoplay', renderType: 'ticker', interval: 3000 }),
        authoring.custom({ id: 'tag', renderType: 'badge', tone: 'info' })
      ]),
      { plugins: [ticker, badge] }
    );

    expect(handles.element('autoplay').boxless).toBe(true);
    expect(handles.element('tag').boxless).toBeUndefined();
  });
});

describe('a form control on its own', () => {
  it('is a supported shape: a search box that filters a screen needs no form', () => {
    expect(() =>
      author([authoring.formControl({ id: 'q', name: 'q', label: 'Search', required: false })])
    ).not.toThrow();
  });
});

describe('computed values', () => {
  const computedSpace = (computed: Record<string, string>, body: ElementSpec[] = []) => author(body, { computed });

  it('writes them to the settings and lets any template read them', () => {
    const { schema } = computedSpace(
      { xp: '{{ (state.favourites|length) * 10 }}', level: '{{ computed.xp // 100 + 1 }}' },
      [
        authoring.text('', {
          id: 'lvl',
          bind: [authoring.bindTemplate('content', 'computed.level', 'Level {{ source }}')]
        })
      ]
    );

    expect(schema.settings.computed).toEqual({
      xp: '{{ (state.favourites|length) * 10 }}',
      level: '{{ computed.xp // 100 + 1 }}'
    });
  });

  it('refuses a value read before it is computed, and one nothing computes', () => {
    expect(() => computedSpace({ level: '{{ computed.xp // 100 }}', xp: '{{ state.runs }}' })).toThrow(
      /declared after it.*move "xp" above/
    );
    expect(() =>
      computedSpace({ xp: '{{ state.runs }}' }, [authoring.text('{{ computed.px }}', { id: 'typo' })])
    ).toThrow(/does not compute — did you mean "xp"/);
  });

  it('refuses an element source, a name that is not one, and a value that is not a template', () => {
    expect(() => computedSpace({ first: '{{ list_rows.item }}' })).toThrow(/reads only the globals/);
    expect(() => computedSpace({ 'total-xp': '{{ state.runs }}' })).toThrow(/"total_xp"/);
    expect(() => computedSpace({ xp: '10' })).toThrow(/is a template/);
  });
});

describe('notifications', () => {
  it('writes their colours as the toast container’s variables', () => {
    const { schema } = author([], { notifications: { background: 'var(--card)', success: 'var(--accent)' } });

    expect(schema.settings.customCss).toContain('--toastify-color-light: var(--card);');
    expect(schema.settings.customCss).toContain('--toastify-color-success: var(--accent);');
  });

  it('refuses an unknown field and a value that would break out of its declaration', () => {
    expect(() => author([], { notifications: { error: 'red' } as never })).toThrow(/has no "error"/);
    expect(() => author([], { notifications: { text: 'red; } body { display: none' } })).toThrow(/not one CSS value/);
  });
});

describe('what an element is written with that reaches nothing', () => {
  it('says so of a variant nothing declares — and, once, of a plugin attribute named as the element’s own', () => {
    const wave = { type: 'gradientWave', content: { attributes: { variant: 'wave', speed: 1 } } };
    const { warnings } = authoring.authorSpace(
      space([
        authoring.custom({ id: 'hero-wave', renderType: 'gradientWave', variant: 'mesh' }),
        authoring.custom({ id: 'footer-wave', renderType: 'gradientWave' })
      ]),
      { plugins: [wave] }
    );

    expect(warnings.map(({ code, elementId }) => ({ code, elementId }))).toEqual([
      { code: 'plugin-attribute-reserved', elementId: 'hero-wave' },
      { code: 'unknown-variant', elementId: 'hero-wave' }
    ]);
    expect(warnings[1].message).toContain('the plugin’s own `variant`');
    expect(warnings[0].message).toContain('`variant` → `kind`');
  });

  // A run's border light lost its only placement to another task, and author, lint, doctor and every check said nothing.
  it('suggests a plugin no page places, and none once it is placed', () => {
    const light = { type: 'vzBorderLight', content: { attributes: { tone: 'blue' } } };
    const orbit = { type: 'vzOrbit', content: { attributes: {} } };
    const { suggestions } = authoring.authorSpace(
      space([authoring.custom({ id: 'home-orbit', renderType: 'vzOrbit' })]),
      { plugins: [light, orbit] }
    );

    expect(suggestions.filter(each => each.code === 'unused-plugin').map(each => each.subjects)).toEqual([
      ['vzBorderLight']
    ]);
  });

  // A run's counter declared `from`, and was told to rename `variant` → `kind`.
  it('names the rename of each reserved attribute the plugin declares', () => {
    const counter = { type: 'vzCounter', content: { attributes: { from: 0, to: 100 } } };
    const { warnings } = authoring.authorSpace(space([authoring.custom({ id: 'stat', renderType: 'vzCounter' })]), {
      plugins: [counter]
    });

    expect(warnings[0]?.message).toContain('`from` → `start`');
    expect(warnings[0]?.message).not.toContain('`variant` → `kind`');
  });

  it('says so of a list row that is not an `<li>` — the list with items is a `<ul>` — and not of one that is', () => {
    const { warnings } = author([
      authoring.list({
        id: 'faq',
        items: [{ q: 'Why?' }],
        children: [authoring.container({ id: 'faq-row', children: [authoring.text('x')] })]
      }),
      authoring.list({
        id: 'links',
        items: [{ q: 'Why?' }],
        children: [authoring.link({ id: 'link-row', href: '/about', content: 'About' })]
      }),
      authoring.list({
        id: 'items',
        items: [{ q: 'Why?' }],
        children: [authoring.container({ id: 'item-row', subType: 'li', children: [authoring.text('y')] })]
      }),
      authoring.list({
        id: 'entries',
        items: [{ q: 'Why?' }],
        children: [authoring.listItem({ id: 'entry-row', children: [authoring.text('z')] })]
      })
    ]);
    const notItems = warnings.filter(warning => warning.code === 'list-row-not-li');

    expect(notItems.map(warning => warning.elementId)).toEqual(['faq-row', 'link-row']);
    expect(notItems[0]?.message).toContain("container({ subType: 'li' })");
    expect(notItems[1]?.message).toContain('Wrap it');
  });

  it('takes a component placed as a row by its root: an `<li>` root is an item, a plain one is not', () => {
    const { warnings } = author(
      [
        authoring.list({ id: 'lines', items: [{ n: 1 }], children: [authoring.component('line', { id: 'line-row' })] }),
        authoring.list({ id: 'cards', items: [{ n: 1 }], children: [authoring.component('card', { id: 'card-row' })] })
      ],
      {
        components: [
          {
            id: 'line',
            root: authoring.container({ id: 'line-root', subType: 'li', children: [authoring.text('x')] })
          },
          { id: 'card', root: authoring.container({ id: 'card-root', children: [authoring.text('y')] }) }
        ]
      }
    );
    const notItems = warnings.filter(warning => warning.code === 'list-row-not-li');

    expect(notItems.map(warning => warning.elementId)).toEqual(['card-row']);
    expect(notItems[0]?.message).toContain('Make the root of component "card"');
  });

  /** A `custom` with no declaration still says why `variant` never reaches its component. */
  it('tells a custom element’s author that `variant` is its style variant, not a prop', () => {
    const { warnings } = author([authoring.custom({ id: 'stat', renderType: 'statCard', variant: 'big' })]);

    expect(warnings.find(warning => warning.code === 'unknown-variant')?.message).toContain(
      'never a prop of the component it hosts'
    );
  });

  it('is quiet about a variant a class of the element declares', () => {
    const pill = authoring.styles('pill', { css: { padding: '4px' }, variants: { active: { color: 'red' } } });
    const { warnings } = author([authoring.text('On', { id: 'on', class: pill, variant: 'active' })]);

    expect(warnings.map(warning => warning.code)).not.toContain('unknown-variant');
  });

  // Motion-bump's variant is `hit`, and its `activeWhen` — which sets `active` — never worked, said nowhere.
  it('says a binding that sets a variant its class does not declare, naming the ones it does', () => {
    const bump = authoring.styles('bump', { css: { padding: '4px' }, variants: { hit: { scale: '1.1' } } });
    const { warnings } = author([
      authoring.text('Hit', { id: 'hit', class: bump, bind: [authoring.activeWhen(bump, '{{ state.hits > 0 }}')] }),
      authoring.text('Ok', {
        id: 'ok',
        class: bump,
        bind: [authoring.activeWhen(bump, '{{ state.hits > 0 }}', { variant: 'hit' })]
      })
    ]);
    const said = warnings.filter(warning => warning.code === 'unknown-variant');

    expect(said.map(warning => warning.elementId)).toEqual(['hit']);
    expect(said[0]?.message).toContain('its variants: hit');
  });
});

describe('an element’s motion', () => {
  it('is written into its definition, and comes back the same from the documents', () => {
    const motion = { enter: 'fade-up', on: 'view', delay: 120 } as const;
    const spec = space([authoring.container({ id: 'hero', motion, children: [authoring.text('Hi')] })]);
    const { schema, style } = authoring.authorSpace(spec);

    expect(schema.flat.hero.definition.motion).toEqual(motion);
    const { spec: again } = authoring.specFromSpace({ schema, style });
    expect(authoring.compareSpaces({ schema, style }, authoring.authorSpace(again))).toEqual([]);
  });

  it('is refused when the page cannot play it, or has nothing to move', () => {
    expect(() =>
      author([
        authoring.container({ id: 'hero', motion: { enter: 'bounce' } as never, children: [authoring.text('x')] })
      ])
    ).toThrow(/motion-invalid[\s\S]*motion\.enter is one of fade, fade-up/);
    expect(() =>
      author([authoring.apiContainer({ id: 'feed', query: '/feed.json', motion: { enter: 'fade' }, children: [] })])
    ).toThrow(/motion-no-tag/);
  });
});
