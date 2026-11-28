/**
 * Where a page of a space that serves businesses is served (its `tenant` attribute): `required`, only under a
 * business's address (`/acme/manage`, `acme.app.example`) — what a business works in; `none`, only at the space's own
 * address — what the product says of itself (its sign-up, its back-office). Left out, at both, which is what a page
 * that reads `tenant.*` and says something for each (a home) is.
 */
export type PageTenant = 'required' | 'none';

export const PAGE_TENANTS: readonly PageTenant[] = ['required', 'none'];

const isPageTenant = (value: unknown): value is PageTenant => value === 'required' || value === 'none';

/** What a page's attributes say of it, or nothing for a page served at both. */
export const pageTenantOf = (attributes: Readonly<Record<string, unknown>> | undefined): PageTenant | undefined => {
  const tenant = attributes?.tenant;

  return isPageTenant(tenant) ? tenant : undefined;
};

/**
 * Whether a page is served where it was asked for — under a business or not. One that is not answers as an address
 * nothing answers does: the space's 404 page, with status 404, never another page's content.
 */
export const pageServedFor = (
  attributes: Readonly<Record<string, unknown>> | undefined,
  underTenant: boolean
): boolean => {
  const tenant = pageTenantOf(attributes);

  return tenant === undefined || (tenant === 'required') === underTenant;
};
