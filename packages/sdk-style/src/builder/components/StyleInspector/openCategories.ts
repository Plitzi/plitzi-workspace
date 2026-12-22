import { CATEGORY_IDS, CATEGORY_KEYS } from './categoryKeys';

import type { CategoryId } from './categoryKeys';
import type { StyleObject } from '@plitzi/sdk-shared';

/** The categories holding a value these rules set: the ones whose header shows the blue dot. */
export const categoriesSetBy = (rules: StyleObject | undefined): CategoryId[] =>
  rules ? CATEGORY_IDS.filter(id => CATEGORY_KEYS[id].dot.some(key => key in rules)) : [];

/**
 * Where styling something with nothing set starts: how it lays out what it holds, how large a picture or a video is,
 * and the text of everything else.
 */
export const firstCategoryOf = (holdsItems: boolean, marketCategory?: string): CategoryId => {
  if (holdsItems) {
    return 'display';
  }

  return marketCategory === 'media' ? 'size' : 'typography';
};
