import { isNotFoundPage, PAGE_TYPE_ATTRIBUTE, UNAVAILABLE_WHEN_ATTRIBUTE } from './pageTypes';
import { NOT_FOUND_ROUTE } from './routes';

import type { PageType } from './pageTypes';
import type { Element } from '../types';

/**
 * The pages for the addresses nothing answers, as an editor keeps them: one per place — the space, or one folder —, or
 * the router would pick one of two and an address land on whichever it picked (authoring refuses it, `not-found-twice`).
 * Whatever makes a page the 404 of a place — its type made `notFound`, a move into a folder, "use as 404 page" — asks
 * here first which page already is.
 */

type Pages = { flat: Record<string, Element | undefined>; pages: readonly string[] };

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The folder a page sits in — `''`, the space's top level. */
export const pageFolderOf = (attributes: Record<string, unknown> | undefined): string => text(attributes?.folder);

/** The page that already answers what nothing else does in `folder` (`''`, the space) — other than `except` — if one does. */
export const notFoundPageIn = ({ flat, pages }: Pages, folder: string, except?: string): string | undefined =>
  pages.find(id => {
    const attributes = flat[id]?.attributes;

    return id !== except && isNotFoundPage(attributes) && pageFolderOf(attributes) === folder;
  });

/** A page's name as a slug: `Not found` → `not-found`. */
export const slugOfName = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replaceAll(/\s+/g, '-')
    .replaceAll(/[^a-z0-9-]/g, '')
    .replaceAll(/-+/g, '-')
    .replaceAll(/^-|-$/g, '');

/**
 * A slug for a page that becomes a page of its own again — once its place's 404, say — from its name, that no other
 * page in its folder has (`not-found`, `not-found-2`), so it has an address of its own rather than none.
 */
export const freeSlugFor = ({ flat, pages }: Pages, pageId: string): string => {
  const attributes = flat[pageId]?.attributes;
  const folder = pageFolderOf(attributes);
  const base = slugOfName(text(attributes?.name)) || 'page';
  const taken = new Set(
    pages
      .filter(id => id !== pageId && pageFolderOf(flat[id]?.attributes) === folder)
      .map(id => text(flat[id]?.attributes.slug))
  );
  let slug = base;
  for (let index = 2; taken.has(slug); index += 1) {
    slug = `${base}-${String(index)}`;
  }

  return slug;
};

/**
 * A page's attributes made the type given — whatever changes it, the Pages panel's actions or its settings. A 404 or
 * maintenance page has no address of its own and is never the home; made a page again, it gets an address: its own
 * slug when it has one, else one of its name nobody beside it has ({@link freeSlugFor}).
 */
export const attributesAsType = (space: Pages, pageId: string, type: PageType): Record<string, unknown> => {
  // When it is drawn is the unavailable page's alone: made another, the page leaves it behind.
  const {
    [PAGE_TYPE_ATTRIBUTE]: _was,
    [UNAVAILABLE_WHEN_ATTRIBUTE]: when,
    ...attributes
  } = space.flat[pageId]?.attributes ?? {};
  if (type === 'unavailable') {
    return {
      ...attributes,
      ...(when === undefined ? {} : { [UNAVAILABLE_WHEN_ATTRIBUTE]: when }),
      [PAGE_TYPE_ATTRIBUTE]: type,
      default: false
    };
  }

  if (type !== 'page') {
    return { ...attributes, [PAGE_TYPE_ATTRIBUTE]: type, default: false };
  }

  const slug = text(attributes.slug);

  return { ...attributes, slug: slug !== '' && slug !== NOT_FOUND_ROUTE ? slug : freeSlugFor(space, pageId) };
};
