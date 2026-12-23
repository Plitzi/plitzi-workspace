import { createHash } from 'node:crypto';

import type { ValidationError } from '../../types';
import type { RefusalCode } from '@plitzi/sdk-shared/refusals';

/**
 * The same batch refused again — an agent going round in circles, which a model is not trusted to notice. Counted per
 * process, as a hint and never a lock: a call that lands on another worker only loses the hint, and a batch is run
 * however often it was refused, since what refused it may be put right meanwhile without a word of it changing — the
 * person moved to the plan it asked for, a colleague added the page it names.
 */

const WINDOW_MS = 10 * 60 * 1000;

const KEPT = 500;

const refused = new Map<string, { count: number; at: number }>();

/** One batch, by where it was sent and what it holds. */
export const batchKey = (scope: string, operations: unknown): string =>
  `${scope}:${createHash('sha256').update(JSON.stringify(operations)).digest('hex')}`;

/** How many times this batch was refused lately — before this one. */
export const timesRefused = (key: string, now = Date.now()): number => {
  const entry = refused.get(key);

  return entry && now - entry.at < WINDOW_MS ? entry.count : 0;
};

/** Refusals the same batch may get past as it is: the platform did not answer, or what it writes over had moved on. */
const PASSING: readonly RefusalCode[] = ['unanswered', 'changed-since'];

/** Whether what refused the batch is the batch's own, so sending it again as it is goes round in circles. */
export const isItsOwn = (errors: readonly ValidationError[]): boolean =>
  errors.some(({ code }) => !PASSING.includes(code));

/** The batch was refused once more. */
export const noteRefused = (key: string, now = Date.now()): void => {
  refused.set(key, { count: timesRefused(key, now) + 1, at: now });
  if (refused.size > KEPT) {
    const oldest = refused.keys().next().value;
    if (oldest !== undefined) {
      refused.delete(oldest);
    }
  }
};

/** The batch went through: what was refused before no longer counts. */
export const forgetRefused = (key: string): void => {
  refused.delete(key);
};

export const AGAIN =
  'This batch was refused before. Sending it again as it is will not change the answer until what the errors name does: ' +
  'change it — plitzi_describe_operation { type } gives an operation’s fields, a hint its way out — or stop and ' +
  'ask the person.';

export const REPEATED = {
  error: 'repeated',
  message:
    'This exact batch was refused three times or more. Stop sending it: change what the errors name, or ask the person.'
} satisfies { error: RefusalCode; message: string };
