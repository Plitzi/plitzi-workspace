import type { TenantBrand } from './brand';

/** How a request named its tenant. */
export type TenantAddressing = 'domain' | 'subdomain' | 'path';

/**
 * The tenant a request resolved to, as a page, a run and a store see it — what the resolution put there and nothing a
 * request carries. `version` changes whenever the tenant does (its name, its brand), so whatever is kept under it is
 * never stale.
 */
export type ResolvedTenant = {
  id: string;
  slug: string;
  name: string;
  version: string;
  brand: TenantBrand;
  /** The plan it is on (`settings.tenants.plans`), none on a space that sells none. */
  plan?: string;
  /** What its plan includes: what a page shows (`{{ 'payments' in tenant.features }}`) and a brand field needs. */
  features: string[];
};

/**
 * Where a tenant stands — only an `active` one's pages are served; any other answers the space's 404 at every address:
 * `pending` signed itself up and waits for the space's people to review it (`signup: 'review'`), `rejected` was not
 * taken, `suspended` was stopped.
 */
export type TenantStatus = 'pending' | 'active' | 'suspended' | 'rejected';

/** Every status, as a refusal lists them. */
export const TENANT_STATUSES: readonly TenantStatus[] = ['pending', 'active', 'suspended', 'rejected'];

/** A domain of a tenant's own, and the record that proves it. */
export type TenantDomainView = {
  domain: string;
  verified: boolean;
  /** What to publish on the domain's zone: the proof, and where it points. Absent once it is proven. */
  records?: { type: 'TXT' | 'CNAME' | 'A'; name: string; value: string }[];
};

/**
 * A tenant as the tasks answer it and a console shows it: its brand as its pages read it, and — for whoever manages
 * it — its personal fields and its domains.
 */
export type TenantView = {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  brand: TenantBrand;
  plan?: string;
  features: string[];
  /** For whoever manages it: which of its secrets are kept — never what they are. */
  secrets?: Record<string, boolean>;
  domains?: TenantDomainView[];
};
