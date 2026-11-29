import { folderTenantOf, pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import type { Element, PageFolder } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/**
 * The two sites of a space that serves businesses, apart in the Pages panel: the space's own (its address, the
 * product's pages) and a business's (under every business's address). A page or folder served at both is in both.
 */
export type PagesSite = 'space' | 'businesses';

export const PAGES_SITES: readonly { id: PagesSite; label: string }[] = [
  { id: 'space', label: 'Your space' },
  { id: 'businesses', label: 'Businesses' }
];

/** What a page made in a site is served to. */
export const SITE_TENANT: Readonly<Record<PagesSite, PageTenant>> = { space: 'none', businesses: 'required' };

export const isPagesSite = (value: unknown): value is PagesSite => value === 'space' || value === 'businesses';

const ofSite = (audience: PageTenant | undefined, site: PagesSite): boolean =>
  audience === undefined || audience === SITE_TENANT[site];

/** A page or a layout of a site: whom it is served to (its folder's word, else its own) is that site, or both. */
export const inSite = (element: Element, pageFolders: readonly PageFolder[], site: PagesSite): boolean =>
  ofSite(pageAudienceOf(element.attributes, pageFolders), site);

/** A page served at both sites — the one mark a page carries where the panel shows the sites apart. */
export const isShared = (element: Element, pageFolders: readonly PageFolder[]): boolean =>
  element.definition.type !== 'layoutContainer' && pageAudienceOf(element.attributes, pageFolders) === undefined;

/**
 * The folders a site shows: those whose audience is the site's, or both — and of the ones for both, only those that hold
 * something of this site or nothing at all yet (a folder just made is where its first page goes).
 */
export const foldersOfSite = (
  pageFolders: readonly PageFolder[],
  elements: readonly Element[],
  site: PagesSite
): PageFolder[] => {
  const children = (id: string) => pageFolders.filter(folder => folder.parentId === id);
  const itemsIn = (id: string) => elements.filter(element => element.attributes.folder === id);
  const holds = (id: string, seen: Set<string>): { any: boolean; here: boolean } => {
    if (seen.has(id)) {
      return { any: false, here: false };
    }

    seen.add(id);
    const items = itemsIn(id);
    const nested = children(id).map(child => holds(child.id, seen));

    return {
      any: items.length > 0 || nested.some(each => each.any),
      here: items.some(item => inSite(item, pageFolders, site)) || nested.some(each => each.here)
    };
  };

  return pageFolders.filter(folder => {
    const audience = folderTenantOf(folder.id, pageFolders);
    if (audience !== undefined) {
      return audience === SITE_TENANT[site];
    }

    const { any, here } = holds(folder.id, new Set());

    return here || !any;
  });
};

/** The page a site opens on: its home, else its first page — nothing for a site with no page yet. */
export const homeOfSite = (
  flat: Readonly<Record<string, Element>>,
  pageFolders: readonly PageFolder[],
  site: PagesSite
): string | undefined => {
  const pages = Object.values(flat).filter(
    element => element.definition.type === 'page' && inSite(element, pageFolders, site)
  );
  const own = pages.filter(page => pageAudienceOf(page.attributes, pageFolders) === SITE_TENANT[site]);

  return (
    own.find(page => page.attributes.default === true) ??
    pages.find(page => page.attributes.default === true) ??
    own.at(0) ??
    pages.at(0)
  )?.id;
};
