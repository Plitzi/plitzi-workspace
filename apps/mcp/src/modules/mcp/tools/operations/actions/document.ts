import { z } from 'zod';

/**
 * The shared vocabulary of an action document, as the agent writes it.
 *
 * A mirror of `ActionDocument` rather than a looser bag: what the agent sends is what the server stores and the
 * runner executes, so a field it cannot express is a field it cannot author. Every shape here is registered in
 * schemaIds.ts — they appear in two ops each, and an inlined copy is paid for in every request of every
 * conversation, so the prose is kept as short as it can be while still saying what a choice DOES.
 */
export const actionField = z
  .object({
    type: z.enum(['text', 'number', 'boolean', 'date', 'json', 'file']),
    required: z.boolean().optional(),
    defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
    label: z.string().optional(),
    maxLength: z.number().optional(),
    min: z.number().optional(),
    max: z.number().optional()
  })
  .describe('One typed value; a text past maxLength, a number outside min/max is refused');

export const actionNode = z
  .object({
    id: z.string(),
    title: z.string(),
    type: z.enum(['trigger', 'task']).describe('A trigger heads a chain; the rest are tasks'),
    action: z
      .string()
      .describe(
        'A trigger names its KIND — call | webhook | schedule | later | render | custom — and one action may have ' +
          'several, one per kind, each heading a chain. A task names "<namespace>.<action>" from ' +
          'plitzi://actions/{env}/tasks. A browser step (setState, navigate) cannot run here'
      ),
    params: z
      .record(z.string(), z.unknown())
      .default({})
      .describe(
        "A task: that task's params. A trigger: `access` — who may start it: public | session | role (with " +
          '`permissions`, comma separated); every kind but schedule and later needs it. `input` — the fields a caller may ' +
          'send, by name, each an ActionField; undeclared ones are DROPPED. webhook: `signatureCredential`, the ' +
          'credential its signature is checked with. schedule: `cron` (UTC) or with a `timezone`. render: ' +
          '`cacheSeconds`. custom: `name`'
      ),
    afterNode: z.string().default('').describe('Id of the next step; empty ends the chain'),
    beforeNode: z.string().default(''),
    enabled: z.boolean().default(true).describe('On a trigger: whether that way in is open. No trigger open, no run'),
    when: z.unknown().optional().describe('Rule group; the step is skipped when it does not match'),
    // Lives on the shared step rather than on a patch-only variant: `.extend()` builds a NEW schema, which drops
    // the $ref and pastes this whole shape into the tool listing a second time (measured: it is the difference
    // between fitting the listing budget and blowing it).
    remove: z.boolean().optional().describe('patchAction only: drop this step')
  })
  .describe('One step of the flow');

export const actionLimits = z
  .object({
    timeoutMs: z.number().optional(),
    streamTimeoutMs: z.number().optional(),
    maxNodes: z.number().optional(),
    maxRequests: z.number().optional(),
    maxResponseBytes: z.number().optional(),
    maxRunBytes: z.number().optional()
  })
  .describe('Ceilings for one run; may only TIGHTEN what the deployment allows');
