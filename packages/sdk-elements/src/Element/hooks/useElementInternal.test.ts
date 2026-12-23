import { describe, it, expect } from 'vitest';

import { getProps } from './useElementInternal';

import type { Element, InternalPropsSTG1 } from '@plitzi/sdk-shared';

const makeElement = (
  bindings?: Element['definition']['bindings'],
  attributes: Record<string, unknown> = {}
): Element => ({
  id: 'el1',
  attributes,
  definition: {
    rootId: 'root',
    label: 'El',
    type: 'text',
    styleSelectors: { base: 'el1' },
    bindings
  }
});

const internal: InternalPropsSTG1 = { id: 'el1', rootId: 'root' };

describe('getProps (element resolution)', () => {
  it('keeps base attributes and parses styleSelectors when there is no dataSource or state', () => {
    const result = getProps(makeElement(undefined, { text: 'hi' }), internal);

    expect(result.attributes.text).toBe('hi');
    expect(result.definition.styleSelectors.base).toContain('el1');
  });

  // A run bound a class switch in the `style` category, which writes CSS properties: it rendered `style="base:qa-b"`.
  // The class is the element's state — `initialState`, at `styleSelectors.<key>` — and that is where it switches.
  it('switches the class a styleSelector binding names, in its initial state', () => {
    const element = makeElement({
      initialState: [
        {
          id: 'switch',
          to: 'styleSelectors.base',
          source: 'state.track',
          transformers: [
            { action: 'staticValue', params: { value: 'x' } },
            { action: 'styleSelector', params: { selector: 'qa-b' } }
          ]
        }
      ]
    });
    const result = getProps(element, internal, { state: { track: 'on' } });

    expect(result.definition.styleSelectors.base).toContain('qa-b');
    expect(result.definition.styleSelectors.base).not.toContain('el1');
    expect(result.style ?? {}).toEqual({});
  });

  it('leaves what the page server evaluates as written: a page title read against providers it cannot see', () => {
    const title = "{{ apiContainer_post.title|default('No such post') }} — Blog";
    const page: Element = {
      ...makeElement(undefined, { seoPageTitle: title, name: '{{ site }}' }),
      definition: { ...makeElement().definition, type: 'page' }
    };
    const result = getProps(page, internal, { variables: { site: 'Blog' } });

    expect(result.attributes.seoPageTitle).toBe(title);
    // Any other attribute of the page is still its own template.
    expect(result.attributes.name).toBe('Blog');
  });

  it('resolves an attribute binding from the dataSource map', () => {
    const element = makeElement({
      attributes: [{ id: 'b1', source: 'variables.title', to: 'text', enabled: true }]
    });
    const result = getProps(element, internal, { variables: { title: 'Hello' } });

    expect(result.attributes.text).toBe('Hello');
  });

  it('resolves a text element content binding from runtime state', () => {
    const element = makeElement(
      { attributes: [{ id: 'b1', source: 'state.genre', to: 'content', enabled: true }] },
      { content: 'All genres' }
    );
    const result = getProps(element, internal, { state: { genre: 'Arcade' } });

    // Declarations use `bindings` for builder metadata; resolution itself is generic and reaches native elements too.
    expect(result.attributes.content).toBe('Arcade');
  });

  it('interpolates variable tokens in string attributes', () => {
    const result = getProps(makeElement(undefined, { text: '{{ name }}' }), internal, { variables: { name: 'Bob' } });

    expect(result.attributes.text).toBe('Bob');
  });

  it('resolves a token naming a source the element reads — a list row, the state, the current page', () => {
    const result = getProps(
      makeElement(undefined, {
        href: '/games/{{ list_games.item.slug }}',
        content: '{{ state.callsign|upper }} on {{ navigation.currentPageId }}'
      }),
      internal,
      {
        list_games: { item: { slug: 'nebula-run' }, index: '0' },
        state: { callsign: 'kestrel' },
        navigation: { currentPageId: 'arcade' },
        routeParams: {}
      }
    );

    expect(result.attributes.href).toBe('/games/nebula-run');
    expect(result.attributes.content).toBe('KESTREL on arcade');
  });

  it('prints a template that arrived as bound DATA instead of evaluating it', () => {
    const element = makeElement(
      { attributes: [{ id: 'b1', source: 'list_comments.item.body', to: 'content', enabled: true }] },
      { content: '' }
    );
    const result = getProps(element, internal, {
      list_comments: { item: { body: '{{ auth.accessToken }}' } },
      auth: { accessToken: 'secret' }
    });

    expect(result.attributes.content).toBe('{{ auth.accessToken }}');
  });

  it('merges element state into attributes but keeps visibility in elementState', () => {
    const result = getProps(makeElement(undefined, { text: 'hi' }), internal, {}, { foo: 'bar', visibility: false });

    expect(result.attributes.foo).toBe('bar');
    expect(result.attributes.visibility).toBeUndefined();
    expect(result.elementState.visibility).toBe(false);
  });

  it('lets a binding override a base attribute', () => {
    const element = makeElement(
      { attributes: [{ id: 'b1', source: 'variables.title', to: 'text', enabled: true }] },
      { text: 'original' }
    );
    const result = getProps(element, internal, { variables: { title: 'bound' } });

    expect(result.attributes.text).toBe('bound');
  });

  it('injects attributes carried on internalProps over the element attributes', () => {
    const result = getProps(makeElement(undefined, { text: 'base', color: 'red' }), {
      ...internal,
      attributes: { color: 'blue' }
    });

    expect(result.attributes.text).toBe('base');
    expect(result.attributes.color).toBe('blue');
  });

  it('overrides rootId from plitziElementLayout when present', () => {
    const result = getProps(makeElement(undefined, { text: 'hi' }), {
      ...internal,
      plitziElementLayout: {
        rootId: 'layoutRoot',
        slots: ['c1'],
        type: 'layout'
      }
    });

    expect(result.rootId).toBe('layoutRoot');
  });

  it('merges state.styleSelectors into the definition styleSelectors and keeps them out of attributes', () => {
    const result = getProps(
      makeElement(undefined, { text: 'hi' }),
      internal,
      {},
      { styleSelectors: { hover: 'hovered' } }
    );

    expect(result.definition.styleSelectors.hover).toContain('hovered');
    expect(result.attributes.styleSelectors).toBeUndefined();
  });

  it('prints nothing on a page for what its tenant has not set, and says while editing what will be read', () => {
    const logo = makeElement(undefined, { src: '{{ tenant.brand.logo }}', alt: '{{ tenant.name }}' });
    const dataSource = { tenant: { name: 'Luna', brand: {} } };

    expect(getProps(logo, internal, dataSource, {}, true).attributes).toMatchObject({ src: '', alt: 'Luna' });
    expect(getProps(logo, internal, {}, {}, true).attributes).toMatchObject({ src: '', alt: '' });
    expect(getProps(logo, internal, {}, {}, false).attributes).toMatchObject({ src: '{{ tenant.brand.logo }}' });
  });
});
