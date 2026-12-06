import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

import { MAINTENANCE_COPY_PATH } from '@plitzi/sdk-shared/navigation';

/**
 * The copy of a space's maintenance page an edge keeps (`/_plitzi/maintenance`, 200 and cacheable while the space is
 * open) dropped where it is kept, so the next one is the space's as it is now: what a publish, a rollback or a release
 * asks of every layer in front — an nginx, CloudFront, Cloud CDN, Cloudflare. Each layer is a purger, told by the
 * deployment's environment (`edgePurgersFromEnv`), and none of them stops what asked: a purge that fails is said, and the
 * copy is the server's again within its `s-maxage` regardless.
 */
export type EdgePurger = {
  /** How it is said: `nginx`, `cloudflare`, `cloudfront`, `gcp`. */
  name: string;
  /** Drops the copy each host keeps; rejects, saying why, when the layer refused. */
  purge: (hosts: readonly string[]) => Promise<void>;
};

/** What a purge did, layer by layer. */
export type EdgePurgeOutcome = { purged: string[]; failed: { name: string; error: string }[] };

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * nginx (a VM, ingress-nginx, F5 NGINX Ingress) keeps the copy with `proxy_cache` and refreshes it for a request that
 * says so (`proxy_cache_bypass` on `X-Plitzi-Refresh`, allowed from inside only — the README's recipe): each host's copy
 * asked again through it, as that host, the answer replacing what it kept.
 */
export const nginxRefresh = ({ via, header = 'X-Plitzi-Refresh' }: { via: string; header?: string }): EdgePurger => {
  const base = new URL(via);
  const ask = (host: string): Promise<number> =>
    new Promise((resolve, reject) => {
      const send = base.protocol === 'https:' ? httpsRequest : httpRequest;
      const asked = send(
        base,
        {
          method: 'GET',
          path: MAINTENANCE_COPY_PATH,
          // As the visitor's request reaches it: the space is told by its host, and it came over https.
          headers: { host, [header]: '1', 'x-forwarded-proto': 'https' },
          timeout: 10_000
        },
        response => {
          response.resume();
          resolve(response.statusCode ?? 0);
        }
      );
      asked.on('timeout', () => asked.destroy(new Error(`${base.origin} answered nothing in 10 s`)));
      asked.on('error', reject);
      asked.end();
    });

  return {
    name: 'nginx',
    purge: async hosts => {
      const answers = await Promise.all(hosts.map(async host => [host, await ask(host)] as const));
      const refused = answers.filter(([, status]) => status !== 200);
      if (refused.length > 0) {
        throw new Error(
          `${refused.map(([host, status]) => `${host} ${String(status)}`).join(', ')} — the copy is answered 200 while a space is open: one under maintenance keeps none, which is right`
        );
      }
    }
  };
};

/** At most this many addresses a Cloudflare purge takes at once (every plan's). */
const CLOUDFLARE_BATCH = 30;

/** Cloudflare: the copy's address on each host purged from the zone's cache — a Worker's `caches.default` included. */
export const cloudflarePurge = ({
  zoneId,
  token,
  fetchImpl = fetch
}: {
  zoneId: string;
  token: string;
  fetchImpl?: typeof fetch;
}): EdgePurger => ({
  name: 'cloudflare',
  purge: async hosts => {
    const files = hosts.map(host => `https://${host}${MAINTENANCE_COPY_PATH}`);
    for (let start = 0; start < files.length; start += CLOUDFLARE_BATCH) {
      const answer = await fetchImpl(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ files: files.slice(start, start + CLOUDFLARE_BATCH) })
      });
      if (!answer.ok) {
        throw new Error(`Cloudflare answered ${String(answer.status)}: ${(await answer.text()).slice(0, 200)}`);
      }
    }
  }
});

/** A module a purger loads when it is used — an SDK the deployment installs only where it runs on that cloud. */
type Load = (specifier: string) => Promise<unknown>;

// A variable, so no bundler goes looking for an SDK the deployment did not install.
const loadModule: Load = specifier => import(specifier);

const loaded = async <T>(load: Load, specifier: string, has: (module: unknown) => module is T): Promise<T> => {
  let module: unknown;
  try {
    module = await load(specifier);
  } catch {
    throw new Error(`${specifier} is not installed beside @plitzi/sdk-server: install it where the deployment runs`);
  }

  if (!has(module)) {
    throw new Error(`${specifier} does not export what is asked of it: install a current version`);
  }

  return module;
};

type CloudFrontModule = {
  CloudFrontClient: new (config: Record<string, unknown>) => { send: (command: unknown) => Promise<unknown> };
  CreateInvalidationCommand: new (input: Record<string, unknown>) => unknown;
};

const isCloudFront = (module: unknown): module is CloudFrontModule =>
  typeof module === 'object' &&
  module !== null &&
  'CloudFrontClient' in module &&
  'CreateInvalidationCommand' in module &&
  typeof module.CloudFrontClient === 'function' &&
  typeof module.CreateInvalidationCommand === 'function';

/**
 * CloudFront: one invalidation of the copy's path, which drops every host's (its cache key holds the host), with the
 * credentials the AWS SDK finds where it runs (`@aws-sdk/client-cloudfront`, installed beside the server).
 */
