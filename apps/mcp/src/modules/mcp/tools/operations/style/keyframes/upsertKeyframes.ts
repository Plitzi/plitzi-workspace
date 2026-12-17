import { z } from 'zod';

import { AuthoringError, authorKeyframes } from '@plitzi/sdk-authoring';
import { keyframesNamesIn, withoutHandWrittenKeyframes } from '@plitzi/sdk-shared/style';

import { empty, fail } from '../../../../helpers';
import { keyframesUri, settingsUri } from '../../../../helpers/uris';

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
    'Declare a @keyframes in the space’s style, or replace it whole. Global: any class plays it by name (animation-name).'
  );

export type UpsertKeyframes = z.infer<typeof upsertKeyframesOp>;

/** The keyframes written by hand in the space's `customCss` under `name`, if any. */
export const handWrittenNamed = (space: Space, name: string): boolean => {
  const css = space.schema.settings.customCss;

  return typeof css === 'string' && keyframesNamesIn(css).includes(name);
};

/**
 * A keyframes checked as authoring checks one — its name, its offsets, every property in the style vocabulary — and
 * kept in the space's style (`style.keyframes`), compiled into its stylesheet. One written by hand in `customCss` under
 * the name is this one now and leaves the CSS: kept there, it would be the one the page played. That CSS is the draft's,
 * so on a branch such a name is refused.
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

  const handWritten = handWrittenNamed(space, op.name);
  if (handWritten && env.branch !== undefined) {
    return fail(
      'not-on-a-branch',
      'name',
      `"${op.name}" is written by hand in the space's customCss, which is the draft's: the branch ${env.branch} cannot take it out of it.`,
      'Declare it on the draft (leave branch out), or give these keyframes another name.'
    );
  }

  const existed = Object.hasOwn(space.style.keyframes ?? {}, op.name) || handWritten;
  space.style.keyframes = { ...space.style.keyframes, ...authored };
  if (handWritten) {
    space.schema.settings.customCss = withoutHandWrittenKeyframes(space.schema.settings.customCss, op.name);
  }

  return {
    ...empty(),
    ...(existed ? { updated: 1 } : { created: 1 }),
    staleResources: [keyframesUri(env), ...(handWritten ? [settingsUri(env)] : [])]
  };
};
