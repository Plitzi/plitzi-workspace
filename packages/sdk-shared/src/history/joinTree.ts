import { applySchema } from './apply';
import { declarationsOf, diffSchema, elementsOf, jsonCopy, sameValue } from './diff';
import { clashParts, entryOf, joinEntries } from './join';
import { mergeNames, mergeValue, patchNames } from './merge';
import { homeReplacedBy } from '../navigation/routes';

import type { HistorySchema } from './diff';
import type { Joined, JoinClash, JoinSide, KeepSide } from './join';
import type { Element } from '../types';

/**
 * A space's schema that went two ways from one, joined (`join`). Its elements are a tree, so they are not joined one by
 * one: an element's place is its parent's name, each list of children is written again from it, and what a side removed
 * while the other went on working inside is one thing to choose — the whole of it, as either side has it — never its
 * pieces apart, which left children without a parent whichever was chosen.
 */

type Elements = Record<string, Element | undefined>;

/** The elements as they were, as each side has them, and by each side's name. */
type Trees = { was: Elements; mine: Elements; theirs: Elements };

type Components = Partial<ReturnType<typeof declarationsOf>>;

/** What one side removed, or both made apart, as one thing: its top, and the component it is the tree of, if any. */
type Whole = { kind: 'element' | 'component'; id: string; tops: Set<string> };

const SIDES = ['mine', 'theirs'] as const;

const otherSide = (side: JoinSide): JoinSide => (side === 'mine' ? 'theirs' : 'mine');

const parentOf = (element: Element | undefined): string | undefined => element?.definition.parentId ?? undefined;

/** An element without what is written from the tree: the names of its children, and the page or component it is in. */
const ownOf = (element: Element | undefined): unknown => {
  if (!element) {
    return undefined;
  }

  const { items: _items, rootId: _rootId, ...definition } = element.definition;

  return { ...element, definition };
};

const idsOf = (...trees: Elements[]): string[] => [...new Set(trees.flatMap(tree => Object.keys(tree)))];

const childrenOf = (tree: Elements): Map<string, string[]> => {
  const children = new Map<string, string[]>();
  for (const [id, element] of Object.entries(tree)) {
    const parent = parentOf(element);
    if (parent !== undefined) {
      children.set(parent, [...(children.get(parent) ?? []), id]);
    }
  }

  return children;
};

/** An element and everything under it. */
const subtreeOf = (children: ReadonlyMap<string, string[]>, top: string): Set<string> => {
  const found = new Set([top]);
  for (const id of found) {
    for (const child of children.get(id) ?? []) {
      found.add(child);
    }
  }

  return found;
};

/** The element at the top of the tree `id` is in: its page, its layout, its component's root. */
const topOf = (tree: Elements, id: string): string => {
  const seen = new Set<string>();
  let at = id;
  for (let parent = parentOf(tree[at]); parent !== undefined && tree[parent] && !seen.has(at);) {
    seen.add(at);
    at = parent;
    parent = parentOf(tree[at]);
  }

  return at;
};

/** The highest thing the other side removed that `id`, as this side has it, is inside of — itself included. */
const removedAbove = (trees: Trees, side: JoinSide, id: string): string | undefined => {
  const [tree, other] = [trees[side], trees[otherSide(side)]];
  const seen = new Set<string>();
  let top: string | undefined;
  for (
    let at = other[id] ? parentOf(tree[id]) : id;
    at !== undefined && tree[at] && !other[at] && !seen.has(at);
    at = parentOf(tree[at])
  ) {
    seen.add(at);
    if (trees.was[at]) {
      top = at;
    }
  }

  return top;
};

const componentAt = (components: Components, root: string): string | undefined =>
  Object.keys(components).find(id => components[id]?.rootId === root);

type Joining = { trees: Trees; components: { was: Components; mine: Components; theirs: Components } };

