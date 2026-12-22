import type { ComponentDefinition, Element } from '@plitzi/sdk-shared';

/**
 * Whether an element takes others inside it, as its TYPE says: a heading stored with an empty `items` list is still a
 * heading, and what is put in it is drawn nowhere and refused by the space's check. A type the registry does not know
 * yet — a plugin still loading — is read by the element's own list.
 */
export const holdsChildren = (element: Element, definitions: Record<string, ComponentDefinition>): boolean => {
  const { type, items } = element.definition;

  return (
    Array.isArray(items) && (!Object.hasOwn(definitions, type) || Array.isArray(definitions[type].definition.items))
  );
};
