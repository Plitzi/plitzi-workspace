import { jsonCopy, TEST_LISTS } from './diff';
import { isRecord } from '../helpers/isRecord';

import type { HistorySchema, HistoryStyle } from './diff';
import type { ChangeEntry } from './types';
import type { DisplayMode, Element, PageFolder, SchemaVariable, StyleItem } from '../types';

/**
 * A document taken back through the changes made to it: each entry's entity put back as it was before — an entity it
 * added taken out, one it changed or removed given its `before` — the inverse of `diffSchema` / `diffStyle`, so
 * `revertSchema(after, diffSchema(before, after))` is `before`. What a rollback of the draft to a point of its history
 * runs, newest change first.
 */

/** An entry whose values the history did not keep (a change too large): the document cannot be taken back past it. */
export class RevertRefusedError extends Error {
  readonly entityId: string;

  constructor(entityId: string) {
    super(`The history kept no values for "${entityId}" at that change: the draft cannot be taken back past it.`);
    this.name = 'RevertRefusedError';
    this.entityId = entityId;
  }
}

const beforeOf = (entry: ChangeEntry): unknown => {
  if (entry.op !== 'add' && entry.before === undefined) {
    throw new RevertRefusedError(entry.id);
  }

  return entry.before;
};

type Trees = { flat: Record<string, Element>; components: NonNullable<HistorySchema['components']> };

/** The tree an element is in now, the pages' or a component's. */
const treeHolding = (trees: Trees, id: string): Record<string, Element> | undefined =>
  [trees.flat, ...Object.values(trees.components).map(component => component.flat)].find(tree =>
    Object.hasOwn(tree, id)
  );

/** Where an element given back goes: beside its parent, as its component's root, or among the pages. */
const treeFor = (trees: Trees, element: Element): Record<string, Element> | undefined => {
  const { parentId } = element.definition;
  if (parentId !== undefined) {
    return treeHolding(trees, parentId);
  }

  return Object.values(trees.components).find(component => component.rootId === element.id)?.flat ?? trees.flat;
};

const isElement = (value: unknown): value is Element =>
  isRecord(value) && typeof value.id === 'string' && isRecord(value.definition) && isRecord(value.attributes);

/** The elements of the entries taken back: the ones they added out, the rest back where they stood. */
const revertElements = (trees: Trees, entries: readonly ChangeEntry[]): void => {
  const waiting: Element[] = [];
  for (const entry of entries) {
    if (entry.op === 'add') {
      const tree = treeHolding(trees, entry.id);
      if (tree) {
        Reflect.deleteProperty(tree, entry.id);
      }

      continue;
    }

    const before = beforeOf(entry);
    if (!isElement(before)) {
      throw new RevertRefusedError(entry.id);
    }

    const tree = treeHolding(trees, entry.id);
    if (tree) {
      tree[entry.id] = jsonCopy(before);
    } else {
      waiting.push(before);
    }
  }

  // An element given back may sit under another given back by the same change: placed once its parent is.
  for (let left = waiting; left.length > 0;) {
    const next = left.filter(element => {
      const tree = treeFor(trees, element);
      if (!tree) {
        return true;
      }

      tree[element.id] = jsonCopy(element);

      return false;
    });
    if (next.length === left.length) {
      for (const element of next) {
        trees.flat[element.id] = jsonCopy(element);
      }

      break;
    }

    left = next;
  }
};

/** A keyed collection taken back: the entries' keys back to their values before, the added ones out. */
const revertKeyed = <T>(keyed: Record<string, T>, entries: readonly ChangeEntry[]): Record<string, T> => {
  const next = { ...keyed };
  for (const entry of entries) {
    if (entry.op === 'add') {
      Reflect.deleteProperty(next, entry.id);
    } else {
      // The value an entry kept is what the document held for that key: its own type, as `diffKeyed` read it.
      next[entry.id] = jsonCopy(beforeOf(entry)) as T;
    }
  }

  return next;
};

/** A list keyed by a field taken back, its order kept and what comes back put last. */
const revertList = <T>(list: readonly T[], key: (item: T) => string, entries: readonly ChangeEntry[]): T[] => {
  const keyed = revertKeyed(Object.fromEntries(list.map(item => [key(item), item])), entries);
  const kept = list.flatMap(item => (Object.hasOwn(keyed, key(item)) ? [keyed[key(item)]] : []));
  const known = new Set(list.map(key));

  return [...kept, ...Object.entries(keyed).flatMap(([id, item]) => (known.has(id) ? [] : [item]))];
};

const ofKind = (entries: readonly ChangeEntry[], kind: ChangeEntry['kind']) =>
  entries.filter(entry => entry.kind === kind);

/** The space's tests taken back, each list by its own entries: `e2e/book-a-table` is the journey `book-a-table`. */
const revertTests = (tests: HistorySchema['tests'], entries: readonly ChangeEntry[]): HistorySchema['tests'] =>
  TEST_LISTS.reduce<NonNullable<HistorySchema['tests']>>((next, list) => {
    const own = entries
      .filter(entry => entry.id.startsWith(`${list}/`))
      .map(entry => ({ ...entry, id: entry.id.slice(list.length + 1) }));

    return own.length === 0
      ? next
      : { ...next, [list]: revertList<{ id: string }>(next[list] ?? [], test => test.id, own) };
  }, tests ?? {});