/** What is chosen whole: removed by a side while the other worked in it, or made on both under one name. */
const wholesOf = ({ trees, components }: Joining): Whole[] => {
  const wholes = new Map<string, Whole>();
  const add = (top: string, asked?: string): void => {
    const component = asked ?? componentAt(components.mine, top) ?? componentAt(components.theirs, top);
    const [kind, id] = component === undefined ? (['element', top] as const) : (['component', component] as const);
    const whole = wholes.get(`${kind}:${id}`) ?? { kind, id, tops: new Set() };
    whole.tops.add(top);
    wholes.set(`${kind}:${id}`, whole);
  };

  for (const side of SIDES) {
    for (const [id, element] of Object.entries(trees[side])) {
      if (!sameValue(ownOf(trees.was[id]), ownOf(element))) {
        const top = removedAbove(trees, side, id);
        if (top !== undefined) {
          add(top);
        }
      }
    }
  }

  const madeTwice = new Set(
    Object.keys(trees.mine).filter(
      id => !trees.was[id] && trees.theirs[id] && !sameValue(trees.mine[id], trees.theirs[id])
    )
  );
  for (const id of madeTwice) {
    // A component made on both sides is one thing, whichever of its elements differ.
    const root = topOf(trees.mine, id);
    if (!trees.was[root] && componentAt(components.mine, root) !== undefined) {
      add(root);
      continue;
    }

    let top = id;
    for (
      let parent = parentOf(trees.mine[top]);
      parent !== undefined && madeTwice.has(parent);
      parent = parentOf(trees.mine[top])
    ) {
      top = parent;
    }

    add(top);
  }

  const { was, mine, theirs } = components;
  for (const id of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const [left, right] = [mine[id], theirs[id]];
    const apart = !sameValue(left, right) && !sameValue(was[id], left) && !sameValue(was[id], right);
    if (apart && (!was[id] || !left || !right)) {
      for (const component of [left, right]) {
        if (component) {
          add(component.rootId, id);
        }
      }
    }
  }

  return [...wholes.values()];
};

/** The names a list of children or pages is to hold beside those it has, each where a side had it among the others. */
const withNames = (list: readonly string[], missing: readonly string[], sides: readonly (string[] | undefined)[]) =>
  missing.reduce<string[]>(
    (names, name) => {
      const had = sides.find(side => side?.includes(name)) ?? [name];

      return patchNames(
        had.filter(each => each !== name),
        had,
        names
      );
    },
    [...list]
  );

/** Elements that end up inside each other: two moves, each sound alone. */
const circleIn = (tree: Elements, id: string): string[] => {
  const path: string[] = [];
  for (let at: string | undefined = id; at !== undefined && tree[at]; at = parentOf(tree[at])) {
    if (path.includes(at)) {
      return path.slice(path.indexOf(at));
    }

    path.push(at);
  }

  return [];
};

const placedAt = (element: Element, parentId: string | undefined): Element => {
  const { parentId: _parentId, ...definition } = element.definition;

  return { ...element, definition: { ...definition, ...(parentId === undefined ? {} : { parentId }) } };
};

type Kept = { elements: Elements; components: Components; clashes: JoinClash[] };

