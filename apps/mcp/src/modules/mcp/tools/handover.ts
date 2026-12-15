import { z } from 'zod';

import { branchEnvironment, branchNameOf, isBranchEnvironment } from '@plitzi/sdk-shared/branches';
import { REVIEW_STATUSES } from '@plitzi/sdk-shared/reviews';

import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';

/**
 * A space's reviews, deliveries and decisions, for an agent: where each review stands and who said what, a review
 * asked for — of a snapshot, or a branch as it is now — a snapshot's delivery notes, read and written for the person,
 * and the decisions kept with the space. Never a verdict, never a delivery: approving and handing a version over are a
 * person's.
 */

const notWired = {
  done: false,
  reason: 'This deployment keeps no reviews, deliveries nor decisions for its spaces'
} as const;

const environment = z.string().describe('The snapshot’s environment; a branch’s is main');
const branch = z.string().describe('A branch as it is now, by name — apart from its environment');

/**
 * The version a review is of, as the platform keeps it: a snapshot's environment, or a branch's documents. Named
 * apart, as the builder says them — a branch is made from `main`, never an environment of its own.
 */
const versionOf = (asked: { environment?: string; branch?: string }): string | { refused: string } | undefined => {
  if (asked.branch === undefined) {
    return isBranchEnvironment(asked.environment)
      ? { refused: `A branch is named apart: { branch: "${branchNameOf(asked.environment)}" }` }
      : asked.environment;
  }

  if (asked.environment !== undefined && asked.environment !== 'main') {
    return { refused: `A branch is made from main: "${asked.branch}" is not one of ${asked.environment}` };
  }

  return branchEnvironment(asked.branch);
};

/** A review as the agent reads it: a branch's said by its name, its environment main. */
const asRead = (review: VersionReview) =>
  isBranchEnvironment(review.environment)
    ? { ...review, environment: 'main', branch: branchNameOf(review.environment) }
    : review;

export const reviewsTool = defineTool({
  name: 'plitzi_reviews',
  title: 'Space reviews',
  description:
    'The reviews of the space’s versions: status, who said what, what each waits for. `request` asks one of a snapshot ' +
    'or a branch as it is now. Answer changes asked for by making them, then asking again with a `note`. Never approve.',
  inputShape: {
    action: z.enum(['request']).optional().describe('Left out: the reviews'),
    environment: environment.optional(),
    branch: branch.optional(),
    status: z.enum(REVIEW_STATUSES).optional().describe('Only these'),
    revision: z.number().int().positive().optional().describe('`request`: its latest when left out'),
    reviewers: z.array(z.string()).optional().describe('`request`: names of people who may approve'),
    note: z.string().optional().describe('`request`: what to look at, or what changed')
  },
  access: 'write',
  documents: false,
  run: async ({ action, environment: env, branch: name, status, revision, reviewers, note }, ctx: ToolContext) => {
    if (!ctx.reviews) {
      return notWired;
    }

    const asked = versionOf({ environment: env, branch: name });
    if (typeof asked === 'object') {
      return { done: false, reason: asked.refused };
    }

    if (action === undefined) {
      const reviews = await ctx.reviews.list({
        ...(asked === undefined ? {} : { environment: asked }),
        ...(status === undefined ? {} : { status })
      });

      return { reviews: reviews.map(asRead) };
    }

    if (asked === undefined) {
      return { done: false, reason: '`request` needs the `environment` of the snapshot, or the `branch`, to review' };
    }

    const outcome = await ctx.reviews.request({
      environment: asked,
      ...(revision === undefined ? {} : { revision }),
      ...(reviewers === undefined ? {} : { reviewers }),
      ...(note === undefined ? {} : { note })
    });

    return outcome.done ? { ...outcome, review: asRead(outcome.review) } : outcome;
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

export const decisionsTool = defineTool({
  name: 'plitzi_decisions',
  title: 'Space decisions',
  description:
    'Decisions kept with the space: what was decided, why, by whom. Read them before changing what one is about; ' +
    'with `title` and `body`, write one for the person (`id` changes one). Never remove one.',
  inputShape: {
    id: z.string().optional().describe('The decision to change; left out, a new one'),
    title: z.string().optional().describe('What was decided, in a line'),
    body: z.string().optional().describe('Why, and what it rules out'),
    pageId: z.string().optional().describe('The page it is about'),
    elementId: z.string().optional().describe('The element it is about')
  },
  access: 'write',
  documents: false,
  run: async ({ id, title, body, pageId, elementId }, ctx: ToolContext) => {
    if (!ctx.decisions) {
      return notWired;
    }

    if (title === undefined && body === undefined) {
      return id === undefined
        ? { decisions: await ctx.decisions.list() }
        : { done: false, reason: 'Changing a decision writes it whole: give its `title` and `body`' };
    }

    if (title === undefined || body === undefined) {
      return { done: false, reason: 'A decision is a `title` (what was decided) and a `body` (why): give both' };
    }

    const about = {
      ...(pageId === undefined ? {} : { pageId }),
      ...(elementId === undefined ? {} : { elementId })
    };

    return ctx.decisions.write({
      ...(id === undefined ? {} : { id }),
      title,
      body,
      ...(pageId === undefined && elementId === undefined ? {} : { about })
    });
  }
});
