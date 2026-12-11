import { revertSchema, revertStyle } from './revert';

import type { HistorySchema, HistoryStyle } from './diff';
import type { ChangeEntry } from './types';

/**
 * A document carried forward through changes made elsewhere — a branch's, merged into the draft: each entry's entity
 * put as the change left it. The inverse of `revertSchema` / `revertStyle`, read through them: taking back the inverted
 * change is making it, so `applySchema(before, diffSchema(before, after))` is `after`.
 */

/** A change turned around: what it added, removed; what it removed, added; an update, the other way. */
export const invertEntry = (entry: ChangeEntry): ChangeEntry => {
  const { before, after, ...rest } = entry;
  const op = entry.op === 'add' ? 'remove' : entry.op === 'remove' ? 'add' : 'update';

  return {
    ...rest,
    op,
    ...(after === undefined ? {} : { before: after }),
    ...(before === undefined ? {} : { after: before })
  };
};

/** The key a change's entity is named by across documents: `element:hero`, `selector:btn`. */
export const entryKey = (entry: Pick<ChangeEntry, 'kind' | 'id'>): string => `${entry.kind}:${entry.id}`;

export const applySchema = <S extends Partial<HistorySchema>>(schema: S, entries: readonly ChangeEntry[]): S =>
  revertSchema(schema, entries.map(invertEntry));

export const applyStyle = <S extends Partial<HistoryStyle>>(style: S, entries: readonly ChangeEntry[]): S =>
  revertStyle(style, entries.map(invertEntry));
