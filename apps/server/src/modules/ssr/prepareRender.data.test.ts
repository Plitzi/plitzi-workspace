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
const space = (homeTitle?: string): OfflineDataRaw =>
  ({
    schema: {
      flat: {
        home: {
          ...element('home', ['latest'], {
            slug: '',
            folder: '',
            default: true,
            ...(homeTitle ? { seoPageTitle: homeTitle } : {})
          }),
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

const prepared = (
  path: string,
  environment: Environment,
  cache?: { dataTtlMs?: number; postponeData?: boolean },
  homeTitle?: string,
  serverData: Record<string, unknown> = { latest: ['a story'] }
) =>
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
      ...(cache === undefined ? {} : { cache }),
      adapters: {
        space: {
          document: vi.fn().mockResolvedValue(space(homeTitle)),
          resolve: () => Promise.resolve(undefined),
          rscData: vi.fn().mockResolvedValue({ serverData })
        }
      }
    } as unknown as SSRPageServerConfig, // The config a render reads.
    42,
    environment,
    environment === 'main' ? 0 : 1,
    { getEntries: () => Promise.resolve([]), getComponents: () => ({}), ensure: () => '' } as unknown as PluginManager
  );

/** What the data rule reads: the page kept whole, its answers in it — the head reading a provider, or told not to. */
const UNPOSTPONED = { postponeData: false };

describe('prepareRender / a page drawn with its providers’ data, kept whole', () => {
  // A burst of visits to a free sub-domain (`main`) rendered every page with its providers: ~200 a second on four page
  // servers, each visit a whole render (the load test of 2026-12-06). Kept for seconds, the burst renders it once.
  it('is kept, for the seconds `cache.dataTtlMs` says — 15 by default', async () => {
    const prep = await prepared('/', 'main', UNPOSTPONED);

    expect(prep.cacheable).toBe(true);
    expect(prep.keepForMs).toBe(15_000);
    expect((await prepared('/', 'main', { ...UNPOSTPONED, dataTtlMs: 2_000 })).keepForMs).toBe(2_000);
  });

  // The space of a published revision never changes; what its providers answer does, and was kept the cache's whole
  // TTL — minutes of somebody's old data.
  it('is kept the same seconds when published', async () => {
    expect((await prepared('/', 'production', UNPOSTPONED)).keepForMs).toBe(15_000);
    expect((await prepared('/', 'production', { ...UNPOSTPONED, dataTtlMs: 2_000 })).keepForMs).toBe(2_000);
  });

  it('is never kept with `0`: every visit renders it', async () => {
    const prep = await prepared('/', 'production', { ...UNPOSTPONED, dataTtlMs: 0 });

    expect(prep.cacheable).toBe(false);
    expect(prep.keepForMs).toBeUndefined();
  });

  // What the server writes before the page leaves cannot wait for a visit's answer.
  it('is kept whole when the page’s head reads a provider', async () => {
    const prep = await prepared('/', 'production', undefined, '{{ latest_latest.title }}');

    expect(prep.postponed).toBeUndefined();
    expect(prep.keepForMs).toBe(15_000);
  });

  it('leaves a page with no provider to the cache’s own TTL, draft or published', async () => {
    expect(await prepared('/about', 'main')).toMatchObject({ cacheable: true });
    expect((await prepared('/about', 'main')).keepForMs).toBeUndefined();
    expect((await prepared('/about', 'production')).keepForMs).toBeUndefined();
    expect((await prepared('/about', 'production')).postponed).toBeUndefined();
  });
});

// A page with a provider was kept seconds at most: its answer was in it. Kept as a shell without the provider, it is
// kept the whole TTL, and each visit draws the provider's branch with what it answers then.
describe('prepareRender / a page whose providers are postponed', () => {
  it('is kept the cache’s whole TTL, its shell drawn without them and their answers apart', async () => {
    const prep = await prepared('/', 'production');

    expect(prep.cacheable).toBe(true);
    expect(prep.keepForMs).toBeUndefined();
    expect(prep.postponed?.ids).toEqual(['latest']);
    expect(prep.postponed?.answers).toEqual({ latest: ['a story'] });
    expect(prep.postponed?.shellProps.server.ssr?.rscData?.serverData).toEqual({ latest: { $postponed: true } });
    expect(prep.componentProps.server.ssr?.rscData?.serverData).toEqual({ latest: ['a story'] });
    // The payload the shell is kept with says what the shell was drawn with: never the answer.
    expect(prep.templateParams.offlineData).toContain('"$postponed":true');
    expect(prep.templateParams.offlineData).not.toContain('a story');
  });

  // A provider left out (its `when` said no) is absent from a page drawn whole: its answer is absent too, never `null`,
  // which the browser read as an element with an empty answer, and drew otherwise than the server.
  it('sends no answer for a provider that answered nothing', async () => {
    const prep = await prepared('/', 'production', undefined, undefined, {});

    expect(prep.postponed?.answers).toEqual({});
  });

  it('is kept even with `dataTtlMs: 0`: no answer is kept', async () => {
    expect((await prepared('/', 'production', { dataTtlMs: 0 })).cacheable).toBe(true);
  });
});
