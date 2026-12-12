import { z } from 'zod';

import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';

/**
 * A space's reviews and deliveries, for an agent: where each review stands and who said what, a review asked for — of
 * a snapshot, or a branch as it is now — and a snapshot's delivery notes, read and written for the person. Never a
 * verdict, never a delivery: approving and handing a version over are a person's.
 */

const notWired = { done: false, reason: 'This deployment keeps no reviews nor deliveries for its spaces' } as const;

const environment = z.string().describe('An environment, or `branch:<name>`');

export const reviewsTool = defineTool({
  name: 'plitzi_reviews',
  title: 'Space reviews',
  description:
    'The reviews of the space’s versions: status, who said what, what each waits for. `request` asks one of a snapshot ' +
    'or a branch as it is now. Answer changes asked for by making them, then asking again with a `note`. Never approve.',
  inputShape: {
    action: z.enum(['request']).optional().describe('Left out: the reviews'),
    environment: environment.optional(),
    status: z.enum(['open', 'approved', 'changes-requested', 'withdrawn']).optional().describe('Only these'),
    revision: z.number().int().positive().optional().describe('`request`: its latest when left out'),
    reviewers: z.array(z.string()).optional().describe('`request`: names of people who may approve'),
    note: z.string().optional().describe('`request`: what to look at, or what changed')
  },
  access: 'write',
  documents: false,
  run: async ({ action, environment: asked, status, revision, reviewers, note }, ctx: ToolContext) => {
    if (!ctx.reviews) {
      return notWired;
    }

    if (action === undefined) {
      return {
        reviews: await ctx.reviews.list({
          ...(asked === undefined ? {} : { environment: asked }),
          ...(status === undefined ? {} : { status })
        })
      };
    }

    if (asked === undefined) {
      return { done: false, reason: '`request` needs the `environment` of the version to review' };
    }

    return ctx.reviews.request({
      environment: asked,
      ...(revision === undefined ? {} : { revision }),
      ...(reviewers === undefined ? {} : { reviewers }),
      ...(note === undefined ? {} : { note })
    });
  }
});

export const deliveriesTool = defineTool({
  name: 'plitzi_deliveries',
  title: 'Space deliveries',
  description:
    'The versions delivered with their notes — or a snapshot’s delivery notes: written for it, or drafted off the ' +
    'version. `notes` writes them for the person, who marks it delivered — never you.',
  inputShape: {
    environment: z.enum(['development', 'staging', 'production']).optional().describe('The snapshot’s'),
    revision: z.number().int().positive().optional().describe('The snapshot'),
    notes: z.string().optional().describe('The snapshot’s notes, whole')
  },
  access: 'write',
  documents: false,
  run: async ({ environment: asked, revision, notes }, ctx: ToolContext) => {
    if (!ctx.deliveries) {
      return notWired;
    }

    if (asked === undefined || revision === undefined) {
      return notes === undefined
        ? { deliveries: await ctx.deliveries.list() }
        : { done: false, reason: '`notes` are written for a snapshot: name its `environment` and `revision`' };
    }

    return notes === undefined
      ? ctx.deliveries.notes({ environment: asked, revision })
      : ctx.deliveries.write({ environment: asked, revision, notes });
  }
});
