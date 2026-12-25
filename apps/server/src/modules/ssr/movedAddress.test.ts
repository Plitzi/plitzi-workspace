import { describe, expect, it } from 'vitest';

import { movedAddress } from './movedAddress';
import { prepareRender } from './prepareRender';

import type { PluginManager } from '../../plugins/manager';
import type { SSRPageServerConfig } from '../../types';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Element, OfflineDataRaw, SpaceRedirect } from '@plitzi/sdk-shared';

const page = (id: string, attributes: Record<string, unknown>, items: string[] = []): Element => ({
  id,
  attributes: { folder: '', default: false, ...attributes },
  definition: { type: 'page', label: id, rootId: id, items, styleSelectors: { base: '' } }
});

const article = (): Element => ({
  id: 'articleApi',
  attributes: { notFound: '{{ source.missing }}' },
  definition: {
    type: 'api',
    label: 'Article',
    rootId: 'article',
    items: [],
    styleSelectors: { base: '' },
    runtime: 'server'
  }
});

const space = (redirects: SpaceRedirect[]): OfflineDataRaw =>
  ({
    schema: {
      flat: {
        home: page('home', { slug: '', default: true }),
        plans: page('plans', { slug: 'plans' }),
        journal: page('journal', { slug: 'stories' }),
        article: page('article', { slug: 'blog/{{slug}}' }, ['articleApi']),
        articleApi: article(),
        lost: page('lost', { pageType: 'notFound' })
      },
      pages: ['home', 'plans', 'journal', 'article', 'lost'],
      pageFolders: [],
      definition: { name: 'test', permanentUrl: 'test' },
      variables: [],
      settings: { customCss: '', redirects },
      rsc: { enabled: true }
    },
    plugins: [],
    style: { cache: '', variables: [], fonts: [] }
  }) as unknown as OfflineDataRaw; // The parts of a space the render reads.

const request = (path: string, search = '', ctx: Record<string, unknown> = {}): SSRRequest =>
  ({
    method: 'GET',
    path,
    search,
    url: `${path}${search}`,
    protocol: 'https',
    hostname: 'x.test',
    headers: { host: 'x.test' },
    query: Object.fromEntries(new URLSearchParams(search)),
    ctx: { spaceDeployment: { spaceId: 42, environment: 'production', revision: 0 }, ...ctx }
  }) as unknown as SSRRequest;

const asked = async (req: SSRRequest, redirects: SpaceRedirect[], missing = false) => {
  let read = 0;
  const config = {
    environment: 'production',
    assetVersion: '1',
    plugins: { autoLoad: false },
    adapters: {
      space: {
        document: () => Promise.resolve(space(redirects)),
        resolve: () => Promise.resolve(undefined),
        rscData: () => {
          read += 1;

          return Promise.resolve({ serverData: { articleApi: { missing } } });
        }
      }
    }
  } as unknown as SSRPageServerConfig;
  const plugins = {
    getEntries: () => Promise.resolve([]),
    getComponents: () => ({}),
    ensure: () => ''
  } as unknown as PluginManager;
  const { moved } = await prepareRender(req, config, 42, 'production', 0, plugins);

  return { moved, read };
};

const OLD: SpaceRedirect[] = [
  { from: '/pricing', to: 'plans' },
  { from: '/plans', to: 'home' },
  { from: '/blog/old-name', to: 'plans', status: 301 }
];

describe('an address that is a 404', () => {
  it('goes on where a redirect says, with the query it was asked with', async () => {
    expect((await asked(request('/pricing', '?utm_source=mail'), OLD)).moved).toEqual({
      redirect: '/plans?utm_source=mail',
      status: 302
    });
    expect((await asked(request('/nowhere'), OLD)).moved).toBeUndefined();
  });

  it('is never one a page answers', async () => {
    expect((await asked(request('/plans'), OLD)).moved).toBeUndefined();
  });

  it('goes on from the id of a page, which answers it where nothing leads on', async () => {
    const moved: SpaceRedirect[] = [{ from: '/journal', to: 'journal' }];

    expect((await asked(request('/journal'), moved)).moved).toEqual({ redirect: '/stories', status: 302 });
    expect((await asked(request('/journal'), OLD)).moved).toBeUndefined();
    expect((await asked(request('/stories'), moved)).moved).toBeUndefined();
  });

  it('goes on too when its page says the record is not there', async () => {
    const for301 = { redirect: '/plans', status: 301, headers: { 'Cache-Control': 'private, max-age=3600' } };

    expect((await asked(request('/blog/old-name'), OLD, true)).moved).toEqual(for301);
    expect((await asked(request('/blog/old-name'), OLD, false)).moved).toBeUndefined();
  });

  it('stays the maintenance, or the 404 page looked at', async () => {
    const maintenance = { spaceMaintenance: { since: '2026-12-05T10:00:00.000Z' } };

    expect((await asked(request('/pricing', '', maintenance), OLD)).moved).toBeUndefined();
    expect((await asked(request('/pricing', '', { draftLook: true }), OLD)).moved).toBeUndefined();
  });

  it('goes on under the path a tenant is served at', () => {
    const { schema } = space(OLD);

    expect(movedAddress(request('/pricing'), schema, { underTenant: true, base: '/acme' })?.redirect).toBe(
      '/acme/plans'
    );
  });

  it('hands another site nothing that opens the space', () => {
    const { schema } = space([{ from: '/a', to: 'https://other.example/' }]);
    const req = request('/a', '?access-token=secret&__pt=draft&x=1');

    expect(movedAddress(req, schema, { underTenant: false, base: '' })?.redirect).toBe('https://other.example/?x=1');
  });
});
