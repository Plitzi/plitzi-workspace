import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/** Whether a layer or an object is what a search asks for: by its words, name, kind, classes or tokens. */
const matches = (node: SketchNode, words: string[]): boolean => {
  const said = [
    node.name,
    node.type === 'layer' ? 'layer' : node.kind,
    node.type === 'object' ? node.text : undefined,
    node.type === 'object' ? node.alt : undefined,
    node.type === 'object' ? node.placeholder : undefined,
    ...(node.type === 'object' ? (node.classes ?? []) : []),
    node.look.fill,
    node.look.color,
    node.look.font
  ]
    .filter((part): part is string => typeof part === 'string')
    .join(' ')
    .toLowerCase();

  return words.every(word => said.includes(word));
};

/**
 * What a search finds on a sketch, page by page, in reading order — after Pizarra's `search.ts`: every word of the
 * query in what a layer or object is, says or wears. Nothing when the query is empty.
 */
export const searchSketch = (pages: readonly SketchPage[], query: string): { pageId: string; nodeId: string }[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  return pages.flatMap(page =>
    Object.values(page.nodes)
      .filter(node => matches(node, words))
      .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
      .map(node => ({ pageId: page.id, nodeId: node.id }))
  );
};

/** The CSS that dims, on a page's canvas, every layer and object a search did not find there. */
export const dimmedCss = (page: SketchPage, found: ReadonlySet<string>): string =>
  Object.keys(page.nodes)
    .filter(id => !found.has(id) && /^[A-Za-z][A-Za-z0-9_-]*$/.test(id))
    .map(id => `[data-plitzi-el="${id}"]{opacity:0.2!important}`)
    .join('\n');
