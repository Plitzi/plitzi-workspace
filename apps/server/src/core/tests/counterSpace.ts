import type { ActionEntry, ElementInteraction, Schema } from '@plitzi/sdk-shared';

/**
 * A space of one page whose one element is a server provider fed by an action (`count`, a render trigger reading
 * `visits`), and the call that changes it (`bump`): what proves a render reads what a call wrote, wherever each runs.
 */

const node = (id: string, overrides: Partial<ElementInteraction> = {}): ElementInteraction => ({
  id,
  title: id,
  type: 'task',
  action: '',
  params: {},
  preview: {},
  elementId: null,
  beforeNode: '',
  afterNode: '',
  flowId: 'flow',
  enabled: true,
  ...overrides
});

const action = (id: string, trigger: 'call' | 'render', task: string): ActionEntry => ({
  id,
  document: {
    name: id,
    nodes: {
      start: node('start', { type: 'trigger', action: trigger, params: { access: 'public' }, afterNode: 'step' }),
      step: node('step', {
        action: task,
        params: { key: 'visits', amount: '1' },
        beforeNode: 'start',
        afterNode: 'out'
      }),
      out: node('out', { action: 'flow.output', params: { values: '{"value": {{ step.value }}}' }, beforeNode: 'step' })
    }
  }
});

export const actions = [action('bump', 'call', 'kv.increment'), action('count', 'render', 'kv.get')];

/** The channel `announce` speaks on: one the server alone publishes on, any page may hear. */
export const CHANNELS = { 'scores:{id}': { access: { mode: 'public' }, publish: 'server' } } as const;

/** A call that says something on a channel — what proves a run's publish reaches the pages, wherever it runs. */
export const announce: ActionEntry = {
  id: 'announce',
  document: {
    name: 'announce',
    nodes: {
      start: node('start', { type: 'trigger', action: 'call', params: { access: 'public' }, afterNode: 'say' }),
      say: node('say', {
        action: 'realtime.publish',
        params: { topic: 'scores:1', type: 'score', data: '{"points": 7}' },
        beforeNode: 'start',
        afterNode: 'out'
      }),
      out: node('out', { action: 'flow.output', params: { values: '{}' }, beforeNode: 'say' })
    }
  }
};

export const schema: Schema = {
  flat: {
    home: {
      id: 'home',
      attributes: { slug: '', folder: '', default: true },
      definition: { type: 'page', label: 'home', rootId: 'root', items: ['counter'], styleSelectors: { base: '' } }
    },
    counter: {
      id: 'counter',
      attributes: { action: 'count' },
      definition: {
        type: 'apiContainer',
        label: 'counter',
        rootId: 'root',
        items: [],
        styleSelectors: { base: '' },
        runtime: 'server'
      }
    }
  },
  pages: ['home'],
  pageFolders: [],
  definition: { name: 'test', permanentUrl: 'test' },
  variables: [],
  settings: { customCss: '' },
  rsc: { enabled: true }
} as unknown as Schema;
