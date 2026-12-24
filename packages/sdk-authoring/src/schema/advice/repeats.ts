import { isRecord } from '@plitzi/sdk-shared/helpers';
import { getPageFullPath, pageTypeOf } from '@plitzi/sdk-shared/navigation';

import type { Suggestion } from './types';
import type { Element, Schema } from '@plitzi/sdk-shared';

/**
 * The same thing written more than once — the copies an author made by hand, or by calling a helper per page.
 *
 * Read as subtrees: every element's tree is given three signatures, bottom-up, and the trees that share one are copies
 * of each other in that sense —
 *
 * - `exact`: the same elements with the same attributes and classes. On several pages, that is chrome a layout holds
 *   once.
 * - `near`: the same, except for the classes. On several pages, that is chrome where one item is styled per page —
 *   nearly always the navigation's link to the page being shown, which the `current` state marks by itself.
 * - `shape`: the same elements and classes, whatever they say. Three or more of them are a component, or a list.
 *
 * Only the largest copy is reported: a footer repeated on four pages is one suggestion, not one per element in it.
 *
 * Whole pages are read first: pages of one folder with one structure — `/posts/first`, `/posts/second`… — are one page
 * written again for each record, and that is said once, of them all, before any part of them.
 */

/** Smaller than this, a copy costs less than the layout or component that would hold it. */
const MIN_CHROME = 5;
const MIN_SHAPE = 4;
const MIN_SHAPE_COPIES = 3;
/** Two copies are worth a component only when each is this large. */
const MIN_PAIR = 8;
/** Pages of one folder and one structure, from this many: a record written as a page, again for each. */
const MIN_RECORD_PAGES = 3;

export type Signatures = { exact: string; near: string; shape: string; outside: string; wiring: string; size: number };

