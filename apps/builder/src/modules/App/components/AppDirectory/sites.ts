import { getPageFullPath } from '@plitzi/sdk-shared/navigation';
import { isPageTenant, pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import type { Element, PageFolder } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/**
 * Where a page, a layout or a folder of a space that serves businesses is listed — in the Pages panel and its map alike:
 * the space's own site, a business's site, or what both share. A space that serves none lists everything in one tree.
 */
export type PagesSection = 'space' | 'businesses' | 'shared';

export const PAGES_SECTIONS: readonly { id: PagesSection; label: string; says: string }[] = [
  {
    id: 'space',
    label: 'Your space',
    says: "At the space's own address: your landing, your sign-up, your back-office"
  },
  { id: 'businesses', label: 'Businesses', says: "Under every business's address: what each business's site is" },
  { id: 'shared', label: 'Shared by both', says: 'At both addresses, as a sign-in is' }
];

/** Each section's sign: beside its name, and beside what is listed apart from its section. */
export const SECTION_ICONS: Readonly<Record<PagesSection, string>> = {
  space: 'fa-solid fa-house-flag',
  businesses: 'fa-solid fa-store',
  shared: 'fa-solid fa-link'
};

/** What a page, a layout or a folder made in a section is served to. */
export const SECTION_TENANT: Readonly<Record<PagesSection, PageTenant | undefined>> = {
  space: 'none',
  businesses: 'required',
  shared: undefined
};

export const sectionOfTenant = (tenant: PageTenant | undefined): PagesSection =>
  tenant === 'none' ? 'space' : tenant === 'required' ? 'businesses' : 'shared';

/** The top folder a folder sits in — itself at the top — through a chain that may name a folder that is gone. */
const topFolderOf = (id: string, pageFolders: readonly PageFolder[]): PageFolder | undefined => {
  const seen = new Set<string>();
  let folder = pageFolders.find(candidate => candidate.id === id);
  while (folder?.parentId && !seen.has(folder.id)) {
    seen.add(folder.id);
    const parentId = folder.parentId;
    const parent = pageFolders.find(candidate => candidate.id === parentId);
    if (!parent) {
      break;
    }

    folder = parent;
  }

  return folder;
};

/**
 * A folder's section: its top folder's own word — a folder inside another is listed where the outer one is, so a tree
 * is never split — and a top folder that says nothing is one both share.
 */
export const folderSection = (id: string, pageFolders: readonly PageFolder[]): PagesSection => {
  const top = topFolderOf(id, pageFolders);

  return sectionOfTenant(top && isPageTenant(top.tenant) ? top.tenant : undefined);
};

/** A page's or a layout's section: its folder's, where it is in one; else whom it is served to. */
export const elementSection = (element: Element, pageFolders: readonly PageFolder[]): PagesSection => {
  const folder = element.attributes.folder;
  if (typeof folder === 'string' && folder && pageFolders.some(candidate => candidate.id === folder)) {
    return folderSection(folder, pageFolders);
  }

  return sectionOfTenant(pageAudienceOf(element.attributes, pageFolders));
};

/**
 * What a page or a layout says of its site where it is listed apart from it — in a folder of another section, as a
 * page of one site in a folder both share is: nothing where its section already says it.
 */
export const siteMarkOf = (
  element: Element,
  pageFolders: readonly PageFolder[],
  section: PagesSection
): PagesSection | undefined => {
  const own = sectionOfTenant(pageAudienceOf(element.attributes, pageFolders));

  return own === section ? undefined : own;
};

/** The page a site opens on: its home, else its first page — nothing for a site with no page of its own. */
export const homeOfSite = (
  flat: Readonly<Record<string, Element>>,
  pageFolders: readonly PageFolder[],
  tenant: PageTenant
): string | undefined => {
  const own = Object.values(flat).filter(
    element => element.definition.type === 'page' && pageAudienceOf(element.attributes, pageFolders) === tenant
  );

  return (own.find(page => page.attributes.default === true) ?? own.at(0))?.id;
};

/** A page's or a layout's name, as the panel lists it. */
export const nameOf = (element: Element): string => {
  const { name } = element.attributes;

  return typeof name === 'string' && name ? name : element.definition.label || element.id;
};

/**
 * What the panel lists for a query: the pages and layouts whose name or address holds it — case aside — and the folders
 * to show them in, each above one of them, or named by it itself. Nothing for an empty query: everything is listed.
 */
export const findInPages = (
  elements: readonly Element[],
  pageFolders: readonly PageFolder[],
  query: string
): { elements: Element[]; folders: Set<string> } | undefined => {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return undefined;
  }

  const byId = new Map(pageFolders.map(folder => [folder.id, folder]));
  const folders = new Set<string>();
  const withAncestors = (id: string | undefined) => {
    for (let current = id ? byId.get(id) : undefined; current && !folders.has(current.id);) {
      folders.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  };

  const found = elements.filter(element => {
    const path =
      element.definition.type === 'page'
        ? getPageFullPath({ [element.id]: element }, [...pageFolders], element.id, true)
        : '';
    const hit = `${nameOf(element)} ${path}`.toLowerCase().includes(needle);
    if (hit) {
      withAncestors(typeof element.attributes.folder === 'string' ? element.attributes.folder : undefined);
    }

    return hit;
  });
  pageFolders.filter(folder => folder.name.toLowerCase().includes(needle)).forEach(folder => withAncestors(folder.id));

  return { elements: found, folders };
};
