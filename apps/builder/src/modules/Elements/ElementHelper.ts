import { ancestorTypeOf } from '@plitzi/sdk-elements/elements/declarations';
import { documentIds, randomElementId } from '@plitzi/sdk-schema';
import { set, pick, cloneDeep, get } from '@plitzi/sdk-shared/helpers';
import { initialItemType } from '@plitzi/sdk-shared/plugins';

import type { ComponentDefinition, Element, InitialItem, Schema } from '@plitzi/sdk-shared';

/** Mints names for a burst of new elements against one snapshot of the document.
 *
 *  A drop can insert a whole sub-tree at once, and each element of it needs a name that is free of the document AND
 *  of its siblings in the same drop — which is why the taken set is carried across the burst rather than re-read
 *  per element. The random minter, not the positional one: the builder and the MCP write the same document
 *  concurrently, and a counter has both mint `heading-3`. Free of every tree — the pages' and each component's — since
 *  ids are one namespace across them. */
export const makeIdMinter = (schema: Pick<Schema, 'flat' | 'components'>) => {
  const taken = documentIds(schema);

  return (type: string) => {
    const id = randomElementId(type, candidate => taken.has(candidate));
    taken.add(id);

    return id;
  };
};

export const getInitialItems = (
  parentId: string,
  items: InitialItem[] | undefined,
  definitions: Record<string, ComponentDefinition>,
  mintId: (type: string) => string,
  rootId?: string
): { directItems: Record<string, Element>; items: Record<string, Element> } => {
  let result: Record<string, Element> = {};
  const directItems: Record<string, Element> = {};
  if (!items) {
    return { directItems: {}, items: result };
  }

  items.forEach(item => {
    // A definition's initial tree is stored as definitions; each is read as the element it is placed as, which it is.
    const element = cloneDeep(definitions[initialItemType(item)]) as unknown as
      | (Pick<ComponentDefinition, 'definition' | 'attributes'> & { id: string; initialItems?: InitialItem[] })
      | undefined;
    if (!element) {
      return;
    }

    // An item that says what it starts as — a banner's "Only necessary" button — over its type's defaults.
    if (typeof item !== 'string' && item.attributes) {
      element.attributes = { ...element.attributes, ...item.attributes };
    }

    const {
      definition: { items },
      initialItems
    } = element;

    set(element, 'id', mintId(element.definition.type));
    set(element, 'definition.parentId', parentId);
    set(element, 'definition.rootId', rootId);
    let subItems = { directItems: {}, items: {} };
    if (initialItems && !!items) {
      subItems = getInitialItems(element.id, initialItems, definitions, mintId, rootId);
      set(element, 'definition.items', Object.keys(subItems.directItems));
      result = { ...result, ...subItems.items };
    }

    directItems[element.id] = pick(element, ['id', 'attributes', 'definition']);
    result[element.id] = directItems[element.id];
  });

  return { directItems, items: result };
};

/** An element to add from the catalogue: its type, and what it is given instead of its type's defaults. */
export type ElementToAdd = {
  type: string;
  attributes?: Record<string, unknown>;
  /** What it is called in the builder's tree, instead of its type's label. */
  label?: string;
};

/** The attributes a tile may set on what it adds: a resource's file, the component an instance shows. */
const GIVEN_ATTRIBUTES: Readonly<Partial<Record<string, readonly string[]>>> = {
  image: ['src'],
  video: ['src'],
  reference: ['referenceType', 'referenceId']
};

/** A new element of a type, dragged or added: with no name, since only the document it lands in knows what is taken. */
export const elementToAdd = (
  definitions: Record<string, ComponentDefinition>,
  { type, attributes = {}, label }: ElementToAdd
): Pick<ComponentDefinition, 'definition' | 'attributes'> | undefined => {
  if (!Object.hasOwn(definitions, type)) {
    return undefined;
  }

  const { definition, attributes: defaults } = definitions[type];
  const given = (GIVEN_ATTRIBUTES[type] ?? [])
    .filter(name => attributes[name])
    .map(name => [name, attributes[name]] as const);

  return {
    definition: label ? { ...definition, label } : definition,
    attributes: { ...defaults, ...Object.fromEntries(given) }
  };
};

/** What the panel's menu chooses besides a category: every element there is, and the space's own components. */
export const ALL_ELEMENTS = 'all';
export const COMPONENTS = 'components';

/** The categories in the order the panel lists them: what a page is made of first, the escape hatches last. */
const CATEGORY_ORDER = ['basic', 'structure', 'form', 'media', 'provider', 'user'];
const LAST_CATEGORY = 'advanced';

/** What each known category is called. */
const CATEGORY_LABELS: Readonly<Partial<Record<string, string>>> = {
  basic: 'Basic',
  structure: 'Structure',
  form: 'Form',
  media: 'Media',
  provider: 'Data',
  // Who is visiting: their face, their session, signing in.
  user: 'User',
  advanced: 'Advanced'
};

/** What a category is called — a plugin's own by the name it gave. */
export const categoryLabel = (category: string): string => CATEGORY_LABELS[category] ?? category;

const rankOf = (category: string): number => {
  if (category === LAST_CATEGORY) {
    return Number.MAX_SAFE_INTEGER;
  }

  const known = CATEGORY_ORDER.indexOf(category);

  return known === -1 ? CATEGORY_ORDER.length : known;
};

/**
 * A definition's description, cut to its first sentence — up to a full stop, or to a colon that a long one goes on
 * after (said as a full stop): what the panel says of it on hover. A description begins with that sentence; a lead-in
 * such as "An A/B test:" is no summary (`ElementHelper.test.ts` holds every built-in to it).
 */
