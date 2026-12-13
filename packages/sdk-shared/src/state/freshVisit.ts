/**
 * A page asked for as a first visit (`?plitzi-visit=fresh`): nothing the visitor kept is read or written — not the
 * browser's entry, its storage nor the cookie the page server draws the page from. What the builder's comparison opens
 * the draft and a branch with, so both sides are the same visitor whatever each address kept (a cart, a choice).
 *
 * Not covered, on purpose for now: the experiments a visitor is drawn into, and the rollouts. Each address draws its
 * own (its cookie, or anew), so with an experiment live the two sides of a comparison may show different variants —
 * a difference the branch did not make.
 */
export const FRESH_VISIT_PARAM = 'plitzi-visit';

export const FRESH_VISIT_VALUE = 'fresh';

/** Whether an address's query asks for a first visit. */
export const isFreshVisit = (search: string | undefined): boolean => {
  if (!search) {
    return false;
  }

  try {
    return new URLSearchParams(search).get(FRESH_VISIT_PARAM) === FRESH_VISIT_VALUE;
  } catch {
    return false;
  }
};

/** An address asked for as a first visit, its own query kept. */
export const asFreshVisit = (url: string): string => {
  const parsed = new URL(url);
  parsed.searchParams.set(FRESH_VISIT_PARAM, FRESH_VISIT_VALUE);

  return parsed.href;
};

/**
 * Whether the page in this window was opened as a first visit — read once, as it was opened: a link followed in it
 * leaves the parameter behind, and the visit stays a first one.
 */
// A window without a location is a server render's (a shim, a test's document): no visit was opened in it.
const openedLocation: unknown = typeof window === 'undefined' ? undefined : Reflect.get(window, 'location');
const openedSearch: unknown =
  typeof openedLocation === 'object' && openedLocation !== null ? Reflect.get(openedLocation, 'search') : undefined;

export const openedAsFreshVisit: boolean = typeof openedSearch === 'string' && isFreshVisit(openedSearch);
