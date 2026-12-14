import { documentIds, slugifyElementId, uniqueElementId } from '@plitzi/sdk-schema';
import { pageFolderOf, slugOfName } from '@plitzi/sdk-shared/navigation';
import { childrenOf } from '@plitzi/sdk-shared/sketch';
import { generateCache } from '@plitzi/sdk-style';

import type { SketchConvertPart, SketchLayout } from '@plitzi/sdk-authoring';
import type { Element, Snippet, Style, StyleVariables } from '@plitzi/sdk-shared';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** The widths a converted page is checked at, beside the sketch's own (RFC 0022 § Converting). */
export const CONVERT_WIDTHS = { desktop: 0, tablet: 768, phone: 390 } as const;

export type ConvertWidth = keyof typeof CONVERT_WIDTHS;

/** Each part of a page that may convert, as the person reads it, and what leaving it off means. */
export const CONVERT_PARTS: readonly { part: SketchConvertPart; label: string; off: string }[] = [
  { part: 'structure', label: 'Structure', off: 'Always written: the rest hangs from it' },
  { part: 'style', label: 'Style', off: 'The new elements come unstyled' },
  { part: 'content', label: 'Content', off: 'The words are written as drawn all the same on a new page' },
  { part: 'tries', label: 'Design tries', off: 'The space’s tokens stay as they are' },
  { part: 'components', label: 'Components changed', off: 'Instances of the space’s components as they are' },
  { part: 'images', label: 'Images', off: 'Nothing where the sketch’s pictures were' },
  { part: 'links', label: 'Links', off: 'Links and buttons go nowhere yet' },
  { part: 'comments', label: 'Comments', off: 'The page’s threads stay with the sketch' }
];

/** How a free layer may be laid out, as the person picks it — `found` is what the rules are sure of. */
export const LAYOUT_CHOICES: readonly { value: SketchLayout | 'found'; label: string }[] = [
  { value: 'found', label: 'As found' },
  { value: 'column', label: 'Column' },
  { value: 'row', label: 'Row' },
  { value: 'grid', label: 'Grid' },
  { value: 'positioned', label: 'Kept positioned' }
];

export const isLayoutChoice = (value: string): value is SketchLayout | 'found' =>
  LAYOUT_CHOICES.some(choice => choice.value === value);

const kebab = (name: string): string => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

/** The space's classes, each with its own rules at desktop width as CSS reads them: what a converted look is matched to. */
export const spaceClassesOf = (platform: Style['platform']): Record<string, Record<string, string | number>> =>
  Object.fromEntries(
    Object.values(platform.desktop)
      .filter(item => item.type === 'class')
      .map(item => [
        item.name,
        Object.fromEntries(
          Object.entries(
            (Object.hasOwn(item.attributes, 'base') ? item.attributes.base.default : undefined) ?? {}
          ).flatMap(([property, value]) =>
            typeof value === 'string' || typeof value === 'number' ? [[kebab(property), value]] : []
          )
        )
      ])
  );

/** The layers a page's chosen part holds that place what they hold freely — the page itself first, a holder too. */
export const freeHoldersOf = (page: SketchPage, layers: readonly string[]): { id: string; label: string }[] => {
  const chosen = new Set(layers);
  const holders: { id: string; label: string }[] = [{ id: page.id, label: 'The page' }];
  const visit = (parentId: string): void => {
    for (const node of childrenOf(page, parentId)) {
      if (node.hidden || (parentId === page.id && chosen.size > 0 && !chosen.has(node.id)) || node.type !== 'layer') {
        continue;
      }

      if (node.arrangement.mode === 'free') {
        holders.push({ id: node.id, label: node.name ?? node.id });
      }

      visit(node.id);
    }
  };
  visit(page.id);

  return holders;
};

/**
 * Where each of a sketch's pages already made a page of the space is now, by the sketch page's id: what a converted
 * link or button goes to. A page of the space since deleted is no place to go.
 */
export const linkTargetsOf = (
  pages: Record<string, SketchPage>,
  spacePages: ReadonlySet<string>
): Record<string, string> =>
  Object.fromEntries(
    Object.values(pages).flatMap(page =>
      page.converted && spacePages.has(page.converted.spacePageId) ? [[page.id, page.converted.spacePageId]] : []
    )
  );

