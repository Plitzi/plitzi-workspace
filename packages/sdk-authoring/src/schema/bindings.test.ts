import { describe, expect, it } from 'vitest';

import { processTwig } from '@plitzi/sdk-shared/helpers/twigWrapper';

import {
  activeOn,
  activeWhen,
  authorSpace,
  GLOBAL_SOURCES,
  resolveSource,
  variantFrom,
  visibleIf,
  withVisibility
} from './index';
import { apiContainer, list, scope, text } from '../elements';
import { styles } from '../style';

import type { SourceIndex } from './index';

const index: SourceIndex = new Map([
  ['posts', 'apiContainer'],
  // A form publishes under `apiContainer`, not under `form`. That is the whole reason this resolution exists.
  ['signup', 'apiContainer'],
  ['postList', 'list']
]);

const resolve = (source: string): string => resolveSource(source, index, 'Element "text"');

describe('resolveSource', () => {
  it('fills in the prefix the element publishes under', () => {
    expect(resolve('posts.title')).toBe('apiContainer_posts.title');
    expect(resolve('postList.item.name')).toBe('list_postList.item.name');
  });

  it('fills it in for an element whose source name is not its own type', () => {
    expect(resolve('signup.values')).toBe('apiContainer_signup.values');
  });

  it('resolves a bare element name with no field', () => {
    expect(resolve('posts')).toBe('apiContainer_posts');
  });

  it('leaves the globals as they are', () => {
    for (const global of GLOBAL_SOURCES) {
      expect(resolve(`${global}.something`)).toBe(`${global}.something`);
    }
  });

  it('leaves a source already written in full alone', () => {
    expect(resolve('apiContainer_posts.title')).toBe('apiContainer_posts.title');
  });

  /**
   * The trap this closes. `form_signup` names an element that exists, spelled the way its own type reads, and
   * resolves to nothing — a form registers as `apiContainer_signup`. Before the catalog reached here it was
   * accepted, and the element bound to it simply rendered its placeholder forever.
   */
  it('refuses a prefix that is not what the element publishes', () => {
    expect(() => resolve('form_signup.values')).toThrow(/publishes its source as "apiContainer_signup"/);
  });

  it('refuses a name nothing answers to, and suggests the one meant', () => {
    expect(() => resolve('psots.title')).toThrow(/nothing in this space answers to "psots".*did you mean "posts"/);
    expect(() => resolve('apiContainer_psots.title')).toThrow(/no element answers to the name "psots"/);
  });
});

describe('withVisibility', () => {
  it('appends the condition after the bindings the element declared', () => {
    const bindings = withVisibility({ bind: { href: 'posts.url' }, visible: 'posts.hasPosts' });

    expect(bindings).toEqual([
      { to: 'href', source: 'posts.url' },
      { to: 'visibility', source: 'posts.hasPosts', category: 'initialState' }
    ]);
  });

  /**
   * One field with a `!` rather than a `visible`/`hidden` pair: `hidden` is a real HTML attribute (an element may carry
   * it), and in this surface the attribute keeps a name it shares with anything else. A type test fails the build
   * if an authoring field ever collides with one — which is how this design was settled.
   */
  it('reads a leading ! as the inverse', () => {
    expect(withVisibility({ visible: '!posts.hasPosts' })).toEqual([
      {
        to: 'visibility',
        source: 'posts.hasPosts',
        category: 'initialState',
        transformers: [{ action: 'not', params: {} }]
      }
    ]);
  });

  it('leaves an element with no condition exactly as it was', () => {
    expect(withVisibility({ bind: { href: 'posts.url' } })).toEqual([{ to: 'href', source: 'posts.url' }]);
    expect(withVisibility({})).toBeUndefined();
  });

  // A run's toggle was written `visible: "state.billing == 'yearly'"`: authored with no warning, and never shown.
  it('refuses an expression read as a source, with the template that holds it', () => {
    expect(() => withVisibility({ visible: "state.billing == 'yearly'" })).toThrow(
      `visible: { source: 'state.billing', template: "{{ state.billing == 'yearly' }}" }`
    );
    expect(() => withVisibility({ visible: 'a && !b' })).toThrow('is an expression');
    // A path of names, an element's id with hyphens, a list's index: sources.
    expect(withVisibility({ visible: 'home-feed.data.items[0]' })).toHaveLength(1);
    expect(withVisibility({ visible: '!list_posts.item.draft' })).toHaveLength(1);
  });
});

