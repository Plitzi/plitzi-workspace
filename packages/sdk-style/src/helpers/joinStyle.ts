import { isRecord } from '@plitzi/sdk-shared/helpers';
import { applyStyle, diffStyle, joinEntries, sameValue } from '@plitzi/sdk-shared/history';

import { compiledEntry, isSelectorEntry } from './stepStyle';
import { generateCache } from '../StyleHelper';

import type { Style } from '@plitzi/sdk-shared';
import type { HistoryStyle, Joined, KeepSide } from '@plitzi/sdk-shared/history';

/**
 * A space's style that went two ways from one, joined (`joinSchema`): a class both sides changed keeps both sides'
 * properties, and the stylesheet is compiled again — the one the site and the canvas draw.
 */
export const joinStyle = <S extends Style>(
  base: Partial<HistoryStyle>,
  mine: Partial<HistoryStyle>,
  theirs: S,
  keep: KeepSide
): Joined<S> => {
  const [byMine, byTheirs] = [diffStyle(base, mine), diffStyle(base, theirs)];
  const asMade = new Map(byMine.map(entry => [`${entry.kind}:${entry.id}`, entry.after]));
  const { entries, clashes } = joinEntries(byMine, byTheirs, keep);
  const next = applyStyle(
    theirs,
    entries.map(entry =>
      isSelectorEntry(entry) &&
      isRecord(entry.after) &&
      !sameValue(entry.after, asMade.get(`${entry.kind}:${entry.id}`))
        ? compiledEntry(entry)
        : entry
    )
  );

  return { document: { ...next, cache: generateCache(next) }, clashes };
};
