import { pageAccessOf } from '@plitzi/sdk-shared/schema';

import type { Element } from '@plitzi/sdk-shared';

const nameOf = (page: Element): string =>
  typeof page.attributes.name === 'string' && page.attributes.name !== '' ? page.attributes.name : page.id;

/**
 * The permissions the space's pages ask for (`access`), each with the pages that ask: what a role is most often made
 * of, offered before anything is typed, and said beside each permission a role gives.
 */
export const askedPermissions = (flat: Readonly<Record<string, Element>>): Map<string, string[]> => {
  const asked = new Map<string, string[]>();
  for (const element of Object.values(flat)) {
    if (element.definition.type !== 'page') {
      continue;
    }

    for (const permission of pageAccessOf(element.attributes)?.permissions ?? []) {
      asked.set(permission, [...(asked.get(permission) ?? []), nameOf(element)]);
    }
  }

  return asked;
};

/** What a permission is, in words: what the platform makes of it, else the pages that ask for it, else nothing. */
export const meaningOf = (
  permission: string,
  known: Readonly<Record<string, string>>,
  asked: ReadonlyMap<string, readonly string[]>
): string | undefined => {
  if (Object.hasOwn(known, permission)) {
    return known[permission];
  }

  const pages = asked.get(permission);
  if (!pages) {
    return undefined;
  }

  return pages.length === 1 ? `Opens the page ${pages[0]}` : `Opens the pages ${pages.join(', ')}`;
};
