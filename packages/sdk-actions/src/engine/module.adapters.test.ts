import { describe, expect, it } from 'vitest';

import { createActionsModule } from './module';

import type { ActionEntry } from '@plitzi/sdk-shared';

/**
 * The engine a process that serves no pages builds itself (`createActionsModule`): over the space's adapter, as a server
 * is given it — each document checked as it is read — and never without a way to read the space's actions.
 */

const QUOTE: ActionEntry = {
  id: 'quote',
  document: {
    name: 'quote',
    nodes: {
      start: {
        id: 'start',
        title: 'start',
        type: 'trigger',
        action: 'call',
        params: { access: 'public' },
        preview: {},
        elementId: null,
        beforeNode: '',
        afterNode: 'out',
        flowId: 'flow',
        enabled: true
      },
      out: {
        id: 'out',
        title: 'out',
        type: 'task',
        action: 'flow.output',
        params: { values: '{"total": 3}' },
        preview: {},
        elementId: null,
        beforeNode: 'start',
        afterNode: '',
        flowId: 'flow',
        enabled: true
      }
    }
  }
};

describe('createActionsModule', () => {
  it('runs the actions the space answers', async () => {
    const module = createActionsModule({
      adapters: { space: { action: (_spaceId, id) => Promise.resolve(id === QUOTE.id ? QUOTE : undefined) } },
      jobs: false
    });

    const result = await module.runAction({
      entry: QUOTE,
      input: {},
      callerId: 'user:1',
      spaceId: 1,
      environment: 'main',
      trigger: 'call',
      runId: 'r'
    });

    expect(result.output).toEqual({ total: 3 });
  });

  it('is refused without a way to read the space’s actions', () => {
    expect(() => createActionsModule({ adapters: { space: {} }, jobs: false })).toThrow(
      "createActionsModule runs a space's actions, and was given no way to read them: adapters.space.action"
    );
  });
});
