import type { MapEntry } from '../types';

export type SitemapSearch = {
  /** What matched, in the order the map reads. */
  matches: string[];
  /** The matches and every folder or frame above one: what stays lit while the rest dims. */
  visible: Set<string>;
  /** The folders and frames above a match: shown open whatever was folded. */
  ancestors: Set<string>;
};

/** What a search reads of each entry: a page's or folder's name and address, an action's name and id, a resource's words. */
const wordsOf = (entry: MapEntry): string | undefined => {
  switch (entry.type) {
    case 'page':
    case 'folder':
      // A site's group is the map's heading, never a find: what it holds is.
      return entry.type === 'folder' && entry.site !== undefined ? undefined : `${entry.title} ${entry.path}`;
    case 'action':
      return `${entry.action.name} ${entry.action.id}`;
    case 'resource':
      return `${entry.resource.label} ${entry.resource.details.join(' ')}`;
    case 'group':
      return undefined;
  }
};

const childrenOf = (entry: MapEntry): MapEntry[] =>
  entry.type === 'folder' || entry.type === 'group' ? entry.children : [];

/** The entries whose words hold the query — case aside — and the folders and frames that lead to them. */
const searchSitemap = (entries: MapEntry[], query: string): SitemapSearch => {
  const needle = query.trim().toLowerCase();
  const matches: string[] = [];
  const ancestors = new Set<string>();

  const walk = (list: MapEntry[], parents: string[]) => {
    for (const entry of list) {
      if (wordsOf(entry)?.toLowerCase().includes(needle)) {
        matches.push(entry.id);
        parents.forEach(parent => ancestors.add(parent));
      }

      walk(childrenOf(entry), [...parents, entry.id]);
    }
  };

  if (needle) {
    walk(entries, []);
  }

  return { matches, visible: new Set([...matches, ...ancestors]), ancestors };
};

export default searchSitemap;
