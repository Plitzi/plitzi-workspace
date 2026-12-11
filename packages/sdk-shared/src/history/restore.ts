import { jsonCopy } from './diff';
import { isRecord } from '../helpers/isRecord';

import type { Element, Schema } from '../types';
import type { ChangeEntry } from './types';

/** The part of a schema an element is restored into: the pages' tree and every component's. */
export type RestorableSchema = Pick<Schema, 'flat' | 'components'>;

/** An ancestor gone from the space, as it was before the change that removed it. */
export type RemovedAncestor = {
  element: Element;
  /** Its parent's children before that change, when the change says: where among them it stood. */
  siblings?: string[];
};

export type RestoreInput = {
  schema: RestorableSchema;
  /** Every entry of the change the element is restored from. */
  entries: ChangeEntry[];
  elementId: string;
  /** Ancestors gone from the space that this change did not remove, by id, each as it was before its own removal. */
  ancestors?: Record<string, RemovedAncestor>;
  /** Bring back the ancestors gone with the element. Without it, an element whose parent is gone is refused. */
  cascade?: boolean;
};

export type RestoreRefusalCode =
  'not-in-change' | 'added-by-change' | 'no-values' | 'root' | 'ancestors-missing' | 'ancestor-unknown';

export type RestoreRefusal = {
  ok: false;
  /**
   * `not-in-change` the change did not touch it · `added-by-change` it did not exist before it · `no-values` the change
   * was too large to keep its values · `root` a page, a layout or a component's root, or none left to go back into ·
   * `ancestors-missing` its parent is gone, and no cascade was asked · `ancestor-unknown` an ancestor is gone and
   * nothing given says how it was.
   */
  code: RestoreRefusalCode;
  message: string;
  /** The ancestors gone, nearest first, for `ancestors-missing`; the one nothing says how it was, for the other. */
  missing?: string[];
};

export type RestoreResult =
  | {
      ok: true;
      schema: RestorableSchema;
      /** The element, still in the space, given back what it was. */
      updated: string[];
      /** What came back into the space: its ancestors from the top down, the element, then its children. */
      restored: string[];
      /** What it would have brought back and did not, each with why. */
      skipped: { id: string; why: string }[];
    }
  | RestoreRefusal;

type Flat = Record<string, Element>;

const isElement = (value: unknown): value is Element =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isRecord(value.attributes) &&
  isRecord(value.definition) &&
  typeof value.definition.type === 'string';

/** Every tree of the schema: the pages', then each component's. Ids are one namespace across them. */
const treesOf = (schema: RestorableSchema): Flat[] => [
  schema.flat,
  ...Object.values(schema.components).map(component => component.flat)
];

const treeHolding = (schema: RestorableSchema, id: string): Flat | undefined =>
  treesOf(schema).find(tree => Object.hasOwn(tree, id));

const refuse = (code: RestoreRefusalCode, message: string, missing?: string[]): RestoreRefusal => ({
  ok: false,
  code,
  message,
  ...(missing ? { missing } : {})
});

/** An element as it was before the change, from the change's own entry for it — none when the change added it. */
const beforeIn = (entries: ChangeEntry[], id: string): Element | undefined => {
  const entry = entries.find(each => each.kind === 'element' && each.id === id && each.op !== 'add');

  return isElement(entry?.before) ? entry.before : undefined;
};

/**
 * An element as a change that removed it says it was, and where it stood among its parent's children then: what a
 * restore in cascade is given for an ancestor that change did not remove. None when the change did not remove it.
 */
export const removalIn = (entries: ChangeEntry[], id: string): RemovedAncestor | undefined => {
  const entry = entries.find(each => each.kind === 'element' && each.id === id && each.op === 'remove');
  if (!isElement(entry?.before)) {
    return undefined;
  }

  const parentId = entry.before.definition.parentId;
  const siblings = parentId === undefined ? undefined : beforeIn(entries, parentId)?.definition.items;

  return { element: entry.before, ...(siblings ? { siblings } : {}) };
};

/**
 * Where a child goes back among its parent's children: right after the nearest sibling that stood before it and is
 * still there; first when none is; last when nothing says where it stood.
 */
const placeAmong = (items: string[], id: string, siblingsBefore: string[] | undefined): string[] => {
  if (items.includes(id)) {
    return items;
  }

  const index = siblingsBefore?.indexOf(id) ?? -1;
  if (!siblingsBefore || index < 0) {
    return [...items, id];
  }

  const earlier = siblingsBefore.slice(0, index).reverse();
  const anchor = earlier.find(sibling => items.includes(sibling));
  const at = anchor === undefined ? 0 : items.indexOf(anchor) + 1;

  return [...items.slice(0, at), id, ...items.slice(at)];
};

/** The element, still in the space, given back what it was: where it is now, and with the children it has now. */
const restoreInPlace = (tree: Flat, before: Element): void => {
  const { parentId, rootId, items } = tree[before.id].definition;
  const { items: _itemsBefore, ...definition } = jsonCopy(before.definition);
  tree[before.id] = {
    ...jsonCopy(before),
    definition: {
      ...definition,
      rootId,
      ...(parentId === undefined ? {} : { parentId }),
      ...(items === undefined ? {} : { items })
    }
  };
};

/**
 * One element given back how it was just before a change: still in the space, its attributes, styles, bindings,
 * interactions and initial state — its place in the tree and its children as they are now; gone, back where it stood,
 * with the children that change removed with it. An ancestor gone too comes back only in cascade, as this change or
 * `ancestors` says it was; a page, a layout or a component's root is never restored here.
 */
