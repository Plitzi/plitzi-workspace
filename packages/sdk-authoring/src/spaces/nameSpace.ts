import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { Element, Schema } from '@plitzi/sdk-shared';

/** A page's JSON-LD that named the site `before`, naming it `name`; anything else it says as it was. */
const structuredDataNamed = (data: unknown, before: string, name: string): unknown => {
  if (Array.isArray(data)) {
    return data.map(item => structuredDataNamed(item, before, name));
  }

  return isRecord(data) && data.name === before ? { ...data, name } : data;
};

const pageNamed = (page: Element, before: string, name: string): Element => {
  const data: unknown = page.attributes.seoStructuredData;
  if (data === undefined) {
    return page;
  }

  return { ...page, attributes: { ...page.attributes, seoStructuredData: structuredDataNamed(data, before, name) } };
};

/**
 * A space's document under the name of the space it now is: its own (`definition.name`), what a tab and a shared link
 * call the site (`settings.siteName`), and each page's JSON-LD that named the site — so a space made from the blank one
 * or from a template never speaks of what it was made from (`blankTemplateFiles` does the same to a project's files).
 * Only where the old name was said: JSON-LD about something else, and the pages' own words, are the author's.
 */
export const nameSpace = (schema: Schema, name: string): Schema => {
  if (name.trim() === '') {
    throw new Error('A space is named by words: nameSpace was given an empty name.');
  }

  const before = schema.settings.siteName;
  const flat =
    before === undefined
      ? schema.flat
      : Object.fromEntries(
          Object.entries(schema.flat).map(([id, element]) => [
            id,
            schema.pages.includes(id) ? pageNamed(element, before, name) : element
          ])
        );

  return {
    ...schema,
    definition: { ...schema.definition, name },
    flat,
    settings: { ...schema.settings, siteName: name }
  };
};
