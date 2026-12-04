import { isSingleEmailAddress } from '@plitzi/sdk-shared/actions';
import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import {
  brandOf,
  checkTenantBrand,
  checkTenantSlug,
  featureIncluded,
  personalFieldsOf,
  TENANT_PERMISSIONS,
  TENANT_STATUSES,
  tenantFeaturesOf,
  tenantPlanOf
} from '@plitzi/sdk-shared/tenants';
import {
  MANUAL_BILLING,
  tenantBillingStatusAt,
  tenantOverdueSince,
  tenantSeatsOf
} from '@plitzi/sdk-shared/tenants/billing';

import { fireTenantHook } from './tenantEvents';

import type { ActionTask, ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { RunTenant } from '@plitzi/sdk-shared';
import type {
  TenantBilling,
  TenantBillingView,
  TenantsContract,
  TenantStatus,
  TenantView
} from '@plitzi/sdk-shared/tenants';

/**
 * What a space serving many tenants does with them: a tenant signs itself up, brands itself,
 * brings its people and its domain. Every task acts on the tenant the request resolved to — none takes a tenant's id,
 * since what a request carries is never who it is for — and asks for the permission it needs, held through a role in
 * that tenant or across the space. Where the tenants are kept is the deployment's (`adapters.tenants.store`).
 */

const NAME_LENGTH = 120;

const LIST_LIMIT = 100;

const DOMAIN_LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

export const storeOf = (ctx: ActionTaskContext): ActionTenants => {
  if (!ctx.tenants) {
    throw new Error('This server keeps no tenants: the tenant tasks have nowhere to read or write');
  }

  return ctx.tenants;
};

export const contractOf = async (tenants: ActionTenants): Promise<TenantsContract> => {
  const contract = await tenants.contract();
  if (!contract) {
    throw new Error('This space serves no tenants: declare `settings.tenants` first');
  }

  return contract;
};

const holds = (ctx: ActionTaskContext, permission: string): boolean =>
  ctx.user?.permissions.includes(permission) ?? false;

/** The request's tenant: these tasks run on its pages, and act on it alone. */
export const tenantOf = (ctx: ActionTaskContext, task: string): RunTenant => {
  if (!ctx.tenant) {
    throw new Error(`${task} acts on the tenant whose page asked, and this request is for none`);
  }

  return ctx.tenant;
};

export const requirePermission = (ctx: ActionTaskContext, permission: string): void => {
  if (!holds(ctx, permission)) {
    throw new ActionRefusal(
      ctx.user ? `Missing permissions: ${permission}` : `Not signed in: this step needs the permission ${permission}`,
      { code: ctx.user ? 'forbidden' : 'unauthenticated' }
    );
  }
};

const declaredRole = (contract: TenantsContract, role: string): string => {
  const name = role.trim();
  if (!contract.roles || !Object.hasOwn(contract.roles, name)) {
    const declared = Object.keys(contract.roles ?? {});
    throw new ActionRefusal(
      declared.length > 0
        ? `"${name}" is not a role of the space's tenants; it declares ${declared.join(', ')}`
        : `The space's tenants have no roles: declare them in \`settings.tenants.roles\``,
      { code: 'invalid' }
    );
  }

  return name;
};

/**
 * A tenant as the caller may see it: its plan and what it includes; the brand's personal fields, which secrets it keeps
 * and the domains are for whoever manages it.
 */
export const viewOf = (contract: TenantsContract, record: ActionTenantRecord, managing: boolean): TenantView => {
  const personal = new Set(managing ? [] : personalFieldsOf(contract));
  const features = tenantFeaturesOf(contract, record.plan);
  const plan = tenantPlanOf(contract, record.plan);
  const seats = tenantSeatsOf(contract, record.plan, record.billing);
  const brand = Object.fromEntries(
    Object.entries(brandOf(contract, record.brand, features)).filter(([key]) => !personal.has(key))
  );
  const kept = new Set(record.secrets);

  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    status: record.status,
    brand,
    ...(plan === undefined ? {} : { plan }),
    features,
    ...(seats === undefined ? {} : { seats }),
    ...(managing
      ? {
          secrets: Object.fromEntries(Object.keys(contract.secrets ?? {}).map(key => [key, kept.has(key)])),
          domains: record.domains,
          ...(record.billing ? { billing: billingViewOf(record.billing) } : {}),
          ...(record.status === 'suspended' && record.suspension ? { suspension: record.suspension } : {})
        }
      : {})
  };
};