/** A key for a value, the same whatever order its object keys were written in. */
const stable = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stable).join(',')}]`;
  }

  if (typeof value === 'object' && value !== null) {
    return `{${Object.keys(value)
      .sort()
      .map(key => `${key}:${stable(Reflect.get(value, key))}`)
      .join(',')}}`;
  }

  // `JSON.stringify(undefined)` is undefined, whatever its type says: an attribute left unset is a value of its own.
  return value === undefined ? 'undefined' : JSON.stringify(value);
};

/**
 * The space's own classes an element wears, per selector. An element with no class of its own is given one generated
 * from its id (`heading-10b9`), different on every copy — counting those, no two copies would ever match.
 */
const classesKey = (styleSelectors: Element['definition']['styleSelectors'], declared: Set<string>): string =>
  stable(
    Object.fromEntries(
      Object.entries(styleSelectors).map(([selector, value]) => [
        selector,
        value
          .split(/\s+/)
          .filter(name => declared.has(name))
          .join(' ')
      ])
    )
  );

/**
 * The form of a binding's template, apart from what a prop could say: every `{{ … }}` expression with its names replaced
 * by one placeholder, the words around them left out — `'{{ views.total|number }} views'` and
 * `'{{ edits.total|number }} edits'` are one form; `'{{ total }} of {{ quota }}'` another.
 */
const templateForm = (template: unknown): string =>
  typeof template === 'string'
    ? [...template.matchAll(/\{\{([\s\S]*?)\}\}/g)]
        .map(([, expression]) => expression.replace(/[A-Za-z_$][\w$]*(\.[\w$]+)*/g, '§').replace(/\s+/g, ''))
        .join(',')
    : '';

/** The element a binding's source is published by — `apiContainer_feed.items` and `feed.items` both name `feed`. */
const providerOf = (flat: Schema['flat'], source: string): string | undefined => {
  const [head] = source.split('.');
  const unprefixed = head.slice(head.indexOf('_') + 1);

  return [head, unprefixed].find(candidate => Object.hasOwn(flat, candidate));
};

const isAncestor = (flat: Schema['flat'], ancestor: string, id: string): boolean => {
  for (
    let at = flat[id].definition.parentId;
    at !== undefined && Object.hasOwn(flat, at);
    at = flat[at].definition.parentId
  ) {
    if (at === ancestor) {
      return true;
    }
  }

  return false;
};

/** A binding that reads a provider above the element it is on: the provider, and how far up it sits. */
type Read = { provider: string; depth: number; source: string };

export const signaturesOf = (flat: Schema['flat'], declared: Set<string>): Map<string, Signatures> => {
  const depthOf = new Map<string, number>();
  const depth = (id: string): number => {
    const known = depthOf.get(id);
    if (known !== undefined) {
      return known;
    }

    const parent = flat[id].definition.parentId;
    const value = parent !== undefined && Object.hasOwn(flat, parent) ? depth(parent) + 1 : 0;
    depthOf.set(id, value);

    return value;
  };

  // A signature holds its children's: written out, one near the root repeated everything under it, and comparing them
  // was reading the whole document again at every level. Each distinct one is given a number, which says the same.
  const numbers = new Map<string, string>();
  const numbered = (signature: string): string => {
    const known = numbers.get(signature);
    if (known !== undefined) {
      return known;
    }

    const number = String(numbers.size);
    numbers.set(signature, number);

    return number;
  };

  const memo = new Map<string, Signatures>();
  /** The reads of a subtree that leave it: what a copy takes from where it is placed. */
  const leaving = new Map<string, Read[]>();
  const visit = (id: string): Signatures | undefined => {
    const known = memo.get(id);
    if (known) {
      return known;
    }

    if (!Object.hasOwn(flat, id)) {
      return undefined;
    }

    const element: Element = flat[id];

    const { type, items = [], styleSelectors, initialState, interactions, bindings } = element.definition;
    const children = items.flatMap(child => visit(child) ?? []);
    // What its flows do, without their values: copies whose steps differ cannot be one component with props.
    const flows = Object.values(interactions ?? {})
      .map(node => `${node.type}:${node.action}`)
      .sort()
      .join(',');
    const classes = classesKey(styleSelectors, declared);

    // What it reads is part of what it is, and where from: a provider inside the copy is named by how far up it sits
    // (each copy has its own, and one copy would have one), a provider outside it by name — two pagers bound to two
    // lists are not one pager in two places.
    const own: Read[] = [];
    const reads = Object.entries(bindings ?? {}).map(([category, list]) => [
      category,
      list.map(({ id: _id, source, ...binding }) => {
        const provider = providerOf(flat, source);
        const up = provider === undefined ? undefined : depth(id) - depth(provider);
        if (provider === undefined || up === undefined || up <= 0 || !isAncestor(flat, provider, id)) {
          return { ...binding, source };
        }

        own.push({ provider, depth: depth(provider), source });

        return { ...binding, source: `^${String(up)}${source.slice(source.indexOf('.'))}` };
      })
    ]);
    const open = [...own, ...items.flatMap(child => leaving.get(child) ?? [])].filter(read => read.depth < depth(id));
    leaving.set(id, open);
    const outside = stable([...new Set(open.map(read => read.source))].sort());
    // What the copy is wired to, by name: the sources it reads from outside itself and the state keys its flows write.
    // Copies wired to different things are different controls written alike — a menu for the language and one for the
    // level — not one item written again for each row of data.
    const wired = new Set([
      ...Object.values(bindings ?? {})
        .flat()
        .flatMap(({ source }) => (own.some(read => read.source === source) ? [] : [`read:${source}`])),
      ...Object.values(interactions ?? {}).flatMap(node => {
        const key: unknown = isRecord(node.params) ? node.params.key : undefined;

        return typeof key === 'string' ? [`write:${key}`] : [];
      }),
      ...children.flatMap(child => child.wiring.split('\n').filter(Boolean))
    ]);

    const body = `${type}|${stable(element.attributes)}|${stable(initialState?.visibility ?? null)}|${stable(reads)}`;
    // What it binds, by attribute and the form of each template: copies that read their data in different forms — one a
    // count, one a total of a quota — are not one item a prop can tell apart.
    const binds = stable(
      Object.values(bindings ?? {})
        .flat()
        .map(
          binding =>
            `${binding.to}:${(binding.transformers ?? [])
              .map(transformer => `${transformer.action}(${templateForm(transformer.params.template)})`)
              .join('+')}`
        )
        .sort()
    );
    // A provider resolved on the server is found again in the browser by its own id (`data-rsc-id`): a component would
    // give every copy the first one's id, and each the first one's render. So it is no copy of anything.
    const serverRendered = element.definition.runtime === 'server' ? `|server:${id}` : '';
    // What an element is, beside what it says: a date field is no number field, an h2 no h3 — no prop turns one into
    // the other, so two forms asking for different fields are two forms, not one component.
    const subType: unknown = element.attributes.subType;
    const kind = typeof subType === 'string' && subType !== '' ? `:${subType}` : '';
    const signatures = {
      exact: numbered(`${body}|${classes}(${children.map(child => child.exact).join(',')})`),
      near: numbered(`${body}(${children.map(child => child.near).join(',')})`),
      shape: numbered(
        `${type}${kind}|${classes}|${flows}|${binds}${serverRendered}(${children.map(child => child.shape).join(',')})`
      ),
      outside,
      wiring: [...wired].sort().join('\n'),
      size: 1 + children.reduce((sum, child) => sum + child.size, 0)
    };
    memo.set(id, signatures);

    return signatures;
  };

  Object.keys(flat).forEach(visit);

  return memo;
};

const named = (ids: string[]): string => {
  const shown = ids.slice(0, 3).map(id => `"${id}"`);

  return ids.length > 3 ? `${shown.join(', ')} and ${String(ids.length - 3)} more` : shown.join(', ');
};

/** Elements grouped by one of their signatures, the largest trees first. */
const groupBy = (
  ids: string[],
  signatures: ReadonlyMap<string, Signatures>,
  key: 'exact' | 'near' | 'shape'
): string[][] => {
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const signature = signatures.get(id);
    if (signature) {
      // A copy that reads from where it is placed is the same copy only where it reads the same thing.
      const value = key === 'shape' ? signature.shape : `${signature[key]}|${signature.outside}`;
      const group = groups.get(value) ?? [];
      group.push(id);
      groups.set(value, group);
    }
  }

  return [...groups.values()].sort((a, b) => (signatures.get(b[0])?.size ?? 0) - (signatures.get(a[0])?.size ?? 0));
};

export const suggestRepeats = (
  schema: Schema,
  signatures: ReadonlyMap<string, Signatures>,
  families: readonly (readonly string[])[] = [],
  ancestorTypes: Readonly<Record<string, string>> = {}
): Suggestion[] => {
  const { flat } = schema;
  const pages = new Set(schema.pages);
  const familyOfPage = new Map(families.flatMap((members, family) => members.map(page => [page, family] as const)));
  /**
   * Copies that are the same part of the pages of one `pageFamily`, one on each: its body, written once. Not copies of
   * each other, whatever the document holds — and the family is what the docs ask for pages of one shape.
   */
  const writtenOnce = (ids: readonly string[]): boolean => {
    const roots = ids.map(id => flat[id].definition.rootId);
    const [family] = new Set(roots.map(root => familyOfPage.get(root)));

    return (
      family !== undefined &&
      new Set(roots).size === ids.length &&
      roots.every(root => familyOfPage.get(root) === family)
    );
  };
  const sizeOf = (id: string): number => signatures.get(id)?.size ?? 0;
  /**
   * Whether a block says anything — words, an address, a picture, a value it reads — rather than being shapes alone:
   * two of those that differ only in their classes are two drawings alike in form, never one block styled per page.
   */
  const saysSomething = (id: string): boolean => {
    const { attributes, definition } = flat[id];
    const said =
      Object.entries(attributes).some(([key, value]) => key !== 'subType' && value !== undefined && value !== '') ||
      Object.keys(definition.bindings ?? {}).length > 0;

    return said || (definition.items ?? []).some(child => Object.hasOwn(flat, child) && saysSomething(child));
  };
  const inPages = Object.keys(flat).filter(id => pages.has(flat[id].definition.rootId) && !pages.has(id));

  /** Every element under one already reported is part of that suggestion, not a suggestion of its own. */
  const covered = new Set<string>();
  const cover = (id: string): void => {
    covered.add(id);
    if (Object.hasOwn(flat, id)) {
      flat[id].definition.items?.forEach(cover);
    }
  };

  const isCovered = (id: string): boolean => {
    for (let at: string | undefined = id; at; at = Object.hasOwn(flat, at) ? flat[at].definition.parentId : undefined) {
      if (covered.has(at)) {
        return true;
      }
    }

    return false;
  };

  /**
   * Whether a block sits at the edge of its page — first or last at every level up to the page — which is where a
   * layout can hold it: the page's own content then goes in a slot before or after it. A block between two parts of
   * a page's content is not chrome, whatever it repeats.
   */
  const atEdge = (id: string): boolean => {
    for (let at = id; !pages.has(at);) {
      const parent = flat[at].definition.parentId;
      if (parent === undefined || !Object.hasOwn(flat, parent)) {
        return false;
      }

      const siblings = flat[parent].definition.items ?? [];
      if (siblings[0] !== at && siblings.at(-1) !== at) {
        return false;
      }

      at = parent;
    }

    return true;
  };

  /**
   * The part an element is, or sits in, of the element above it — a `variant` of its `variants` — when it is
   * in one: the version of its place it belongs to.
   */
  const versionOf = (id: string): string | undefined => {
    for (
      let at: string | undefined = id;
      at !== undefined && Object.hasOwn(flat, at);
      at = flat[at].definition.parentId
    ) {
      const parent = flat[at].definition.parentId;
      if (
        parent !== undefined &&
        Object.hasOwn(flat, parent) &&
        ancestorTypes[flat[at].definition.type] === flat[parent].definition.type
      ) {
        return at;
      }
    }

    return undefined;
  };

  /** Copies each in a different part of one element: its variants themselves, or one thing written in each. */
  const versionsOfOnePlace = (ids: readonly string[]): boolean => {
    const versions = ids.map(versionOf);
    const owners = new Set(
      versions.map(version => (version === undefined ? undefined : flat[version].definition.parentId))
    );
    const [owner] = owners;

    return (
      owner !== undefined &&
      owners.size === 1 &&
      versions.every(version => version !== undefined) &&
      new Set(versions).size === versions.length
    );
  };

  const suggestions: Suggestion[] = [];

  /**
   * The folder a page answers in — `/posts` for `/posts/first` — when it is in one and its address takes no param:
   * pages of one folder are what a collection of records looks like, where pages of the top level (home, about,
   * pricing) are a site's pages, alike or not.
   */
  const collectionOf = (pageId: string): string | undefined => {
    const path = getPageFullPath(flat, schema.pageFolders, pageId, true);
    const at = path.lastIndexOf('/');

    return at > 0 && !path.includes(':') ? path.slice(0, at) : undefined;
  };
  const contentOf = (pageId: string): string =>
    (flat[pageId].definition.items ?? []).map(child => signatures.get(child)?.exact ?? '').join(',');
  const recordPages = new Map<string, string[]>();
  for (const pageId of schema.pages) {
    const folder = Object.hasOwn(flat, pageId) ? collectionOf(pageId) : undefined;
    const shape = signatures.get(pageId)?.shape;
    if (folder === undefined || shape === undefined || familyOfPage.has(pageId)) {
      continue;
    }

    if (pageTypeOf(flat[pageId].attributes) !== 'page') {
      continue;
    }

    const key = `${folder}|${shape}`;
    recordPages.set(key, [...(recordPages.get(key) ?? []), pageId]);
  }

  for (const group of recordPages.values()) {
    const size = sizeOf(group[0]);
    if (group.length < MIN_RECORD_PAGES || size < MIN_SHAPE || new Set(group.map(contentOf)).size === 1) {
      continue;
    }

    const folder = collectionOf(group[0]) ?? '';
    const records = folder.slice(folder.lastIndexOf('/') + 1);
    suggestions.push({
      code: 'pages-of-one-shape',
      elementIds: group,
      saves: (group.length - 1) * size,
      message:
        `${String(group.length)} pages under ${folder}/ (${named(group)}) are one page of ${String(size)} elements ` +
        'written again for each record — only their words, pictures and links differ. One page at ' +
        `\`${folder}/:slug\` reading its record from one data file (\`/data/${records}.json\`, by a provider with ` +
        "`runtime: 'server'`, and `notFound` for an address no record has) draws every one of them, its `seoTitle` " +
        "says the record (`'{{ apiContainer_<id>.title }}'`), and a new one is a row of data, not a page copied by " +
        "hand: the authoring skill's `detail-page` recipe. Pages an author writes each in its own words — docs, a " +
        "menu's sections — are one `pageFamily` in code instead. Alike on purpose: `quiet: ['pages-of-one-shape']` " +
        'on them, with why.'
    });
    group.forEach(cover);
  }

  // Chrome: one copy per page, on several pages. Exact copies first; then the ones that differ only in a class.
  for (const key of ['exact', 'near'] as const) {
    for (const group of groupBy(inPages, signatures, key)) {
      const fresh = group.filter(id => !isCovered(id) && atEdge(id));
      const pagesWithIt = new Set(fresh.map(id => flat[id].definition.rootId));
      if (
        fresh.length < 2 ||
        pagesWithIt.size !== fresh.length ||
        sizeOf(fresh[0]) < MIN_CHROME ||
        writtenOnce(fresh) ||
        (key === 'near' && !saysSomething(fresh[0]))
      ) {
        continue;
      }

      const size = sizeOf(fresh[0]);
      const type = flat[fresh[0]].definition.type;
      const onlyClasses =
        key === 'near'
          ? ' They differ only in their classes — nearly always the link to the page being shown: a link marks ' +
            'its own page by itself, so its class says how with `states: { current: { … } }` (or `activeOn` for an ' +
            'entry lit on several pages), and the copies become one.'
          : '';
      const carried = `${String(fresh.length)} pages carry the same ${type} of ${String(size)} elements (${named(fresh)}).`;
      // Pages that already share a layout and only some of them carry the block: it is a part of those pages, not the
      // frame of all of them — one component placed on each, rather than a layout of its own for a few.
      const layouts = new Set([...pagesWithIt].map(page => flat[page].attributes.layout));
      const [only] = layouts;
      const layout = layouts.size === 1 && typeof only === 'string' && only !== '' ? only : undefined;
      const sharing = layout ? schema.pages.filter(page => flat[page].attributes.layout === layout).length : 0;
      suggestions.push(
        sharing > pagesWithIt.size
          ? {
              code: 'repeated-on-pages',
              elementIds: fresh,
              saves: (fresh.length - 1) * size - fresh.length,
              message:
                `${carried} The pages share the layout "${layout}" and only ${String(fresh.length)} of its ` +
                `${String(sharing)} pages carry it, so it is a part of them, not their frame: make it a component — ` +
                '`components: [{ id, root }]` — placed with `component(id)` on each, one tree to read and edit.' +
                onlyClasses
            }
          : {
              code: 'repeated-on-pages',
              elementIds: fresh,
              saves: (fresh.length - 1) * size,
              message:
                `${carried} Write it once in a layout — \`layouts: [{ id, body: [ … it, container({ id: slot }) … ] }]\` ` +
                `— and give each page \`layout: { id, slot }\`: every page then holds only its content.${onlyClasses}`
            }
      );
      fresh.forEach(cover);
    }
  }

  /**
   * Shapes copied once on each of a set of pages — a service page's "what we do", its FAQ, its CTA — held back to be
   * said together: twelve pages written each with the same six sections are one kind of page, and six suggestions
   * one per section left an agent with dozens of things to do where there was one (`samePages`).
   */
  const perPage: { suggestion: Suggestion; pages: Set<string> }[] = [];

  // Copies of one structure saying different things: a component, or a list when they are siblings.
  const everywhere = Object.keys(flat).filter(id => !pages.has(id) && flat[id].definition.type !== 'layoutContainer');
  for (const group of groupBy(everywhere, signatures, 'shape')) {
    const fresh = group.filter(id => !isCovered(id));
    const size = sizeOf(group[0]);
    if (size < MIN_SHAPE || fresh.length < (size >= MIN_PAIR ? 2 : MIN_SHAPE_COPIES) || writtenOnce(fresh)) {
      continue;
    }

    const parents = new Set(fresh.map(id => flat[id].definition.parentId));
    const siblings = parents.size === 1;
    // Versions of one place — a Variants element's variants, or what each of them holds: what an author edits variant by
    // variant on the canvas, never rows of data (the test takes nothing but its variants) nor one component.
    if (versionsOfOnePlace(fresh)) {
      continue;
    }

    // Side by side but wired to different sources or state keys: controls that look alike, not rows of one list.
    if (siblings && new Set(fresh.map(id => signatures.get(id)?.wiring)).size > 1) {
      continue;
    }

    const type = flat[fresh[0]].definition.type;
    // Apart and reading different sources: one component still, each instance handed the source it reads — the way to
    // say it, since a run read "differ only in what they say" of two lists reading two feeds and found no way through.
    const ownSources =
      !siblings && new Set(fresh.map(id => signatures.get(id)?.wiring)).size > 1
        ? " Each copy reads a source of its own: hand it in as a bound `json` prop — `component(id, { bind: [{ to: 'items', source: '<what it reads>' }] })` — read inside as `props.items`."
        : '';
    // Said with both: what counts as a copy, so an author never guesses a shape under it, and the way to keep them.
    const counted =
      ` Counted from ${String(MIN_SHAPE_COPIES)} copies of ${String(MIN_SHAPE)} elements or more (2 of ` +
      `${String(MIN_PAIR)} or more); a helper called once a copy still writes each into the document. Alike on ` +
      "purpose: `quiet: ['repeated-shape']` on them — or once, on the row copies side by side sit in — with a comment " +
      'saying why.';
    const roots = new Set(fresh.map(id => flat[id].definition.rootId));
    const onePerPage = !siblings && roots.size === fresh.length && [...roots].every(root => pages.has(root));
    const suggestion: Suggestion = {
      code: 'repeated-shape',
      elementIds: fresh,
      saves: siblings ? (fresh.length - 1) * size : (fresh.length - 1) * size - fresh.length,
      message: siblings
        ? `${String(fresh.length)} ${type}s of ${String(size)} elements side by side (${named(fresh)}) are one ` +
          'item written again for each row of data. One `list` over the rows draws them: its item template is ' +
          'written once and reads each row (`{{ <list>.item.<field> }}`). Worth it when they are data — an array ' +
          'they were written from, rows that come and go; a few cards a person edits word by word on the canvas can ' +
          `stay as they are.${counted}`
        : `${String(fresh.length)} ${type}s of ${String(size)} elements share one structure (${named(fresh)}) and ` +
          `${ownSources ? 'differ in what they say and what they read' : 'differ only in what they say'}. ` +
          'Make it a component — `components: [{ id, props, root }]` — and place it ' +
          'with `component(id, { props })`: one tree to read and edit, and every copy changes with it. What a copy ' +
          "says or does differently is a prop: an attribute reads `{{ props.title }}`, and so does a flow's step; " +
          'what it reads from the page is a prop the instance binds (`component(id, { bind: [{ to: prop, source }] })`).' +
          ownSources +
          counted
    };
    if (onePerPage) {
      perPage.push({ suggestion, pages: roots });
    } else {
      suggestions.push(suggestion);
    }

    fresh.forEach(cover);
  }

  suggestions.push(...samePages(perPage, schema.pages));

  return suggestions;
};

