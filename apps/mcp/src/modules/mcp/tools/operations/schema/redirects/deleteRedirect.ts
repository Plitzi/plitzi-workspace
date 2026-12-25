import { z } from 'zod';

import { withoutRedirect } from '@plitzi/sdk-shared/navigation';

import { empty, fail, settingsUri } from '../../../../helpers';

import type { Space } from '../../../../helpers';
import type { OpResult } from '../../../../helpers';
import type { Env } from '../../../../types';

export const deleteRedirectOp = z
  .object({ type: z.literal('deleteRedirect'), from: z.string() })
  .describe('Remove the redirect from an address.');

export type DeleteRedirect = z.infer<typeof deleteRedirectOp>;

export const deleteRedirect = (space: Space, env: Env, op: DeleteRedirect): OpResult => {
  const { redirects, removed } = withoutRedirect(space.schema, op.from);
  if (removed.length === 0) {
    return fail('missing', 'from', `No redirect leads from "${op.from}"`, `Read ${settingsUri(env)}: redirects`);
  }

  space.schema.settings = { ...space.schema.settings, redirects };

  return { ...empty(), deleted: removed.length, staleResources: [settingsUri(env)] };
};
