import type { SpaceMap, SpaceMapCall, SpaceMapLink, SpaceMapUse } from './types';

/** One card of the map: a page by its id, an action by its identifier, a resource by its id (`kv`, `http:<host>`…). */
export type SpaceMapRef = { kind: 'page' | 'action' | 'resource'; id: string };

/** What a card is part of: the calls, uses and ways along its chain, and the pages, actions and resources on it. */
export type SpaceMapChain = {
  calls: SpaceMapCall[];
  uses: SpaceMapUse[];
  links: SpaceMapLink[];
  pages: string[];
  actions: string[];
  resources: string[];
};

const unique = <T>(values: T[]): T[] => [...new Set(values)];

/**
 * A card's chain — what leads to it and where it leads, through what runs and what is reached: a page, the actions it
 * runs and what those reach (and the pages it is a step from, by a link, a `navigate` or a redirect); an action, the
 * pages that run it and what it reaches; a resource, the actions that reach it and the pages that run them. The ways
 * between pages are followed a step and no further: followed on, one page would bring the whole site.
 */
export const spaceMapChain = (map: SpaceMap, ref: SpaceMapRef): SpaceMapChain => {
  const usesOf = (actions: string[]) => map.uses.filter(use => actions.includes(use.action));
  const callsOf = (actions: string[]) => map.calls.filter(call => actions.includes(call.action));

  if (ref.kind === 'page') {
    const calls = map.calls.filter(call => call.page === ref.id);
    const actions = unique(calls.map(call => call.action));
    const uses = usesOf(actions);
    const links = map.links.filter(link => link.from === ref.id || link.to === ref.id);

    return {
      calls,
      uses,
      links,
      pages: unique([ref.id, ...links.map(link => (link.from === ref.id ? link.to : link.from))]),
      actions,
      resources: unique(uses.map(use => use.resource))
    };
  }

  const actions =
    ref.kind === 'action' ? [ref.id] : unique(map.uses.filter(use => use.resource === ref.id).map(use => use.action));
  const calls = callsOf(actions);
  const uses = ref.kind === 'action' ? usesOf(actions) : map.uses.filter(use => use.resource === ref.id);

  return {
    calls,
    uses,
    links: [],
    pages: unique(calls.map(call => call.page)),
    actions,
    resources: unique(uses.map(use => use.resource))
  };
};