export const cloudFrontInvalidate = ({
  distributionId,
  load = loadModule
}: {
  distributionId: string;
  load?: Load;
}): EdgePurger => ({
  name: 'cloudfront',
  purge: async () => {
    const { CloudFrontClient, CreateInvalidationCommand } = await loaded(
      load,
      '@aws-sdk/client-cloudfront',
      isCloudFront
    );
    await new CloudFrontClient({}).send(
      new CreateInvalidationCommand({
        DistributionId: distributionId,
        InvalidationBatch: {
          CallerReference: `plitzi-maintenance-${String(Date.now())}`,
          Paths: { Quantity: 1, Items: [MAINTENANCE_COPY_PATH] }
        }
      })
    );
  }
});

type ComputeModule = {
  UrlMapsClient: new () => { invalidateCache: (request: Record<string, unknown>) => Promise<unknown> };
};

const isCompute = (module: unknown): module is ComputeModule =>
  typeof module === 'object' &&
  module !== null &&
  'UrlMapsClient' in module &&
  typeof module.UrlMapsClient === 'function';

/**
 * Google Cloud CDN: the copy's path invalidated on each host of the load balancer's URL map, with the credentials the
 * Google SDK finds where it runs (`@google-cloud/compute`, installed beside the server).
 */
export const googleCloudInvalidate = ({
  project,
  urlMap,
  load = loadModule
}: {
  project: string;
  urlMap: string;
  load?: Load;
}): EdgePurger => ({
  name: 'gcp',
  purge: async hosts => {
    const { UrlMapsClient } = await loaded(load, '@google-cloud/compute', isCompute);
    const client = new UrlMapsClient();
    await Promise.all(
      hosts.map(host =>
        client.invalidateCache({
          project,
          urlMap,
          cacheInvalidationRuleResource: { path: MAINTENANCE_COPY_PATH, host }
        })
      )
    );
  }
});

/** The variables each layer is told by, beside `PLITZI_EDGE_PURGE` — the layers, in the order they are purged. */
export const EDGE_PURGE_ENV = {
  layers: 'PLITZI_EDGE_PURGE',
  nginx: { via: 'PLITZI_EDGE_NGINX_URL' },
  cloudflare: { zoneId: 'PLITZI_EDGE_CLOUDFLARE_ZONE', token: 'PLITZI_EDGE_CLOUDFLARE_TOKEN' },
  cloudfront: { distributionId: 'PLITZI_EDGE_CLOUDFRONT_DISTRIBUTION' },
  gcp: { project: 'PLITZI_EDGE_GCP_PROJECT', urlMap: 'PLITZI_EDGE_GCP_URL_MAP' }
} as const;

type Env = Readonly<Record<string, string | undefined>>;

/**
 * The layers a deployment's environment names (`PLITZI_EDGE_PURGE=nginx,cloudflare`), each with what it needs — none
 * where it names none. A layer it cannot build is refused, naming the variable to set: a purge configured wrong must not
 * read as a purge that worked.
 */
export const edgePurgersFromEnv = (env: Env): EdgePurger[] => {
  const needed = (name: string): string => {
    const value = env[name]?.trim();
    if (!value) {
      throw new Error(`${EDGE_PURGE_ENV.layers} names a layer that needs ${name}: set it`);
    }

    return value;
  };
  const layers = (env[EDGE_PURGE_ENV.layers] ?? '')
    .split(',')
    .map(layer => layer.trim().toLowerCase())
    .filter(Boolean);

  return layers.map(layer => {
    switch (layer) {
      case 'nginx':
        return nginxRefresh({ via: needed(EDGE_PURGE_ENV.nginx.via) });
      case 'cloudflare':
        return cloudflarePurge({
          zoneId: needed(EDGE_PURGE_ENV.cloudflare.zoneId),
          token: needed(EDGE_PURGE_ENV.cloudflare.token)
        });
      case 'cloudfront':
        return cloudFrontInvalidate({ distributionId: needed(EDGE_PURGE_ENV.cloudfront.distributionId) });
      case 'gcp':
        return googleCloudInvalidate({
          project: needed(EDGE_PURGE_ENV.gcp.project),
          urlMap: needed(EDGE_PURGE_ENV.gcp.urlMap)
        });
      default:
        throw new Error(
          `${EDGE_PURGE_ENV.layers} names "${layer}", which is none of nginx, cloudflare, cloudfront, gcp`
        );
    }
  });
};

/**
 * Every host's copy dropped from every layer, each layer on its own: one that fails is said in the outcome and the
 * others go on. Never rejects — what asked (a publish) has already happened.
 */
export const purgeMaintenanceCopies = async (
  purgers: readonly EdgePurger[],
  hosts: readonly string[]
): Promise<EdgePurgeOutcome> => {
  const outcome: EdgePurgeOutcome = { purged: [], failed: [] };
  const unique = [...new Set(hosts.map(host => host.split(':')[0].toLowerCase()).filter(Boolean))];
  if (unique.length === 0) {
    return outcome;
  }

  for (const purger of purgers) {
    try {
      await purger.purge(unique);
      outcome.purged.push(purger.name);
    } catch (error) {
      outcome.failed.push({ name: purger.name, error: messageOf(error) });
    }
  }

  return outcome;
};
