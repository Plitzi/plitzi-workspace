import { pageTypeOf } from '@plitzi/sdk-shared/navigation';
import { isEssentialServerElement } from '@plitzi/sdk-shared/schema';

import { serverStepOf } from '../lint/maintenance';

import type { Suggestion } from './types';
import type { Element, Schema } from '@plitzi/sdk-shared';

/**
 * The pages a space draws when it cannot draw the page asked — the 404, the maintenance and the unavailable page — are
 * offered where they pay their way, as the 404 page is by authoring (`not-found-page`): the maintenance page to a space
 * whose pages ask its server for something — the window a person changes its data or its backends in — and the
 * unavailable page to one whose pages are drawn with what a server provider answers.
 */

/** Every element of the pages' tree and of each component's. */
const elementsOf = (schema: Schema): Element[] =>
  [schema.flat, ...Object.values(schema.components).map(component => component.flat)].flatMap(flat =>
    Object.values(flat)
  );

/** A page of the space, by id — none for an id `pages` lists and `flat` does not hold. */
const pageOf = (schema: Schema, pageId: string): Element | undefined =>
  Object.hasOwn(schema.flat, pageId) ? schema.flat[pageId] : undefined;

const hasPageOf = (schema: Schema, type: 'maintenance' | 'unavailable'): boolean =>
  schema.pages.some(pageId => pageTypeOf(pageOf(schema, pageId)?.attributes) === type);

/** The page a suggestion about the space is said on — its home, or its first page: where `quiet` declines it. */
const homeOf = (schema: Schema): string | undefined =>
  schema.pages.find(pageId => pageOf(schema, pageId)?.attributes.default === true) ?? schema.pages[0];

/** What on the space asks its server: a server provider, a form, a flow's server step. */
const asksTheServer = (element: Element): boolean =>
  element.definition.runtime === 'server' || element.definition.type === 'form' || serverStepOf(element) !== undefined;

export const suggestStandalonePages = (schema: Schema): Suggestion[] => {
  const home = homeOf(schema);
  if (home === undefined) {
    return [];
  }

  const elements = elementsOf(schema);
  const suggestions: Suggestion[] = [];
  if (!hasPageOf(schema, 'maintenance') && elements.some(asksTheServer)) {
    suggestions.push({
      code: 'maintenance-page',
      elementIds: [home],
      saves: 0,
      message:
        "The space's pages ask its server for something — a provider, a form, a flow's server step — and it has no maintenance page: it cannot go under maintenance on Plitzi (to change its data or its backends) until a version holds one, and a server of your own answers its plain words at every address. Add a page of `type: 'maintenance'` in its own words: no layout, nothing to press, `{{ maintenance.message }}` for what the owner said. Not wanted: `quiet: ['maintenance-page']` on the home page."
    });
  }

  const providers = elements.filter(element => element.definition.runtime === 'server');
  // An essential provider with no unavailable page is warned (`essential-unshown`): said once, there.
  if (!hasPageOf(schema, 'unavailable') && providers.length > 0 && !providers.some(isEssentialServerElement)) {
    suggestions.push({
      code: 'unavailable-page',
      elementIds: [home],
      saves: 0,
      message: `The space's pages are drawn with what ${providers.length === 1 ? 'a server provider answers' : `${String(providers.length)} server providers answer`}, and it has no unavailable page: its server out of reach, a visitor gets the browser's error page; its stores gone, the server's error. Add a page of \`type: 'unavailable'\` in its own words — the browser and the server keep a copy of it for then, and \`{{ unavailable.reason }}\` says why it is drawn — and mark a provider a page cannot go without \`essential: true\`. Not wanted: \`quiet: ['unavailable-page']\` on the home page.`
    });
  }

  return suggestions;
};
