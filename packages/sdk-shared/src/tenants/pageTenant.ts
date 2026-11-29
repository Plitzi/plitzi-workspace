import type { PageFolder } from '../types';

/**
 * Where a page of a space that serves businesses is served (its `tenant` attribute): `required`, only under a
 * business's address (`/acme/manage`, `acme.app.example`) — what a business works in; `none`, only at the space's own
 * address — what the product says of itself (its sign-up, its back-office). Left out, at both: a page every address
 * shares, as a sign-in is.
 *
 * Two pages may share an address when they are for different audiences — the product's home and a business's home are
 * both `/` — and the request decides which is drawn: under a business (its path, its sub-domain, its own domain) its
 * page, at the space's own address the product's. A page for one audience wins over a shared one at the same address.
 */
export type PageTenant = 'required' | 'none';

export const PAGE_TENANTS: readonly PageTenant[] = ['required', 'none'];

export const isPageTenant = (value: unknown): value is PageTenant => value === 'required' || value === 'none';

/** What a page's attributes say of it, or nothing for a page served at both. */
export const pageTenantOf = (attributes: Readonly<Record<string, unknown>> | undefined): PageTenant | undefined => {
  const tenant = attributes?.tenant;

  return isPageTenant(tenant) ? tenant : undefined;
};

/**
 * Whom a folder's pages are served to: its own word, or the nearest folder around it that says one — nothing when no
 * folder on the way does. A folder that is not there, or a chain that loops, says nothing.
 */
export const folderTenantOf = (
  folderId: string | undefined,
  pageFolders: readonly PageFolder[] = []
): PageTenant | undefined => {
  const seen = new Set<string>();
  let id = folderId;
  while (id && !seen.has(id)) {
    seen.add(id);
    const folder = pageFolders.find(candidate => candidate.id === id);
    if (!folder) {
      return undefined;
    }

    if (isPageTenant(folder.tenant)) {
      return folder.tenant;
    }

    id = folder.parentId;
  }

  return undefined;
};

/**
 * Whom a page is served to: its folder's word when a folder says one ({@link folderTenantOf}), else its own — nothing
 * for a page served at both.
 */
export const pageAudienceOf = (
  attributes: Readonly<Record<string, unknown>> | undefined,
  pageFolders: readonly PageFolder[] = []
): PageTenant | undefined => {
  const folder = attributes?.folder;

  return folderTenantOf(typeof folder === 'string' ? folder : undefined, pageFolders) ?? pageTenantOf(attributes);
};

/**
 * Whether a page is served where it was asked for — under a business or not. One that is not is no page at that
 * address: another page there answers, or the space's 404 page, with status 404 — never this one's content.
 */
export const pageServedFor = (
  attributes: Readonly<Record<string, unknown>> | undefined,
  underTenant: boolean,
  pageFolders: readonly PageFolder[] = []
): boolean => {
  const tenant = pageAudienceOf(attributes, pageFolders);

  return tenant === undefined || (tenant === 'required') === underTenant;
};