/**
 * A subscription as its tenant's people read it: where it stands now — one paid by hand is overdue past its day — and
 * never the provider's ids.
 */
const billingViewOf = (billing: TenantBilling): TenantBillingView => {
  const { provider, plan, renewsAt, endsAt, seats } = billing;
  const now = Math.floor(Date.now() / 1000);
  const overdueSince = tenantOverdueSince(billing, now);

  return {
    provider,
    plan,
    status: tenantBillingStatusAt(billing, now),
    ...(overdueSince === undefined ? {} : { overdueSince }),
    ...(renewsAt === undefined ? {} : { renewsAt }),
    ...(endsAt === undefined ? {} : { endsAt }),
    ...(seats === undefined ? {} : { seats })
  };
};

const managing = (ctx: ActionTaskContext): boolean =>
  holds(ctx, TENANT_PERMISSIONS.manage) || holds(ctx, TENANT_PERMISSIONS.brand);

const create: ActionTask<{ slug: string; name: string; role: string }> = {
  namespace: 'tenant',
  action: 'create',
  title: 'Create Tenant',
  description:
    "A tenant signs itself up: creates the tenant and gives the caller `role` in it (`owner` unless said). Needs `settings.tenants.signup` — served at once when it is true, `pending` until the space's people take it when it is 'review'; answers the `tenant`.",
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
        "This space does not let a tenant sign itself up: `settings.tenants.signup` is neither true nor 'review'"
      );
    }

    if (!ctx.user) {
      throw new ActionRefusal('Not signed in: a tenant is created by the account that will own it', {
        code: 'unauthenticated'
      });
    }

    const checked = checkTenantSlug(slug.trim().toLowerCase());
    if (!checked.ok) {
      throw new ActionRefusal(checked.problem, { code: 'invalid' });
    }

    const title = name.trim();
    if (title === '' || title.length > NAME_LENGTH) {
      throw new ActionRefusal(`The name must have 1 to ${String(NAME_LENGTH)} characters`, { code: 'invalid' });
    }

    const ownerRole = declaredRole(contract, role);
    const status: TenantStatus = contract.signup === 'review' ? 'pending' : 'active';
    const created = await tenants.create(
      { slug: checked.slug, name: title, status },
      { accountId: ctx.user.id, role: ownerRole }
    );
    if (created === 'taken') {
      throw new ActionRefusal(`The address "${checked.slug}" is taken: pick another`, { code: 'taken' });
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
      throw new ActionRefusal('The tenant of this request is gone', { code: 'gone' });
    }

    return { tenant: viewOf(contract, record, managing(ctx)) };
  }
};