/** Two sets of pages that are mostly the same pages: half of the smaller at least. */
const overlap = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  [...a].filter(page => b.has(page)).length * 2 >= Math.min(a.size, b.size);

/**
 * Shapes each copied once a page, on mostly the same pages, said as one: those pages are one kind of page, written
 * again for each — a page of one record (`detail-page`), or a `pageFamily` an author writes in their own words. A
 * shape on pages of its own is said by itself, as before.
 */
const samePages = (
  groups: readonly { suggestion: Suggestion; pages: Set<string> }[],
  order: readonly string[]
): Suggestion[] => {
  const clusters: { suggestions: Suggestion[]; pages: Set<string> }[] = [];
  for (const group of groups) {
    const joining = clusters.filter(cluster => overlap(cluster.pages, group.pages));
    const merged = {
      suggestions: [...joining.flatMap(cluster => cluster.suggestions), group.suggestion],
      pages: new Set([...joining.flatMap(cluster => [...cluster.pages]), ...group.pages])
    };
    joining.forEach(cluster => clusters.splice(clusters.indexOf(cluster), 1));
    clusters.push(merged);
  }

  return clusters.flatMap(({ suggestions, pages }): Suggestion[] => {
    if (suggestions.length < 2 || pages.size < MIN_RECORD_PAGES) {
      return suggestions;
    }

    const pageIds = order.filter(page => pages.has(page));
    const sections = suggestions.map(suggestion => suggestion.elementIds[0]);

    return [
      {
        code: 'repeated-shape',
        elementIds: suggestions.flatMap(suggestion => suggestion.elementIds),
        saves: suggestions.reduce((total, suggestion) => total + suggestion.saves, 0),
        message:
          `${String(pageIds.length)} pages (${named(pageIds)}) carry the same ${String(sections.length)} sections, ` +
          `each written again with the page's own words — ${named(sections)} and their copies. They are one kind of ` +
          "page: one page reading its record from a data file draws them all (the authoring skill's `detail-page` " +
          'recipe — a new one is a row of data); pages an author writes each in their own words are one `pageFamily` ' +
          'in code, the sections written once. A section only some of them carry is a component placed on those. ' +
          "Alike on purpose: `quiet: ['repeated-shape']` on them, with why."
      }
    ];
  });
};