/** An object's settings, one key a setting under `prefix`, taken back. */
// A settings object is a plain record of the document's own keys: read and written as one.
const revertSettings = <T extends object>(value: T, prefix: string, entries: readonly ChangeEntry[]): T => {
  const next: Record<string, unknown> = { ...(value as Record<string, unknown>) };
  for (const entry of entries) {
    if (!entry.id.startsWith(`${prefix}.`)) {
      continue;
    }

    const key = entry.id.slice(prefix.length + 1);
    if (entry.op === 'add') {
      Reflect.deleteProperty(next, key);
    } else {
      next[key] = jsonCopy(beforeOf(entry));
    }
  }

  // The settings a change kept are the document's own keys, as `settingsOf` read them.
  return next as T;
};

/** A schema taken back through one change's entries. */
export const revertSchema = <S extends Partial<HistorySchema>>(schema: S, entries: readonly ChangeEntry[]): S => {
  const next = jsonCopy(schema);
  const components = revertKeyed(
    Object.fromEntries(
      Object.entries(next.components ?? {}).map(([id, { flat: _flat, ...declaration }]) => [id, declaration])
    ),
    ofKind(entries, 'component')
  );
  const trees: Trees = {
    flat: next.flat ?? {},
    components: Object.fromEntries(
      Object.entries(components).map(([id, declaration]) => [
        id,
        // A component given back keeps the tree it has now; its elements are entries of their own.
        { ...(declaration as Omit<Trees['components'][string], 'flat'>), flat: next.components?.[id]?.flat ?? {} }
      ])
    )
  };
  revertElements(trees, ofKind(entries, 'element'));
  const settings = ofKind(entries, 'setting');
  const pages = settings.find(entry => entry.id === 'pages');

  return {
    ...next,
    flat: trees.flat,
    ...(next.components || Object.keys(trees.components).length > 0 ? { components: trees.components } : {}),
    ...(next.pageFolders || ofKind(entries, 'folder').length > 0
      ? {
          pageFolders: revertList<PageFolder>(next.pageFolders ?? [], folder => folder.id, ofKind(entries, 'folder'))
        }
      : {}),
    ...(next.variables || ofKind(entries, 'variable').length > 0
      ? {
          variables: revertList<SchemaVariable>(
            next.variables ?? [],
            variable => variable.name,
            ofKind(entries, 'variable')
          )
        }
      : {}),
    ...(next.flags || ofKind(entries, 'flag').length > 0
      ? { flags: revertKeyed(next.flags ?? {}, ofKind(entries, 'flag')) }
      : {}),
    ...(ofKind(entries, 'test').length > 0 ? { tests: revertTests(next.tests, ofKind(entries, 'test')) } : {}),
    ...(next.settings ? { settings: revertSettings(next.settings, 'settings', settings) } : {}),
    ...(next.definition ? { definition: revertSettings(next.definition, 'definition', settings) } : {}),
    ...(pages ? { pages: jsonCopy(beforeOf(pages)) as HistorySchema['pages'] } : {})
  };
};

const SELECTOR_TYPES = { selector: 'class', globalStyle: 'element', idStyle: 'id' } as const;

/** A style taken back through one change's entries. */
export const revertStyle = <S extends Partial<HistoryStyle>>(style: S, entries: readonly ChangeEntry[]): S => {
  const next = jsonCopy(style);
  const platform: Partial<Record<DisplayMode, Record<string, StyleItem>>> = next.platform ?? {};
  for (const kind of ['selector', 'globalStyle', 'idStyle'] as const) {
    for (const entry of ofKind(entries, kind)) {
      // A selector is one entity across the display modes: every mode's copy goes, then the kept ones come back.
      for (const items of Object.values(platform)) {
        if (Object.hasOwn(items, entry.id) && items[entry.id].type === SELECTOR_TYPES[kind]) {
          Reflect.deleteProperty(items, entry.id);
        }
      }

      if (entry.op === 'add') {
        continue;
      }

      const before = beforeOf(entry);
      if (!isRecord(before)) {
        throw new RevertRefusedError(entry.id);
      }

      for (const [mode, item] of Object.entries(before) as [DisplayMode, StyleItem][]) {
        (platform[mode] ??= {})[entry.id] = jsonCopy(item);
      }
    }
  }

  const tokens = ofKind(entries, 'token');
  const variables = jsonCopy(next.variables ?? {}) as Record<string, Record<string, unknown>>;
  for (const entry of tokens) {
    const slash = entry.id.indexOf('/');
    const [category, name] = [entry.id.slice(0, slash), entry.id.slice(slash + 1)];
    const group = (variables[category] ??= {});
    if (entry.op === 'add') {
      Reflect.deleteProperty(group, name);
    } else {
      group[name] = jsonCopy(beforeOf(entry));
    }
  }

  const settings = ofKind(entries, 'setting');
  const setting = (id: 'theme' | 'mode') => settings.find(entry => entry.id === id);
  const theme = setting('theme');
  const mode = setting('mode');

  return {
    ...next,
    ...(next.platform || Object.keys(platform).length > 0 ? { platform } : {}),
    ...(next.variables || tokens.length > 0 ? { variables } : {}),
    ...(next.fonts || ofKind(entries, 'font').length > 0
      ? { fonts: revertList(next.fonts ?? [], font => font.family, ofKind(entries, 'font')) }
      : {}),
    ...(next.keyframes || ofKind(entries, 'keyframes').length > 0
      ? { keyframes: revertKeyed(next.keyframes ?? {}, ofKind(entries, 'keyframes')) }
      : {}),
    ...(theme ? { theme: beforeOf(theme) } : {}),
    ...(mode ? { mode: beforeOf(mode) } : {})
  };
};
