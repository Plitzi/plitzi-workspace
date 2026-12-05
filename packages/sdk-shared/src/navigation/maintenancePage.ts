import type { Element } from '../types';

/**
 * The page a space shows its visitors while it is under maintenance — designed in the builder like any other, with the
 * space's own look, and marked: one per space ("Use as maintenance page"), as the 404 is one per place. Served with a
 * 503 at whatever address a visitor asks, and never at its own while the space is open: it is not a page to visit.
 */
export const MAINTENANCE_PAGE_ATTRIBUTE = 'maintenancePage';

/** Whether a page is the space's maintenance page. */
export const isMaintenancePage = (attributes: Record<string, unknown> | undefined): boolean =>
  attributes?.[MAINTENANCE_PAGE_ATTRIBUTE] === true;

/** The space's maintenance page — other than `except` — if it has one. */
export const maintenancePageOf = (
  { flat, pages }: { flat: Record<string, Element | undefined>; pages: readonly string[] },
  except?: string
): string | undefined => pages.find(id => id !== except && isMaintenancePage(flat[id]?.attributes));
