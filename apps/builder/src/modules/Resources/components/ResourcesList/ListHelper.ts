import type { ResourceDirectory } from './ResourcesList';
import type { Resource } from '@plitzi/sdk-shared';

const defaultFolderName = 'All resources';

const sortDirectories = (a: ResourceDirectory, b: ResourceDirectory) => {
  if (a.name === defaultFolderName) {
    return -1;
  }

  if (b.name === defaultFolderName) {
    return 1;
  }

  if (a.name === 'Plugins' && b.name !== 'Plugins') {
    return 1;
  }

  if (b.name === 'Plugins' && a.name !== 'Plugins') {
    return -1;
  }

  if (a.name === 'Snippets' && b.name !== 'Snippets') {
    return 1;
  }

  if (b.name === 'Snippets' && a.name !== 'Snippets') {
    return -1;
  }

  return a.name.localeCompare(b.name);
};

/** Plugins and snippets have folders of their own; anything else goes where its path puts it. */
const FOLDER_OF_TYPE: Partial<Record<Resource['type'], string>> = {
  plugin: 'Plugins',
  snippet: 'Snippets'
};

const getDirectories = (
  prefix: string = 'https://cdn.plitzi.com/website/assets/',
  items: Resource[] = []
): ResourceDirectory[] => {
  const directoriesMap = new Map<string, Resource[]>([
    [defaultFolderName, []],
    ['Snippets', []],
    ['Plugins', []]
  ]);
  const addTo = (folder: string, item: Resource): void => {
    directoriesMap.set(folder, [...(directoriesMap.get(folder) ?? []), item]);
  };

  const prefixParsed = prefix && !prefix.endsWith('/') ? `${prefix}/` : prefix;
  items.forEach(item => {
    const folder = FOLDER_OF_TYPE[item.type];
    if (folder) {
      addTo(folder, item);

      return;
    }

    const parts = item.id.substring(prefixParsed.length).split('/');
    addTo(parts.length > 1 ? parts[0] : defaultFolderName, item);
  });

  return [...directoriesMap.entries()]
    .map(([name, items]) => {
      const isDefault = [defaultFolderName, 'Plugins', 'Snippets'].includes(name);

      return {
        name,
        items,
        canDrop: !['Plugins', 'Snippets'].includes(name),
        canRemove: !isDefault,
        isDefault
      };
    })
    .sort(sortDirectories);
};

export { getDirectories, sortDirectories };