const joinElements = (joining: Joining, keep: KeepSide): Kept => {
  const { trees, components } = joining;
  const { was, mine, theirs } = trees;
  const children = { mine: childrenOf(mine), theirs: childrenOf(theirs) };
  const clashes: JoinClash[] = [];
  const next: Elements = {};
  const settled = new Set<string>();
  const declared: Components = {};
  const asked = (clash: JoinClash): JoinSide => {
    clashes.push(clash);

    return keep(clash);
  };

  const changesOf = (side: JoinSide, ids: readonly string[]) =>
    ids.flatMap(id =>
      sameValue(ownOf(was[id]), ownOf(trees[side][id])) ? [] : entryOf('element', id, was[id], trees[side][id])
    );

  for (const { kind, id, tops } of wholesOf(joining)) {
    const members = [
      ...new Set([...tops].flatMap(top => SIDES.flatMap(side => [...subtreeOf(children[side], top)])))
    ].filter(member => !settled.has(member));
    const parts = members.flatMap(member =>
      mine[member] && theirs[member] ? clashParts(was[member], mine[member], theirs[member]) : []
    );
    const declaration = (side: JoinSide) =>
      kind === 'component' ? entryOf('component', id, components.was[id], components[side][id]) : [];
    const side = asked({
      kind,
      id,
      mine: [...changesOf('mine', members), ...declaration('mine')],
      theirs: [...changesOf('theirs', members), ...declaration('theirs')],
      parts
    });
    for (const member of members) {
      const held = trees[side][member];
      // One the other side still has is joined with the rest: only what stands in this alone is taken as a side has it.
      if (held && trees[otherSide(side)][member] && was[member]) {
        continue;
      }

      settled.add(member);
      next[member] = held;
    }

    if (kind === 'component') {
      declared[id] = components[side][id];
    }
  }

  const componentIds = [...new Set([...Object.keys(components.theirs), ...Object.keys(components.mine)])];
  const chosenWhole = new Set(clashes.filter(clash => clash.kind === 'component').map(clash => clash.id));
  for (const id of componentIds.filter(each => !chosenWhole.has(each))) {
    const [from, left, right] = [components.was[id], components.mine[id], components.theirs[id]];
    const joined = mergeValue(from, left, right);
    const side = joined.clash
      ? asked({
          kind: 'component',
          id,
          mine: entryOf('component', id, from, left),
          theirs: entryOf('component', id, from, right),
          parts: clashParts(from, left, right)
        })
      : 'mine';
    // Joined from two declarations of the document's own: a declaration.
    declared[id] = (side === 'mine' ? joined.value : mergeValue(from, right, left).value) as Components[string];
  }

  for (const id of idsOf(theirs, mine)) {
    if (settled.has(id)) {
      continue;
    }

    const [left, right] = [mine[id], theirs[id]];
    if (!left || !right) {
      // Removed by a side and left alone by the other — else it was chosen above — or made by one.
      next[id] = was[id] ? undefined : (left ?? right);
      continue;
    }

    const joined = mergeValue(ownOf(was[id]), ownOf(left), ownOf(right));
    const lists = [was[id], left, right].map(each => each?.definition.items);
    const items = lists.some(Boolean)
      ? mergeNames(lists[0] ?? [], lists[1] ?? [], lists[2] ?? [])
      : { value: undefined, clash: false };
    const clash = joined.clash || items.clash;
    const side = clash
      ? asked({
          kind: 'element',
          id,
          mine: entryOf('element', id, was[id], left),
          theirs: entryOf('element', id, was[id], right),
          parts: clashParts(was[id], left, right)
        })
      : 'mine';
    // Joined from two elements of one id: an element, less the list written after it.
    const own = (
      side === 'mine' ? joined.value : mergeValue(ownOf(was[id]), ownOf(right), ownOf(left)).value
    ) as Element;
    const names = side === 'mine' ? items.value : mergeNames(lists[0] ?? [], lists[2] ?? [], lists[1] ?? []).value;
    next[id] = {
      ...own,
      definition: {
        ...own.definition,
        rootId: right.definition.rootId,
        ...(Array.isArray(names) ? { items: names as string[] } : {})
      }
    };
  }

  return { elements: next, components: declared, clashes };
};

/** Every element under a parent that is there, none inside itself: what was moved where the other side took out. */
const settlePlaces = ({ was, mine, theirs }: Trees, next: Elements, clashes: JoinClash[], keep: KeepSide): void => {
  const astray = () =>
    Object.keys(next).filter(id => {
      const parent = parentOf(next[id]);

      return parent !== undefined && !next[parent];
    });
  for (let left = astray(); left.length > 0; left = astray()) {
    for (const id of left) {
      const element = next[id];
      const place = [theirs, mine, was]
        .map(tree => parentOf(tree[id]))
        .find(other => other !== undefined && next[other]);
      // With no place left on either side — each container it was in, chosen removed — it goes with them.
      next[id] = element && place !== undefined ? placedAt(element, place) : undefined;
    }
  }

  const moved = Object.keys(next).filter(id => mine[id] && parentOf(was[id]) !== parentOf(mine[id]));
  for (const id of moved) {
    const circle = circleIn(next, id);
    if (circle.length === 0 || circleIn(theirs, id).length > 0) {
      continue;
    }

    const clash: JoinClash = {
      kind: 'element',
      id,
      mine: circle.flatMap(each => entryOf('element', each, was[each], mine[each])),
      theirs: circle.flatMap(each => entryOf('element', each, was[each], theirs[each])),
      parts: []
    };
    clashes.push(clash);
    const side = keep(clash) === 'mine' ? mine : theirs;
    for (const each of circle) {
      const element = next[each];
      if (element && side[each]) {
        next[each] = placedAt(element, parentOf(side[each]));
      }
    }
  }
};

