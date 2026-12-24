import type { PageFolder } from '@plitzi/sdk-shared';

/** The folders one can be put in: not itself, nor any inside it — a circle no page of theirs could be reached through. */
const foldersToHold = (id: string | undefined, folders: readonly PageFolder[]): PageFolder[] => {
  const inside = new Set(id === undefined ? [] : [id]);
  let size = -1;
  while (size !== inside.size) {
    size = inside.size;
    for (const folder of folders) {
      if (folder.parentId && inside.has(folder.parentId)) {
        inside.add(folder.id);
      }
    }
  }

  return folders.filter(folder => !inside.has(folder.id));
};

export default foldersToHold;
