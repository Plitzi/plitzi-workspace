import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { isSealed } from '@plitzi/sdk-kernel/sealing';
import { visitorAccess } from '@plitzi/sdk-shared/auth';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { Tenancy, TenantDirectory, TenantRecord, TenantsAdapter } from './tenants';
import type { ActionTenantRecord, ActionTenantStore, TenantScope } from '@plitzi/sdk-actions';
import type { PersonalSealing } from '@plitzi/sdk-kernel/sealing';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Environment, SpaceRevision, SSRUser } from '@plitzi/sdk-shared';
import type {
  TakenTenant,
  TenantBilling,
  TenantDomainView,
  TenantsContract,
  TenantStatus,
  TenantSuspension
} from '@plitzi/sdk-shared/tenants';

/**
 * A deployment's tenants in one JSON file — what a project served by `plitzi serve` keeps them in, and a
 * small self-hosted deployment may too: the directory the page server resolves a request's tenant through, the store
 * the `tenant.*` tasks write to, and who of a tenant's people holds what (`access`). One process writes it; a
 * deployment with several, or with many writes, keeps its tenants in its database behind the same two interfaces.
 *
 * A brand field the contract marks personal is sealed when `sealing` is given; without it the file holds it as it is —
 * the deployment's choice, said once when such a value is written. Each environment of a space keeps its own tenants:
 * a tenant made in staging is never production's.
 */

type StoredTenant = {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  brand: Record<string, unknown>;
  /** The plan the space's people put it on; none, the contract's default. */
  plan?: string | null;
  /** Its secrets, sealed when the store seals: read only by a step whose credential is the tenant. */
  secrets?: Record<string, string>;
  /** Its subscription to a priced plan, as its provider last said (`tenant.planConfirm`). */
  billing?: TenantBilling | null;
  suspension?: TenantSuspension | null;
  version: number;
  domains: { domain: string; verified: boolean }[];
  /** The sites that may frame its pages (`tenant.setEmbedSites`); none, no site of its own. */
  embedSites?: string[];
  members: { accountId: string; role: string }[];
  invites: { email: string; role: string }[];
};

type StoredSpace = { tenancy?: Tenancy; environments: Partial<Record<Environment, StoredTenant[]>> };

type Stored = { next: number; spaces: Partial<Record<string, StoredSpace>> };

export type FileTenantsConfig = {
  /** The JSON file: made on the first write. */
  file: string;
  /**
   * The space's `settings.tenants` as of a revision — what `access` reads the roles a person holds from. A run reads it
   * off the space's document itself: the store never says it.
   */
  contract: (spaceId: number, at?: SpaceRevision) => Promise<TenantsContract | undefined>;
  /** How a space serves its tenants when the file says nothing of it; none, the space serves none. */
  tenancy?: (spaceId: number) => Tenancy | undefined;
  /** Seals the brand's personal fields and the invitations' addresses (`personalSealing` of `@plitzi/sdk-kernel`). */
  sealing?: PersonalSealing;
  /** Where what it would rather say is said: a personal value kept unsealed. */
  log?: (message: string) => void;
  /**
   * An account's address, by its id — what `tenant.notify` writes to a tenant's people at. This file keeps who holds a
   * role, not who they are; none, and a tenant's people are nobody it can write to.
   */
  emailOf?: (accountId: string) => Promise<string | undefined>;
  /**
   * What the file starts with while there is none: tenants a space was taken out of Plitzi with (`TakenTenant`), in one
   * environment of it — served as they are, with nobody holding a role in them, until the first write keeps them.
   */
  taken?: { spaceId: number; environment: Environment; tenants: readonly TakenTenant[] };
};

/** The tenants kept in one file: `adapters.tenants`' shape (`TenantsAdapter`), all of it — every group of the store. */
export type FileTenants = Required<Omit<TenantsAdapter, 'store'>> & { store: Required<ActionTenantStore> };

const EMPTY: Stored = { next: 1, spaces: {} };

/** The file as it starts: the tenants taken out of Plitzi, numbered from 1, or nothing. */
const startingWith = (taken: FileTenantsConfig['taken']): Stored => {
  if (!taken || taken.tenants.length === 0) {
    return EMPTY;
  }

  const tenants = taken.tenants.map(({ slug, name, status, brand, plan, suspension }, index): StoredTenant => ({
    id: String(index + 1),
    slug,
    name,
    status,
    brand: { ...brand },
    plan,
    suspension,
    version: 1,
    domains: [],
    members: [],
    invites: []
  }));

  return {
    next: tenants.length + 1,
    spaces: { [String(taken.spaceId)]: { environments: { [taken.environment]: tenants } } }
  };
};

