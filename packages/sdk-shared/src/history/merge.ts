import { sameValue } from './diff';
import { isRecord } from '../helpers/isRecord';

/** A value both sides changed, settled — and whether they changed the very same part, where `mine` was taken. */
export type Merged = { value: unknown; clash: boolean };

export const isNameList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string') && new Set(value).size === value.length;

const reordered = (base: readonly string[], list: readonly string[]): boolean => {
  const [inBase, inList] = [new Set(base), new Set(list)];

  return !sameValue(
    base.filter(name => inList.has(name)),
    list.filter(name => inBase.has(name))
  );
};

/** What `change` did to `base` — names taken out, names put in beside a neighbour — done to `onto`. */
export const patchNames = (base: readonly string[], change: readonly string[], onto: readonly string[]): string[] => {
  const [was, kept] = [new Set(base), new Set(change)];
  const next = onto.filter(name => !was.has(name) || kept.has(name));
  change.forEach((name, index) => {
    if (was.has(name) || next.includes(name)) {
      return;
    }

    const before = change.slice(0, index).findLast(other => next.includes(other));
    const after = change.slice(index + 1).find(other => next.includes(other));
    const at =
      before !== undefined ? next.indexOf(before) + 1 : after !== undefined ? next.indexOf(after) : next.length;
    next.splice(at, 0, name);
  });

  return next;
};

/** Two changes to one list of names — an element's children, the pages' order: both hold, but for two new orders. */
export const mergeNames = (base: readonly string[], mine: readonly string[], theirs: readonly string[]): Merged => {
  if (!reordered(base, mine)) {
    return { value: patchNames(base, mine, theirs), clash: false };
  }

  return { value: patchNames(base, theirs, mine), clash: reordered(base, theirs) };
};

/**
 * A value changed on both sides since `base`, part by part: what only one side changed is that side's, a list of names
 * takes both sides' additions and removals, and a part both changed differently is a clash, `mine` taken. A key named in
 * `derived` is written from the others: never a clash, and whoever asks writes it again.
 */
export const mergeValue = (
  base: unknown,
  mine: unknown,
  theirs: unknown,
  derived: ReadonlySet<string> = new Set()
): Merged => {
  if (sameValue(theirs, base) || sameValue(mine, theirs)) {
    return { value: mine, clash: false };
  }

  if (sameValue(mine, base)) {
    return { value: theirs, clash: false };
  }

  if (isRecord(base) && isRecord(mine) && isRecord(theirs)) {
    const value: Record<string, unknown> = {};
    let clash = false;
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      // An object neither had — the first bindings of an element, given on both sides — is both sides' parts.
      const from = base[key] === undefined && isRecord(mine[key]) && isRecord(theirs[key]) ? {} : base[key];
      const part = mergeValue(from, mine[key], theirs[key], derived);
      clash ||= part.clash && !derived.has(key);
      if (part.value !== undefined) {
        value[key] = part.value;
      }
    }

    return { value, clash };
  }

  if (isNameList(base) && isNameList(mine) && isNameList(theirs)) {
    return mergeNames(base, mine, theirs);
  }

  return { value: mine, clash: true };
};
