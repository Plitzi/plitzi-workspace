import { describe, expect, it } from 'vitest';

import { actionLookupsOf } from './configSeam';
import { createActionsModule } from './module';

import type { ActionEntry, SpaceRevision } from '@plitzi/sdk-shared';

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
      "createActionsModule runs a space's actions, and was given no way to read them: adapters.space.actions (or action)"
    );
  });
});

describe('the space a run reads, as every server reads it', () => {
  const published = { environment: 'production' as const, revision: 0 };

  it('runs the actions of a space that gives their list alone, finding one by its id', async () => {
    const lookups = actionLookupsOf({ actions: () => Promise.resolve([QUOTE]) });

    expect(await lookups.getAction(1, 'quote')).toEqual(QUOTE);
    expect(await lookups.getAction(1, 'missing')).toBeUndefined();
    expect(() =>
      createActionsModule({ adapters: { space: { actions: () => Promise.resolve([QUOTE]) } }, jobs: false })
    ).not.toThrow();
  });

  it('reads a domain that follows its environment at the environment’s latest revision, and nothing where none is', async () => {
    const asked: SpaceRevision[] = [];
    const latest: { revision: number | undefined } = { revision: 4 };
    const lookups = actionLookupsOf({
      latestRevision: () => Promise.resolve(latest.revision),
      actions: (_spaceId, at) => {
        asked.push(at);

        return Promise.resolve([QUOTE]);
      }
    });

    expect(await lookups.getAction(1, 'quote', published)).toEqual(QUOTE);
    expect(asked).toEqual([{ environment: 'production', revision: 4 }]);
    expect(await lookups.revisionOf?.(1, published)).toEqual({ environment: 'production', revision: 4 });

    latest.revision = undefined;
    expect(await lookups.getAction(1, 'quote', { ...published })).toBeUndefined();
    expect(await lookups.listActions?.(1, { ...published })).toEqual([]);
    expect(asked).toHaveLength(1);
  });
});
