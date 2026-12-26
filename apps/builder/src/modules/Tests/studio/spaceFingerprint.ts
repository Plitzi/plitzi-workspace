import { digest } from '@plitzi/sdk-authoring';
import { canonicalJson } from '@plitzi/sdk-shared/helpers';

import type { Element, Schema, Style, StyleItem } from '@plitzi/sdk-shared';

/** A space as it stands, told from the same one changed: whole, or by what a test that went through `pages` met. */
export type SpacePrint = (pages?: readonly string[]) => string;

/** A part of the document: its print, and every word written in it — where the name of a class would be. */
type Part = { print: string; words: ReadonlySet<string> };

type SchemaParts = {
  /** What every page may show or lead to: the settings, the layouts, the components, and each page but its contents. */
  shared: Part;
  /** What is on each page, by its id. */
  pages: ReadonlyMap<string, Part>;
};

type StyleParts = { shared: string; classes: ReadonlyMap<string, string> };

const printOf = (text: string): string => digest(text, 24);

const partOf = (said: object): Part => {
  const text = canonicalJson(said);

  return { print: printOf(text), words: new Set(text.match(/[\w-]+/gu)) };
};

const schemaPartsOf = ({ tests: _tests, flat, ...space }: Schema): SchemaParts => {
  const isPage = (id: string): boolean => Object.hasOwn(flat, id) && flat[id].definition.type === 'page';
  const shared: Record<string, unknown> = {};
  const contents = new Map<string, { items?: string[]; elements: Record<string, Element> }>();
  const contentsOf = (page: string) => {
    const own = contents.get(page) ?? { elements: {} };
    contents.set(page, own);

    return own;
  };

  for (const [id, element] of Object.entries(flat)) {
    const { rootId } = element.definition;
    if (isPage(id)) {
      const { items, ...definition } = element.definition;
      shared[id] = { ...element, definition };
      contentsOf(id).items = items;
    } else if (isPage(rootId)) {
      contentsOf(rootId).elements[id] = element;
    } else {
      shared[id] = element;
    }
  }

  return {
    shared: partOf({ ...space, flat: shared }),
    pages: new Map([...contents].map(([page, own]) => [page, partOf(own)]))
  };
};

const stylePartsOf = ({ cache: _cache, cacheHref: _cacheHref, platform, ...looks }: Style): StyleParts => {
  const classes = new Map<string, [string, StyleItem][]>();
  const shared: [string, string, StyleItem][] = [];
  for (const [device, items] of Object.entries(platform)) {
    for (const [name, item] of Object.entries(items)) {
      if (item.type === 'element') {
        shared.push([device, name, item]);
      } else {
        classes.set(name, [...(classes.get(name) ?? []), [device, item]]);
      }
    }
  }

  return {
    shared: printOf(canonicalJson({ ...looks, shared })),
    classes: new Map([...classes].map(([name, items]) => [name, printOf(canonicalJson(items))]))
  };
};

/** Worked out once for each document as it stands: an edit makes another. */
const keptBy = <Document extends object, Parts>(partsOf: (document: Document) => Parts) => {
  const kept = new WeakMap<Document, Parts>();

  return (document: Document): Parts => {
    const parts = kept.get(document) ?? partsOf(document);
    kept.set(document, parts);

    return parts;
  };
};

const schemaParts = keptBy(schemaPartsOf);
const styleParts = keptBy(stylePartsOf);

/**
 * What tells a space from the same one changed: its pages, its settings and its styles, whoever changed them — not its
 * tests, which are told apart one by one, nor the stylesheet made of its styles. How a test went is only known of the
 * space it was played on.
 *
 * Of a test whose `pages` are known, less: not what is on the pages it never went through, nor the classes named there
 * and nowhere it did go. A class nobody names stays in: what names it may be made as the page runs.
 */
export const spaceFingerprint = (schema: Schema, style: Style): SpacePrint => {
  const { shared, pages } = schemaParts(schema);
  const { shared: looks, classes } = styleParts(style);
  const prints = new Map<string, string>();

  return through => {
    const met = [...pages].filter(([page]) => through?.includes(page) ?? true);
    const key = met.map(([page]) => page).join(' ');
    const known = prints.get(key);
    if (known !== undefined) {
      return known;
    }

    const near = [shared, ...met.map(([, part]) => part)];
    const away = [...pages.values()].filter(part => !near.includes(part));
    const names = (parts: readonly Part[], name: string) => parts.some(({ words }) => words.has(name));
    const worn = [...classes].filter(([name]) => names(near, name) || !names(away, name));
    const print = printOf(
      canonicalJson([shared.print, looks, met.map(([page, part]) => [page, part.print]).sort(), worn.sort()])
    );
    prints.set(key, print);

    return print;
  };
};
