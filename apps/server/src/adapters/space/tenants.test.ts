import { describe, expect, it, vi } from 'vitest';

import { createMemoryCache, createSpaceAdapters, tenantDomain, tenantWildcard, wildcardSubdomain } from '.';

import type { Tenancy, TenantDirectory, TenantRecord } from '.';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';

const request = (hostname: string, path = '/'): SSRRequest =>
  ({ hostname, path, query: {}, headers: {}, ctx: {} }) as SSRRequest;

const acme: TenantRecord = { id: 't1', slug: 'acme', name: 'Acme', status: 'active', brand: {}, version: 'v1' };
const closed: TenantRecord = { ...acme, id: 't2', slug: 'closed', status: 'suspended' };

const directoryOf = (tenancy: Tenancy | undefined, records: TenantRecord[] = [acme, closed]) => {
  const directory = {
    tenancyOf: vi.fn((spaceId: number) => Promise.resolve(spaceId === 7 ? tenancy : undefined)),
    find: vi.fn((_spaceId: number, slug: string) => Promise.resolve(records.find(record => record.slug === slug)))
  } satisfies TenantDirectory;

  return directory;
};

/** The space `app`, id 7, at `app.example.com` and on the platform's `*.example.app`. */
const adaptersFor = (directory: TenantDirectory) => {
  const spaces = createSpaceAdapters({
    resolvers: [
      wildcardSubdomain({
        suffix: 'example.app',
        find: slug => Promise.resolve(slug === 'app' ? { spaceId: 7 } : undefined)
      }),
      tenantDomain(domain =>
        Promise.resolve(
          domain === 'acme.example' ? { spaceId: 7, environment: 'production', tenantSlug: 'acme' } : undefined
        )
      ),
      tenantWildcard(wildcard =>
        Promise.resolve(wildcard === '*.app.example' ? { spaceId: 7, environment: 'production' } : undefined)
      ),
      req => Promise.resolve(req.hostname === 'app.example.com' ? { spaceId: 7, environment: 'production' } : undefined)
    ],
    cache: createMemoryCache()
  });
  // What the server does with `adapters.tenants`: the resolution reads each request's tenant in the directory.
  spaces.resolve.withTenants(directory);

  return spaces;
};

describe('a tenant of an environment', () => {
  it('is read in the environment its address serves, and is nobody’s page while it waits or was turned down', async () => {
    const pending: TenantRecord = { ...acme, slug: 'cleo', status: 'pending' };
    const rejected: TenantRecord = { ...acme, slug: 'dora', status: 'rejected' };
    const directory = directoryOf({ addressing: ['path'] }, [acme, pending, rejected]);
    const adapters = adaptersFor(directory);

    expect((await adapters.resolve(request('app.example.com', '/acme'))).tenant?.slug).toBe('acme');
    expect(directory.find).toHaveBeenLastCalledWith(7, 'acme', 'production');
    expect(await adapters.resolve(request('app.example.com', '/cleo'))).toMatchObject({
      error: { code: 404 }
    });
    expect(await adapters.resolve(request('app.example.com', '/dora'))).toMatchObject({
      error: { code: 404 }
    });
  });
});

describe('a tenant named by its path', () => {
  const directory = directoryOf({ addressing: ['path'] });
  const { resolve: getSpaceDeployment } = adaptersFor(directory);

  it('is the tenant, with the path it was named by', async () => {
    const deployment = await getSpaceDeployment(request('app.example.com', '/acme/orders'));

    expect(deployment.tenant).toEqual({
      id: 't1',
      slug: 'acme',
      name: 'Acme',
      version: 'v1',
      brand: {},
      addressedBy: 'path',
      basePath: '/acme'
    });
    expect(deployment.spaceId).toBe(7);
  });

  // Its own website frames its pages, and only its: what it keeps reaches the page's `frame-ancestors` through here.
  it('carries the sites that may frame its pages', async () => {
    const framed = adaptersFor(
      directoryOf({ addressing: ['path'] }, [{ ...acme, embedSites: ['https://acmenails.example'] }])
    );

    expect((await framed.resolve(request('app.example.com', '/acme'))).tenant?.frameAncestors).toEqual([
      'https://acmenails.example'
    ]);
  });

  it("is none on the space's own pages, asked once however many visit them", async () => {
    for (let visit = 0; visit < 3; visit += 1) {
      const deployment = await getSpaceDeployment(request('app.example.com', '/pricing'));
      expect(deployment.tenant).toBeUndefined();
      expect(deployment.error).toBeUndefined();
    }

    expect(directory.find.mock.calls.filter(([, slug]) => slug === 'pricing')).toHaveLength(1);
  });

  it('is a 404 at every address of a suspended tenant — the answer an address nobody used gets', async () => {
    expect((await getSpaceDeployment(request('app.example.com', '/closed'))).error).toEqual({
      code: 404,
      message: 'Space not found'
    });
  });

  it('is never read off what the request carries', async () => {
    const carried = request('app.example.com', '/orders');
    carried.query = { tenant: 'acme' };
    carried.headers = { 'x-tenant': 'acme' };

    expect((await getSpaceDeployment(carried)).tenant).toBeUndefined();
  });
});