export const summaryOf = (definition: ComponentDefinition): string => {
  // Declared with the element (what authoring and the MCP describe it by), though the schema's type does not name it.
  const declared = definition.definition;
  const description = 'description' in declared && typeof declared.description === 'string' ? declared.description : '';
  const end = description.search(/[.:](\s|$)/);

  const sentence = end === -1 ? description : `${description.slice(0, end)}.`;

  // A tooltip is plain text: a name written as code (`variantItem`) reads as the name.
  return sentence.replaceAll('`', '');
};

/** What the catalog says of an element on hover: its name, where it goes when it is a part, and what it is. */
export const hoverTextOf = (label: string, summary: string, partOf?: string): string =>
  [label, partOf ? `goes inside ${partOf}` : '', summary].filter(Boolean).join(' — ');

/** The two ways to put what a tile shows on the page. */
export const HOW_TO_ADD = 'Click to add, or drag it to a place';

/**
 * The type an element only works somewhere inside — a carousel's track, an A/B test's variant — read where its
 * declaration says it: a plugin's in its manifest, over a built-in type of the same name; a built-in's in its own.
 */
export const ancestorTypeFor = (type: string, registered: ComponentDefinition | undefined): string | undefined =>
  registered && 'manifest' in registered ? registered.ancestorType : ancestorTypeOf(type);

/** The type an element is placed as — a plugin's `type` is its package's, shared by every element it ships. */
const typeOf = (definition: ComponentDefinition): string => definition.definition.type;

/** One element of the catalog, and — when it is a part of another — that element's label: what it goes inside. */
export type CatalogEntry = { definition: ComponentDefinition; partOf?: string };

/**
 * One category's elements by their label, each part right after the element it goes inside — Variants, then its
 * variant — so the catalog shows which is the container. A part whose container is listed elsewhere keeps its place.
 */
const containersFirst = (
  list: ComponentDefinition[],
  definitions: Record<string, ComponentDefinition>
): CatalogEntry[] => {
  const sorted = [...list].sort((a, b) => a.definition.label.localeCompare(b.definition.label));
  const listed = new Set(sorted.map(typeOf));
  const partsOf = new Map<string, ComponentDefinition[]>();
  const roots: ComponentDefinition[] = [];
  for (const definition of sorted) {
    const container = ancestorTypeFor(typeOf(definition), definition);
    if (container && container !== typeOf(definition) && listed.has(container)) {
      partsOf.set(container, [...(partsOf.get(container) ?? []), definition]);
    } else {
      roots.push(definition);
    }
  }

  const entryOf = (definition: ComponentDefinition): CatalogEntry => {
    const container = ancestorTypeFor(typeOf(definition), definition);
    const label =
      container && Object.hasOwn(definitions, container) ? definitions[container].definition.label : undefined;

    return label ? { definition, partOf: label } : { definition };
  };
  const withParts = (definition: ComponentDefinition, seen: Set<string>): CatalogEntry[] => {
    seen.add(typeOf(definition));

    return [
      entryOf(definition),
      ...(partsOf.get(typeOf(definition)) ?? [])
        .filter(part => !seen.has(typeOf(part)))
        .flatMap(part => withParts(part, seen))
    ];
  };
  const seen = new Set<string>();

  return roots.flatMap(definition => withParts(definition, seen));
};

/**
 * What people call an element that goes by another name here: a "section" searched for and not found reads as something
 * Plitzi cannot make.
 */
const ALSO_CALLED: Readonly<Partial<Record<string, readonly string[]>>> = {
  container: ['section', 'div', 'box', 'block', 'wrapper', 'row', 'column', 'grid', 'stack', 'group', 'card'],
  text: ['label', 'span', 'copy'],
  heading: ['title', 'h1', 'h2', 'headline'],
  image: ['picture', 'photo', 'logo'],
  link: ['anchor', 'url'],
  button: ['cta'],
  formControl: ['input', 'field', 'textarea', 'select', 'checkbox', 'radio'],
  disclosure: ['accordion', 'faq', 'collapse'],
  tabContainer: ['tabs'],
  modalContainer: ['popup', 'lightbox'],
  dialogContainer: ['popup'],
  carousel: ['slider', 'slideshow', 'gallery'],
  apiContainer: ['data', 'fetch', 'collection'],
  embed: ['iframe', 'map', 'youtube'],
  svg: ['icon']
};

/** Whether a searched word is how one would name this element: from its start, so a letter does not bring them all. */
const calledSo = (type: string, needle: string): boolean =>
  needle.length > 1 && (ALSO_CALLED[type] ?? []).some(name => name.startsWith(needle));

/**
 * The catalog as the elements panel lists it: every definition an author can drag in whose label, type or usual name
 * matches `filter`, grouped by category — the categories in the panel's order, the elements in each by their label, each part
 * after its container.
 */
export const definitionsByCategory = (
  definitions: Record<string, ComponentDefinition>,
  filter: string
): [string, CatalogEntry[]][] => {
  const needle = filter.trim().toLowerCase();
  const byCategory = new Map<string, ComponentDefinition[]>();
  for (const definition of Object.values(definitions)) {
    const { label, type } = definition.definition;
    if (!get(definition, 'builder.canDragDrop', true)) {
      continue;
    }

    const named = label.toLowerCase().includes(needle) || type.toLowerCase().includes(needle);
    if (needle && !named && !calledSo(type, needle)) {
      continue;
    }

    const { category } = definition.market;
    byCategory.set(category, [...(byCategory.get(category) ?? []), definition]);
  }

  return [...byCategory]
    .map(([category, list]): [string, CatalogEntry[]] => [category, containersFirst(list, definitions)])
    .sort(([a], [b]) => rankOf(a) - rankOf(b) || a.localeCompare(b));
};
