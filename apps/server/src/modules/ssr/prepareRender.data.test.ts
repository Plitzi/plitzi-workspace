import { describe, expect, it, vi } from 'vitest';

import { prepareRender } from './prepareRender';

import type { PluginManager } from '../../plugins/manager';
import type { SSRPageServerConfig } from '../../types';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Element, Environment, OfflineDataRaw } from '@plitzi/sdk-shared';

const element = (
  id: string,
  items: string[] = [],
  attributes: Record<string, unknown> = {},
  runtime?: 'server'
): Element => ({
  id,
  attributes,
  definition: { type: id, label: id, rootId: 'home', items, styleSelectors: { base: '' }, runtime }
});

/** A home page holding a server element — a provider the page waits for — and an about page with none. */
const space = (): OfflineDataRaw =>
  ({
    schema: {
      flat: {
        home: {
          ...element('home', ['latest'], { slug: '', folder: '', default: true }),
          definition: { ...element('home', ['latest']).definition, type: 'page' }
        },
        latest: element('latest', [], {}, 'server'),
        about: {
          ...element('about', ['text'], { slug: 'about', folder: '' }),
          definition: { ...element('about', ['text']).definition, type: 'page' }
        },
        text: element('text')
      },
      pages: ['home', 'about'],
      pageFolders: [],
      components: {},
      definition: { name: 'test', permanentUrl: 'test' },
      variables: [],
      settings: { customCss: '' },
      rsc: { enabled: true }
    },
    plugins: [],
    style: { cache: '', variables: [], fonts: [] }
  }) as unknown as OfflineDataRaw; // A fixture of the fields a render reads, not a whole stored space.

const prepared = (path: string, environment: Environment, dataTtlMs?: number) =>
  prepareRender(
    {
      method: 'GET',
      path,
      search: '',
      url: path,
      protocol: 'https',
      hostname: 'x.test',
      headers: { host: 'x.test' },
      query: {},
      ctx: { spaceDeployment: { spaceId: 42, environment, revision: environment === 'main' ? 0 : 1 } }
    } as unknown as SSRRequest, // The fields a render reads of a request.
    {
      environment,
      assetVersion: '1',
      plugins: { autoLoad: false },
      ...(dataTtlMs === undefined ? {} : { cache: { dataTtlMs } }),
      adapters: {
        space: {
          document: vi.fn().mockResolvedValue(space()),
          resolve: () => Promise.resolve(undefined),
          rscData: vi.fn().mockResolvedValue({ serverData: { latest: ['a story'] } })
        }
      }
    } as unknown as SSRPageServerConfig, // The config a render reads.
    42,
    environment,
    environment === 'main' ? 0 : 1,
    { getEntries: () => Promise.resolve([]), getComponents: () => ({}), ensure: () => '' } as unknown as PluginManager
  );

describe('prepareRender / a page drawn with its providers’ data', () => {
  // A burst of visits to a free sub-domain (`main`) rendered every page with its providers: ~200 a second on four page
  // servers, each visit a whole render (the load test of 2026-12-06). Kept for seconds, the burst renders it once.
  it('is kept, for the seconds `cache.dataTtlMs` says — 15 by default', async () => {
    const prep = await prepared('/', 'main');

    expect(prep.cacheable).toBe(true);
    expect(prep.keepForMs).toBe(15_000);
    expect((await prepared('/', 'main', 2_000)).keepForMs).toBe(2_000);
  });

  // The space of a published revision never changes; what its providers answer does, and was kept the cache's whole
  // TTL — minutes of somebody's old data.
  it('is kept the same seconds when published', async () => {
    expect((await prepared('/', 'production')).keepForMs).toBe(15_000);
    expect((await prepared('/', 'production', 2_000)).keepForMs).toBe(2_000);
  });

  it('is never kept with `0`: every visit renders it', async () => {
    const prep = await prepared('/', 'production', 0);

    expect(prep.cacheable).toBe(false);
    expect(prep.keepForMs).toBeUndefined();
  });

  it('leaves a page with no provider to the cache’s own TTL, draft or published', async () => {
    expect(await prepared('/about', 'main')).toMatchObject({ cacheable: true });
    expect((await prepared('/about', 'main')).keepForMs).toBeUndefined();
    expect((await prepared('/about', 'production')).keepForMs).toBeUndefined();
  });
});