describe('a tenant named by its host', () => {
  it('on the platform’s sub-domain, `<tenant>--<space>`, served from what the space serves its tenants', async () => {
    const { resolve: getSpaceDeployment } = adaptersFor(
      directoryOf({ addressing: ['subdomain'], serves: { environment: 'production', revision: 3 } })
    );
    const deployment = await getSpaceDeployment(request('acme--app.example.app'));

    expect(deployment.tenant).toMatchObject({ slug: 'acme', addressedBy: 'subdomain' });
    expect(deployment).toMatchObject({ environment: 'production', revision: 3 });
    // The space itself, at its own sub-domain, still serves its draft and no tenant.
    expect(await getSpaceDeployment(request('app.example.app'))).toMatchObject({ revision: 0 });
  });

  it("on the product's wildcard, one label below it and never more", async () => {
    const { resolve: getSpaceDeployment } = adaptersFor(directoryOf({ addressing: ['subdomain'] }));

    expect((await getSpaceDeployment(request('acme.app.example'))).tenant).toMatchObject({ slug: 'acme' });
    expect((await getSpaceDeployment(request('a.acme.app.example'))).error?.code).toBe(404);
  });

  it('on its own domain', async () => {
    const { resolve: getSpaceDeployment } = adaptersFor(directoryOf({ addressing: ['domain'] }));

    expect((await getSpaceDeployment(request('acme.example'))).tenant).toMatchObject({
      slug: 'acme',
      addressedBy: 'domain'
    });
  });

  it('is a 404 where the space does not serve its tenants that way', async () => {
    const { resolve: getSpaceDeployment } = adaptersFor(directoryOf({ addressing: ['path'] }));

    expect((await getSpaceDeployment(request('acme--app.example.app'))).error?.code).toBe(404);
    expect((await getSpaceDeployment(request('acme.example'))).error?.code).toBe(404);
  });
});

describe('a space that serves tenants', () => {
  it('answers 404 to a request that names none, when it says one is required', async () => {
    const { resolve: getSpaceDeployment } = adaptersFor(directoryOf({ addressing: ['path'], required: true }));

    expect((await getSpaceDeployment(request('app.example.com', '/'))).error?.code).toBe(404);
    expect((await getSpaceDeployment(request('app.example.com', '/acme'))).tenant?.slug).toBe('acme');
  });

  // A store that does not answer must never be guessed around: not another tenant, not the product's own pages.
  it('answers 503 when its tenants cannot be read', async () => {
    const onError = vi.fn();
    const failing: TenantDirectory = {
      tenancyOf: () => Promise.reject(new Error('connection refused')),
      find: () => Promise.resolve(undefined)
    };
    const getSpaceDeployment = createSpaceAdapters({
      resolvers: [() => Promise.resolve({ spaceId: 7 })],
      onError
    }).resolve.withTenants(failing);

    expect((await getSpaceDeployment(request('app.example.com', '/acme'))).error).toEqual({
      code: 503,
      message: 'Temporarily unavailable'
    });
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'connection refused' }), expect.anything());
  });

  it('reads a tenant changed since, once told', async () => {
    const records = [acme];
    const directory = directoryOf({ addressing: ['path'] }, records);
    const adapters = adaptersFor(directory);
    await adapters.resolve(request('app.example.com', '/acme'));
    records[0] = { ...acme, version: 'v2' };

    expect((await adapters.resolve(request('app.example.com', '/acme'))).tenant?.version).toBe('v1');
    await adapters.invalidate.tenant(7, 'acme', 'production');
    expect((await adapters.resolve(request('app.example.com', '/acme'))).tenant?.version).toBe('v2');
  });

  // A store that seals a person's data keeps it sealed in what the cache holds, and opens it for each request.
  it("opens a tenant's brand on every request, never in what the cache keeps", async () => {
    const cache = createMemoryCache();
    const sealed: TenantRecord = { ...acme, brand: { phone: 'sealed:555' } };
    const directory: TenantDirectory = {
      tenancyOf: () => Promise.resolve({ addressing: ['path'] }),
      find: () => Promise.resolve(sealed),
      open: (_spaceId, brand) => Promise.resolve({ ...brand, phone: String(brand.phone).replace('sealed:', '') })
    };
    const getSpaceDeployment = createSpaceAdapters({
      resolvers: [() => Promise.resolve({ spaceId: 7 })],
      cache
    }).resolve.withTenants(directory);

    expect((await getSpaceDeployment(request('app.example.com', '/acme'))).tenant?.brand).toEqual({ phone: '555' });
    expect(await cache.get('space:tenant:v1:7:main:acme')).toContain('sealed:555');
    expect(await cache.get('space:tenant:v1:7:main:acme')).not.toContain('"555"');
  });

  it('serves none for a space that serves no tenants, without asking for one', async () => {
    const directory = directoryOf(undefined);
    const getSpaceDeployment = createSpaceAdapters({
      resolvers: [() => Promise.resolve({ spaceId: 8 })]
    }).resolve.withTenants(directory);

    expect((await getSpaceDeployment(request('other.example.com', '/acme'))).tenant).toBeUndefined();
    expect(directory.find).not.toHaveBeenCalled();
  });
});
