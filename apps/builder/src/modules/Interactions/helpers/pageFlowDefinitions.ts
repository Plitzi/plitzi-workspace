import type { InteractionCallback } from '@plitzi/sdk-shared';

/** What a step may do, nearest first: the element itself, the site, the utilities, then every other element. */
const rank = (definition: InteractionCallback, ownerId: string): number => {
  if (definition.type === 'trigger') {
    return 0;
  }

  if (definition.type === 'callback') {
    return definition.elementId === ownerId ? 1 : 4;
  }

  return definition.type === 'globalCallback' ? 2 : 3;
};

/**
 * What a page's flow offers, as it is chosen from: what starts it by name, then what a step does with the element's own
 * first — and what other elements do said with the element that does it. Unsaid, a page offered `Toggle Container` once
 * for each of its containers, all with the same words.
 */
export const pageFlowDefinitions = (
  definitions: readonly InteractionCallback[],
  ownerId: string
): InteractionCallback[] =>
  definitions
    .map(definition => {
      if (definition.type !== 'callback') {
        return definition;
      }

      return definition.elementId === ownerId
        ? { ...definition, group: 'This element' }
        : { ...definition, group: 'Other elements', title: `${definition.title} · ${definition.elementId ?? ''}` };
    })
    .sort((a, b) => rank(a, ownerId) - rank(b, ownerId) || a.title.localeCompare(b.title));
