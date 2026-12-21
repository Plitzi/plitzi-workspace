import { CombinedGraphQLErrors } from '@apollo/client/core';
import { cloneDeep } from '@plitzi/plitzi-ui/helpers';

import { SchemaReducer } from '@plitzi/sdk-schema';
import { StyleReducer } from '@plitzi/sdk-style';

import type { QueuedChange } from './QueueContext';
import type { Schema, Style } from '@plitzi/sdk-shared';
import type { ReducerActionOrigin } from '@plitzi/sdk-shared/helpers';

/** What one queued write answered: nothing when there was nothing to send, else what the network layer reported. */
export type QueueOutcome = { success: boolean; error?: string | Error } | null;

/** A write the server did not store. Nothing sent is not a failure — there was nothing to store. */
export const writeFailed = (outcome: QueueOutcome): boolean => outcome !== null && !outcome.success;

/**
 * Whether sending the same write again could change the answer.
 *
 * Only when the server never answered: a refusal it did answer — the change would break the space, the element is not
 * there — is its reading of that very change, and it reads it the same way every time.
 */
export const worthRetrying = (outcome: QueueOutcome): boolean =>
  writeFailed(outcome) && !CombinedGraphQLErrors.is(outcome?.error);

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