/** Each list of children as the elements' parents say, and each element's page or component as its place does. */
const settleLists = ({ was, mine, theirs }: Trees, next: Elements): void => {
  const touched = idsOf(theirs, mine, was).filter(
    id => !next[id] || !sameValue(was[id], mine[id]) || !sameValue(was[id], theirs[id])
  );
  const gone = new Set(touched.filter(id => !next[id]));
  const wrong = new Map<string, { out: Set<string>; into: Set<string> }>();
  const at = (parent: string) => {
    const found = wrong.get(parent) ?? { out: new Set<string>(), into: new Set<string>() };
    wrong.set(parent, found);

    return found;
  };

  const placed = new Set(touched.filter(id => next[id]));
  for (const [id, element] of Object.entries(next)) {
    for (const child of element?.definition.items ?? []) {
      if (gone.has(child) || (placed.has(child) && parentOf(next[child]) !== id)) {
        at(id).out.add(child);
      }
    }
  }

  for (const id of placed) {
    const parent = parentOf(next[id]);
    if (parent !== undefined && !next[parent]?.definition.items?.includes(id)) {
      at(parent).into.add(id);
    }
  }

  for (const [parent, { out, into }] of wrong) {
    const element = next[parent];
    if (!element) {
      continue;
    }

    const items = withNames(
      (element.definition.items ?? []).filter(child => !out.has(child)),
      [...into],
      [mine, theirs, was].map(tree => tree[parent]?.definition.items)
    );
    next[parent] = { ...element, definition: { ...element.definition, items } };
  }

  for (const [id, element] of Object.entries(next)) {
    if (!element || parentOf(element) === undefined) {
      continue;
    }

    const top = topOf(next, id);
    if (element.definition.rootId !== top && (!theirs[id] || topOf(theirs, id) !== top)) {
      next[id] = { ...element, definition: { ...element.definition, rootId: top } };
    }
  }
};

/** The elements back in their trees — the pages' or a component's — in the order `theirs` keeps them. */
const intoTrees = (theirs: Partial<HistorySchema>, next: Elements, declared: Components) => {
  const heldBy = new Map(
    Object.entries(theirs.components ?? {}).flatMap(([id, { flat }]) => Object.keys(flat).map(each => [each, id]))
  );
  const roots = new Map(
    Object.entries(declared).flatMap(([id, component]) => (component ? [[component.rootId, id] as const] : []))
  );
  const flat: Record<string, Element> = {};
  const components: NonNullable<HistorySchema['components']> = Object.fromEntries(
    Object.entries(declared).flatMap(([id, component]) => (component ? [[id, { ...component, flat: {} }]] : []))
  );
  for (const id of idsOf(theirs.flat ?? {}, next)) {
    const element = next[id];
    if (!element) {
      continue;
    }

    const top = topOf(next, id);
    // Debris under no component's root stays in the tree it is in: a join is not what mends it.
    const component = roots.get(top) ?? (top === id || !next[top] ? heldBy.get(id) : undefined);
    const tree = component !== undefined && Object.hasOwn(components, component) ? components[component].flat : flat;
    tree[id] = element;
  }

  return { flat, components };
};

