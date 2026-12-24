import { rendersNoTag } from '@plitzi/sdk-schema';
import { getPageFullPath } from '@plitzi/sdk-shared/navigation';
import { anchorOf, isAnchor, resolveLayoutChain, markdownHeadings } from '@plitzi/sdk-shared/schema';

import { elementAttributeNames } from '../../elements/attributeNames';
import { boundAttribute } from '../bindings';
import { bindingsOf } from './elementBindings';

import type { LintContext } from './context';
import type { Element } from '@plitzi/sdk-shared';

/**
 * Whether an element is drawn in a list's rows — a list with `items`, which draws its row once per item: its anchor is
 * then each row's own, named after the row (`faq-answer-luna`), and no link can name one of them by its anchor.
 */
const inRows = (ctx: LintContext, id: string): boolean =>
  [...ctx.ancestors(id)].some(each => {
    const element = ctx.element(each);

    return element?.definition.type === 'list' && element.attributes.source === 'controlled';
  });

const FORMAT = 'lowercase letters, digits and "-", starting with a letter';

const attributeText = (element: Element, key: string): string => {
  const value: unknown = element.attributes[key];

  return typeof value === 'string' ? value : '';
};

/** The layouts around a page, innermost first. */
const layoutsOf = (ctx: LintContext, pageId: string): string[] => {
  const page = ctx.element(pageId);

  return page
    ? resolveLayoutChain(
        id => ctx.element(id),
        attributeText(page, 'layout'),
        attributeText(page, 'layoutContainer')
      ).map(link => link.layout)
    : [];
};

/** What a page carries that a link to a section may land on, and what it was perhaps meant to. */
export interface PageSections {
  /** Its anchors, with the elements that carry each: an element's own, and every heading a Markdown element renders. */
  anchors: Map<string, string[]>;
  /** The anchors its lists draw per row: each row's is its own, named after it. */
  rows: Set<string>;
  /** Anchors written as an attribute nothing reads, by the element they are on. */
  asAttributes: Map<string, string>;
  /** Sections said another way: a tab its `hash` opens, a raw tag's `id`, a heading a component draws. */
  drawn: Set<string>;
  /** Whether something on it draws ids no document says — a plugin, a block of raw markup, a Markdown from the data. */
  unread: boolean;
}

const isBound = (element: Element, attribute: string): boolean =>
  bindingsOf(element).some(({ binding }) => binding.enabled !== false && boundAttribute(binding.to) === attribute);

/** The built-in elements that render markup or code of their author's, or another space: their ids are not read here. */
const DRAWS_MARKUP = new Set(['blockHtml', 'blockJsx', 'richText', 'plitziSdk', 'custom']);

const headingsOf = (element: Element): string[] =>
  element.definition.type === 'markdown'
    ? markdownHeadings(attributeText(element, 'content')).map(heading => heading.anchor)
    : [];

