import { z } from 'zod';

import { keyframesNamesIn, withoutHandWrittenKeyframes } from '@plitzi/sdk-shared/style';

import { handWrittenNamed } from './upsertKeyframes';
import { empty, fail } from '../../../../helpers';
import { keyframesUri, settingsUri } from '../../../../helpers/uris';

import type { OpResult, Space } from '../../../../helpers';
import type { Env } from '../../../../types';

export const deleteKeyframesOp = z
  .object({ type: z.literal('deleteKeyframes'), name: z.string() })
  .describe('Remove a @keyframes. A class still playing it by name plays nothing: change or remove its animation too.');

export type DeleteKeyframes = z.infer<typeof deleteKeyframesOp>;

/** A keyframes removed by its name: the style's, and one written by hand in `customCss` under it (the draft's). */
export const deleteKeyframes = (space: Space, env: Env, op: DeleteKeyframes): OpResult => {
  const declared = space.style.keyframes ?? {};
  const inStyle = Object.hasOwn(declared, op.name);
  const handWritten = handWrittenNamed(space, op.name);
  if (!inStyle && !handWritten) {
    const names = [...Object.keys(declared), ...keyframesNamesIn(space.schema.settings.customCss)];

    return fail(
      'missing',
      'name',
      `The space has no keyframes "${op.name}"`,
      names.length > 0
        ? `It has ${names.map(name => `"${name}"`).join(', ')} (${keyframesUri(env)})`
        : 'It has none: upsertKeyframes declares one'
    );
  }

  if (handWritten && env.branch !== undefined) {
    return fail(
      'not-on-a-branch',
      'name',
      `"${op.name}" is written by hand in the space's customCss, which is the draft's: the branch ${env.branch} cannot take it out of it.`,
      'Remove it on the draft (leave branch out).'
    );
  }

  if (inStyle) {
    const { [op.name]: _removed, ...rest } = declared;
    space.style.keyframes = rest;
  }

  if (handWritten) {
    space.schema.settings.customCss = withoutHandWrittenKeyframes(space.schema.settings.customCss, op.name);
  }

  return { ...empty(), deleted: 1, staleResources: [keyframesUri(env), ...(handWritten ? [settingsUri(env)] : [])] };
};