/** A status a step names, or why it is none. */
const statusOf = (value: string): TenantStatus => {
  const status = TENANT_STATUSES.find(each => each === value.trim());
  if (!status) {
    throw new ActionRefusal(`${JSON.stringify(value.trim())} is not a tenant's status: ${TENANT_STATUSES.join(', ')}`, {
      code: 'invalid'
    });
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
      throw new ActionRefusal(`The limit is a whole number from 1 to ${String(LIST_LIMIT)}`, { code: 'invalid' });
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

/** The longest a space lets a tenant be served unpaid: a month. */
const MOST_GRACE_DAYS = 31;

const suspendOverdue: ActionTask<{ graceDays: string }> = {
  namespace: 'tenant',
  action: 'suspendOverdue',
  title: 'Suspend Overdue Tenants',
  description:
    "Stops serving every tenant whose plan is unpaid for more than `graceDays` days — a payment its provider says failed, or one paid by hand past its day: each is `suspended`, its addresses answer the 404, nothing of it lost, until it is paid and served again (`tenant.renew`, `tenant.setStatus`). For a schedule, or a role across the space holding `tenantManage`; not on a tenant's page. Answers the `suspended` slugs and a `message`.",
  params: {
    graceDays: { type: 'text', canBind: true, defaultValue: '3', label: 'Days a tenant is served unpaid' }
  },
  run: async ({ graceDays }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error("tenant.suspendOverdue is the space's, from a schedule or its own pages: not a tenant's page");
    }

    if (ctx.trigger !== 'schedule') {
      requirePermission(ctx, TENANT_PERMISSIONS.manage);
    }

    const grace = Number(graceDays.trim());
    if (!Number.isInteger(grace) || grace < 0 || grace > MOST_GRACE_DAYS) {
      throw new ActionRefusal(
        `The grace is a whole number of days from 0 to ${String(MOST_GRACE_DAYS)}, not "${graceDays}"`,
        { code: 'invalid' }
      );
    }

    const contract = await contractOf(tenants);
    const now = Math.floor(Date.now() / 1000);
    const suspended: string[] = [];
    let after: string | undefined;
    do {
      const page = await tenants.list({ limit: LIST_LIMIT, status: 'active', ...(after ? { after } : {}) });
      for (const record of page.tenants) {
        const since = record.billing ? tenantOverdueSince(record.billing, now) : undefined;
        if (
          since !== undefined &&
          since + grace * DAY_SECONDS <= now &&
          (await tenants.setStatus(record.slug, 'suspended', { reason: 'unpaid', at: now }))
        ) {
          suspended.push(record.slug);
          ctx.log(
            `The tenant "${record.slug}" is suspended: its plan is unpaid since ${new Date(since * 1000).toISOString()}`
          );
          await fireTenantHook(ctx, contract, record, 'suspended', { reason: 'unpaid', since });
        }
      }

      after = page.next;
    } while (after);

    return {
      suspended,
      message:
        suspended.length === 0
          ? `No tenant is unpaid past ${String(grace)} days: none was suspended.`
          : `Suspended ${String(suspended.length)} unpaid past ${String(grace)} days: ${suspended.join(', ')}.`
    };
  }
};

const DAY_SECONDS = 86_400;

/** The most a note on a suspension says. */
const NOTE_LENGTH = 500;

const setStatus: ActionTask<{ slug: string; status: string; note: string }> = {
  namespace: 'tenant',
  action: 'setStatus',
  title: 'Set Tenant Status',
  description:
    "Takes a tenant that waits (`active`), turns it down (`rejected`), stops it (`suspended`, with a `note` of why, kept with it) or serves it again — named by its `slug`, from the space's own pages, for a role across the space holding `tenantManage`: never a tenant's own people, who cannot take themselves. A tenant suspended here is served again only from here — never by a payment. Answers the `tenant`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug)' },
    status: { type: 'text', canBind: true, defaultValue: 'active', label: 'Status: active, rejected, suspended' },
    note: { type: 'text', canBind: true, defaultValue: '', label: 'Why it is suspended (kept with it)' }
  },
  run: async ({ slug, status, note }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error(
        "tenant.setStatus is the space's people's, on its own pages: a tenant's page cannot take a tenant"
      );
    }

    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const next = statusOf(status);
    if (next === 'pending') {
      throw new ActionRefusal(
        'A tenant waits only once, when it signs itself up: take it (active) or turn it down (rejected)',
        { code: 'invalid' }
      );
    }

    const written = note.trim().slice(0, NOTE_LENGTH);
    const suspension =
      next === 'suspended'
        ? { reason: 'manual' as const, at: Math.floor(Date.now() / 1000), ...(written ? { note: written } : {}) }
        : null;
    const [contract, before] = await Promise.all([contractOf(tenants), tenants.find(slug.trim())]);
    const changed = before ? await tenants.setStatus(before.slug, next, suspension) : undefined;
    if (!before || !changed) {
      throw new ActionRefusal(`The space has no tenant "${slug.trim()}"`, { code: 'not-found' });
    }

    ctx.log(`The tenant "${changed.slug}" is ${next} now`);
    if (next === 'suspended' && before.status !== 'suspended') {
      await fireTenantHook(ctx, contract, changed, 'suspended', {
        reason: 'manual',
        ...(written ? { note: written } : {})
      });
    } else if (next === 'active' && before.status === 'suspended') {
      await fireTenantHook(ctx, contract, changed, 'served', { after: before.suspension?.reason ?? 'manual' });
    }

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
    const [contract, record] = await Promise.all([contractOf(tenants), tenants.get(id)]);
    if (!record) {
      throw new ActionRefusal('The tenant of this request is gone', { code: 'gone' });
    }

    let change: unknown = brand;
    if (typeof brand === 'string') {
      try {
        change = JSON.parse(brand) as unknown;
      } catch {
        throw new ActionRefusal('The brand is not valid JSON: write it as fields and their values', {
          code: 'invalid'
        });
      }
    }

    const checked = checkTenantBrand(contract, change, tenantFeaturesOf(contract, record.plan));
    if (!checked.ok) {
      throw new ActionRefusal(`Nothing was saved: ${checked.problems.join(' ')}`, { code: 'invalid' });
    }

    const keys = Object.keys(checked.values);
    if (keys.length === 0) {
      throw new ActionRefusal('The brand change names no field: nothing was saved', { code: 'invalid' });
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
      throw new ActionRefusal('The invitation is for one email address, and this is not one', { code: 'invalid' });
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
      throw new ActionRefusal(`${JSON.stringify(domain.trim())} is not a domain: write it as shop.example.com`, {
        code: 'invalid'
      });
    }

    const added = await tenants.addDomain(id, host);
    if (added === 'taken') {
      throw new ActionRefusal(`${host} is already somebody's: a domain serves one site`, { code: 'taken' });
    }

    ctx.log(`Added ${host} to the tenant "${slug}"${added.verified ? '' : ', waiting for its proof'}`);

    return { domain: added };
  }
};

