import { describe, expect, it } from 'vitest';

import foldersToHold from './foldersToHold';

import type { PageFolder } from '@plitzi/sdk-shared';

const folder = (id: string, parentId?: string): PageFolder => ({
  id,
  name: id,
  slug: id,
  ...(parentId ? { parentId } : {})
});

describe('the folders one can be put in', () => {
  // Listed before what they are in, as a folder moved later is.
  const folders = [folder('grandchild', 'child'), folder('child', 'shop'), folder('shop'), folder('blog')];

  it('leaves out itself and every folder inside it, however deep', () => {
    expect(foldersToHold('shop', folders).map(({ id }) => id)).toEqual(['blog']);
    expect(foldersToHold('child', folders).map(({ id }) => id)).toEqual(['shop', 'blog']);
  });

  it('offers every one to a folder being made', () => {
    expect(foldersToHold(undefined, folders)).toHaveLength(4);
  });
});
