import { movedAddress, redirectsOf } from '@plitzi/sdk-shared/navigation';

import { linkTargetOf, targetPathOf } from '../linkTargets';

import type { Suggestion } from './types';
import type { Element, Schema } from '@plitzi/sdk-shared';

/** How many addresses the message writes out: past them it says how many more there are. */
const SAID = 5;

/** The paths of the space an element sends a visitor to, as they are written: its own link's, and each `navigate`'s. */
const pathsOf = (element: Element): string[] => {
  const boundHref = element.definition.bindings?.attributes?.some(({ to }) => to === 'href') === true;
  const link = boundHref ? undefined : linkTargetOf(element);
  const steps = Object.values(element.definition.interactions ?? {}).flatMap(({ action, params }) =>
    action === 'navigate' && params.urlType === 'page' && typeof params.url === 'string' ? [params.url] : []
  );

  return [...(link === undefined ? [] : [link]), ...steps].flatMap(target => targetPathOf(target) ?? []);
};

/**
 * The links still written to an address a page left: each opens its page, by the redirect that keeps the old address, so
 * none is broken — and each is lost the day somebody removes that redirect. All of them in one, by address: a page moved
 * out of a folder leaves one per link that led to it.
 */
export const suggestMovedLinks = (schema: Schema): Suggestion[] => {
  if (redirectsOf(schema).length === 0) {
    return [];
  }

  const moved = new Map<string, { location: string; ids: Set<string> }>();
  const flats = [schema.flat, ...Object.values(schema.components).map(component => component.flat)];
  for (const element of flats.flatMap(flat => Object.values(flat))) {
    for (const path of pathsOf(element)) {
      const location = moved.get(path)?.location ?? movedAddress(schema, path)?.location;
      if (location !== undefined) {
        const ids = moved.get(path)?.ids ?? new Set<string>();
        moved.set(path, { location, ids: ids.add(element.id) });
      }
    }
  }

  if (moved.size === 0) {
    return [];
  }

  const elementIds = [...new Set([...moved.values()].flatMap(({ ids }) => [...ids]))];
  const said = [...moved].slice(0, SAID).map(
    ([path, { location, ids }]) =>
      `${path} → ${location} (${[...ids]
        .slice(0, SAID)
        .map(id => `"${id}"`)
        .join(', ')}${ids.size > SAID ? ` and ${String(ids.size - SAID)} more` : ''})`
  );
  const more = moved.size > SAID ? `; and ${String(moved.size - SAID)} addresses more` : '';

  return [
    {
      code: 'link-to-moved-address',
      elementIds,
      saves: 0,
      subjects: [...moved.keys()],
      message: `${elementIds.length === 1 ? '1 element still links' : `${String(elementIds.length)} elements still link`} to an address that moved: ${said.join('; ')}${more}. Each works, by the space's redirect. Write the new address, or the page's id, and it no longer needs one.`
    }
  ];
};
