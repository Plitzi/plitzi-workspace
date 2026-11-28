import { isSingleEmailAddress } from '@plitzi/sdk-shared/actions';
import {
  brandOf,
  checkTenantBrand,
  checkTenantSlug,
  personalFieldsOf,
  TENANT_PERMISSIONS,
  TENANT_STATUSES
} from '@plitzi/sdk-shared/tenants';

import type { ActionTask, ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { RunTenant } from '@plitzi/sdk-shared';
import type { TenantsContract, TenantStatus, TenantView } from '@plitzi/sdk-shared/tenants';

/**
 * What a space serving many businesses does with them (RFC 0035 §8.2): a business signs itself up, brands itself,
 * brings its people and its domain. Every task acts on the tenant the request resolved to — none takes a tenant's id,
 * since what a request carries is never who it is for — and asks for the permission it needs, held through a role in
 * that tenant or across the space. Where the tenants are kept is the deployment's (`lookups.tenants`).
 */

const NAME_LENGTH = 120;

const LIST_LIMIT = 100;

const DOMAIN_LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

const storeOf = (ctx: ActionTaskContext): ActionTenants => {
  if (!ctx.tenants) {
    throw new Error('This server keeps no tenants: the tenant tasks have nowhere to read or write');
  }

  return ctx.tenants;
};

const contractOf = async (tenants: ActionTenants): Promise<TenantsContract> => {
  const contract = await tenants.contract();
  if (!contract) {
    throw new Error('This space serves no tenants: declare `settings.tenants` first');
  }

  return contract;
};

const holds = (ctx: ActionTaskContext, permission: string): boolean =>
  ctx.user?.permissions.includes(permission) ?? false;

/** The request's tenant: these tasks run on its pages, and act on it alone. */
const tenantOf = (ctx: ActionTaskContext, task: string): RunTenant => {
  if (!ctx.tenant) {
    throw new Error(`${task} acts on the tenant whose page asked, and this request is for none`);
  }

  return ctx.tenant;
};

const requirePermission = (ctx: ActionTaskContext, permission: string): void => {
  if (!holds(ctx, permission)) {
    throw new Error(
      ctx.user ? `Missing permissions: ${permission}` : `Not signed in: this step needs the permission ${permission}`
    );
  }
};

const declaredRole = (contract: TenantsContract, role: string): string => {
  const name = role.trim();
  if (!contract.roles || !Object.hasOwn(contract.roles, name)) {
    const declared = Object.keys(contract.roles ?? {});
    throw new Error(
      declared.length > 0
        ? `"${name}" is not a role of the space's tenants; it declares ${declared.join(', ')}`
        : `The space's tenants have no roles: declare them in \`settings.tenants.roles\``
    );
  }

  return name;
};

/** A tenant as the caller may see it: the brand's personal fields and the domains are for whoever manages it. */
const viewOf = (contract: TenantsContract, record: ActionTenantRecord, managing: boolean): TenantView => {
  const personal = new Set(managing ? [] : personalFieldsOf(contract));
  const brand = Object.fromEntries(
    Object.entries(brandOf(contract, record.brand)).filter(([key]) => !personal.has(key))
  );

  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    status: record.status,
    brand,
    ...(managing ? { domains: record.domains } : {})
  };
};

const managing = (ctx: ActionTaskContext): boolean =>
  holds(ctx, TENANT_PERMISSIONS.manage) || holds(ctx, TENANT_PERMISSIONS.brand);

const create: ActionTask<{ slug: string; name: string; role: string }> = {
  namespace: 'tenant',
  action: 'create',
  title: 'Create Tenant',
  description:
    "A business signs itself up: creates the tenant and gives the caller `role` in it (`owner` unless said). Needs `settings.tenants.signup` — served at once when it is true, `pending` until the space's people take it when it is 'review'; answers the `tenant`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'Address (slug)' },
    name: { type: 'text', canBind: true, defaultValue: '', label: 'Name' },
    role: { type: 'text', canBind: true, defaultValue: 'owner', label: "The caller's role in it" }
  },
  run: async ({ slug, name, role }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error("A tenant is created on the space's own pages, not on another tenant's");
    }

    const contract = await contractOf(tenants);
    if (contract.signup !== true && contract.signup !== 'review') {
      throw new Error(
        "This space does not let a business sign itself up: `settings.tenants.signup` is neither true nor 'review'"
      );
    }

    if (!ctx.user) {
      throw new Error('Not signed in: a tenant is created by the account that will own it');
    }

    const checked = checkTenantSlug(slug.trim().toLowerCase());
    if (!checked.ok) {
      throw new Error(checked.problem);
    }

    const title = name.trim();
    if (title === '' || title.length > NAME_LENGTH) {
      throw new Error(`The name must have 1 to ${String(NAME_LENGTH)} characters`);
    }

    const ownerRole = declaredRole(contract, role);
    const status: TenantStatus = contract.signup === 'review' ? 'pending' : 'active';
    const created = await tenants.create(
      { slug: checked.slug, name: title, status },
      { accountId: ctx.user.id, role: ownerRole }
    );
    if (created === 'taken') {
      throw new Error(`The address "${checked.slug}" is taken: pick another`);
    }

    ctx.log(
      `Created the tenant "${checked.slug}", its first ${ownerRole} the caller${status === 'pending' ? ' — pending, until the space’s people take it' : ''}`
    );

    return { tenant: viewOf(contract, created, true) };
  }
};

