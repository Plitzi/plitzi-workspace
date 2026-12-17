import { z } from 'zod';

import { AuthoringError, authorKeyframes } from '@plitzi/sdk-authoring';
import { splitKeyframesCss, withKeyframesCss, withoutHandWrittenKeyframes } from '@plitzi/sdk-shared/style';

import { empty, fail } from '../../../../helpers';
import { settingsUri } from '../write';

import type { OpResult, Space } from '../../../../helpers';
import type { Env } from '../../../../types';

/** `path/to/file.ts:42: `, as authoring's `callSite` writes it before a refusal. */
const CALL_SITE = /^\S+\.[cm]?[jt]sx?:\d+: /;

const frameRules = z.record(z.string(), z.union([z.string(), z.number()]));

export const upsertKeyframesOp = z
  .object({
    type: z.literal('upsertKeyframes'),
    name: z.string().describe('What `animation-name` plays it by; not starting with `plitzi-`'),
    frames: z
      .record(z.string(), frameRules)
      .describe("Each frame by its offset — `from`, `to`, `'50%'`, `'0%, 100%'` — and its CSS, as a class's is written")
  })
  .describe(
    'Declare a @keyframes the space’s classes play by name (animation-name), or replace it whole. Global: any class may play it.'
  );

export type UpsertKeyframes = z.infer<typeof upsertKeyframesOp>;

/** The space's `customCss` read apart: its keyframes, and the rest of it as it was. */
export const keyframesOf = (space: Space): ReturnType<typeof splitKeyframesCss> => {
  const current = space.schema.settings.customCss;

  return splitKeyframesCss(typeof current === 'string' ? current : '');
};

/**
 * A keyframes checked as authoring checks one — its name, its offsets, every property in the style vocabulary — and
 * kept in the block at the top of `customCss` where every surface reads keyframes (`withKeyframesCss`).
 */
export const upsertKeyframes = (space: Space, env: Env, op: UpsertKeyframes): OpResult => {
  let authored;
  try {
    authored = authorKeyframes({ [op.name]: op.frames });
  } catch (error) {
    if (!(error instanceof AuthoringError)) {
      throw error;
    }

    // Authoring leads a refusal with the place in the author's file it was written at — here, this file: left out.
    const reason = error.reason.replace(CALL_SITE, '');

    return fail('bad-value', 'frames', reason, 'Fix what the message names and send the operation again.');
  }

  const { keyframes, customCss } = keyframesOf(space);
  // One written by hand under the name is this one now: left in the CSS, after the block, it would be the one played.
  const own = withoutHandWrittenKeyframes(customCss, op.name);
  const existed = Object.hasOwn(keyframes, op.name) || own !== customCss.trim();
  space.schema.settings.customCss = withKeyframesCss(own, { ...keyframes, ...authored });

  return { ...empty(), ...(existed ? { updated: 1 } : { created: 1 }), staleResources: [settingsUri(env)] };
};
