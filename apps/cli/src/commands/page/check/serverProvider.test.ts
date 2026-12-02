import { describe, expect, it } from 'vitest';

import { serverProviderOf } from './space';

import type { Element, Schema } from '@plitzi/sdk-shared';

const element = (
  id: string,
  parentId: string | undefined,
  definition: Partial<Element['definition']> = {}
): Element => ({
  id,
  attributes: {},
  definition: {
    rootId: 'home',
    label: id,
    type: 'container',
    styleSelectors: { base: '' },
    ...(parentId ? { parentId } : {}),
    ...definition
  }
});

const schemaOf = (...elements: Element[]): Schema =>
  ({ flat: Object.fromEntries(elements.map(each => [each.id, each])) }) as unknown as Schema;

describe('serverProviderOf', () => {
  it('names the nearest server provider an element is inside, or is', () => {
    const schema = schemaOf(
      element('home', undefined),
      element('feed', 'home', { type: 'apiContainer', runtime: 'server' }),
      element('row', 'feed')
    );

    expect(serverProviderOf(schema, 'row')).toBe('feed');
    expect(serverProviderOf(schema, 'feed')).toBe('feed');
    expect(serverProviderOf(schema, 'home')).toBeUndefined();
  });

  // The page is sent without a deferred provider: what it holds arriving after the page is what it was written to do.
  it('names nothing under a deferred provider, a server provider inside it included', () => {
    const schema = schemaOf(
      element('home', undefined),
      element('stars', 'home', { type: 'apiContainer', runtime: 'server', defer: true }),
      element('inner', 'stars', { type: 'apiContainer', runtime: 'server' }),
      element('count', 'inner')
    );

    expect(serverProviderOf(schema, 'stars')).toBeUndefined();
    expect(serverProviderOf(schema, 'count')).toBeUndefined();
  });
});
