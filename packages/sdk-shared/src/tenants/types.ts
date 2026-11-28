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
};
