import { checkTenantSlug } from './contract';
import { TENANT_STATUSES, TENANT_SUSPENSION_REASONS } from './types';
import { isRecord } from '../helpers/isRecord';

import type { TenantStatus, TenantSuspension } from './types';

/**
 * A tenant taken out of Plitzi with its space (`plitzi create --from`): what it is to its visitors — its name, its
 * address, its brand, its status and plan — and nothing that is Plitzi's or a person's. Its people are accounts on
 * Plitzi, its secrets are sealed with Plitzi's keys, its domains point at Plitzi and its subscription is a gateway's
 * record there, so none of them travels; nor do the brand's personal fields. A project's server starts its tenants
 * with these (`.plitzi/tenants.json`) until it keeps tenants of its own.
 */
export type TakenTenant = {
  slug: string;
  name: string;
  status: TenantStatus;
  /** The brand's values as its people saved them, but for the fields the contract marks personal. */
  brand: Record<string, unknown>;
  /** The plan it was on; none, the contract's default. */
  plan: string | null;
  /** Why it is suspended, while it is. */
  suspension: TenantSuspension | null;
};

export type TakenTenantsReading = { ok: true; tenants: TakenTenant[] } | { ok: false; problem: string };

const suspensionOf = (value: unknown): TenantSuspension | null | undefined => {
  if (value === null) {
    return null;
  }

  if (!isRecord(value)) {
    return undefined;
  }

  const reason = TENANT_SUSPENSION_REASONS.find(known => known === value.reason);
  if (!reason || typeof value.at !== 'number' || (value.note !== undefined && typeof value.note !== 'string')) {
    return undefined;
  }

  return { reason, at: value.at, ...(typeof value.note === 'string' ? { note: value.note } : {}) };
};

/** One tenant as written, or what is wrong with it. */
const takenTenantOf = (
  value: unknown,
  at: string
): { ok: true; tenant: TakenTenant } | { ok: false; problem: string } => {
  if (!isRecord(value)) {
    return {
      ok: false,
      problem: `${at} is not a tenant: an object with its slug, name, status, brand, plan and suspension`
    };
  }

  const slug = checkTenantSlug(value.slug);
  if (!slug.ok) {
    return { ok: false, problem: `${at}: ${slug.problem}` };
  }

  const name = typeof value.name === 'string' && value.name.trim() !== '' ? value.name : undefined;
  const status = TENANT_STATUSES.find(known => known === value.status);
  const brand = isRecord(value.brand) ? value.brand : undefined;
  const plan = value.plan === null || typeof value.plan === 'string' ? value.plan : undefined;
  const suspension = suspensionOf(value.suspension);
  if (
    name === undefined ||
    status === undefined ||
    brand === undefined ||
    plan === undefined ||
    suspension === undefined
  ) {
    const problems = [
      name === undefined && 'its name is not a text',
      status === undefined && `its status is none of ${TENANT_STATUSES.join(', ')}`,
      brand === undefined && 'its brand is not an object',
      plan === undefined && 'its plan is neither a name nor null',
      suspension === undefined && 'its suspension is neither null nor { reason, at, note? }'
    ].filter(problem => problem !== false);

    return { ok: false, problem: `${at} (${slug.slug}): ${problems.join('; ')}` };
  }

  return { ok: true, tenant: { slug: slug.slug, name, status, brand: { ...brand }, plan, suspension } };
};

/** The tenants a space was taken out with, checked as written: every one, or the first thing wrong and where. */
export const checkTakenTenants = (value: unknown): TakenTenantsReading => {
  if (!Array.isArray(value)) {
    return { ok: false, problem: 'it is not a list of tenants' };
  }

  const tenants: TakenTenant[] = [];
  const slugs = new Set<string>();
  for (const [index, entry] of value.entries()) {
    const read = takenTenantOf(entry, `tenant ${String(index + 1)}`);
    if (!read.ok) {
      return read;
    }

    if (slugs.has(read.tenant.slug)) {
      return { ok: false, problem: `"${read.tenant.slug}" is written twice: a slug names one tenant` };
    }

    slugs.add(read.tenant.slug);
    tenants.push(read.tenant);
  }

  return { ok: true, tenants };
};
