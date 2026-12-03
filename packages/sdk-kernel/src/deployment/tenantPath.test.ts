import { describe, expect, it, vi } from 'vitest';

import { spaceDeploymentMiddleware } from './spaceDeployment';
import { tenantPathStage } from './tenantPath';

import type { BaseContext } from '../http/types';
import type { SSRRequest, SSRSpaceDeployment } from '../types';

const tenant = { id: 't1', slug: 'acme', name: 'Acme', version: 'v1', brand: {}, addressedBy: 'path' } as const;

const contextFor = (path: string, resolve: (req: SSRRequest) => SSRSpaceDeployment) => {
  const getSpaceDeployment = vi.fn((req: SSRRequest) => Promise.resolve(resolve(req)));
  const req = { path, hostname: 'app.example.com', headers: {}, query: {}, ctx: {} } as unknown as SSRRequest;
  const ctx = {
    req,
    res: {},
    config: { adapters: { space: { resolve: getSpaceDeployment } } }
  } as unknown as BaseContext;

  return { ctx, req, getSpaceDeployment };
};

/** What the deployment's resolution does: the tenant from the path's first segment. */
const byPath = (req: SSRRequest): SSRSpaceDeployment =>
  req.path.startsWith('/acme') ? { spaceId: 7, tenant: { ...tenant, basePath: '/acme' } } : { spaceId: 7 };

describe('a tenant named by its path', () => {
  it('is taken off the request before any route reads it', async () => {
    for (const [asked, seen] of [
      ['/acme/orders', '/orders'],
      ['/acme', '/'],
      ['/acme/', '/'],
      ['/acme/_action', '/_action']
    ]) {
      const { ctx, req } = contextFor(asked, byPath);

      expect(await tenantPathStage(ctx)).toBe(false);
      expect(req.path).toBe(seen);
      expect(req.ctx.spaceDeployment?.tenant?.slug).toBe('acme');
    }
  });

  it('leaves a path that names no tenant as it is', async () => {
    const { ctx, req } = contextFor('/pricing', byPath);
    await tenantPathStage(ctx);

    expect(req.path).toBe('/pricing');
    expect(req.ctx.spaceDeployment?.tenant).toBeUndefined();
  });

  // Resolved again from `/orders`, the tenant that `/acme/orders` named would be lost.
  it('is the resolution the deployment middleware goes on with, never one made again from what is left', async () => {
    const { ctx, req, getSpaceDeployment } = contextFor('/acme/orders', byPath);
    await tenantPathStage(ctx);
    const next = vi.fn(() => Promise.resolve());
    const res = { setStatus: vi.fn(), send: vi.fn(), setHeader: vi.fn(), headers: {} };

    await spaceDeploymentMiddleware({ space: { resolve: getSpaceDeployment } }, {})(req, res as never, next);

    expect(getSpaceDeployment).toHaveBeenCalledTimes(1);
    expect(req.ctx.spaceDeployment?.tenant?.slug).toBe('acme');
    expect(next).toHaveBeenCalled();
  });
});
