import { getPageFullPath, pageFolderPath, pageTypeOf } from '@plitzi/sdk-shared/navigation';

import type { Suggestion } from './types';
import type { Element, PageFolder, Schema } from '@plitzi/sdk-shared';

/**
 * A folder's own address (`/insights`, with `/insights/:slug` under it) is answered by the page in it with an empty
 * slug, its index. Written instead as a page of the folder's name, it is filed beside the folder — a page and a folder
 * called alike — or inside it under the same slug, where it answers `/insights/insights` and nothing answers `/insights`.
 */
export const suggestFolderIndex = (schema: Schema): Suggestion[] => {
  const pages = schema.pages.flatMap(id => {
    const page = Object.hasOwn(schema.flat, id) ? schema.flat[id] : undefined;

    return page && pageTypeOf(page.attributes) === 'page' ? [page] : [];
  });
  const pathOf = (page: Element) => getPageFullPath(schema.flat, schema.pageFolders, page.id, true);
  const answered = new Set(pages.map(pathOf));

  return schema.pageFolders.flatMap((folder: PageFolder) => {
    const address = pageFolderPath(schema.pageFolders, folder.id);
    const inside = pages.filter(page => page.attributes.folder === folder.id);
    // One that only groups its pages adds no address of its own, and an empty one has no index to give.
    if (folder.slug === '' || inside.length === 0) {
      return [];
    }

    const beside = pages.find(page => page.attributes.folder !== folder.id && pathOf(page) === address);
    if (beside && beside.attributes.default !== true) {
      return [
        {
          code: 'folder-index' as const,
          elementIds: [beside.id],
          saves: 0,
          message: `The page "${beside.id}" answers at ${address}, the address of the folder "${folder.name}", from outside it: the list of pages shows a page and a folder of one name. File it in the folder with an empty slug (\`folder: '${folder.id}', slug: ''\`): it answers at the same address, as the folder's index.`
        }
      ];
    }

    const doubled = inside.find(page => page.attributes.slug === folder.slug);

    return doubled && !answered.has(address)
      ? [
          {
            code: 'folder-index' as const,
            elementIds: [doubled.id],
            saves: 0,
            message: `The page "${doubled.id}" repeats the slug of its folder "${folder.name}": it answers at ${pathOf(doubled)}, and nothing answers at ${address}. Give it an empty slug (\`slug: ''\`) to make it the folder's index, at ${address}.`
          }
        ]
      : [];
  });
};
