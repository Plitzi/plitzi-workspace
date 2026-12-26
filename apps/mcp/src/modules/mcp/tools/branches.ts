import { z } from 'zod';

import { despiteTests, reason } from './shared/reason';
import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';

/**
 * A space's branches, for an agent as for a person: listed, one compared with the draft, made, brought up to the
 * draft, merged into it and removed — through the platform's own rules (the plan, who may design the space, a merge
 * only once a review approves the branch as it is, with no conflict). Working on one is every other tool's `branch`.
 */

const notWired = { done: false, reason: 'This deployment keeps no branches for its spaces' } as const;

export const branchesTool = defineTool({
  name: 'plitzi_branches',
  title: 'Space branches',
  description:
    'The space’s branches, or one compared with the draft, made from it, brought up to it, merged into it (once a ' +
    'review approves it) or removed. Work on one by naming it as `branch`. Merge and remove only when asked.',
  inputShape: {
    action: z.enum(['compare', 'create', 'update', 'merge', 'remove']).optional().describe('Left out: the list'),
    name: z.string().optional().describe('e.g. "new-pricing"'),
    choices: z
      .record(z.string(), z.enum(['branch', 'main']))
      .optional()
      .describe('`update`: conflict key → side kept'),
    close: z.boolean().optional().describe('`merge`: false keeps it open'),
    despiteTests,
    reason
  },
  access: 'write',
  documents: false,
  run: async ({ action, name, choices = {}, close = true, despiteTests: despite }, ctx: ToolContext) => {
    if (!ctx.branches) {
      return notWired;
    }

    if (action === undefined) {
      return { branches: await ctx.branches.list() };
    }

    if (name === undefined) {
      return { done: false, reason: `\`${action}\` needs the branch’s \`name\`` };
    }

    switch (action) {
      case 'compare':
        return ctx.branches.compare(name);
      case 'create':
        return ctx.branches.create(name);
      case 'update':
        return ctx.branches.update(name, choices);
      case 'merge':
        return ctx.branches.merge(name, { close, ...(despite ? { despiteTests: despite } : {}) });
      case 'remove':
        return ctx.branches.remove(name);
    }
  }
});
