import { createServer } from 'node:http';

import { afterAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import {
  cloudflarePurge,
  cloudFrontInvalidate,
  edgePurgersFromEnv,
  googleCloudInvalidate,
  nginxRefresh,
  purgeMaintenanceCopies
} from './purge';

/** An nginx in miniature: what each refresh asked, and the status each host's copy answers. */
const asked: { host?: string; refresh?: string; proto?: string; path?: string }[] = [];
const PORT = await unusedPort();
const nginx = createServer((req, res) => {
  asked.push({
    host: req.headers.host,
    refresh: req.headers['x-plitzi-refresh'] as string | undefined,
    proto: req.headers['x-forwarded-proto'] as string | undefined,
    path: req.url
  });
  res.statusCode = req.headers.host === 'closed.example' ? 503 : 200;
  res.end('copy');
});
await new Promise<void>(resolve => nginx.listen(PORT, '127.0.0.1', resolve));
afterAll(() => new Promise<void>(resolve => nginx.close(() => resolve())));

describe('the copy of a maintenance page, dropped where an edge keeps it', () => {
  it('asks nginx for each host’s copy again, as that host, saying it refreshes', async () => {
    asked.length = 0;
    await nginxRefresh({ via: `http://127.0.0.1:${String(PORT)}` }).purge(['bakery.example', 'cafe.example']);

    expect(asked).toEqual([
      { host: 'bakery.example', refresh: '1', proto: 'https', path: '/_plitzi/maintenance' },
      { host: 'cafe.example', refresh: '1', proto: 'https', path: '/_plitzi/maintenance' }
    ]);
    await expect(nginxRefresh({ via: `http://127.0.0.1:${String(PORT)}` }).purge(['closed.example'])).rejects.toThrow(
      /closed\.example 503/
    );
  });

  it('purges each host’s address from Cloudflare, thirty at a time', async () => {
    const fetchImpl = vi.fn<typeof fetch>(() => Promise.resolve(new Response('{}', { status: 200 })));
    // What each purge sent: the body is the JSON text the purger wrote.
    const sentFiles = (call: number): string[] =>
      (JSON.parse(fetchImpl.mock.calls[call][1]?.body as string) as { files: string[] }).files;
    const hosts = Array.from({ length: 31 }, (_, index) => `s${String(index)}.example`);

    await cloudflarePurge({ zoneId: 'zone', token: 'secret', fetchImpl }).purge(hosts);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.cloudflare.com/client/v4/zones/zone/purge_cache');
    expect(init?.headers).toMatchObject({ authorization: 'Bearer secret' });
    expect(sentFiles(0)).toHaveLength(30);
    expect(sentFiles(1)).toEqual(['https://s30.example/_plitzi/maintenance']);

    const refused = vi.fn<typeof fetch>(() => Promise.resolve(new Response('bad token', { status: 403 })));
    await expect(
      cloudflarePurge({ zoneId: 'zone', token: 'x', fetchImpl: refused }).purge(['a.example'])
    ).rejects.toThrow('Cloudflare answered 403: bad token');
  });

  it('invalidates the path on CloudFront once, and each host on Google Cloud, with their own SDKs', async () => {
    const sent: unknown[] = [];
    const cloudfront = {
      CloudFrontClient: class {
        send(command: unknown) {
          sent.push(command);

          return Promise.resolve({});
        }
      },
      CreateInvalidationCommand: class {
        constructor(readonly input: Record<string, unknown>) {}
      }
    };
    await cloudFrontInvalidate({ distributionId: 'E123', load: () => Promise.resolve(cloudfront) }).purge([
      'a.example',
      'b.example'
    ]);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      input: { DistributionId: 'E123', InvalidationBatch: { Paths: { Quantity: 1, Items: ['/_plitzi/maintenance'] } } }
    });

    const invalidated: unknown[] = [];
    const compute = {
      UrlMapsClient: class {
        invalidateCache(request: unknown) {
          invalidated.push(request);

          return Promise.resolve([{}]);
        }
      }
    };
    await googleCloudInvalidate({ project: 'p', urlMap: 'spaces', load: () => Promise.resolve(compute) }).purge([
      'a.example'
    ]);
    expect(invalidated).toEqual([
      {
        project: 'p',
        urlMap: 'spaces',
        cacheInvalidationRuleResource: { path: '/_plitzi/maintenance', host: 'a.example' }
      }
    ]);

    await expect(
      cloudFrontInvalidate({ distributionId: 'E1', load: () => Promise.reject(new Error('missing')) }).purge(['a'])
    ).rejects.toThrow('@aws-sdk/client-cloudfront is not installed beside @plitzi/sdk-server');
  });

  it('is told by the environment, refusing a layer it cannot build, naming what to set', () => {
    expect(edgePurgersFromEnv({})).toEqual([]);
    expect(
      edgePurgersFromEnv({
        PLITZI_EDGE_PURGE: 'nginx, Cloudflare',
        PLITZI_EDGE_NGINX_URL: 'http://ingress',
        PLITZI_EDGE_CLOUDFLARE_ZONE: 'z',
        PLITZI_EDGE_CLOUDFLARE_TOKEN: 't'
      }).map(purger => purger.name)
    ).toEqual(['nginx', 'cloudflare']);
    expect(() => edgePurgersFromEnv({ PLITZI_EDGE_PURGE: 'cloudfront' })).toThrow(
      'needs PLITZI_EDGE_CLOUDFRONT_DISTRIBUTION: set it'
    );
    expect(() => edgePurgersFromEnv({ PLITZI_EDGE_PURGE: 'akamai' })).toThrow(
      'none of nginx, cloudflare, cloudfront, gcp'
    );
  });

  it('drops every host from every layer, one that fails said beside the others, and never rejects', async () => {
    const done = vi.fn(() => Promise.resolve());
    const outcome = await purgeMaintenanceCopies(
      [
        { name: 'nginx', purge: () => Promise.reject(new Error('ingress away')) },
        { name: 'cloudflare', purge: done }
      ],
      ['Bakery.example:443', 'bakery.example', '']
    );

    expect(outcome).toEqual({ purged: ['cloudflare'], failed: [{ name: 'nginx', error: 'ingress away' }] });
    expect(done).toHaveBeenCalledWith(['bakery.example']);
    expect(await purgeMaintenanceCopies([{ name: 'nginx', purge: done }], [])).toEqual({ purged: [], failed: [] });
  });
});