/** A JSON object a step was given as text or as itself — or why it is none. */
const objectOf = (value: unknown, what: string): Record<string, unknown> => {
  let parsed: unknown = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      throw new ActionRefusal(`The ${what} is not valid JSON: write it as names and their values`, { code: 'invalid' });
    }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ActionRefusal(`The ${what} is names and their values; this is ${JSON.stringify(parsed)}`, {
      code: 'invalid'
    });
  }

  return parsed as Record<string, unknown>; // An object that is neither null nor an array, checked just above.
};

const setPlan: ActionTask<{ slug: string; plan: string }> = {
  namespace: 'tenant',
  action: 'setPlan',
  title: 'Set Tenant Plan',
  description:
    "Puts a tenant, named by its `slug`, on one of `settings.tenants.plans` — empty, its default — from the space's own pages, for a role across the space holding `tenantManage`: what a tenant may have is never its own to give itself. Answers the `tenant`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug)' },
    plan: { type: 'text', canBind: true, defaultValue: '', label: 'Plan (empty: the default)' }
  },
  run: async ({ slug, plan }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error(
        "tenant.setPlan is the space's people's, on its own pages: a tenant does not choose its own plan"
      );
    }

    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const contract = await contractOf(tenants);
    const plans = contract.plans;
    if (!plans) {
      throw new Error('This space sells its tenants no plans: declare `settings.tenants.plans` first');
    }

    const asked = plan.trim();
    if (asked !== '' && !Object.hasOwn(plans, asked)) {
      throw new ActionRefusal(`"${asked}" is not a plan of the space's: it sells ${Object.keys(plans).join(', ')}`, {
        code: 'invalid'
      });
    }

    const found = await tenants.find(slug.trim());
    if (!found) {
      throw new ActionRefusal(`The space has no tenant "${slug.trim()}"`, { code: 'not-found' });
    }

    // A plan paid by hand is its people's word on what the tenant paid for: given another, that word ends with it.
    const changed =
      found.billing?.provider === MANUAL_BILLING
        ? await tenants.setSubscription(found.id, asked === '' ? null : asked, null)
        : await tenants.setPlan(found.slug, asked === '' ? null : asked);
    if (!changed) {
      throw new ActionRefusal(`The space has no tenant "${slug.trim()}"`, { code: 'not-found' });
    }

    const held = tenantPlanOf(contract, changed.plan) ?? '';
    ctx.log(`The tenant "${changed.slug}" is on the ${plans[held].label} plan now`);

    return { tenant: viewOf(contract, changed, true) };
  }
};

