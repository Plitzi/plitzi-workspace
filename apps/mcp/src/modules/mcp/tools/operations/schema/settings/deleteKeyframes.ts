import { z } from 'zod';

import { keyframesNamesIn, withKeyframesCss, withoutHandWrittenKeyframes } from '@plitzi/sdk-shared/style';

import { keyframesOf } from './upsertKeyframes';
import { empty, fail } from '../../../../helpers';
import { settingsUri } from '../write';

import type { OpResult, Space } from '../../../../helpers';
import type { Env } from '../../../../types';

export const deleteKeyframesOp = z
  .object({ type: z.literal('deleteKeyframes'), name: z.string() })
  .describe('Remove a @keyframes. A class still playing it by name plays nothing: change or remove its animation too.');

export type DeleteKeyframes = z.infer<typeof deleteKeyframesOp>;

export const deleteKeyframes = (space: Space, env: Env, op: DeleteKeyframes): OpResult => {
  const { keyframes, customCss } = keyframesOf(space);
  // Declared in the block, or written by hand in the CSS: either is the space's keyframes of that name.
  const written = keyframesNamesIn(customCss);
  if (!Object.hasOwn(keyframes, op.name) && !written.includes(op.name)) {
    const names = [...Object.keys(keyframes), ...written];

    return fail(
      'missing',
      'name',
      `The space has no keyframes "${op.name}"`,
      names.length > 0
        ? `It has ${names.map(name => `"${name}"`).join(', ')} (${settingsUri(env)}, \`keyframes\`)`
        : 'It has none: upsertKeyframes declares one'
    );
  }

  const { [op.name]: _removed, ...rest } = keyframes;
  space.schema.settings.customCss = withKeyframesCss(withoutHandWrittenKeyframes(customCss, op.name), rest);

  return { ...empty(), deleted: 1, staleResources: [settingsUri(env)] };
};