const get: ActionTask<Record<string, never>> = {
  namespace: 'tenant',
  action: 'get',
  title: 'Get Tenant',
  description:
    'The tenant whose page asked: `id`, `slug`, `name`, `status` and `brand` — its personal fields and `domains` only for whoever manages it.',
  params: {},
  run: async (_params, ctx) => {
    const tenants = storeOf(ctx);
    const { id } = tenantOf(ctx, 'tenant.get');
    const [contract, record] = await Promise.all([contractOf(tenants), tenants.get(id)]);
    if (!record) {
      throw new Error('The tenant of this request is gone');
    }

    return { tenant: viewOf(contract, record, managing(ctx)) };
  }
};

/** A status a step names, or why it is none. */
const statusOf = (value: string): TenantStatus => {
  const status = TENANT_STATUSES.find(each => each === value.trim());
  if (!status) {
    throw new Error(`${JSON.stringify(value.trim())} is not a tenant's status: ${TENANT_STATUSES.join(', ')}`);
  }

  return status;
};

const list: ActionTask<{ after: string; limit: string; status: string }> = {
  namespace: 'tenant',
  action: 'list',
  title: 'List Tenants',
  description:
    "Every tenant of the space, a page at a time (`next` starts the following one) — those in `status` alone when it is given (`pending` is who waits to be taken) — for a role across the space holding `tenantManage`, or a schedule. Not on a tenant's page.",
  params: {
    after: { type: 'text', canBind: true, defaultValue: '', label: 'After (the `next` of the page before)' },
    limit: { type: 'text', canBind: true, defaultValue: '50', label: 'Limit' },
    status: { type: 'text', canBind: true, defaultValue: '', label: 'Status (none, every one)' }
  },
  run: async ({ after, limit, status }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error("tenant.list reads every tenant, and a tenant's page reads its own: use tenant.get");
    }

    if (ctx.trigger !== 'schedule') {
      requirePermission(ctx, TENANT_PERMISSIONS.manage);
    }

    const count = Number(limit.trim() || '50');
    if (!Number.isInteger(count) || count < 1 || count > LIST_LIMIT) {
      throw new Error(`The limit is a whole number from 1 to ${String(LIST_LIMIT)}`);
    }

    const [contract, page] = await Promise.all([
      contractOf(tenants),
      tenants.list({
        limit: count,
        ...(after.trim() ? { after: after.trim() } : {}),
        ...(status.trim() ? { status: statusOf(status) } : {})
      })
    ]);

    return {
      tenants: page.tenants.map(record => viewOf(contract, record, true)),
      next: page.next ?? null
    };
  }
};

const setStatus: ActionTask<{ slug: string; status: string }> = {
  namespace: 'tenant',
  action: 'setStatus',
  title: 'Set Tenant Status',
  description:
    "Takes a tenant that waits (`active`), turns it down (`rejected`), stops it (`suspended`) or serves it again — named by its `slug`, from the space's own pages, for a role across the space holding `tenantManage`: never a tenant's own people, who cannot take themselves. Answers the `tenant`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug)' },
    status: { type: 'text', canBind: true, defaultValue: 'active', label: 'Status: active, rejected, suspended' }
  },
  run: async ({ slug, status }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error(
        "tenant.setStatus is the space's people's, on its own pages: a tenant's page cannot take a tenant"
      );
    }

    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const next = statusOf(status);
    if (next === 'pending') {
      throw new Error('A tenant waits only once, when it signs itself up: take it (active) or turn it down (rejected)');
    }

    const [contract, changed] = await Promise.all([contractOf(tenants), tenants.setStatus(slug.trim(), next)]);
    if (!changed) {
      throw new Error(`The space has no tenant "${slug.trim()}"`);
    }

    ctx.log(`The tenant "${changed.slug}" is ${next} now`);

    return { tenant: viewOf(contract, changed, true) };
  }
};

