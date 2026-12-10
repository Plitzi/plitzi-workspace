import { describe, expect, it } from 'vitest';

import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';

import { validateSchema } from './schemaValidator';
import { createElement } from './tests/schemaValidator';

import type { Element, Schema } from '@plitzi/sdk-shared';

const SOURCE_TYPES = { list: 'list', apiContainer: 'apiContainer', form: 'apiContainer' };

/** A page with a section holding a list, and a text bound to `source` inside the list's row. */
const page = (source: string, extra: Record<string, Element> = {}): Schema => {
  const child = (id: string, type: string, parentId: string, items?: string[]): Element => ({
    ...createElement(id, type),
    definition: { ...createElement(id, type).definition, parentId, ...(items ? { items } : {}) }
  });
  const text = child('row-title', 'text', 'values-list');
  text.definition.bindings = { attributes: [{ id: 'b1', to: 'content', source }] };

  return {
    ...EMPTY_SCHEMA.schema,
    flat: {
      'page-1': {
        ...createElement('page-1', 'page'),
        attributes: { default: true },
        definition: { ...createElement('page-1', 'page').definition, items: ['values', ...Object.keys(extra)] }
      },
      values: child('values', 'container', 'page-1', ['values-list']),
      'values-list': child('values-list', 'list', 'values', ['row-title']),
      'row-title': text,
      ...extra
    },
    pages: ['page-1']
  };
};

const codesOf = (schema: Schema) =>
  validateSchema(schema, { sourceTypes: SOURCE_TYPES }).errors.map(error => [error.code, error.message]);

describe('validateBindingSources', () => {
  it('passes a source the element it names publishes', () => {
    expect(codesOf(page('list_values-list.item.title'))).toEqual([]);
  });

  // The section the list sits in, named in the list's place: the binding resolves to nothing.
  it('refuses a source naming an element that publishes none', () => {
    expect(codesOf(page('list_values.item.title'))).toEqual([
      [
        'MISMATCHED_BINDING_SOURCE',
        'Element "row-title" binds attributes.content to "list_values.item.title", but "values" is a container, which publishes no source: a "list_…" source is a list\'s'
      ]
    ]);
  });

  // A plugin publishes under its own type, which the catalog does not list: never read as a mistake.
  it('leaves a head no catalogued type publishes under alone', () => {
    const plugin = {
      ...createElement('map', 'mapPlugin'),
      definition: { ...createElement('map', 'mapPlugin').definition, parentId: 'page-1' }
    };

    expect(codesOf(page('mapPlugin_map.center', { map: plugin }))).toEqual([]);
  });
});
