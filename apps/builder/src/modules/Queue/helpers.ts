import { CombinedGraphQLErrors } from '@apollo/client/core';
import { cloneDeep } from '@plitzi/plitzi-ui/helpers';

import { repointIds, SchemaActions, SchemaReducer, uniqueElementId } from '@plitzi/sdk-schema';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { diffSchema, diffStyle } from '@plitzi/sdk-shared/history';
import { StyleActions, StyleReducer } from '@plitzi/sdk-style';

import type { QueuedChange } from './QueueContext';
import type { SchemaReducerActions } from '@plitzi/sdk-schema';
import type { Element, Schema, Style } from '@plitzi/sdk-shared';
import type { ReducerActionOrigin } from '@plitzi/sdk-shared/helpers';
import type { ChangeEntry } from '@plitzi/sdk-shared/history';

/** What one queued write answered: nothing when there was nothing to send, else what the network layer reported. */
export type QueueOutcome = { success: boolean; error?: string | Error } | null;

/** A write the server did not store. Nothing sent is not a failure — there was nothing to store. */
export const writeFailed = (outcome: QueueOutcome): boolean => outcome !== null && !outcome.success;

/** The status a proxy or a server in trouble answered with; none when nothing answered. */
const statusOf = (error: string | Error | undefined): number | undefined =>
  isRecord(error) && typeof error.statusCode === 'number' ? error.statusCode : undefined;

/** The server saying it cannot answer now — a store of its own away, an update going out: it refused nothing. */
const notAnsweringNow = (error: string | Error | undefined): boolean =>
  statusOf(error) === 503 ||
  (CombinedGraphQLErrors.is(error) && error.errors.some(({ extensions }) => extensions?.code === 'UNAVAILABLE'));

/**
 * Whether sending the same write again could change the answer, and how many times it is worth it.
 *
 * A refusal the server did answer — the change would break the space, the element is not there — is its reading of that
 * very change, and it reads it the same way every time. A server in trouble is asked a few times; with nothing
 * answering at all — the connection down, or the server's stores — it is asked until they are back: what was made
 * meanwhile is only here.
 */
export const triesWorth = (outcome: QueueOutcome, inTrouble: number): number => {
  const error = outcome?.error;
  if (notAnsweringNow(error)) {
    return Infinity;
  }

  if (!writeFailed(outcome) || CombinedGraphQLErrors.is(error)) {
    return 0;
  }

  const status = statusOf(error);
  if (status !== undefined) {
    return status >= 500 || status === 408 || status === 429 ? inTrouble : 0;
  }

  if (!(error instanceof Error)) {
    return 0;
  }

  // What `fetch` throws with no answer: refused, cut or timed out.
  return error instanceof TypeError || error.name === 'AbortError' || error.name === 'TimeoutError'
    ? Infinity
    : inTrouble;
};

/** Refused because an element has its name already: somebody made another, of the same name, at the same time. */
export const nameTaken = (outcome: QueueOutcome): boolean => {
  const error = outcome?.error;

  return CombinedGraphQLErrors.is(error) && error.errors.some(({ extensions }) => extensions?.code === 'NAME_TAKEN');
};

type Addition = Extract<SchemaReducerActions, { type: 'SCHEMA_ADD_ELEMENT' | 'SCHEMA_ADD_SNIPPET' }>;

const renamedApart = (
  action: Pick<Addition, 'data' | 'initialItems'>,
  { flat, components }: Schema
): Pick<Addition, 'data' | 'initialItems'> => {
  const { data, initialItems } = cloneDeep({ data: action.data, initialItems: action.initialItems });
  const added = { ...initialItems, [data.id]: data };
  const taken = new Set(
    [flat, added, ...Object.values(components).map(component => component.flat)].flatMap(tree => Object.keys(tree))
  );
  const names = Object.fromEntries(
    Object.keys(added).map(id => {
      const free = uniqueElementId(id, name => taken.has(name));
      taken.add(free);

      return [id, free];
    })
  );
  // Read before the elements take their new names, the root's own with them.
  const rootName = names[data.id];
  repointIds(added, names);
  const { [rootName]: root, ...items } = added;

  return { data: root, initialItems: items };
};

/**
 * What was to be added, under names nobody has: each a number further, what points at one inside it following. None
 * for a change that adds no element.
 */
export const underFreeNames = (action: SchemaReducerActions, schema: Schema): SchemaReducerActions | undefined =>
  action.type === SchemaActions.SCHEMA_ADD_ELEMENT || action.type === SchemaActions.SCHEMA_ADD_SNIPPET
    ? { ...action, ...renamedApart(action, schema) }
    : undefined;

/** How long to wait before asking again: twice as long each time, a quarter of a minute at most. */
export const waitBefore = (attempt: number, first: number): number => Math.min(first * 2 ** attempt, 15_000);

/** An element as the document holds it, on a page or in a component. */
export const elementIn = ({ flat, components }: Schema, id: string): Element | undefined =>
  [flat, ...Object.values(components).map(component => component.flat)].find(tree => Object.hasOwn(tree, id))?.[id];

/** What the queue is told of: every change but its own putting back of a refused one. */
export const queueHears = (action: ReducerActionOrigin): boolean => !action.queryFailed;

type QueuedOf<K extends QueuedChange['kind']> = Extract<QueuedChange, { kind: K }>;

/**
 * The schema with a refused change taken out and every one made after it put on again: whole, the state before it took
 * those off the canvas too, though they are saved next. Each goes on from the state it is now made on, so one refused
 * in its turn puts that back and not the first.
 */
export const schemaWithout = (refused: QueuedOf<'schema'>, later: QueuedChange[]): Schema => {
  let schema = refused.prevState;
  for (const change of later) {
    if (change.kind === 'schema') {
      change.prevState = schema;
      // The reducer keeps — and freezes — what it is given, and the action is still to be sent.
      schema = SchemaReducer(schema, cloneDeep(change.action));
      change.state = schema;
    }
  }

  return schema;
};

/** `schemaWithout`, of the style. */
export const styleWithout = (refused: QueuedOf<'style'>, later: QueuedChange[]): Style => {
  let style = refused.prevState;
  for (const change of later) {
    if (change.kind === 'style') {
      change.prevState = style;
      style = StyleReducer(style, cloneDeep(change.action));
      change.state = style;
    }
  }

  return style;
};

/** What a queued change did, entity by entity: what is sent of a whole document, and put on again over another's. */
export const entriesOf = (change: QueuedChange): ChangeEntry[] =>
  change.kind === 'schema' ? diffSchema(change.prevState, change.state) : diffStyle(change.prevState, change.state);

/** One of `putOnAgain`'s: this builder's own change, over what somebody else's left. */
export const putAgain = ({ action }: QueuedChange): boolean =>
  action.fromSubscriptions === true &&
  (action.type === SchemaActions.SCHEMA_STEP || action.type === StyleActions.STYLE_STEP);

/** The change put on again, over what the document holds now: nobody's edit to save, nor to undo. */
export const putOnAgain = (change: QueuedChange): void => {
  const entries = entriesOf(change);
  if (change.kind === 'schema') {
    change.dispatch({ type: SchemaActions.SCHEMA_STEP, entries, fromSubscriptions: true });

    return;
  }

  change.dispatch({ type: StyleActions.STYLE_STEP, entries, fromSubscriptions: true });
};
