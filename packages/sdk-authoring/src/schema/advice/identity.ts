import { isNotFoundPage } from '@plitzi/sdk-shared/navigation';
import { pageAccessOf } from '@plitzi/sdk-shared/schema';

import type { Suggestion } from './types';
import type { Schema } from '@plitzi/sdk-shared';

const said = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/**
 * The picture a link to the site shows, offered where it is the server's to choose: no `settings.shareImage`, and a
 * page anyone may open that names none of its own (`seoImage`, with its search settings on). A deployment that makes
 * one — Plitzi draws the home page — shows that; one that makes none shows a bare card. Never a page kept from someone
 * or the not-found page: neither is what a link is shared to.
 */
export const suggestShareImage = (schema: Schema): Suggestion[] => {
  if (said(schema.settings.shareImage)) {
    return [];
  }

  const bare = schema.pages.filter(id => {
    const page = Object.hasOwn(schema.flat, id) ? schema.flat[id] : undefined;
    if (!page || pageAccessOf(page.attributes) !== undefined || isNotFoundPage(page.attributes)) {
      return false;
    }

    return !(page.attributes.seoEnabled === true && said(page.attributes.seoImage));
  });
  if (bare.length === 0) {
    return [];
  }

  const pages =
    bare.length === 1
      ? '1 page anyone may open names no picture of its own'
      : `${String(bare.length)} pages anyone may open name no picture of their own`;

  return [
    {
      code: 'share-image-missing',
      message: `\`settings.shareImage\` is not set, and ${pages}: a link shows the one the server makes, if it makes one. Choose the site's own — \`shareImage: '/og.png'\`, about 1200×630 — or give a page its \`seoImage\`.`,
      elementIds: bare,
      saves: 0
    }
  ];
};
