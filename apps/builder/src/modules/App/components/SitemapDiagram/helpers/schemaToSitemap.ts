import { sitemapExclusion } from '@plitzi/sdk-shared/navigation';

import { elementSection, folderSection, PAGES_SECTIONS } from '../../AppDirectory/sites';

import type { AccessLevel, SitemapEntry } from '../types';
import type { Element, PageFolder } from '@plitzi/sdk-shared';

const text = (attributes: Record<string, unknown>, key: string): string => {
  const value = attributes[key];

  return typeof value === 'string' ? value : '';
};

const accessOf = (attributes: Record<string, unknown>): AccessLevel => {
  switch (attributes.accessLevel) {
    case 'public':
      return 'guests';
    case 'authenticated':
      return 'signedIn';
    default:
      return 'everyone';
  }
};

/**
 * Where something answers: its folder's address, then its own slug — a folder with no slug adds nothing, and a page
 * with none answers at its folder's address, as the router has them (`/support`, never `//account` nor `/support/`).
 */
export const joinPath = (folderPath: string, slug: string): string =>
  `/${[...folderPath.split('/'), ...slug.split('/')].filter(Boolean).join('/')}`;

/** The id of a site's group on the map: no folder's. */
export const siteEntryId = (section: string): string => `site:${section}`;

/**
 * The site's pages and folders as a tree: each folder holding what names it as its parent, its pages before its
 * folders and each sorted by name, and every page with what its card shows — where it answers, who may open it, what wraps it.
 *
 * `layouts` names each layout by id: a page refers to its layout by id, and the map shows the name. In a space that
 * serves businesses (`bySite`), the top of the tree is its sites — its own, a business's, what both share — as in the
 * Pages panel, each over what is of it.
 */
const schemaToSitemap = (
  pages: Element[],
  folders: PageFolder[],
  layouts: Record<string, string> = {},
  bySite = false
) => {
  type Child = { type: 'folder'; data: PageFolder; name: string } | { type: 'page'; data: Element; name: string };
  const children = new Map<string, Child[]>();
  const push = (parent: string, child: Child) => children.set(parent, [...(children.get(parent) ?? []), child]);
  const pageNames = new Map(pages.map(page => [page.id, text(page.attributes, 'name') || page.id]));

  for (const folder of folders) {
    push(folder.parentId || '', { type: 'folder', data: folder, name: folder.name });
  }

  for (const page of pages) {
    push(text(page.attributes, 'folder'), { type: 'page', data: page, name: pageNames.get(page.id) ?? page.id });
  }

  const walk = (folderId: string, folderPath: string): SitemapEntry[] =>
    [...(children.get(folderId) ?? [])]
      // Its pages, then its folders — as the Pages panel lists them — each by name.
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'page' ? -1 : 1))
      .map((child): SitemapEntry => {
        if (child.type === 'folder') {
          const { id, name, slug } = child.data;
          const path = joinPath(folderPath, slug);

          return { type: 'folder', id, title: name, path, children: walk(id, path) };
        }

        const { id, attributes, definition } = child.data;
        const notInSitemap = sitemapExclusion(child.data);
        const redirect = text(attributes, 'unauthorizedPageRedirect');
        // `layout` is the layout; `layoutContainer` the slot inside it the page fills, which names nothing to an author.
        const layoutId = text(attributes, 'layout');

        return {
          type: 'page',
          id,
          title: child.name,
          path: joinPath(folderPath, text(attributes, 'slug')),
          access: accessOf(attributes),
          isDefault: attributes.default === true,
          ...(layoutId ? { layout: layouts[layoutId] ?? layoutId } : {}),
          ...(definition.flag ? { flag: definition.flag } : {}),
          ...(notInSitemap ? { notInSitemap } : {}),
          ...(text(attributes, 'unauthorizedBehaviour') === 'redirect' && redirect
            ? { redirectTo: pageNames.get(redirect) ?? redirect }
            : {})
        };
      });

  const top = walk('', '');
  if (!bySite) {
    return top;
  }

  const sectionOf = (entry: SitemapEntry) => {
    if (entry.type === 'folder') {
      return folderSection(entry.id, folders);
    }

    const page = pages.find(candidate => candidate.id === entry.id);

    return page ? elementSection(page, folders) : 'shared';
  };

  return PAGES_SECTIONS.map((section): SitemapEntry => ({
    type: 'folder',
    id: siteEntryId(section.id),
    title: section.label,
    path: '/',
    site: section.id,
    children: top.filter(entry => sectionOf(entry) === section.id)
  })).filter(entry => entry.type === 'folder' && (entry.site !== 'shared' || entry.children.length > 0));
};

export default schemaToSitemap;
