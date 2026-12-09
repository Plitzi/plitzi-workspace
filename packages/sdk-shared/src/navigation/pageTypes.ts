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
 * - `unavailable`: the page visitors are drawn when the space cannot be served as it should — the platform down, or a
 *   service its page needs — at the address they asked, sent with status 503 and `Retry-After`, in the scenarios it
 *   says (`unavailableWhen`): no page to visit, never indexed. One per space.
 *
 * A page of any type but `page` is never the home, and its slug is not read.
 */
export const PAGE_TYPE_ATTRIBUTE = 'pageType';

export const PAGE_TYPES = ['page', 'notFound', 'maintenance', 'unavailable'] as const;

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

/** Whether a page is the space's unavailable page. */
export const isUnavailablePage = (attributes: Record<string, unknown> | undefined): boolean =>
  pageTypeOf(attributes) === 'unavailable';

/**
 * When the unavailable page is drawn — each the author decides (`unavailableWhen`):
 *
 * - `serverDown`: the space's server answers nothing — or a proxy answers for it — and the browser draws the copy of the
 *   page it keeps (`UNAVAILABLE_COPY_PATH`).
 * - `platformDown`: the server answers but cannot read the space — the stores it is kept in are gone — and draws the
 *   copy of the page it keeps.
 * - `providerFailed`: a provider the page cannot go without (`essential`) failed: its address, its service, its action.
 * - `providerSlow`: one of them answered nothing within what the page waits (`rsc.elementTimeoutMs`).
 */
export const UNAVAILABLE_SCENARIOS = ['serverDown', 'platformDown', 'providerFailed', 'providerSlow'] as const;

export type UnavailableScenario = (typeof UNAVAILABLE_SCENARIOS)[number];

/** The attribute of the unavailable page that says when it is drawn: every scenario when left out. */
export const UNAVAILABLE_WHEN_ATTRIBUTE = 'unavailableWhen';

export const isUnavailableScenario = (value: unknown): value is UnavailableScenario =>
  typeof value === 'string' && (UNAVAILABLE_SCENARIOS as readonly string[]).includes(value);

/** When the unavailable page is drawn: what it says, every scenario where it says nothing (the linter says the rest). */
export const unavailableWhenOf = (attributes: Record<string, unknown> | undefined): UnavailableScenario[] => {
  const said = attributes?.[UNAVAILABLE_WHEN_ATTRIBUTE];

  return Array.isArray(said) ? said.filter(isUnavailableScenario) : [...UNAVAILABLE_SCENARIOS];
};

/**
 * Why the unavailable page is drawn, as the page reads it (`unavailable.reason`): `down` — the server cannot be
 * reached, or cannot read the space — or the providers it names (`providers`, by element id) failed or were too slow.
 */
export type UnavailableFacts = { reason: 'down' | 'providerFailed' | 'providerSlow'; providers?: string[] };

/** The space's unavailable page, if it has one that is drawn in `scenario`. */
export const unavailablePageFor = (
  { flat, pages }: { flat: Record<string, Element | undefined>; pages: readonly string[] },
  scenario: UnavailableScenario
): string | undefined =>
  pages.find(
    id => isUnavailablePage(flat[id]?.attributes) && unavailableWhenOf(flat[id]?.attributes).includes(scenario)
  );

/** The space's unavailable page — other than `except` — if it has one, whatever it is drawn in. */
export const unavailablePageOf = (
  { flat, pages }: { flat: Record<string, Element | undefined>; pages: readonly string[] },
  except?: string
): string | undefined => pages.find(id => id !== except && isUnavailablePage(flat[id]?.attributes));

/** The space's maintenance page — other than `except` — if it has one. */
export const maintenancePageOf = (
  { flat, pages }: { flat: Record<string, Element | undefined>; pages: readonly string[] },
  except?: string
): string | undefined => pages.find(id => id !== except && isMaintenancePage(flat[id]?.attributes));
