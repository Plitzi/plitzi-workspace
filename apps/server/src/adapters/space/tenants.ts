import { TENANT_SLUG } from '@plitzi/sdk-shared/tenants';

import type { SpaceCache, SpaceRefusal, SpaceResolution } from './types';
import type { ActionTenantStore } from '@plitzi/sdk-actions';
import type { SSRRequest, SSRTenant } from '@plitzi/sdk-kernel/types';
import type { Environment, SSRUser } from '@plitzi/sdk-shared';
import type { TenantAddressing, TenantStatus } from '@plitzi/sdk-shared/tenants';

/** A tenant as the deployment keeps it. `brand` is as stored: the page reads it against the space's contract. */
export interface TenantRecord {
  /**
   * Its own for good: never given to another tenant, even once this one is gone. Its data — `kv`, lists, jobs, realtime
   * topics, sealed values — is kept under it, so a store that gives an id out again (a counter kept in memory, an
   * autoincrement a database reuses) hands the new tenant the old one's bookings and clients. A UUID is safe.
   */
  id: string;
  slug: string;
  name: string;
  /** Only an `active` one is served: any other answers the space's 404 at every address it has. */
  status: TenantStatus;
  brand: Record<string, unknown>;
  /** The plan it was given; none, the contract's default. */
  plan?: string | null;
  /** The sites that may frame its pages — its own website embedding them; none, no site of its own. */
  embedSites?: string[];
  /** Changes whenever the tenant does — its name, its brand, its status, its plan, the sites that frame it. */
  version: string;
}

/** How a space serves tenants: the deployment's, as its domains are, never the document's. */
export interface Tenancy {
  /** How a request may name a tenant of this space. One left out is a 404 when a request uses it. */
  addressing: TenantAddressing[];
  /** A request that names no tenant is a 404, rather than the space's own pages (its landing, its sign-up). */
  required?: boolean;
  /**
   * What a tenant's own addresses — its domain, its sub-domains — serve. Absent, what the address serves: the
   * platform's free sub-domain serves the draft, and a tenant's address is not where the draft goes.
   */
  serves?: { environment: Environment; revision?: number };
}

/**
 * Where a deployment's tenants are: two reads, both on every request of a space that serves tenants, both read through
 * the resolution's cache. What a store is — the platform's tables, the customer's database, a self-hoster's own — is
 * the deployment's; the rules here are the same for all of them.
 */
