import { TENANT_SLUG } from './contract';

/** The meta a page drawn for a tenant named by its path carries: the path (`/acme`). */
export const TENANT_BASE_META = 'plitzi-tenant-base';

/** The tenant's path the page was drawn under, when it was one — what the page server wrote in its head. */
export const readTenantBase = (doc?: Pick<Document, 'querySelector'>): string | undefined => {
  const page = doc ?? (typeof document === 'undefined' ? undefined : document);
  const content = page?.querySelector(`meta[name="${TENANT_BASE_META}"]`)?.getAttribute('content') ?? undefined;

  return content !== undefined && content.startsWith('/') && TENANT_SLUG.test(content.slice(1)) ? content : undefined;
};

/**
 * What a page asks its own host for, under the tenant's path when it was drawn under one: `/fn/orders` asked from
 * `/acme/…` is `/acme/fn/orders`, so the request names the tenant the page was drawn for and the server reads it the
 * same way (`tenantPathStage`). Anything else — another origin, a relative path, an address already under it — is
 * asked as it is.
 */
export const underTenantBase = (input: string | URL, base: string | undefined = readTenantBase()): string | URL => {
  if (base === undefined || typeof input !== 'string' || !input.startsWith('/') || input.startsWith('//')) {
    return input;
  }

  return input === base || input.startsWith(`${base}/`) || input.startsWith(`${base}?`) ? input : `${base}${input}`;
};

/**
 * Where the page is as the space's routes read it: the address without the tenant's path it was drawn under —
 * `/acme/orders` is the page `/orders`. What a page reports back to its server (`_rsc?location=`) is a route, and a
 * route carrying the tenant's path matched none: the page's server data came back empty.
 */
export const withoutTenantBase = (path: string, base: string | undefined = readTenantBase()): string => {
  if (base === undefined || !(path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`))) {
    return path;
  }

  const rest = path.slice(base.length);

  return rest.startsWith('/') ? rest : `/${rest}`;
};
