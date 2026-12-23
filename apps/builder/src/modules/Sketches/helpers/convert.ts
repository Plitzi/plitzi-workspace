import { documentIds, slugifyElementId, uniqueElementId } from '@plitzi/sdk-schema';
import { slugOf } from '@plitzi/sdk-shared/helpers';
import { pageFolderOf } from '@plitzi/sdk-shared/navigation';
import { childrenOf } from '@plitzi/sdk-shared/sketch';
import { colorVariable } from '@plitzi/sdk-shared/style';
import { generateCache } from '@plitzi/sdk-style';

import type { AuthorSpaceOptions, SketchConvertPart, SketchLayout } from '@plitzi/sdk-authoring';
import type { DisplayMode, Element, Snippet, Style, StyleVariables } from '@plitzi/sdk-shared';
import type { SketchPage, SketchPageWidth } from '@plitzi/sdk-shared/sketch';

/** The widths a converted page is checked at, beside the sketch's own. */
export const CONVERT_WIDTHS = { desktop: 0, tablet: 768, phone: 390 } as const;

export type ConvertWidth = keyof typeof CONVERT_WIDTHS;

/** Each part of a page that may convert, as the person reads it, and what leaving it off means. */
export const CONVERT_PARTS: readonly { part: SketchConvertPart; label: string; off: string }[] = [
  { part: 'structure', label: 'Structure', off: 'Always included' },
  { part: 'style', label: 'Style', off: 'New elements will have no styles' },
  { part: 'content', label: 'Content', off: 'On a new page, texts are included anyway' },
  { part: 'tries', label: 'Design changes', off: 'The space’s tokens will not change' },
  { part: 'components', label: 'Components changed', off: 'Components keep their current version' },
  { part: 'images', label: 'Images', off: 'The sketch’s pictures will be missing' },
  { part: 'links', label: 'Links', off: 'Links and buttons will not go anywhere yet' },
  { part: 'comments', label: 'Comments', off: 'Its comments stay in the sketch' }
];

/** How a free layer may be laid out, as the person picks it — `found` is what the rules are sure of. */
export const LAYOUT_CHOICES: readonly { value: SketchLayout | 'found'; label: string }[] = [
  { value: 'found', label: 'As found' },
  { value: 'column', label: 'Column' },
  { value: 'row', label: 'Row' },
  { value: 'grid', label: 'Grid' },
  { value: 'positioned', label: 'Fixed positions' }
];

export const isLayoutChoice = (value: string): value is SketchLayout | 'found' =>
  LAYOUT_CHOICES.some(choice => choice.value === value);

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
  const base = slugOf(name) || 'page';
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
    color: {
      ...space.variables.color,
      ...snippet.variables.color,
      ...Object.fromEntries(Object.entries(tries).map(([name, value]) => [name, colorVariable(value)]))
    }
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

/** What a sketch's page becomes in the space: a new page, a component, or the page it was taken from, updated. */
export type ConvertTarget = 'source' | 'page' | 'component';

/** What a page may become, the likeliest first: where it was taken from, or a new page. */
export const convertTargetsOf = ({
  kind
}: SketchPage['source']): readonly [
  { id: ConvertTarget; label: string },
  ...{ id: ConvertTarget; label: string }[]
] => {
  const page = { id: 'page', label: 'A new page' } as const;
  const component = { id: 'component', label: 'A component' } as const;

  switch (kind) {
    case 'space-page':
    case 'space-part':
      return [{ id: 'source', label: 'Its page' }, page, component];
    case 'space-component':
      return [component, page];
    default:
      return [page, component];
  }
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

/** A number with its noun, one or many: "1 look", "3 looks". */
export const counted = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

/** The space's breakpoint a sketch page's width is drawn and written at. */
export const displayModeOf = (breakpoint: SketchPageWidth): DisplayMode =>
  breakpoint === 'phone' ? 'mobile' : breakpoint;

/** A sketch page's width for what the canvas shows: a phone's for its mobile breakpoint. */
export const pageWidthOf = (mode: DisplayMode): SketchPageWidth => (mode === 'mobile' ? 'phone' : mode);

/**
 * What a conversion is authored against: the classes the space declares already, which what converts names and never
 * carries — a page taken from the space wears them.
 */
export const authoringIn = (style: Pick<Style, 'platform'>): AuthorSpaceOptions => ({
  declaredClasses: Object.values(style.platform.desktop)
    .filter(item => item.type === 'class')
    .map(item => item.name)
});