/** The most a secret may hold: a key, a token, a client's secret — never a file. */
const SECRET_LENGTH = 2000;

const setSecrets: ActionTask<{ secrets: unknown }> = {
  namespace: 'tenant',
  action: 'setSecrets',
  title: 'Set Tenant Secrets',
  description:
    'Keeps, sealed, the secrets of the tenant whose page asked, checked against `settings.tenants.secrets` — `null` drops one — never answered back, and read only by a step whose credential is `tenant`. One its plan does not include is refused. Needs `tenantManage`; answers which it keeps.',
  params: {
    secrets: { type: 'codemirror-json', canBind: true, defaultValue: '{}', label: 'Secrets and their values' }
  },
  run: async ({ secrets }, ctx) => {
    const tenants = storeOf(ctx);
    const { id, slug } = tenantOf(ctx, 'tenant.setSecrets');
    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const [contract, record] = await Promise.all([contractOf(tenants), tenants.get(id)]);
    if (!record) {
      throw new ActionRefusal('The tenant of this request is gone', { code: 'gone' });
    }

    const declared = contract.secrets ?? {};
    const features = tenantFeaturesOf(contract, record.plan);
    const problems: string[] = [];
    const change: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(objectOf(secrets, 'secrets'))) {
      if (!Object.hasOwn(declared, key)) {
        problems.push(`"${key}" is not a secret this site keeps for a tenant.`);
      } else if (!featureIncluded(declared[key], features)) {
        problems.push(`${declared[key].label} is not in this tenant's plan.`);
      } else if (value === null || (typeof value === 'string' && value.trim() === '')) {
        change[key] = null;
      } else if (typeof value !== 'string' || value.trim().length > SECRET_LENGTH) {
        problems.push(`${declared[key].label} is text of ${String(SECRET_LENGTH)} characters at most.`);
      } else {
        change[key] = value.trim();
      }
    }

    if (problems.length > 0) {
      throw new ActionRefusal(`Nothing was saved: ${problems.join(' ')}`, { code: 'invalid' });
    }

    const keys = Object.keys(change);
    if (keys.length === 0) {
      throw new ActionRefusal('The change names no secret: nothing was saved', { code: 'invalid' });
    }

    const saved = await tenants.setSecrets(id, change);
    // What a secret is never reaches a log: which ones changed does.
    ctx.log(`Changed the secrets ${keys.join(', ')} of the tenant "${slug}"`);

    return { secrets: viewOf(contract, saved, true).secrets ?? {} };
  }
};

export const tenantTasks = [
  create,
  get,
  list,
  setStatus,
  suspendOverdue,
  setPlan,
  setBrand,
  setSecrets,
  invite,
  addDomain
] as ActionTask<Record<string, unknown>>[];