const setBrand: ActionTask<{ brand: unknown }> = {
  namespace: 'tenant',
  action: 'setBrand',
  title: 'Set Tenant Brand',
  description:
    'Changes the brand of the tenant whose page asked, checked against `settings.tenants.brand`: the fields given, at once — `null` puts one back to its default. Needs `tenantBrand`; answers the `tenant`.',
  params: {
    brand: { type: 'codemirror-json', canBind: true, defaultValue: '{}', label: 'Fields and their values' }
  },
  run: async ({ brand }, ctx) => {
    const tenants = storeOf(ctx);
    const { id, slug } = tenantOf(ctx, 'tenant.setBrand');
    requirePermission(ctx, TENANT_PERMISSIONS.brand);
    const contract = await contractOf(tenants);
    let change: unknown = brand;
    if (typeof brand === 'string') {
      try {
        change = JSON.parse(brand) as unknown;
      } catch {
        throw new Error('The brand is not valid JSON: write it as fields and their values');
      }
    }

    const checked = checkTenantBrand(contract, change);
    if (!checked.ok) {
      throw new Error(`Nothing was saved: ${checked.problems.join(' ')}`);
    }

    const keys = Object.keys(checked.values);
    if (keys.length === 0) {
      throw new Error('The brand change names no field: nothing was saved');
    }

    const saved = await tenants.setBrand(id, checked.values, personalFieldsOf(contract));
    ctx.log(`Changed ${keys.join(', ')} of the tenant "${slug}"`);

    return { tenant: viewOf(contract, saved, true) };
  }
};

const invite: ActionTask<{ email: string; role: string }> = {
  namespace: 'tenant',
  action: 'invite',
  title: 'Invite to Tenant',
  description:
    'Gives `role` in the tenant whose page asked to whoever signs in with `email`, once they prove the address. Needs `tenantManage`.',
  params: {
    email: { type: 'text', canBind: true, defaultValue: '', label: 'Email' },
    role: { type: 'text', canBind: true, defaultValue: '', label: 'Role' }
  },
  run: async ({ email, role }, ctx) => {
    const tenants = storeOf(ctx);
    const { id, slug } = tenantOf(ctx, 'tenant.invite');
    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const address = email.trim();
    if (!isSingleEmailAddress(address)) {
      throw new Error('The invitation is for one email address, and this is not one');
    }

    const granted = declaredRole(await contractOf(tenants), role);
    await tenants.invite(id, address, granted);
    // The address is a person's: the trace says what was given, never to whom.
    ctx.log(`Invited someone as ${granted} of the tenant "${slug}"`);

    return { invited: true, role: granted };
  }
};

/** A host name as a person types it — `Shop.example.com`, `https://shop.example.com/` — or nothing. */
const hostOf = (value: string): string | undefined => {
  const trimmed = value.trim().toLowerCase();
  let host: string;
  try {
    const url = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    if (url.port || url.pathname !== '/' || url.search || url.username) {
      return undefined;
    }

    host = url.hostname;
  } catch {
    return undefined;
  }

  const labels = host.split('.');

  return host.length <= 253 && labels.length >= 2 && labels.every(label => DOMAIN_LABEL.test(label)) ? host : undefined;
};

const addDomain: ActionTask<{ domain: string }> = {
  namespace: 'tenant',
  action: 'addDomain',
  title: 'Add Tenant Domain',
  description:
    'A domain of its own for the tenant whose page asked: answers the `domain` and the `records` to publish on its zone — the proof, and where it points. Needs `tenantManage`.',
  params: {
    domain: { type: 'text', canBind: true, defaultValue: '', label: 'Domain' }
  },
  run: async ({ domain }, ctx) => {
    const tenants = storeOf(ctx);
    const { id, slug } = tenantOf(ctx, 'tenant.addDomain');
    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const host = hostOf(domain);
    if (!host) {
      throw new Error(`${JSON.stringify(domain.trim())} is not a domain: write it as shop.example.com`);
    }

    const added = await tenants.addDomain(id, host);
    if (added === 'taken') {
      throw new Error(`${host} is already somebody's: a domain serves one site`);
    }

    ctx.log(`Added ${host} to the tenant "${slug}"${added.verified ? '' : ', waiting for its proof'}`);

    return { domain: added };
  }
};

export const tenantTasks = [create, get, list, setStatus, setBrand, invite, addDomain] as ActionTask<
  Record<string, unknown>
>[];