const asStored = (value: unknown): Stored =>
  isRecord(value) && typeof value.next === 'number' && isRecord(value.spaces) ? (value as Stored) : EMPTY; // A file this store wrote: its own shape.

export const createFileTenants = ({
  file,
  contract,
  tenancy,
  sealing,
  log,
  emailOf,
  taken
}: FileTenantsConfig): FileTenants => {
  const initial = startingWith(taken);
  let held: { mtimeMs: number; size: number; value: Stored } | undefined;
  let saidUnsealed = false;

  const read = (): Stored => {
    try {
      const { mtimeMs, size } = statSync(file);
      if (held?.mtimeMs === mtimeMs && held.size === size) {
        return held.value;
      }

      const value = asStored(JSON.parse(readFileSync(file, 'utf-8')) as unknown);
      held = { mtimeMs, size, value };

      return value;
    } catch (error: unknown) {
      if (isRecord(error) && error.code === 'ENOENT') {
        return initial;
      }

      throw error;
    }
  };

  /** Read, changed and written whole — renamed into place, so a reader never sees half of it. */
  const write = <T>(change: (stored: Stored) => T): T => {
    const stored = structuredClone(read());
    const answer = change(stored);
    mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.${String(process.pid)}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(stored, null, 2)}\n`);
    renameSync(temporary, file);
    held = undefined;

    return answer;
  };

  /** One environment's tenants of a space, made where the file has none yet. */
  const tenantsIn = (stored: Stored, { spaceId, environment }: TenantScope): StoredTenant[] => {
    const key = String(spaceId);
    const space = stored.spaces[key] ?? { environments: {} };
    stored.spaces[key] = space;
    const tenants = space.environments[environment] ?? [];
    space.environments[environment] = tenants;

    return tenants;
  };

  const tenantsOf = ({ spaceId, environment }: TenantScope): StoredTenant[] =>
    read().spaces[String(spaceId)]?.environments[environment] ?? [];

  const sealed = (value: string): string => {
    if (sealing) {
      return sealing.seal(value);
    }

    if (!saidUnsealed) {
      saidUnsealed = true;
      log?.(`[tenants] ${file} keeps personal data unsealed: give createFileTenants a sealing to seal it`);
    }

    return value;
  };

  const opened = (brand: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries(brand).map(([key, value]) => [key, sealing && isSealed(value) ? sealing.open(value) : value])
    );

  const recordOf = (tenant: StoredTenant): ActionTenantRecord => ({
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    status: tenant.status,
    brand: opened(tenant.brand),
    plan: tenant.plan ?? null,
    secrets: Object.keys(tenant.secrets ?? {}),
    // Proven by whoever runs the deployment, who points the domain at it and marks it `verified` here: a domain the
    // deployment already answers on — its own — is not a tenant's to claim by naming it.
    domains: tenant.domains.map((domain): TenantDomainView => ({ domain: domain.domain, verified: domain.verified })),
    embedSites: tenant.embedSites ?? [],
    billing: tenant.billing ?? null,
    suspension: tenant.status === 'suspended' ? (tenant.suspension ?? null) : null
  });

  const tenantIn = (stored: Stored, scope: TenantScope, tenantId: string): StoredTenant => {
    const tenant = tenantsIn(stored, scope).find(entry => entry.id === tenantId);
    if (!tenant) {
      throw new Error('The tenant is gone');
    }

    return tenant;
  };

  const directory: TenantDirectory = {
    tenancyOf: spaceId => Promise.resolve(read().spaces[String(spaceId)]?.tenancy ?? tenancy?.(spaceId)),
    // A tenant's own domain serves it once whoever runs the deployment marked it `verified` — never on its word alone.
    findByDomain: (spaceId, host, environment) =>
      Promise.resolve(
        tenantsOf({ spaceId, environment }).find(entry =>
          entry.domains.some(domain => domain.verified && domain.domain === host.toLowerCase())
        )?.slug
      ),
    find: (spaceId, slug, environment) => {
      const tenant = tenantsOf({ spaceId, environment }).find(entry => entry.slug === slug);

      return Promise.resolve(
        tenant
          ? ({
              id: tenant.id,
              slug: tenant.slug,
              name: tenant.name,
              status: tenant.status,
              brand: tenant.brand,
              ...(tenant.plan ? { plan: tenant.plan } : {}),
              ...(tenant.embedSites?.length ? { embedSites: tenant.embedSites } : {}),
              version: String(tenant.version)
            } satisfies TenantRecord)
          : undefined
      );
    },
    open: (_spaceId, brand) => Promise.resolve(opened(brand))
  };

  const store: Required<ActionTenantStore> = {
    create: (scope, { slug, name, status }, owner) =>
      Promise.resolve(
        write(stored => {
          const tenants = tenantsIn(stored, scope);
          if (tenants.some(entry => entry.slug === slug)) {
            return 'taken' as const;
          }

          const tenant: StoredTenant = {
            id: String(stored.next),
            slug,
            name,
            status,
            brand: {},
            version: 1,
            domains: [],
            members: [{ accountId: String(owner.accountId), role: owner.role }],
            invites: []
          };
          stored.next += 1;
          tenants.push(tenant);

          return recordOf(tenant);
        })
      ),
    get: (scope, tenantId) => {
      const tenant = tenantsOf(scope).find(entry => entry.id === tenantId);

      return Promise.resolve(tenant ? recordOf(tenant) : undefined);
    },
    find: (scope, slug) => {
      const tenant = tenantsOf(scope).find(entry => entry.slug === slug);

      return Promise.resolve(tenant ? recordOf(tenant) : undefined);
    },
    list: (scope, { after, limit, status }) => {
      const sorted = [...tenantsOf(scope)]
        .sort((a, b) => a.slug.localeCompare(b.slug))
        .filter(
          tenant => (after === undefined || tenant.slug > after) && (status === undefined || tenant.status === status)
        );
      const page = sorted.slice(0, limit);
      const last = page.at(-1);

      return Promise.resolve({
        tenants: page.map(recordOf),
        ...(sorted.length > limit && last ? { next: last.slug } : {})
      });
    },
    setStatus: (scope, slug, status, suspension) =>
      Promise.resolve(
        write(stored => {
          const tenant = tenantsIn(stored, scope).find(entry => entry.slug === slug);
          if (!tenant) {
            return undefined;
          }

          tenant.status = status;
          // Why it is suspended is kept while it is, and goes with any other status.
          tenant.suspension = status === 'suspended' ? suspension : null;
          tenant.version += 1;

          return recordOf(tenant);
        })
      ),
    brand: {
      setBrand: (scope, tenantId, change, personal) =>
        Promise.resolve(
          write(stored => {
            const tenant = tenantIn(stored, scope, tenantId);
            const kept = new Set(personal);
            const brand = { ...tenant.brand };
            for (const [key, value] of Object.entries(change)) {
              if (value === null) {
                Reflect.deleteProperty(brand, key);
              } else {
                brand[key] = kept.has(key) ? sealed(value) : value;
              }
            }

            tenant.brand = brand;
            tenant.version += 1;

            return recordOf(tenant);
          })
        )
    },
    plans: {
      setPlan: (scope, slug, plan) =>
        Promise.resolve(
          write(stored => {
            const tenant = tenantsIn(stored, scope).find(entry => entry.slug === slug);
            if (!tenant) {
              return undefined;
            }

            tenant.plan = plan;
            tenant.version += 1;

            return recordOf(tenant);
          })
        ),
      setSubscription: (scope, tenantId, plan, billing) =>
        Promise.resolve(
          write(stored => {
            const tenant = tenantsIn(stored, scope).find(entry => entry.id === tenantId);
            if (!tenant) {
              return undefined;
            }

            tenant.plan = plan;
            tenant.billing = billing;
            // What its plan includes changed: the pages kept under the old version are not served again.
            tenant.version += 1;

            return recordOf(tenant);
          })
        )
    },
    secrets: {
      setSecrets: (scope, tenantId, change) =>
        Promise.resolve(
          write(stored => {
            const tenant = tenantIn(stored, scope, tenantId);
            const secrets = { ...tenant.secrets };
            for (const [key, value] of Object.entries(change)) {
              if (value === null) {
                Reflect.deleteProperty(secrets, key);
              } else {
                secrets[key] = sealed(value);
              }
            }

            tenant.secrets = secrets;

            return recordOf(tenant);
          })
        ),
      secrets: (scope, tenantId) => {
        const tenant = tenantsOf(scope).find(entry => entry.id === tenantId);

        return Promise.resolve(
          Object.fromEntries(
            Object.entries(tenant?.secrets ?? {}).map(([key, value]) => [
              key,
              sealing && isSealed(value) ? sealing.open(value) : value
            ])
          )
        );
      }
    },
    people: {
      list: async (scope, tenantId) => {
        const tenant = tenantsOf(scope).find(entry => entry.id === tenantId);
        if (!tenant) {
          return [];
        }

        if (!emailOf) {
          log?.('A tenant’s people were asked for, and this file store was given no `emailOf`: it knows no addresses');

          return [];
        }

        const found = await Promise.all(
          tenant.members.map(async member => ({ email: await emailOf(member.accountId), role: member.role }))
        );

        return found.flatMap(({ email, role }) => (email ? [{ email, role }] : []));
      }
    },
    invites: {
      invite: (scope, tenantId, email, role) => {
        write(stored => {
          const tenant = tenantIn(stored, scope, tenantId);
          tenant.invites.push({ email: sealing ? sealing.index(email) : email.trim().toLowerCase(), role });
        });

        return Promise.resolve();
      }
    },
    domains: {
      addDomain: (scope, tenantId, domain) =>
        Promise.resolve(
          write(stored => {
            const owner = Object.values(stored.spaces)
              .flatMap(space => Object.values(space?.environments ?? {}).flat())
              .find(tenant => tenant.domains.some(entry => entry.domain === domain));
            if (owner && owner.id !== tenantId) {
              return 'taken' as const;
            }

            const tenant = tenantIn(stored, scope, tenantId);
            if (!owner) {
              tenant.domains.push({ domain, verified: false });
            }

            const added = recordOf(tenant).domains.find(entry => entry.domain === domain);
            if (!added) {
              throw new Error('The domain was not kept');
            }

            return added;
          })
        )
    },
    embedding: {
      setEmbedSites: (scope, tenantId, sites) =>
        Promise.resolve(
          write(stored => {
            const tenant = tenantsIn(stored, scope).find(entry => entry.id === tenantId);
            if (!tenant) {
              return undefined;
            }

            tenant.embedSites = [...sites];
            tenant.version += 1;

            return recordOf(tenant);
          })
        )
    }
  };

  const access = async (user: SSRUser, req: Pick<SSRRequest, 'ctx'>): Promise<SSRUser> => {
    const deployment = req.ctx.spaceDeployment;
    const tenantId = deployment?.tenant?.id;
    const spaceId = deployment?.spaceId;
    if (tenantId === undefined || typeof spaceId !== 'number') {
      return user;
    }

    const scope: TenantScope = { spaceId, environment: deployment?.environment ?? 'main' };

    const email = typeof user.email === 'string' ? user.email : '';
    const invited = email && user.verified ? (sealing ? sealing.index(email) : email.trim().toLowerCase()) : undefined;
    const tenant = tenantsOf(scope).find(entry => entry.id === tenantId);
    if (!tenant) {
      return user;
    }

    // An invitation is claimed by the first verified account with its address.
    if (invited && tenant.invites.some(invite => invite.email === invited)) {
      write(stored => {
        const kept = tenantIn(stored, scope, tenantId);
        const claimed = kept.invites.filter(invite => invite.email === invited);
        kept.invites = kept.invites.filter(invite => invite.email !== invited);
        for (const { role } of claimed) {
          if (!kept.members.some(member => member.accountId === String(user.id) && member.role === role)) {
            kept.members.push({ accountId: String(user.id), role });
          }
        }
      });
    }

    const members =
      tenantsOf(scope)
        .find(entry => entry.id === tenantId)
        ?.members.filter(member => member.accountId === String(user.id))
        .map(member => member.role) ?? [];
    // What the deployment's accounts say the person holds here, beside what the file keeps of its members.
    const kept = user.tenants?.[tenant.slug] ?? [];
    const declared = await contract(spaceId, { environment: scope.environment, revision: deployment?.revision ?? 0 });
    const held = visitorAccess(declared?.roles, [...members, ...kept]);

    return {
      ...user,
      roles: [...new Set([...user.roles, ...held.roles])],
      permissions: [...new Set([...user.permissions, ...held.permissions])]
    };
  };

  return { directory, store, access };
};