/** One home for each site: made apart, a home on each side is two of them, and the page served is whichever is first. */
const settleHome = (
  { mine, theirs }: Trees,
  schema: Pick<HistorySchema, 'flat' | 'pages' | 'pageFolders'>,
  clashes: JoinClash[],
  keep: KeepSide
): void => {
  const isHome = (tree: Elements, id: string) => tree[id]?.attributes.default === true;
  for (const id of schema.pages) {
    const other = isHome(schema.flat, id) ? homeReplacedBy(schema, id) : undefined;
    if (other === undefined) {
      continue;
    }

    const [ours, their] = isHome(mine, id) && !isHome(theirs, id) ? [id, other] : [other, id];
    if (!isHome(mine, ours) || isHome(theirs, ours) || !isHome(theirs, their) || isHome(mine, their)) {
      continue;
    }

    const clash: JoinClash = {
      kind: 'setting',
      id: 'home',
      mine: entryOf('element', ours, theirs[ours], mine[ours]),
      theirs: entryOf('element', their, mine[their], theirs[their]),
      parts: [{ path: 'home', mine: ours, theirs: their }]
    };
    clashes.push(clash);
    const out = keep(clash) === 'mine' ? their : ours;
    schema.flat[out] = { ...schema.flat[out], attributes: { ...schema.flat[out].attributes, default: false } };
  }
};

/** The pages' order, both sides' pages in it. */
const joinPages = (
  [was, mine, theirs]: readonly string[][],
  next: Elements,
  clashes: JoinClash[],
  keep: KeepSide
): string[] => {
  const joined = mergeNames(was, mine, theirs);
  let value = joined.value;
  if (joined.clash) {
    const clash: JoinClash = {
      kind: 'setting',
      id: 'pages',
      mine: entryOf('setting', 'pages', was, mine),
      theirs: entryOf('setting', 'pages', was, theirs),
      parts: []
    };
    clashes.push(clash);
    value = keep(clash) === 'mine' ? value : mergeNames(was, theirs, mine).value;
  }

  const known = new Set([...was, ...mine, ...theirs]);
  const pages = (value as string[]).filter(id => next[id] || (theirs.includes(id) && mine.includes(id)));

  return withNames(
    pages,
    [...known].filter(id => next[id] && !pages.includes(id)),
    [mine, theirs, was]
  );
};

/** What of a schema a join reads and writes (`HistorySchema`). */
const JOINED = [
  'flat',
  'pages',
  'pageFolders',
  'variables',
  'flags',
  'settings',
  'definition',
  'components',
  'tests'
] as const satisfies (keyof HistorySchema)[];

export const joinSchema = <S extends Partial<HistorySchema>>(
  base: Partial<HistorySchema>,
  mine: Partial<HistorySchema>,
  theirs: S,
  keep: KeepSide
): Joined<S> => {
  // Nobody saved anything since it was read — most saves by far: what this side made is the document, with nothing to
  // join it to.
  if (JOINED.every(key => sameValue(base[key], theirs[key]) && (mine[key] !== undefined || base[key] === undefined))) {
    const made: Partial<HistorySchema> = Object.fromEntries(
      JOINED.flatMap(key => (mine[key] === undefined ? [] : [[key, mine[key]]]))
    );

    return { document: { ...theirs, ...jsonCopy(made) }, clashes: [] };
  }

  const alone = (entry: { kind: string; id: string }) =>
    entry.kind !== 'element' && entry.kind !== 'component' && !(entry.kind === 'setting' && entry.id === 'pages');
  const others = joinEntries(diffSchema(base, mine).filter(alone), diffSchema(base, theirs).filter(alone), keep);
  const trees: Trees = { was: elementsOf(base), mine: elementsOf(mine), theirs: elementsOf(theirs) };
  const { elements, components, clashes } = joinElements(
    { trees, components: { was: declarationsOf(base), mine: declarationsOf(mine), theirs: declarationsOf(theirs) } },
    keep
  );
  settlePlaces(trees, elements, clashes, keep);
  settleLists(trees, elements);
  const document = applySchema(theirs, others.entries);
  const { flat, components: joined } = intoTrees(theirs, elements, components);
  const pages = joinPages([base.pages ?? [], mine.pages ?? [], theirs.pages ?? []], elements, clashes, keep);
  settleHome(trees, { flat, pages, pageFolders: document.pageFolders ?? [] }, clashes, keep);

  return {
    document: {
      ...document,
      flat: jsonCopy(flat),
      ...(document.components || Object.keys(joined).length > 0 ? { components: jsonCopy(joined) } : {}),
      pages
    },
    clashes: [...clashes, ...others.clashes]
  };
};
