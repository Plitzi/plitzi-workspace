import { describe, expect, it } from 'vitest';

import { authorSpace, button, defineAction, link, onClick, runServerAction, text } from '@plitzi/sdk-authoring';

import { emptySpace } from '../helpers';
import { readResource } from '../resources';

import type { Space } from '../helpers';

/**
 * The space's map read by an agent: the whole of it, one card's chain, and a bare ref that names a page and an action
 * at once — said, never guessed.
 */

const catalog = defineAction({
  id: 'catalog',
  name: 'Catalog',
  trigger: { type: 'call', access: 'public' },
  steps: [{ id: 'read', task: 'kv.get', params: { key: 'items' } }],
  output: '{{ read.value|json_encode }}'
});

const nightly = defineAction({
  id: 'nightly',
  name: 'Nightly',
  trigger: { type: 'schedule', cron: '0 3 * * *' },
  steps: [{ id: 'kept', task: 'kv.set', params: { key: 'swept', value: '1' } }],
  output: '{"ok": true}'
});

const spaceWithMap = (): Space => {
  const { schema, style } = authorSpace({
    name: 'Shop',
    permanentUrl: 'shop',
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '',
        body: [link({ id: 'to-catalog', href: 'catalog', mode: 'page', content: 'Catalog' })]
      },
      {
        id: 'catalog',
        name: 'Catalog',
        slug: 'catalog',
        body: [
          text({ content: 'Things' }),
          button({ id: 'load', content: 'Load', flows: [[onClick(), runServerAction({ actionId: 'catalog' })]] })
        ]
      }
    ]
  });

  return { ...emptySpace(), schema, style, actions: [catalog, nightly] };
};

const read = (uri: string) =>
  readResource(spaceWithMap(), { environment: 'main' }, uri)?.data as Record<string, unknown> | undefined;

describe('plitzi://map', () => {
  it('reads the whole map: the pages by ref, name and path, and what runs, starts and is reached', () => {
    const map = read('plitzi://map/main');

    expect(map?.pages).toEqual(
      expect.arrayContaining([
        { ref: 'home', name: 'Home', path: '/' },
        { ref: 'catalog', name: 'Catalog', path: '/catalog' }
      ])
    );
    expect(map?.calls).toEqual([expect.objectContaining({ pages: ['catalog'], action: 'catalog', via: 'flow' })]);
    // A way is said once per element, with every page it is on.
    expect(map?.links).toEqual(
      expect.arrayContaining([expect.objectContaining({ from: ['home'], to: 'catalog', via: 'link' })])
    );
    expect(map?.actions).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'nightly', origin: 'schedule' })])
    );
    expect(map?.uses).toEqual(
      expect.arrayContaining([{ action: 'nightly', resource: 'kv', tasks: ['kv.set'], writes: true }])
    );
  });

  it('reads one card’s chain — a resource back to every page that runs what reaches it', () => {
    expect(read('plitzi://map/main/resource:kv')).toMatchObject({
      ref: { kind: 'resource', id: 'kv' },
      actions: ['catalog', 'nightly'],
      pages: ['catalog']
    });
    // Home and the pages a step from it: the catalog it links to, and the not-found page authoring adds, which leads home.
    expect(read('plitzi://map/main/home')).toMatchObject({
      ref: { kind: 'page', id: 'home' },
      pages: ['home', 'catalog', 'plitzi-not-found']
    });
  });

  it('says when a bare ref names a page and an action, with the reads that tell them apart; nothing for none', () => {
    expect(read('plitzi://map/main/catalog')).toEqual({
      ambiguous: '"catalog" names a page and an action: read one of these',
      read: ['plitzi://map/main/page:catalog', 'plitzi://map/main/action:catalog']
    });
    expect(read('plitzi://map/main/action:catalog')).toMatchObject({ pages: ['catalog'], resources: ['kv'] });
    expect(readResource(spaceWithMap(), { environment: 'main' }, 'plitzi://map/main/nobody')).toBeNull();
  });
});