/** What an element adds to its page's sections besides anchors: ids and hashes said another way, or out of sight. */
const readDrawn = (
  ctx: LintContext,
  element: Element,
  sections: PageSections,
  within: ReadonlySet<string> = new Set()
): void => {
  const { type } = element.definition;
  const { drawn } = sections;
  const content = attributeText(element, 'content');
  sections.unread ||=
    DRAWS_MARKUP.has(type) ||
    !Object.hasOwn(elementAttributeNames, type) ||
    (type === 'nodeHtml' && isBound(element, 'id')) ||
    (type === 'tabContainerItem' && isBound(element, 'hash')) ||
    (type === 'markdown' &&
      (isBound(element, 'content') ||
        content.trimStart().startsWith('{{') ||
        markdownHeadings(content).some(heading => heading.text.includes('{{'))));
  if (type === 'tabContainerItem') {
    drawn.add(attributeText(element, 'hash').replace(/^#/, '').trim());
  } else if (type === 'nodeHtml') {
    drawn.add(attributeText(element, 'id'));
  }

  const component = ctx.instanceOf(element);
  if (component && !within.has(component.id)) {
    for (const own of Object.values(component.flat)) {
      headingsOf(own).forEach(heading => drawn.add(heading));
      readDrawn(ctx, own, sections, new Set([...within, component.id]));
    }
  }
};

/** Every section a rendered page carries — its own tree and the layouts around it. */
export const sectionsOfPage = (
  ctx: LintContext,
  byRoot: ReadonlyMap<string, Element[]>,
  pageId: string
): PageSections => {
  const sections: PageSections = {
    anchors: new Map(),
    rows: new Set(),
    asAttributes: new Map(),
    drawn: new Set(),
    unread: false
  };
  const { anchors, rows, asAttributes } = sections;
  // Only the page's own elements and its layouts': a walk of the whole space per page was pages × elements.
  [...new Set([pageId, ...layoutsOf(ctx, pageId)])]
    .flatMap(root => byRoot.get(root) ?? [])
    .forEach(element => {
      readDrawn(ctx, element, sections);
      // Written where nothing reads it — an attribute of an element that takes none by that name: not the page's, but
      // what a link to it was meant to land on (`anchor-missing` says so).
      const written = attributeText(element, 'anchor');
      if (written && !ctx.attributeNamesFor(element)?.includes('anchor')) {
        asAttributes.set(written, element.id);
      }

      if (element.definition.anchor && inRows(ctx, element.id)) {
        rows.add(element.definition.anchor);

        return;
      }

      const own = element.definition.anchor ? [element.definition.anchor] : [];
      [...own, ...headingsOf(element)].forEach(anchor =>
        anchors.set(anchor, [...(anchors.get(anchor) ?? []), element.id])
      );
    });

  return sections;
};

/** The space's elements by the page or layout they are in: what a page's anchors are read off. */
export const elementsByRoot = (ctx: LintContext): Map<string, Element[]> => {
  const byRoot = new Map<string, Element[]>();
  Object.values(ctx.flat).forEach(element => {
    const root = element.definition.rootId;
    const elements = byRoot.get(root);
    // Added to in place: a list copied per element was the square of a page's size.
    if (elements) {
      elements.push(element);
    } else {
      byRoot.set(root, [element]);
    }
  });

  return byRoot;
};

/** The page a link in page mode goes to, resolved as the link resolves it: a page id or that page's path. */
const linkedPage = (ctx: LintContext, href: string): string | undefined => {
  const { flat, schema } = ctx;
  const path = getPageFullPath(flat, schema.pageFolders, href, true);

  return [...ctx.pageIds].find(id => getPageFullPath(flat, schema.pageFolders, id, true) === path);
};

/** A section a link names, and where it is looked for. */
export interface LinkedSection {
  section: string;
  /** The attribute that names it: `hash`, or an `href` of `#plans`, which the browser follows as written. */
  attribute: 'hash' | 'href';
  /** The pages it may land on: several for a layout's link to a section of whichever page is shown, none when unknown. */
  pages: string[];
  /** Whether it goes to a section of the page it is on, and not to another page. */
  here: boolean;
  /** The layout the link is in, for one that goes to a section of the page shown in it. */
  layout?: string;
}

/**
 * The section a link goes to, read as the Link does: `href: '#plans'` is that section of the page it is on, whatever its
 * `hash` says; a `hash` with no `href` — or the `#` a link is declared with — is one of that page too; any other `href`
 * is the page the `hash` is a section of. An `href` the data gives (a binding) names a page not known here.
 */
export const linkedSection = (ctx: LintContext, link: Element): LinkedSection | undefined => {
  const mode = attributeText(link, 'mode') || 'page';
  if (mode === 'external') {
    return undefined;
  }

  const hash = attributeText(link, 'hash');
  const href = attributeText(link, 'href');
  if (isBound(link, 'href')) {
    return hash ? { section: hash, attribute: 'hash', pages: [], here: false } : undefined;
  }

  const inHref = href.length > 1 && href.startsWith('#');
  if (!inHref && !hash) {
    return undefined;
  }

  const named = inHref
    ? { section: href.slice(1), attribute: 'href' as const }
    : { section: hash, attribute: 'hash' as const };
  if (!inHref && href !== '' && href !== '#') {
    // A path written out (`internal`) may be any page's, its params filled as it renders: not resolved here.
    const page = mode === 'page' ? linkedPage(ctx, href) : undefined;

    return { ...named, pages: page ? [page] : [], here: false };
  }

  const { rootId } = link.definition;
  if (!ctx.layoutIds.has(rootId)) {
    return { ...named, pages: ctx.pageIds.has(rootId) ? [rootId] : [], here: true };
  }

  return {
    ...named,
    pages: [...ctx.pageIds].filter(pageId => layoutsOf(ctx, pageId).includes(rootId)),
    here: true,
    layout: rootId
  };
};

/** What the pages a link may land on carry between them: a layout's link is right when any page shown in it has it. */
export const sectionsOf = (pages: readonly PageSections[]): PageSections => ({
  anchors: new Map(pages.flatMap(page => [...page.anchors])),
  rows: new Set(pages.flatMap(page => [...page.rows])),
  asAttributes: new Map(pages.flatMap(page => [...page.asAttributes])),
  drawn: new Set(pages.flatMap(page => [...page.drawn])),
  unread: pages.some(page => page.unread)
});

/**
 * The anchor a malformed section was meant to be, when the page it goes to carries it: `#1-the-plan` for the heading
 * "1. The plan", whose id drops what comes before its first letter. One reading, so a fix may write it.
 */
export const meantAnchor = (section: string, anchors: ReadonlyMap<string, string[]>): string | undefined => {
  const meant = anchorOf(section);

  return anchors.has(meant) ? meant : undefined;
};

/** One element's own anchor: well formed, on something that renders, and rendered once. */
const lintOwnAnchor = (ctx: LintContext, element: Element, anchor: unknown): void => {
  const where = ctx.describe(element.id);
  if (typeof anchor !== 'string') {
    // Written by hand or by a script: read as a string, one `null` made every write of the space fail.
    ctx.error(
      'anchor-invalid',
      `${where} has ${JSON.stringify(anchor)} for an anchor, which is not text. Leave \`anchor\` out, or give it the element's id in the URL (\`/page#anchor\`): ${FORMAT}.`,
      element.id
    );

    return;
  }

  if (!isAnchor(anchor)) {
    ctx.error(
      'anchor-invalid',
      `${where} has the anchor ${JSON.stringify(anchor)}. An anchor is the element's id in the URL (\`/page#anchor\`): ${FORMAT} — "${anchorOf(anchor)}".`,
      element.id
    );
  }

  if (rendersNoTag(element)) {
    ctx.error(
      'anchor-no-tag',
      `${where} has the anchor "${anchor}" but renders no element of its own (no \`subType\`), so there is nothing to scroll to. Put the anchor on the section it wraps, or give it a tag.`,
      element.id
    );
  }

  if (ctx.component) {
    ctx.error(
      'anchor-repeated',
      `${where} has the anchor "${anchor}", and a component renders its tree once per instance — two instances would put the same id in the page twice. Put the anchor on the element around the instance, on the page.`,
      element.id
    );

    return;
  }
};

/** How many of a page's anchors a refusal lists: a layout's link may land on every page's. */
const LISTED_ANCHORS = 20;

/** A link to a section: a well-formed anchor that the page it goes to carries. */
const lintLinkedSection = (ctx: LintContext, link: Element, sectionsOn: (pageId: string) => PageSections): void => {
  const linked = linkedSection(ctx, link);
  if (!linked) {
    return;
  }

  const { section, attribute, pages, here, layout } = linked;
  const { anchors, rows, asAttributes, drawn, unread } = sectionsOf(pages.map(sectionsOn));
  // `#top` is the top of the page to a browser, whether or not an element is called so. What a page draws out of sight
  // is not refused for a link beside it, which works; one from another page is held to what the document says.
  const knownHere = here && (section.toLowerCase() === 'top' || unread || pages.length === 0);
  const where = ctx.describe(link.id);
  if (!isAnchor(section)) {
    // An `href` is followed as written, so an `id` of any shape answers it; a `hash` is always an anchor.
    if (attribute === 'href' && (knownHere || drawn.has(section))) {
      return;
    }

    const meant = meantAnchor(section, anchors);
    const written = attribute === 'href' ? `#${meant ?? ''}` : meant;
    ctx.error(
      'anchor-invalid',
      `${where} goes to the section ${JSON.stringify(section)}: an anchor is ${FORMAT}, ${attribute === 'href' ? 'after the "#"' : 'written without the "#"'}.${
        meant
          ? ` "${layout ?? pages[0]}" carries "${meant}" — a heading's id drops what comes before its first letter: \`${attribute}: '${written}'\`.`
          : ''
      }`,
      link.id
    );

    return;
  }

  if (pages.length === 0 || knownHere || anchors.has(section) || drawn.has(section)) {
    return;
  }

  const target = `${layout ? '' : pages[0]}#${section}`;
  const lands = here ? 'it would go nowhere' : 'it would land at the top';
  if (rows.has(section)) {
    ctx.error(
      'anchor-in-row',
      `${where} goes to "${target}", an anchor a list draws in each of its rows — named after its row there (\`${section}-<row>\`), so ${lands}. Link to one row's (\`${attribute}: '${attribute === 'href' ? '#' : ''}${section}-<row key>'\`), to the list's own anchor, or to one outside it.`,
      link.id
    );

    return;
  }

  // One row's: drawn from the data, so its name is not known here — only that a list's rows carry it.
  if ([...rows].some(row => section.startsWith(`${row}-`))) {
    return;
  }

  const writtenOn = asAttributes.get(section);
  if (writtenOn) {
    ctx.error(
      'anchor-missing',
      `${where} goes to "${target}", and ${ctx.describe(writtenOn)} has "${section}" written as an attribute \`anchor\`, which nothing reads — so ${lands}. An anchor is the element's own, beside its attributes: \`anchor: '${section}'\` on "${writtenOn}".`,
      link.id
    );

    return;
  }

  const available = [...anchors.keys()];
  const listed = available.slice(0, LISTED_ANCHORS).map(name => `"${name}"`);
  ctx.error(
    'anchor-missing',
    `${where} goes to "${target}", and nothing on ${layout ? `any page shown in layout "${layout}", nor in the layout,` : 'that page or its layouts'} has the anchor "${section}", so ${lands}. ${
      available.length > 0
        ? `Anchors there: ${listed.join(', ')}${available.length > listed.length ? ', …' : ''}.`
        : `${layout ? 'None of them has any' : 'That page has no anchors'} yet: give the section \`anchor: '${section}'\`.`
    }`,
    link.id
  );
};

/**
 * Anchors: the `id` an element carries in the DOM, so a URL fragment lands on it. One per rendered page — the page's
 * tree and every layout around it, which render as one document — on an element that renders, never repeated by a list
 * or a component, and every link to a section naming one that is there.
 */
/**
 * A button's `controls` is `aria-controls`: an id the DOM carries, which on a page is an anchor. One naming no anchor
 * points a screen reader at nothing — authoring resolves an element's id to its anchor, a hand-written document does
 * not.
 */
const lintControls = (ctx: LintContext): void => {
  const anchors = new Set(Object.values(ctx.flat).flatMap(element => element.definition.anchor ?? []));
  Object.values(ctx.flat).forEach(element => {
    const controls = attributeText(element, 'controls');
    if (element.definition.type !== 'button' || controls === '' || anchors.has(controls)) {
      return;
    }

    ctx.warn(
      'controls-no-anchor',
      `${ctx.describe(element.id)} controls "${controls}", and no element carries that anchor, so a screen reader is pointed at nothing. Give the element it shows and hides \`anchor: '${anchorOf(controls)}'\` and name that.`,
      element.id
    );
  });
};