export interface TenantDirectory {
  /** How the space serves tenants, or nothing for a space that serves none. */
  tenancyOf: (spaceId: number) => Promise<Tenancy | undefined>;
  /**
   * The space's tenant of that slug in that environment, whatever its status — each environment keeps its own: a
   * tenant made in staging is never production's.
   */
  find: (spaceId: number, slug: string, environment: Environment) => Promise<TenantRecord | undefined>;
  /**
   * The slug of the tenant a host is the own domain of — a verified one alone — for a deployment that resolves hosts
   * itself (a project's server): absent, a tenant is reached by its path and its sub-domain only.
   */
  findByDomain?: (spaceId: number, host: string, environment: Environment) => Promise<string | undefined>;
  /**
   * A tenant's brand as its pages read it, from the brand `find` kept — run on every request, after the cache: a store
   * that seals a person's data keeps it sealed in `find`'s answer, so the cache never holds it in the clear, and opens
   * it here. Absent, the brand is used as `find` gave it.
   */
  open?: (spaceId: number, brand: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

/** What a resolver that read the tenant off the host says of it; the tenant itself is read after, the same way for all. */
export interface TenantHint {
  slug: string;
  addressedBy: Exclude<TenantAddressing, 'path'>;
}

const TENANCY_PREFIX = 'space:tenancy:v1:';
const TENANT_PREFIX = 'space:tenant:v1:';

/** What the cache keeps for "no such tenant" — a path is asked about on every page of a space, and most are pages. */
type Kept<T> = { value: T } | { none: true };

const UNAVAILABLE: SpaceRefusal = { refuse: { code: 503, message: 'Temporarily unavailable' } };

const NOT_FOUND: SpaceRefusal = { refuse: { code: 404, message: 'Space not found' } };

/** The route's first segment, when it is shaped as a slug. */
const firstSegment = (path: string): string | undefined => {
  const segment = /^\/([^/]+)/.exec(path)?.[1];

  return segment !== undefined && TENANT_SLUG.test(segment) ? segment : undefined;
};

export type TenantStep = { tenant?: SSRTenant; serves?: Tenancy['serves'] } | SpaceRefusal;

/**
 * The tenant of a request, after its space: the one its host named (a hint a resolver left), else — where the space
 * is reached by path — the one its route's first segment names, else none.
 *
 * Never from anything the request carries: a query, a header or a body names no tenant. A tenant that does not exist
 * or is suspended is the space's 404 at every address it had, the same answer as for an address nobody ever used; a
 * store that cannot be read is a 503, never a guess — not another tenant, not the space's own pages.
 */
export const createTenantStep = ({
  directory,
  cache,
  ttlSeconds,
  onError
}: {
  directory: TenantDirectory;
  cache?: SpaceCache;
  ttlSeconds: number;
  onError?: (error: unknown, req?: SSRRequest) => void;
}) => {
  const kept = async <T>(key: string, read: () => Promise<T | undefined>): Promise<T | undefined> => {
    if (cache) {
      try {
        const raw = await cache.get(key);
        if (raw !== undefined) {
          const entry = JSON.parse(raw) as Kept<T>;

          return 'none' in entry ? undefined : entry.value;
        }
      } catch (error: unknown) {
        // A cache that is down is a slow tenant, not a wrong one: read the store.
        onError?.(error);
      }
    }

    const value = await read();
    if (cache) {
      const entry: Kept<T> = value === undefined ? { none: true } : { value };
      try {
        await cache.set(key, JSON.stringify(entry), ttlSeconds);
      } catch (error: unknown) {
        onError?.(error);
      }
    }

    return value;
  };

  const tenancyOf = (spaceId: number) =>
    kept(`${TENANCY_PREFIX}${String(spaceId)}`, () => directory.tenancyOf(spaceId));

  const find = (spaceId: number, slug: string, environment: Environment) =>
    kept(`${TENANT_PREFIX}${String(spaceId)}:${environment}:${slug}`, () => directory.find(spaceId, slug, environment));

  const asTenant = async (
    spaceId: number,
    record: TenantRecord,
    addressedBy: TenantAddressing,
    basePath?: string
  ): Promise<SSRTenant> => ({
    id: record.id,
    slug: record.slug,
    name: record.name,
    version: record.version,
    brand: directory.open ? await directory.open(spaceId, record.brand) : record.brand,
    ...(record.plan ? { plan: record.plan } : {}),
    addressedBy,
    ...(basePath === undefined ? {} : { basePath }),
    ...(record.embedSites?.length ? { frameAncestors: record.embedSites } : {})
  });

  const step = async (resolution: SpaceResolution, req: SSRRequest): Promise<TenantStep> => {
    const hint = resolution.tenantHint;
    const tenancy = await tenancyOf(resolution.spaceId);
    if (hint) {
      if (!tenancy?.addressing.includes(hint.addressedBy)) {
        return NOT_FOUND;
      }

      // A tenant's own address serves what the tenancy says, and reads that environment's tenants.
      const record = await find(
        resolution.spaceId,
        hint.slug,
        tenancy.serves?.environment ?? resolution.environment ?? 'main'
      );

      return record?.status === 'active'
        ? {
            tenant: await asTenant(resolution.spaceId, record, hint.addressedBy),
            ...(tenancy.serves ? { serves: tenancy.serves } : {})
          }
        : NOT_FOUND;
    }

    if (!tenancy) {
      return {};
    }

    const segment = tenancy.addressing.includes('path') ? firstSegment(req.path) : undefined;
    const record =
      segment === undefined ? undefined : await find(resolution.spaceId, segment, resolution.environment ?? 'main');
    // Waiting, turned down or stopped: its addresses are nobody's page — never the space's own under its path.
    if (record && record.status !== 'active') {
      return NOT_FOUND;
    }

    if (record) {
      return { tenant: await asTenant(resolution.spaceId, record, 'path', `/${record.slug}`) };
    }

    return tenancy.required ? NOT_FOUND : {};
  };

  return {
    step: async (resolution: SpaceResolution, req: SSRRequest): Promise<TenantStep> => {
      try {
        return await step(resolution, req);
      } catch (error: unknown) {
        onError?.(error, req);

        return UNAVAILABLE;
      }
    },
    invalidate: {
      tenancy: async (spaceId: number): Promise<void> => {
        await cache?.delete(`${TENANCY_PREFIX}${String(spaceId)}`);
      },
      tenant: async (spaceId: number, slug: string, environment: Environment): Promise<void> => {
        await cache?.delete(`${TENANT_PREFIX}${String(spaceId)}:${environment}:${slug}`);
      }
    }
  };
};

/**
 * A deployment's tenants, as the server reaches them (`adapters.tenants`): the directory a request's tenant
 * resolves through, the store the `tenant.*` tasks write, and who of a tenant's people holds what on its pages — asked
 * before `adapters.users.access`. `createFileTenants` answers one over a JSON file.
 */
export type TenantsAdapter = {
  directory: TenantDirectory;
  /** Where the `tenant.*` tasks write — none, and tenants are only read here: kept and changed somewhere else. */
  store?: ActionTenantStore;
  /**
   * A person as a tenant's page knows them: the roles they hold in it, and what those give. Those the deployment's
   * accounts keep with the person (`user.tenants[slug]`, from `accounts.loadAccess`) count as its members' do —
   * `createFileTenants` reads both; without `access`, neither is read.
   */
  access?: (user: SSRUser, req: Pick<SSRRequest, 'ctx'>) => Promise<SSRUser>;
};