describe('an element whose visibility is a condition', () => {
  /**
   * The failure this pins: a binding on a source that resolves to nothing writes nothing, and an absent
   * `visibility` is read as VISIBLE. So a panel bound to a selection nobody has made was authored on screen with
   * its placeholder text in it, and only disappeared once something happened.
   */
  it('is authored hidden, and left visible when it has no condition', () => {
    const { schema } = authorSpace({
      name: 'Conditional',
      permanentUrl: 'conditional',
      pages: [
        {
          name: 'Home',
          slug: '',
          body: [
            { type: 'text', id: 'always' },
            { type: 'text', id: 'waiting', visible: 'state.selected.id' }
          ]
        }
      ]
    });

    const visibilityOf = (id: string) => schema.flat[id].definition.initialState?.visibility;

    expect(visibilityOf('always')).toBe(true);
    expect(visibilityOf('waiting')).toBe(false);
  });
});

describe('variantFrom', () => {
  const pill = styles('statusPill', { css: { padding: '2px 8px' }, variants: { done: { color: 'green' } } });

  // The key names the CLASS. Keyed by the element type it would select the type's own variants and match nothing.
  it('keys the variant by the class the element wears, not by its type', () => {
    expect(variantFrom(pill, 'rows.item.status')).toEqual({
      to: 'styleVariant',
      source: 'rows.item.status',
      category: 'initialState',
      transformers: [{ action: 'styleVariant', params: { key: 'statusPill.base', variant: '', append: 'true' } }]
    });
  });

  it('takes a class by name, and another selector of the element', () => {
    expect(variantFrom('fieldInput', 'form.state', { slot: 'input' }).transformers).toEqual([
      { action: 'styleVariant', params: { key: 'fieldInput.input', variant: '', append: 'true' } }
    ]);
  });

  // Data that does not already speak in variant names: a run's status, or a control that lights up for its own value.
  it('turns the value into a variant through a template first', () => {
    expect(variantFrom(pill, 'state.scene', { template: '{{ source == "code" ? "on" : "" }}' }).transformers).toEqual([
      { action: 'twigTemplate', params: { template: '{{ source == "code" ? "on" : "" }}' } },
      { action: 'styleVariant', params: { key: 'statusPill.base', variant: '', append: 'true' } }
    ]);
  });

  it('survives authoring as an initial-state binding of the element', () => {
    const space = authorSpace({
      name: 'Variants',
      permanentUrl: 'variants',
      pages: [
        {
          name: 'Home',
          slug: '',
          body: [
            apiContainer({
              id: 'jobs',
              children: [
                list({
                  id: 'rows',
                  source: 'controlled',
                  bind: { items: 'jobs.data.jobs' },
                  children: [text({ class: pill, bind: [variantFrom(pill, 'rows.item.status')] })]
                })
              ]
            })
          ]
        }
      ]
    });
    const pillElement = Object.values(space.schema.flat).find(element => element.definition.type === 'text');

    expect(pillElement?.definition.bindings?.initialState).toEqual([
      {
        id: 'initialState-1',
        source: 'rows.item.status',
        to: 'styleVariant',
        transformers: [{ action: 'styleVariant', params: { key: 'statusPill.base', variant: '', append: 'true' } }]
      }
    ]);
  });
});

describe('activeOn', () => {
  const navLink = styles('navLink', { css: { color: 'gray' }, variants: { active: { color: 'black' } } });

  const variantOn = (binding: ReturnType<typeof activeOn>, page: string): unknown =>
    processTwig(String(binding.transformers?.[0].params.template), { source: page });

  // The page being shown is the source, so one binding serves every entry of a menu kept in a layout.
  it('reads the page being shown', () => {
    expect(activeOn(navLink, 'docs-data')).toMatchObject({
      to: 'styleVariant',
      source: 'navigation.currentPageId',
      category: 'initialState'
    });
  });

  it('wears the variant on its pages and `idle` everywhere else', () => {
    const binding = activeOn(navLink, ['spaces', 'space-record']);

    expect(variantOn(binding, 'space-record')).toBe('active');
    expect(variantOn(binding, 'spaces')).toBe('active');
    expect(variantOn(binding, 'analytics')).toBe('idle');
  });

  it('takes another variant name, and a slot', () => {
    const binding = activeOn(navLink, 'docs-data', { variant: 'current', slot: 'label' });

    expect(variantOn(binding, 'docs-data')).toBe('current');
    expect(binding.transformers?.[1].params.key).toBe('navLink.label');
  });
});

