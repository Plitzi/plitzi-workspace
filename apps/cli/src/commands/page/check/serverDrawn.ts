/**
 * What the server drew against what the browser drew: the HTML the server sends a page, asked as the page is, and the
 * elements whose text the two drew otherwise — said beside a hydration error, which names none in a build.
 */

import type { BrowserPage } from '../../../browser';

/** React's word for a page whose server markup the browser drew otherwise: its message, or its minified number. */
const HYDRATION = /hydrat|Minified React error #(418|423|425)/i;

/**
 * Run in the page: each element whose words the server's HTML (`served`) drew otherwise than the page does now — the
 * innermost, as a parent differs because its child does. Self-contained: it is sent to the browser as it is.
 */
export const drawnOtherwise = (served: string): string[] => {
  const words = (node: Element): string => node.textContent.replace(/\s+/g, ' ').trim();
  const idOf = (node: Element): string => node.getAttribute('data-plitzi-el') ?? '';
  // An id drawn more than once — a list's rows, a table's header and cells — is paired by its place among its
  // namesakes. Keyed by the id alone, the last row's text stood for every row: rows that matched were said to differ,
  // and a cell was set beside its column's header.
  const placesOf = (nodes: Element[]): { place: Map<Element, number>; count: Map<string, number> } => {
    const place = new Map<Element, number>();
    const count = new Map<string, number>();
    for (const node of nodes) {
      const seen = count.get(idOf(node)) ?? 0;
      place.set(node, seen);
      count.set(idOf(node), seen + 1);
    }

    return { place, count };
  };
  const servedNodes = Array.from(
    new DOMParser().parseFromString(served, 'text/html').querySelectorAll('[data-plitzi-el]')
  );
  const servedPlaces = placesOf(servedNodes);
  const before = new Map(
    servedNodes.map(node => [`${idOf(node)}#${String(servedPlaces.place.get(node) ?? 0)}`, words(node)])
  );
  const nodes = Array.from(document.querySelectorAll('[data-plitzi-el]'));
  const places = placesOf(nodes);
  // One drawn a different number of times on each side has no pair to compare: that count is what differs.
  const recounted = [...places.count].flatMap(([id, times]) => {
    const there = servedPlaces.count.get(id);

    return there === undefined || there === times
      ? []
      : [`${id} (drawn ${String(there)} times by the server → ${String(times)} in the browser)`];
  });
  const named = (node: Element): string =>
    (places.count.get(idOf(node)) ?? 0) > 1
      ? `${idOf(node)} #${String((places.place.get(node) ?? 0) + 1)}`
      : idOf(node);
  const serverText = (node: Element): string | undefined =>
    servedPlaces.count.get(idOf(node)) === places.count.get(idOf(node))
      ? before.get(`${idOf(node)}#${String(places.place.get(node) ?? 0)}`)
      : undefined;
  const differs = (node: Element): boolean => {
    const there = serverText(node);

    return there !== undefined && there !== words(node);
  };

  return recounted.concat(
    nodes.flatMap(node =>
      differs(node) && !Array.from(node.querySelectorAll('[data-plitzi-el]')).some(differs)
        ? [
            `${named(node)} ("${(serverText(node) ?? '').slice(0, 40)}" from the server → "${words(node).slice(0, 40)}" in the browser)`
          ]
        : []
    )
  );
};

/**
 * The HTML the server sends for `address`, asked as the page is — its cookies: a signed-in page's read as a guest's
 * missed every provider only an account sees (a run's scout read six of them "not in the HTML the server sent").
 */
export const serverHtml = async (page: Pick<BrowserPage, 'request'>, address: string): Promise<string> =>
  (await page.request.get(address)).text();

/**
 * A hydration error, said with the elements whose text the server and the browser drew differently — React names none
 * in a build ("Hydration failed" for the hero's time, found by reading the diff). The server's HTML is
 * asked again as the page is (its cookies), and each named element's text set beside the page's now.
 */
export const namedHydration = async (
  page: BrowserPage,
  address: string,
  errors: readonly string[]
): Promise<string[]> => {
  if (!errors.some(error => HYDRATION.test(error))) {
    return [...errors];
  }

  const html = await serverHtml(page, address).catch(() => undefined);
  const differ = html === undefined ? [] : await page.evaluate(drawnOtherwise, html).catch(() => []);

  return errors.map(error =>
    HYDRATION.test(error) && differ.length > 0
      ? `${error} — drawn otherwise by the server and the browser: ${differ.slice(0, 5).join('; ')}${differ.length > 5 ? `; ${String(differ.length - 5)} more` : ''}. A text the browser computes (a visitor's time, its zone) is drawn after hydration, never on the server; an attribute that differs (an id) is not a text, and shows only in React's own diff, which a development build gives`
      : error
  );
};
