import { SchemaActions } from '@plitzi/sdk-schema';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { diffSchema, diffStyle, sameValue, schemaClashes, settleEntries } from '@plitzi/sdk-shared/history';
import { StyleActions, styleClashes } from '@plitzi/sdk-style';

import type { UndoableChange } from './UndoableContext';
import type { Schema, Style } from '@plitzi/sdk-shared';
import type { ChangeEntry } from '@plitzi/sdk-shared/history';

type Step = 'undo' | 'redo';

/** A step back or forth through a change: what it does, entity by entity, and the way to do it. */
export const stepOf = (change: UndoableChange, step: Step): { entries: ChangeEntry[]; dispatch: () => void } => {
  if (change.kind === 'schema') {
    const [from, to] = step === 'undo' ? [change.nextState, change.prevState] : [change.prevState, change.nextState];
    const entries = diffSchema(from, to);

    return { entries, dispatch: () => change.dispatch({ type: SchemaActions.SCHEMA_STEP, entries, step }) };
  }

  const [from, to] = step === 'undo' ? [change.nextState, change.prevState] : [change.prevState, change.nextState];
  const entries = diffStyle(from, to);

  return { entries, dispatch: () => change.dispatch({ type: StyleActions.STYLE_STEP, entries, step }) };
};

/** What the step would take from somebody else: the entities whose very part they changed after it. */
export const changedSince = (
  kind: UndoableChange['kind'],
  entries: readonly ChangeEntry[],
  now: { schema: Schema; style: Style }
): ChangeEntry[] => (kind === 'schema' ? schemaClashes(now.schema, entries) : styleClashes(now.style, entries));

/** Whether a step would change anything of the document: nothing, once what it takes back or forth is no longer there. */
export const hasEffect = (change: UndoableChange, step: Step, now: Schema | Style): boolean => {
  const { entries } = stepOf(change, step);
  // `change.kind` says which of the two documents `now` is.
  const held = change.kind === 'schema' ? diffSchema({}, now as Schema) : diffStyle({}, now as Style);

  return settleEntries(held, entries).entries.some(({ before, after }) => !sameValue(before, after));
};

/** An entity as the panels call it: an element by its label, a class, a token or a font by its name. */
const nameOf = ({ kind, id, before, after }: ChangeEntry): string => {
  const value = after ?? before;
  const definition = kind === 'element' && isRecord(value) ? value.definition : undefined;

  return isRecord(definition) && typeof definition.label === 'string' && definition.label ? definition.label : id;
};

export const clashNotice = (clashes: readonly ChangeEntry[], step: Step): string => {
  const [first] = clashes;
  const rest = clashes.length > 1 ? ` and ${String(clashes.length - 1)} more` : '';

  return `Someone changed “${nameOf(first)}”${rest} after you. Your change was not ${step === 'undo' ? 'undone' : 'redone'}: it would take theirs away.`;
};