describe('activeWhen', () => {
  const dot = styles('dot', { css: { opacity: '0.4' }, variants: { active: { opacity: '1' } } });

  it('wears the variant while the condition holds, through the source it reads', () => {
    expect(activeWhen(dot, '{{ list_dots.index == state.slide }}')).toEqual(
      variantFrom(dot, 'state', { template: "{{ (list_dots.index == state.slide) ? 'active' : 'idle' }}" })
    );
    expect(activeWhen(dot, 'list_dots.index == 0').source).toBe('dots');
    // Inside a component, what its instance hands in: read as variantFrom(dot, 'props', …) would be.
    expect(activeWhen(dot, '{{ props.featured }}').source).toBe('props');
    // A row by the name `r.item` gives it, completed when the space is written: refused as reading nothing once.
    expect(activeWhen(dot, '{{ plans.item.featured }}').source).toBe('plans');
    expect(activeWhen(dot, 'ent-plans.index == 0').source).toBe('ent-plans');
  });

  it('is refused a condition that reads nothing', () => {
    expect(() => activeWhen(dot, '1 == 1')).toThrow(/\[active-when-constant\]/);
  });

  // Two on one class: the second answered `idle` whenever its own case did not hold, and the first's never showed.
  it('is refused twice on one class of an element, naming the one binding that answers every case', () => {
    const twice = [
      activeWhen(dot, 'state.wide', { variant: 'roomy' }),
      activeWhen(dot, 'list_dots.index == state.slide')
    ];
    expect(() => withVisibility({ bind: twice })).toThrow(
      /\[variant-bound-twice\] Two bindings set the variant of `dot` on one element[^]*variantFrom\(dot, source/
    );
    expect(() =>
      withVisibility({ bind: [activeWhen(dot, 'state.wide'), activeWhen(dot, 'state.open', { slot: 'icon' })] })
    ).not.toThrow();
  });

  /** A size and a lit state on one lamp — the refusal names two classes, the way two axes are written. */
  it('takes two classes of one element, each with its variant bound, and names them in the refusal', () => {
    const size = styles('dotSize', { css: { width: '8px' }, variants: { large: { width: '16px' } } });

    expect(() => withVisibility({ bind: [activeWhen(dot, 'state.wide'), activeWhen(dot, 'state.open')] })).toThrow(
      /two classes on the element[^]*`class: \[dot, dotSize\]`/
    );
    expect(() =>
      withVisibility({
        bind: [activeWhen(dot, 'state.lit'), variantFrom(size, 'props', { template: '{{ props.size }}' })]
      })
    ).not.toThrow();
  });
});

describe('a source named outside the scope that prefixes its element', () => {
  it('is refused saying the element’s scoped id and the two ways out', () => {
    const page = {
      name: 'Luna',
      slug: 'luna',
      body: [
        scope('pet-luna', () =>
          apiContainer({
            id: 'care',
            query: 'https://example.com/care.json',
            children: [text('', { id: 'note', bind: { content: 'apiContainer_care.data.note' } })]
          })
        )
      ]
    };

    expect(() => authorSpace({ name: 'S', permanentUrl: 's', pages: [page] })).toThrow(
      /In a scope it is "pet-luna-care": a `source\(\)` made outside `scope\(\)`/
    );
  });
});

// The visibility most conditions are — a column shown from a step of the state on — was a `{ source, template }` with a
// `source is defined` to remember each time (PZ-8).
describe('visibleIf', () => {
  it('writes the condition a source compared with a value is, hidden while the source has none', () => {
    expect(visibleIf('state.step', '>=', 2)).toEqual({
      source: 'state.step',
      template: '{{ source is defined and source >= 2 }}'
    });
    expect(visibleIf('state.plan', '==', "team's")).toEqual({
      source: 'state.plan',
      template: "{{ source is defined and source == 'team\\'s' }}"
    });
    expect(visibleIf('state.open', '!=', false).template).toBe('{{ source is defined and source != false }}');
  });
});