export const lintAnchors = (ctx: LintContext): void => {
  Object.values(ctx.flat).forEach(element => {
    const { anchor } = element.definition;
    if (anchor !== undefined) {
      lintOwnAnchor(ctx, element, anchor);
    }
  });
  lintControls(ctx);

  if (ctx.component) {
    return;
  }

  const byRoot = elementsByRoot(ctx);
  const byPage = new Map<string, PageSections>();
  const sectionsOn = (pageId: string): PageSections => {
    const known = byPage.get(pageId) ?? sectionsOfPage(ctx, byRoot, pageId);
    byPage.set(pageId, known);

    return known;
  };

  const told = new Set<string>();
  ctx.pageIds.forEach(pageId => {
    sectionsOn(pageId).anchors.forEach((ids, anchor) => {
      const key = `${anchor}:${ids.join(',')}`;
      if (ids.length < 2 || told.has(key)) {
        return;
      }

      told.add(key);
      ctx.error(
        'anchor-duplicate',
        `The anchor "${anchor}" is on ${ids.map(id => ctx.describe(id)).join(' and ')}, which render on the same page — a URL fragment can land on only one. Rename all but one.`,
        ids[1]
      );
    });
  });

  Object.values(ctx.flat)
    .filter(element => element.definition.type === 'link')
    .forEach(link => lintLinkedSection(ctx, link, sectionsOn));
};
