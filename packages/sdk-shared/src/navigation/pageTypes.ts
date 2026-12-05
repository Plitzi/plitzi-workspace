import type { Element } from '../types';

/**
 * What a page is (`attributes.pageType`), said by the page rather than read off its slug — one word for each kind, so
 * a kind added later is one more value here and not one more trick in an address:
 *
 * - `page`: a page with an address of its own, its slug (the home is one, marked `default`). The type left out is this.
 * - `notFound`: the page of every address no other page answers in its place — the space, or its folder — sent with
 *   status 404. One per place. It has no address of its own.
 * - `maintenance`: the page visitors are drawn at every address while the space is under maintenance, sent with status
 *   503, and at none while it is open: no page to visit, never indexed. One per space.
 *
 * A page of any type but `page` is never the home, and its slug is not read.
 */
export const PAGE_TYPE_ATTRIBUTE = 'pageType';

export const PAGE_TYPES = ['page', 'notFound', 'maintenance'] as const;

export type PageType = (typeof PAGE_TYPES)[number];

export const isPageType = (value: unknown): value is PageType =>
  typeof value === 'string' && (PAGE_TYPES as readonly string[]).includes(value);

/** What a page is; a page that says nothing, or something no page is, is a page (the linter says the latter). */
export const pageTypeOf = (attributes: Record<string, unknown> | undefined): PageType => {
  const said = attributes?.[PAGE_TYPE_ATTRIBUTE];

  return isPageType(said) ? said : 'page';
};

/** Whether a page is the one for the addresses nothing answers in its place. */
export const isNotFoundPage = (attributes: Record<string, unknown> | undefined): boolean =>
  pageTypeOf(attributes) === 'notFound';

/** Whether a page is the space's maintenance page. */
export const isMaintenancePage = (attributes: Record<string, unknown> | undefined): boolean =>
  pageTypeOf(attributes) === 'maintenance';

/** The space's maintenance page — other than `except` — if it has one. */
export const maintenancePageOf = (
  { flat, pages }: { flat: Record<string, Element | undefined>; pages: readonly string[] },
  except?: string
): string | undefined => pages.find(id => id !== except && isMaintenancePage(flat[id]?.attributes));