/** The addresses and ids a new page may not take: the pages at the top of the space, and every id it holds. */
export const takenBy = (
  schema: Parameters<typeof documentIds>[0] & { pages: string[] }
): { ids: ReadonlySet<string>; slugs: ReadonlySet<string> } => ({
  ids: documentIds(schema),
  slugs: new Set(
    schema.pages.flatMap(id => {
      const attributes = Object.hasOwn(schema.flat, id) ? schema.flat[id].attributes : undefined;

      return attributes && pageFolderOf(attributes) === '' && typeof attributes.slug === 'string'
        ? [attributes.slug]
        : [];
    })
  )
});

/**
 * A new page's name, address and id from a sketch page's title: the address no page at the top of the space answers at
 * (`pricing`, `pricing-2`), the id free in it.
 */
export const pageNamesFor = (
  title: string,
  taken: { ids: ReadonlySet<string>; slugs: ReadonlySet<string> }
): { name: string; slug: string; id: string } => {
  const name = title.trim().slice(0, 20);
  const base = slugOfName(name) || 'page';
  let slug = base;
  for (let index = 2; taken.slugs.has(slug); index += 1) {
    slug = `${base}-${String(index)}`;
  }

  // Named as the page form names it: after its address.
  return { name, slug, id: uniqueElementId(slugifyElementId(slug) || 'page', candidate => taken.ids.has(candidate)) };
};

/** The space's style with a snippet's beside it and the tokens tried: what its preview is drawn with. */
export const previewStyleOf = (
  space: Style,
  snippet: Pick<Style, 'platform' | 'variables'>,
  tries: Readonly<Record<string, string>>
): Style => {
  const platform = { ...space.platform };
  for (const [mode, items] of Object.entries(snippet.platform) as [
    keyof Style['platform'],
    Style['platform']['desktop']
  ][]) {
    platform[mode] = { ...space.platform[mode], ...items };
  }

  const variables: Partial<StyleVariables> = {
    ...space.variables,
    ...snippet.variables,
    color: { ...space.variables.color, ...snippet.variables.color, ...tries }
  };
  const style = { ...space, platform, variables };

  return { ...style, cache: generateCache(style) };
};

/** A snippet as the builder inserts it into a page: every element rooted there, its top under the page. */
export const insertionOf = (
  snippet: Snippet,
  pageId: string
): { baseElement: Element; elements: Record<string, Element> } | undefined => {
  const elements = structuredClone(snippet.schema.flat);
  const top = Object.hasOwn(elements, snippet.definition.baseElementId)
    ? elements[snippet.definition.baseElementId]
    : undefined;
  if (!top) {
    return undefined;
  }

  for (const element of Object.values(elements)) {
    element.definition.rootId = pageId;
  }

  top.definition.parentId = pageId;

  return {
    baseElement: { id: top.id, definition: top.definition, attributes: top.attributes },
    elements
  };
};

/** A layer or object as a person names it: its name, its words, or its kind. */
export const nodeNameOf = (page: SketchPage, id: string): string => {
  const node = Object.hasOwn(page.nodes, id) ? page.nodes[id] : undefined;

  return node?.name ?? (node?.type === 'object' ? (node.text ?? node.kind) : id);
};

/** The widths a converted page is drawn at, as tabs. */
export const WIDTH_TABS: readonly { id: ConvertWidth; label: string }[] = [
  { id: 'desktop', label: 'The page’s width' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'phone', label: 'Phone' }
];

/** A part switched on or off, structure always kept: what the rest hangs from. */
export const withPart = (
  parts: readonly SketchConvertPart[],
  part: SketchConvertPart,
  on: boolean
): SketchConvertPart[] =>
  part === 'structure' ? [...parts] : on ? [...new Set([...parts, part])] : parts.filter(each => each !== part);

export const isConvertPart = (value: string): value is SketchConvertPart =>
  CONVERT_PARTS.some(entry => entry.part === value);

/**
 * The pages of a flow made pages of the space together: each named before any is written — free in the space and of
 * each other — so each one's links and buttons go to the others.
 */
export const flowPlanOf = (
  flowPages: readonly SketchPage[],
  taken: { ids: ReadonlySet<string>; slugs: ReadonlySet<string> }
): { page: SketchPage; names: { name: string; slug: string; id: string } }[] => {
  const ids = new Set(taken.ids);
  const slugs = new Set(taken.slugs);

  return flowPages.map(page => {
    const names = pageNamesFor(page.title, { ids, slugs });
    ids.add(names.id);
    slugs.add(names.slug);

    return { page, names };
  });
};
