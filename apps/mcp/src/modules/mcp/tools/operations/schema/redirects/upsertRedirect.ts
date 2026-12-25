import { z } from 'zod';

import { redirectProblems, redirectTarget, withRedirect } from '@plitzi/sdk-shared/navigation';

import { empty, fail, settingsUri } from '../../../../helpers';
import { redirectStatus } from '../shared';

import type { Space } from '../../../../helpers';
import type { OpResult } from '../../../../helpers';
import type { Env } from '../../../../types';

export const upsertRedirectOp = z
  .object({
    type: z.literal('upsertRedirect'),
    from: z.string().describe('"/pricing", "/blog/{{slug}}", "/old/*"'),
    to: z.string().describe('Page id ("plans", "plans#yearly"), "/articles/{{slug}}" or https://…'),
    status: redirectStatus.optional()
  })
  .describe('Send an address no page answers on to another, or replace the redirect from it (guide: Redirects).');

export type UpsertRedirect = z.infer<typeof upsertRedirectOp>;

export const upsertRedirect = (space: Space, env: Env, op: UpsertRedirect): OpResult => {
  const redirect = {
    from: op.from,
    to: redirectTarget(space.schema, op.to),
    ...(op.status === undefined ? {} : { status: op.status })
  };
  const { redirects, replaced } = withRedirect(space.schema, redirect);
  const settings = { ...space.schema.settings, redirects };
  const at = redirects.indexOf(redirect);
  // What a page does to it — covering it, or another redirect sending it round — is the batch's to say, once it is whole.
  const problem = redirectProblems({ ...space.schema, settings }).find(
    ({ code, index }) =>
      (code === 'redirect-invalid' || code === 'redirect-target-missing') && (index === undefined || index === at)
  );
  if (problem) {
    return fail(
      problem.code === 'redirect-target-missing' ? 'missing' : 'bad-value',
      problem.code === 'redirect-target-missing' ? 'to' : 'from',
      problem.message,
      'from: an address of the site ("/pricing"); to: a page id, an address of the site or a full URL'
    );
  }

  space.schema.settings = settings;

  return { ...empty(), ...(replaced ? { updated: 1 } : { created: 1 }), staleResources: [settingsUri(env)] };
};
