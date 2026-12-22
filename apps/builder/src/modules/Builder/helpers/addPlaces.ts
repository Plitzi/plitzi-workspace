import { ancestorTypeFor } from '@pmodules/Elements/ElementHelper';

import { pastePositions } from '../BuilderHelper';

import type { ComponentDefinition, DropPosition, Element } from '@plitzi/sdk-shared';

/** A place an element can be put in: a drop on `toId`. */
export type AddPlace = { toId: string; position: DropPosition };

export type AddContext = {
  selected: string | undefined;
  /** The page, layout or component open in the canvas. */
  rootId: string;
  flat: Record<string, Element>;
  definitions: Record<string, ComponentDefinition>;
};

const elementIn = (flat: Record<string, Element>, id: string | undefined): Element | undefined =>
  id !== undefined && Object.hasOwn(flat, id) ? flat[id] : undefined;

/** Whether what is put there has an element of `type` somewhere above it. */
const isUnder = (type: string, { toId, position }: AddPlace, flat: Record<string, Element>): boolean => {
  let at = elementIn(flat, position === 'inside' ? toId : elementIn(flat, toId)?.definition.parentId);
  while (at) {
    if (at.definition.type === type) {
      return true;
    }

    at = elementIn(flat, at.definition.parentId);
  }

  return false;
};

/**
 * Where an element added without pointing at a place goes, the best first: inside the one selected when it holds
 * others, else right after it, else at the end of the page. Whether each will have it is the drop's to say. One that
 * only works inside another — a carousel's track — goes nowhere else.
 */
export const addPlacesOf = (type: string, { selected, rootId, flat, definitions }: AddContext): AddPlace[] => {
  const current = elementIn(flat, selected);
  const beside =
    current && current.definition.rootId === rootId
      ? pastePositions(current, definitions).map(position => ({ toId: current.id, position }))
      : [];
  const places: AddPlace[] = [...beside, { toId: rootId, position: 'inside' }];
  const container = containerOf(type, definitions);

  return container === undefined ? places : places.filter(place => isUnder(container, place, flat));
};

/** The type an element only works somewhere inside, when it is a part of another. */
export const containerOf = (type: string, definitions: Record<string, ComponentDefinition>): string | undefined => {
  const container = ancestorTypeFor(type, Object.hasOwn(definitions, type) ? definitions[type] : undefined);

  return container === type ? undefined : container;
};
