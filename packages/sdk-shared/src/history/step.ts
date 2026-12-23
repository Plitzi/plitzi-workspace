import { applySchema, entryKey } from './apply';
import { diffSchema } from './diff';
import { mergeValue } from './merge';
import { isRecord } from '../helpers/isRecord';

import type { HistorySchema } from './diff';
import type { ChangeEntry, ChangeKind } from './types';

/**
 * A change put on a document others went on changing: an undo, a redo, an edit not saved yet. What it did — its entries,
 * each entity as the change left it and as it was before — is done to the document as it is now, never the document put
 * back whole: that took everybody else's work with it.
 */

/** A change's entries as the document takes them now, and those whose very part somebody else changed since. */
export type Settled = { entries: ChangeEntry[]; clashes: ChangeEntry[] };

/** A selector's compiled rule, written from its attributes: `stepStyle` (`@plitzi/sdk-style`) writes it again. */
export const DERIVED: Partial<Record<ChangeKind, ReadonlySet<string>>> = Object.fromEntries(
  (['selector', 'globalStyle', 'idStyle'] satisfies ChangeKind[]).map(kind => [kind, new Set(['cache'])])
);

/**
 * `entries` against the entities the document holds now, read as `diffSchema({}, document)` / `diffStyle({}, document)`
 * names them. A clash is settled as the entry says: whoever may not take somebody's work looks at `clashes` first.
 */
export const settleEntries = (now: readonly ChangeEntry[], entries: readonly ChangeEntry[]): Settled => {
  const held = new Map(now.map(entry => [entryKey(entry), entry.after]));
  const settled: Settled = { entries: [], clashes: [] };
  for (const entry of entries) {
    const before = held.get(entryKey(entry));
    const { value: after, clash } = mergeValue(entry.before, entry.after, before, DERIVED[entry.kind]);
    if (clash) {
      settled.clashes.push(entry);
    }

    const { kind, id } = entry;
    if (before !== undefined && after !== undefined) {
      settled.entries.push({ kind, id, op: 'update', before, after });
    } else if (after !== undefined) {
      settled.entries.push({ kind, id, op: 'add', after });
    } else if (before !== undefined) {
      settled.entries.push({ kind, id, op: 'remove', before });
    }
  }

  return settled;
};

/** The change made to the schema as it is now. */
export const stepSchema = <S extends Partial<HistorySchema>>(schema: S, entries: readonly ChangeEntry[]): S =>
  applySchema(schema, settleEntries(diffSchema({}, schema), entries).entries);

const parentIn = (elements: ReadonlyMap<string, unknown>, id: string): string | undefined => {
  const element = elements.get(id);
  const definition = isRecord(element) ? element.definition : undefined;

  return isRecord(definition) && typeof definition.parentId === 'string' ? definition.parentId : undefined;
};

/** Whether an element ends up inside itself: two moves, each sound alone, of one into the other. */
const holdsItself = (elements: ReadonlyMap<string, unknown>, id: string): boolean => {
  const seen = new Set<string>();
  for (let at = parentIn(elements, id); at !== undefined && !seen.has(at); at = parentIn(elements, at)) {
    if (at === id) {
      return true;
    }

    seen.add(at);
  }

  return false;
};

/** The parts of the change somebody else changed since — what making it would take from them. None: it is safe. */
export const schemaClashes = (schema: Partial<HistorySchema>, entries: readonly ChangeEntry[]): ChangeEntry[] => {
  const now = diffSchema({}, schema);
  const settled = settleEntries(now, entries);
  if (settled.clashes.length > 0) {
    return settled.clashes;
  }

  const elements = new Map(
    [...now, ...settled.entries].flatMap(each => (each.kind === 'element' ? [[each.id, each.after]] : []))
  );

  return entries.filter(entry => entry.kind === 'element' && holdsItself(elements, entry.id));
};

const KINDS: Record<'schema' | 'style', readonly ChangeKind[]> = {
  schema: ['element', 'component', 'folder', 'variable', 'flag', 'setting', 'test'],
  style: ['selector', 'globalStyle', 'idStyle', 'token', 'font', 'keyframes', 'setting']
};

/** Whether a value is what the entry says it is about: an element is held under its own name. */
const isOf = (kind: ChangeKind, id: string, value: unknown): boolean =>
  value === undefined || kind !== 'element' || (isRecord(value) && value.id === id);

/** Entries as they arrive from outside — a builder's request: read whole, or none of them. */
export const readEntries = (value: unknown, document: 'schema' | 'style'): ChangeEntry[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const entries = value.flatMap((entry: unknown): ChangeEntry[] => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || entry.id === '__proto__') {
      return [];
    }

    const { id } = entry;
    const kind = KINDS[document].find(each => each === entry.kind);
    // JSON has no `undefined`, and GraphQL's `null` is a value: what is not there was not sent.
    const { before, after } = entry;
    if (!kind || (before === undefined && after === undefined) || !isOf(kind, id, before) || !isOf(kind, id, after)) {
      return [];
    }

    const op = before === undefined ? 'add' : after === undefined ? 'remove' : 'update';

    return [{ kind, id, op, ...(before === undefined ? {} : { before }), ...(after === undefined ? {} : { after }) }];
  });

  return entries.length === value.length ? entries : undefined;
};
