import { defineFunctions } from '@plitzi/sdk-runtime';

import type { FunctionTask } from '@plitzi/sdk-runtime';

/**
 * The space's own code, written as any space's is (`docs/en/functions.md`): it runs in the runner's sandbox, and what
 * it asks of `ctx` — the presses counted in the space's kv here — the worker holding the run answers.
 */
const say: FunctionTask<Record<string, never>> = {
  namespace: 'presses',
  action: 'say',
  title: 'Say the Presses',
  description: 'How many presses there have been, said in words.',
  params: {},
  run: async (_params, ctx) => {
    const presses = await ctx.kv.get('presses');
    const count = typeof presses === 'number' ? presses : 0;

    return { said: count === 1 ? 'Pressed once' : `Pressed ${String(count)} times` };
  }
};

export default defineFunctions({ tasks: [say] });
