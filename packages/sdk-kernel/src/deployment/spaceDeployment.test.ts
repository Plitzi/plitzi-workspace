import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

import { describe, expect, it, vi } from 'vitest';

import { spaceDeploymentMiddleware } from './spaceDeployment';
import { buildResponseHelpers } from '../http/buildResponseHelpers';
import { applySecurityHeaders } from '../http/securityHeaders';

import type { RawResponse } from '../http/buildResponseHelpers';
import type { SSRPageAdapters, SSRSpaceDeployment } from '../types';
import type { SSRRequest, SSRResponseHelpers } from '../types';

/**
 * Framing is a per-space question — one static list cannot know which sites a given space's owner allowed — so it
 * is answered here, where the deployment has just been resolved. A published space that any site could wrap in an
 * iframe is how one customer's content ends up presented as somebody else's.
 */

const run = async (deployment: SSRSpaceDeployment, sent: Record<string, string> = {}) => {
  const headers: Record<string, string> = { 'Content-Security-Policy': "frame-ancestors 'none'", ...sent };
  const res = {
    status: 200,
    headers,
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
    removeHeader: (name: string) => {
      const set = Object.keys(headers).find(each => each.toLowerCase() === name.toLowerCase());
      if (set) {
        Reflect.deleteProperty(headers, set);
      }
    },
    setStatus: vi.fn(),
    send: vi.fn(),
    write: vi.fn(),
    end: vi.fn()
  } as unknown as SSRResponseHelpers;

  const req = { ctx: {} } as unknown as SSRRequest;
  const adapters = { space: { resolve: () => Promise.resolve(deployment) } } as unknown as SSRPageAdapters;
  const next = vi.fn(() => Promise.resolve());

  await spaceDeploymentMiddleware(adapters, {})(req, res, next);

  return { headers, next, res };
};

describe('spaceDeploymentMiddleware — framing', () => {
  it('lets the space widen the policy to the domains its owner declared', async () => {
    const { headers, next } = await run({
      spaceId: 42,
      frameAncestors: ["'self'", 'https://ssr-dev.plitzi.com', 'https://acme.com']
    });

    expect(headers['Content-Security-Policy']).toBe(
      "frame-ancestors 'self' https://ssr-dev.plitzi.com https://acme.com"
    );
    expect(next).toHaveBeenCalled();
  });

  // The server-wide header is set before any stage runs and cannot know the space; this one does, so it wins.
  it('overrides the server-wide default rather than appending to it', async () => {
    const { headers } = await run({ spaceId: 42, frameAncestors: ["'self'"] });

    expect(headers['Content-Security-Policy']).toBe("frame-ancestors 'self'");
  });

  // A space whose owner opted into the wildcard is framable anywhere, deliberately — the domains API says so
  // in its response rather than letting it happen quietly.
  it('honours the wildcard a space opted into', async () => {
    const { headers } = await run({ spaceId: 42, frameAncestors: ['*'] });

    expect(headers['Content-Security-Policy']).toBe('frame-ancestors *');
  });

  // A domain's own sites are added to the space's, and frame its pages there alone.
  it('adds the sites a domain lets frame it to those of its space', async () => {
    const domain = { frameAncestors: ['https://shop.example', 'https://acme.com'] };

    expect((await run({ spaceId: 42, security: domain })).headers['Content-Security-Policy']).toBe(
      "frame-ancestors 'self' https://shop.example https://acme.com"
    );
    expect(
      (await run({ spaceId: 42, frameAncestors: ["'self'", 'https://acme.com'], security: domain })).headers[
        'Content-Security-Policy'
      ]
    ).toBe("frame-ancestors 'self' https://acme.com https://shop.example");
  });

  /**
   * A tenant's own site frames its pages — a salon's booking in the salon's website — and no other tenant's: the sites
   * it keeps are added to its space's and its domain's, for its pages alone.
   */
  it('adds the sites a tenant lets frame its pages, for its pages alone', async () => {
    const tenant = {
      id: '2',
      slug: 'lola',
      name: 'Lola',
      version: 'v1',
      brand: {},
      addressedBy: 'path' as const,
      frameAncestors: ['https://lolanails.example']
    };

    expect((await run({ spaceId: 42, tenant })).headers['Content-Security-Policy']).toBe(
      "frame-ancestors 'self' https://lolanails.example"
    );
    expect(
      (await run({ spaceId: 42, tenant: { ...tenant, frameAncestors: [] } })).headers['Content-Security-Policy']
    ).toBe("frame-ancestors 'none'");
  });

  it('leaves the default alone when the consumer resolves no policy', async () => {
    const { headers } = await run({ spaceId: 42 });

    expect(headers['Content-Security-Policy']).toBe("frame-ancestors 'none'");
  });

  it('answers the request and sets nothing when the space does not resolve', async () => {
    const { next, res } = await run({ error: { code: 404, message: 'Space not found' } });

    expect(next).not.toHaveBeenCalled();
    expect(res.setStatus).toHaveBeenCalledWith(404);
  });
});

describe('spaceDeploymentMiddleware — a host’s own headers', () => {
  // The server's default is kept by the name it was set with: a host saying the same header in another case replaces it.
  it('sets them over the server’s, whatever the case of their name', async () => {
    const { headers } = await run(
      { spaceId: 42, security: { headers: { 'referrer-policy': 'no-referrer', 'X-Robots-Tag': 'noindex' } } },
      { 'Referrer-Policy': 'strict-origin-when-cross-origin' }
    );

    expect(headers['X-Robots-Tag']).toBe('noindex');
    expect(Object.entries(headers).filter(([name]) => name.toLowerCase() === 'referrer-policy')).toEqual([
      ['referrer-policy', 'no-referrer']
    ]);
  });
});

/** Over Node's own response: its `getHeaders()` is a copy, so what was "deleted" from it was sent all the same. */
describe('spaceDeploymentMiddleware — https on a domain', () => {
  const sentFor = async (hsts: 'off' | 'host' | 'subdomains') => {
    const raw = new ServerResponse(new IncomingMessage(new Socket()));
    const res = buildResponseHelpers(raw as RawResponse);
    const req = { ctx: {}, protocol: 'https', hostname: 'shop.example' } as unknown as SSRRequest;
    applySecurityHeaders(req, res, {}, 443);
    const adapters = {
      space: { resolve: () => Promise.resolve({ spaceId: 42, security: { hsts } }) }
    } as unknown as SSRPageAdapters;
    await spaceDeploymentMiddleware(adapters, {})(req, res, () => Promise.resolve());

    return raw.getHeader('strict-transport-security');
  };

  it('sends what the owner chose, and nothing at all when they turned it off', async () => {
    expect(await sentFor('subdomains')).toBe('max-age=31536000; includeSubDomains');
    expect(await sentFor('host')).toBe('max-age=31536000');
    expect(await sentFor('off')).toBeUndefined();
  });
});
