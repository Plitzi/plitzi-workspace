import { z } from 'zod';

import { CHANGE_REASON_MAX } from '@plitzi/sdk-shared/history';

/**
 * What the person asked the agent for, on every tool that saves a document: kept with the change it makes and shown to
 * their team in the builder's Activity. The server reads it off the call before the tool runs (`writeOf`); a call this
 * refuses saves nothing, since the tool then writes nothing.
 */
export const reason = z
  .string()
  .trim()
  .min(1)
  .max(CHANGE_REASON_MAX)
  .optional()
  .describe('The person’s request, in a line');

/**
 * Why a publish or a merge goes on with the space's tests failing, or not played: the person's own call, kept with it
 * and shown to their team.
 */
export const despiteTests = z
  .string()
  .trim()
  .min(1)
  .max(CHANGE_REASON_MAX)
  .optional()
  .describe('Only when the person says to go on with its tests not passing: their why');

/**
 * The comment thread a change answers, on every tool that saves a document: kept with the change, so the thread shows
 * what was done for it and the person reviewing it sees exactly that.
 */
export const threadId = z.string().trim().min(1).optional().describe('The comment thread this answers');
