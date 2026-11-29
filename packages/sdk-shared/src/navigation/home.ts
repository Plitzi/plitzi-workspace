import { pageAudienceOf } from '../tenants/pageTenant';

import type { Element, Schema } from '../types';

/**
 * The home a page made the home replaces: the page that is the home of its site. A space has one home; one serving
 * businesses, one for each of its sites — the product's, at its own address, and a business's (`pageAudienceOf`) — so
 * making a business's page its home leaves the product's where it is. Nothing when its site has no home yet, or when it
 * is the home already.
 */
export const homeReplacedBy = (
  schema: Pick<Schema, 'flat' | 'pages' | 'pageFolders'>,
  pageId: string
): string | undefined => {
  const page = schema.flat[pageId] as Element | undefined;
  if (!page) {
    return undefined;
  }

  const site = pageAudienceOf(page.attributes, schema.pageFolders);

  return schema.pages.find(id => {
    const other = schema.flat[id] as Element | undefined;

    return (
      id !== pageId &&
      other?.attributes.default === true &&
      pageAudienceOf(other.attributes, schema.pageFolders) === site
    );
  });
};
