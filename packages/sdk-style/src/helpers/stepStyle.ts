import { isRecord } from '@plitzi/sdk-shared/helpers';
import { applyStyle, diffStyle, sameValue, settleEntries } from '@plitzi/sdk-shared/history';

import processSelector from './processSelector';
import { generateCache } from '../StyleHelper';

import type { Style, StyleItem } from '@plitzi/sdk-shared';
import type { ChangeEntry } from '@plitzi/sdk-shared/history';

const SELECTORS: readonly ChangeEntry['kind'][] = ['selector', 'globalStyle', 'idStyle'];

export const isSelectorEntry = (entry: ChangeEntry): boolean => SELECTORS.includes(entry.kind);

/** A selector both sides changed, its rule of each display mode compiled from the attributes they come to. */
export const compiledEntry = (entry: ChangeEntry): ChangeEntry => ({
  ...entry,
  after: Object.fromEntries(
    Object.entries(isRecord(entry.after) ? entry.after : {}).map(([mode, item]) => {
      // What `diffStyle` holds of a selector is its item on each display mode.
      const styleItem = item as StyleItem;

      return [mode, { ...styleItem, cache: processSelector(styleItem) }];
    })
  )
});

/** The change made to the style as it is now (`stepSchema`), its stylesheet compiled again. */
export const stepStyle = <S extends Style>(style: S, entries: readonly ChangeEntry[]): S => {
  const asked = new Map(entries.map(entry => [`${entry.kind}:${entry.id}`, entry.after]));
  const settled = settleEntries(diffStyle({}, style), entries).entries.map(entry =>
    entry.after !== undefined &&
    isSelectorEntry(entry) &&
    !sameValue(entry.after, asked.get(`${entry.kind}:${entry.id}`))
      ? compiledEntry(entry)
      : entry
  );
  const next = applyStyle(style, settled);

  return { ...next, cache: generateCache(next) };
};

/** The parts of the change somebody else changed since (`schemaClashes`). */
export const styleClashes = (style: Style, entries: readonly ChangeEntry[]): ChangeEntry[] =>
  settleEntries(diffStyle({}, style), entries).clashes;
