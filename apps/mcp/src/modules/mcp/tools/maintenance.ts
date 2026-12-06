import { z } from 'zod';

import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';

/**
 * A space's maintenance, for an agent as for a person: where each environment stands, put under maintenance — its
 * visitors drawn its maintenance page, nothing of it run — and opened again. Begun only where the version the
 * environment shows its visitors has its maintenance page; its own people are drawn it too.
 */

const notWired = { done: false, reason: 'This deployment keeps no maintenance for its spaces' } as const;

export const maintenanceTool = defineTool({
  name: 'plitzi_maintenance',
  title: 'Space maintenance',
  description:
    'Each environment’s maintenance — or `on`: its visitors see its maintenance page (503) and nothing of it runs; ' +
    'refused unless the version shown there has one. `off` opens it. Live at once: only when asked.',
  inputShape: {
    action: z.enum(['on', 'off']).optional().describe('Left out: the status'),
    environment: z.enum(['main', 'development', 'staging', 'production']).optional().describe('For `on`/`off`'),
    message: z.string().optional().describe('`on`: what visitors are told'),
    until: z.string().optional().describe('`on`: expected end: ISO 8601, or 30m, 2h')
  },
  access: 'write',
  documents: false,
  run: async ({ action, environment, message, until }, ctx: ToolContext) => {
    if (!ctx.maintenance) {
      return notWired;
    }

    if (action === undefined) {
      return { environments: await ctx.maintenance.status() };
    }

    if (environment === undefined) {
      return { done: false, reason: `\`${action}\` needs the \`environment\` it is for` };
    }

    return action === 'on'
      ? ctx.maintenance.begin({
          environment,
          ...(message === undefined ? {} : { message }),
          ...(until === undefined ? {} : { until })
        })
      : ctx.maintenance.end(environment);
  }
});
