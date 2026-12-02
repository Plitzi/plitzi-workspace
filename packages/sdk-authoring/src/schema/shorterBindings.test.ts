import { describe, expect, it } from 'vitest';

import { bindTemplate } from './bindings';
import { shorterBindings } from './shorterBindings';
import { authorSpace, link, list, text } from '../index';

import type { BindingSpec, ElementSpec, SpaceSpec } from './types';

const space = (body: ElementSpec[]): SpaceSpec => ({
  name: 'Shorter',
  permanentUrl: 'shorter',
  pages: [{ id: 'home', name: 'Home', slug: '', body }]
});

/** The documents both spellings author to, without where each was written. */
const documents = (body: ElementSpec[]) => {
  const { schema, style } = authorSpace(space(body));

  return { schema, style };
};

describe('shorterBindings', () => {
  it('offers the main attribute as `from`, and the document is the same', () => {
    const bindings: BindingSpec[] = [{ to: 'content', source: 'state.title' }];
    expect(shorterBindings({ type: 'text', writesMain: true, saysFrom: false }, bindings)).toEqual({
      from: { index: 0 },
      map: false
    });
    expect(documents([text('', { id: 'title', from: 'state.title' })])).toEqual(
      documents([text('', { id: 'title', bind: bindings })])
    );
  });

  it('offers a template over it as `as`', () => {
    const bindings = [{ to: 'label', source: 'state.name' }, bindTemplate('href', 'state.slug', '/posts/{{ source }}')];
    expect(shorterBindings({ type: 'link', writesMain: true, saysFrom: false }, bindings)).toEqual({
      from: { index: 1, as: '/posts/{{ source }}' },
      map: true
    });
    expect(
      documents([
        link({ id: 'post', href: '#', bind: { label: 'state.name' }, from: 'state.slug', as: '/posts/{{ source }}' })
      ])
    ).toEqual(documents([link({ id: 'post', href: '#', bind: bindings })]));
  });

  it('offers the map for attributes bound as they are', () => {
    const bindings: BindingSpec[] = [
      { to: 'label', source: 'state.name' },
      { to: 'hash', source: 'state.anchor' }
    ];
    expect(shorterBindings({ type: 'link', writesMain: true, saysFrom: false }, bindings)).toEqual({ map: true });
    expect(documents([link({ id: 'go', href: '#', bind: { label: 'state.name', hash: 'state.anchor' } })])).toEqual(
      documents([link({ id: 'go', href: '#', bind: bindings })])
    );
  });

  it('leaves `from` out when the main attribute is not the last binding: a binding is named by its place', () => {
    const bindings: BindingSpec[] = [
      { to: 'content', source: 'state.title' },
      { to: 'title', source: 'state.hint' }
    ];
    expect(shorterBindings({ type: 'text', writesMain: true, saysFrom: false }, bindings)).toEqual({ map: true });
  });

  it('leaves `from` out when the call does not write the main attribute: `from` would leave it empty', () => {
    const bindings: BindingSpec[] = [{ to: 'content', source: 'state.title' }];
    expect(shorterBindings({ type: 'text', writesMain: false, saysFrom: false }, bindings)).toEqual({ map: true });
    expect(documents([text({ id: 'title', from: 'state.title' })])).not.toEqual(
      documents([text({ id: 'title', bind: bindings })])
    );
  });

  it('leaves a list, a carousel and a table as they are: their `from` makes them controlled', () => {
    expect(
      shorterBindings({ type: 'list', writesMain: true, saysFrom: false }, [
        { to: 'items', source: 'state.rows', category: 'attributes', when: undefined }
      ])
    ).toBeUndefined();
    expect(
      shorterBindings({ type: 'list', writesMain: true, saysFrom: false }, [{ to: 'items', source: 'state.rows' }])
    ).toEqual({ map: true });
    expect(list).toBeDefined();
  });

  it('keeps in the array what the map cannot write', () => {
    const element = { type: 'link', writesMain: true, saysFrom: false };
    expect(shorterBindings(element, [{ to: 'title', source: 'state.a', category: 'attributes' }])).toBeUndefined();
    expect(
      shorterBindings(element, [{ to: 'visibility', source: 'state.a', category: 'initialState' }])
    ).toBeUndefined();
    expect(
      shorterBindings(element, [{ to: 'title', source: 'state.a', transformers: [{ action: 'not', params: {} }] }])
    ).toBeUndefined();
    expect(shorterBindings(element, [{ to: 'title', source: 'state.a', enabled: false }])).toBeUndefined();
    expect(
      shorterBindings(element, [
        { to: 'title', source: 'state.a' },
        { to: 'title', source: 'state.b' }
      ])
    ).toBeUndefined();
  });

  it('leaves a template without template syntax, another transformer and an element already saying `from`', () => {
    const element = { type: 'text', writesMain: true, saysFrom: false };
    // Without `{{ }}`, `as` names a format of the space's.
    expect(
      shorterBindings(element, [
        { to: 'content', source: 'state.a', transformers: [{ action: 'twigTemplate', params: { template: 'price' } }] }
      ])
    ).toBeUndefined();
    expect(
      shorterBindings(element, [
        {
          to: 'content',
          source: 'state.a',
          transformers: [{ action: 'twigTemplate', params: { template: '{{ source }}', returnMode: 'value' } }]
        }
      ])
    ).toBeUndefined();
    expect(shorterBindings({ ...element, saysFrom: true }, [{ to: 'content', source: 'state.a' }])).toEqual({
      map: true
    });
  });

  it('never makes `from` beside another binding of the main attribute', () => {
    expect(
      shorterBindings({ type: 'text', writesMain: true, saysFrom: false }, [
        { to: 'content', source: 'state.a', transformers: [{ action: 'not', params: {} }] },
        { to: 'content', source: 'state.b' }
      ])
    ).toBeUndefined();
  });
});