export const restoreElement = ({
  schema,
  entries,
  elementId,
  ancestors = {},
  cascade = false
}: RestoreInput): RestoreResult => {
  const entry = entries.find(each => each.kind === 'element' && each.id === elementId);
  if (!entry) {
    return refuse('not-in-change', `This change did not touch element "${elementId}".`);
  }

  if (entry.op === 'add') {
    return refuse(
      'added-by-change',
      `Element "${elementId}" did not exist before this change, which added it: delete it to undo it.`
    );
  }

  if (!isElement(entry.before)) {
    return refuse('no-values', 'This change was too large to keep whole: it names what changed, without the values.');
  }

  const before = entry.before;
  if (before.definition.parentId === undefined) {
    return refuse('root', `"${elementId}" is a page, a layout or a component's root: those are not restored here.`);
  }

  const next = jsonCopy(schema);
  const holding = treeHolding(next, elementId);
  if (holding) {
    restoreInPlace(holding, before);

    return { ok: true, schema: next, updated: [elementId], restored: [], skipped: [] };
  }

  // Gone: up to the nearest ancestor still there, each one gone known from this change or from `ancestors`.
  const chain: RemovedAncestor[] = [];
  let parentId: string = before.definition.parentId;
  let tree = treeHolding(next, parentId);
  while (!tree) {
    const fromChange = beforeIn(entries, parentId);
    const given = Object.hasOwn(ancestors, parentId) ? ancestors[parentId] : undefined;
    const known = fromChange ? { element: fromChange } : given;
    if (!known) {
      return refuse('ancestor-unknown', `"${parentId}" is gone, and nothing says how it was.`, [parentId]);
    }

    const above = known.element.definition.parentId;
    if (above === undefined) {
      return refuse('root', `Its page "${parentId}" is gone: a page is not restored here.`);
    }

    chain.push(known);
    parentId = above;
    tree = treeHolding(next, parentId);
  }

  if (chain.length > 0 && !cascade) {
    const gone = chain.map(link => link.element.id);

    return refuse(
      'ancestors-missing',
      `Its parent is gone too: restore it with ${gone.length === 1 ? 'it' : 'them'} (${gone.join(', ')}).`,
      gone
    );
  }

  const target = tree;
  const parent = target[parentId];
  const rootId = parent.definition.rootId;
  const restored: string[] = [];
  const skipped: { id: string; why: string }[] = [];

  // What comes back with it: the descendants this change removed with it, unless one is in the space again.
  const subtree: Element[] = [];
  const collect = (element: Element): void => {
    for (const child of element.definition.items ?? []) {
      const removed = beforeIn(entries, child);
      if (treeHolding(next, child)) {
        skipped.push({ id: child, why: 'it is in the space again, elsewhere' });
      } else if (!removed) {
        skipped.push({ id: child, why: 'this change did not remove it' });
      } else {
        subtree.push(removed);
        collect(removed);
      }
    }
  };
  collect(before);

  // Ancestors from the top down: each holds only the next one down — its other children are not this restore's.
  const links = [...chain].reverse();
  const comingBack = new Set([...links.map(link => link.element.id), elementId, ...subtree.map(each => each.id)]);

  /** Puts an element back as it was, under today's root, holding only the children coming back with it. */
  const putBack = (element: Element, keep: (child: string) => boolean): void => {
    const copy = jsonCopy(element);
    copy.definition.rootId = rootId;
    if (copy.definition.items) {
      copy.definition.items = copy.definition.items.filter(keep);
    }

    target[copy.id] = copy;
    restored.push(copy.id);
  };

  for (const [index, link] of links.entries()) {
    const childId = links.at(index + 1)?.element.id ?? elementId;
    putBack(link.element, child => child === childId);
    const placed = target[link.element.id];
    placed.definition.items = placeAmong(placed.definition.items ?? [], childId, link.element.definition.items);
  }

  putBack(before, child => comingBack.has(child));
  for (const element of subtree) {
    putBack(element, child => comingBack.has(child));
  }

  // Into the parent still there, where it stood among its siblings, as the change that removed it says.
  const top = links.at(0) ?? { element: before };
  const siblings = top.siblings ?? beforeIn(entries, parent.id)?.definition.items;
  parent.definition.items = placeAmong(parent.definition.items ?? [], top.element.id, siblings);

  return { ok: true, schema: next, updated: [], restored, skipped };
};

/**
 * A page, a layout or a component's root, still in the space, given back the values it had just before a change —
 * its attributes, label, styles and the rest — its children as they are now. What undoing a comment thread's changes
 * does to a root, each child undone on its own; the Activity's restore leaves roots alone (`restoreElement`).
 */
export const restoreRoot = ({
  schema,
  entries,
  elementId
}: Omit<RestoreInput, 'ancestors' | 'cascade'>): RestoreResult => {
  const entry = entries.find(each => each.kind === 'element' && each.id === elementId);
  if (!entry) {
    return refuse('not-in-change', `This change did not touch element "${elementId}".`);
  }

  if (entry.op === 'add') {
    return refuse('added-by-change', `Element "${elementId}" did not exist before this change, which added it.`);
  }

  if (!isElement(entry.before)) {
    return refuse('no-values', 'This change was too large to keep whole: it names what changed, without the values.');
  }

  const next = jsonCopy(schema);
  const holding = treeHolding(next, elementId);
  if (entry.before.definition.parentId !== undefined || !holding) {
    return refuse('root', `"${elementId}" is not a root still in the space: it is not given back here.`);
  }

  restoreInPlace(holding, entry.before);

  return { ok: true, schema: next, updated: [elementId], restored: [], skipped: [] };
};
