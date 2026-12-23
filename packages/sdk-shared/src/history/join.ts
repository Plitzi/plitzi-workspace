import { entryKey } from './apply';
import { fieldChanges } from './describe';
import { sameValue } from './diff';
import { mergeValue } from './merge';
import { DERIVED } from './step';

import type { ChangeEntry, ChangeKind } from './types';

/**
 * Two documents that went their own way from one — a branch and the draft, a save and the one that came before it —
 * joined: what only one side changed is that side's, part by part, and where both changed the very same thing a side is
 * asked for (`keep`). `mine` is what is brought, `theirs` the document it is brought into.
 */

export type JoinSide = 'mine' | 'theirs';

/** A part both sides changed, and what each left there. */
export type ClashPart = { path: string; mine?: unknown; theirs?: unknown };

/** One thing both sides changed to a different end: what each did, and the parts they disagree on, when it has any. */
export type JoinClash = {
  kind: ChangeKind;
  id: string;
  mine: ChangeEntry[];
  theirs: ChangeEntry[];
  parts: ClashPart[];
};

export type KeepSide = (clash: JoinClash) => JoinSide;

export type Joined<T> = { document: T; clashes: JoinClash[] };

/** Written from the rest of the entity, or said as the tree: never a part a person chooses. */
const UNSAID = new Set(['cache', 'items', 'rootId']);

const related = (a: string, b: string): boolean => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);

/** The parts of one entity both sides left different, each of them changed by both. */
export const clashParts = (base: unknown, mine: unknown, theirs: unknown): ClashPart[] => {
  const [byMine, byTheirs] = [fieldChanges(base, mine), fieldChanges(base, theirs)];
  const changedBy = (changes: { path: string }[], path: string) => changes.some(change => related(change.path, path));

  return fieldChanges(mine, theirs)
    .filter(({ path }) => changedBy(byMine, path) && changedBy(byTheirs, path))
    .filter(({ path }) => !UNSAID.has(path.split('.').at(-1) ?? ''))
    .map(({ path, before, after }) => ({ path, mine: before, theirs: after }));
};

/** An entity as it goes from one value to another, or none when it stays as it is. */
export const entryOf = (kind: ChangeKind, id: string, before: unknown, after: unknown): ChangeEntry[] => {
  if (sameValue(before, after)) {
    return [];
  }

  return [
    {
      kind,
      id,
      op: before === undefined ? 'add' : after === undefined ? 'remove' : 'update',
      ...(before === undefined ? {} : { before }),
      ...(after === undefined ? {} : { after })
    }
  ];
};

/**
 * Entities that stand by themselves — a class, a token, a variable, a setting — joined: `mine` and `theirs` as each
 * side's changes since the base, answered as what is to change in `theirs`.
 */
export const joinEntries = (
  mine: readonly ChangeEntry[],
  theirs: readonly ChangeEntry[],
  keep: KeepSide
): { entries: ChangeEntry[]; clashes: JoinClash[] } => {
  const byKey = new Map(theirs.map(entry => [entryKey(entry), entry]));
  const clashes: JoinClash[] = [];
  const entries = mine.flatMap(entry => {
    const other = byKey.get(entryKey(entry));
    if (!other) {
      return [entry];
    }

    const { kind, id, before: base } = entry;
    const derived = DERIVED[kind];
    const joined = mergeValue(base, entry.after, other.after, derived);
    if (!joined.clash) {
      return entryOf(kind, id, other.after, joined.value);
    }

    const parts = clashParts(base, entry.after, other.after);
    const clash = { kind, id, mine: [entry], theirs: [other], parts };
    clashes.push(clash);

    return entryOf(
      kind,
      id,
      other.after,
      keep(clash) === 'mine' ? joined.value : mergeValue(base, other.after, entry.after, derived).value
    );
  });

  return { entries, clashes };
};
