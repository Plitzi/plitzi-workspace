import { defineAction } from '@plitzi/sdk-authoring';

/**
 * The page's one action, a document like any space's: one more press, counted in the space's kv. The page names it;
 * which process runs it — here, the worker — is the deployment's business.
 */
export const press = defineAction({
  id: 'press',
  name: 'Press',
  description: 'One more press, and how many there have been.',
  trigger: { type: 'call', access: 'public' },
  steps: [{ id: 'count', task: 'kv.increment', params: { key: 'presses', amount: '1' } }],
  output: '{"presses": {{ count.value }}}'
});

/**
 * How many presses there have been, said by the space's own code (`src/functions`): its step runs on the runner, and
 * what it reads of the kv the worker answers.
 */
export const report = defineAction({
  id: 'report',
  name: 'Report',
  description: 'The presses so far, in words — said by a function of the space.',
  trigger: { type: 'call', access: 'public' },
  steps: [{ id: 'say', task: 'presses.say', params: {} }],
  output: '{"said": {{ say.said|json_encode }}}'
});

/** The space's actions (`adapters.space.actions`): a real deployment reads its own store; the worker is the one process that asks. */
export const space = {
  actions: () => Promise.resolve([press, report])
};
