import { describe, expect, it, vi } from 'vitest';

import { notingWrites } from './kvWrites';
import { actionsModuleOf } from '../module';
import { createKvStore } from './kvStore';
import { createMemoryKv } from './memoryKv';

import type { SpaceDataChange } from '@plitzi/sdk-kernel/engine';
import type { ElementInteraction } from '@plitzi/sdk-shared';

describe('a run’s store, telling what it wrote', () => {
  it('tells every call that changed what it keeps, and none that read or wrote nothing', async () => {
    const wrote = vi.fn();
    const kv = notingWrites(createKvStore(createMemoryKv()), wrote);

    await kv.get('a');
    await kv.listRange('list');
    expect(wrote).not.toHaveBeenCalled();

    await kv.set('a', 1);
    await kv.increment('n', 1);
    await kv.delete('a');
    expect(wrote).toHaveBeenCalledTimes(3);

    // A swap that lost its race, a change that answered nothing, an entry that was not there: nothing written.
    expect(await kv.swap('b', 'not what it holds', 2)).toBe(false);
    await kv.change('c', () => undefined);
    expect(await kv.listRemove('list', 'missing')).toBe(false);
    expect(wrote).toHaveBeenCalledTimes(3);

    expect(await kv.swap('b', undefined, 2)).toBe(true);
    await kv.change('c', () => 'kept');
    await kv.listPut('list', { id: 'x', score: 1, value: 'v' });
    expect(wrote).toHaveBeenCalledTimes(6);
  });
});

/** A flow writing the space's data: a key of the run's tenant, when it runs for one. */
const writing = (trigger: 'call' | 'render', tenant?: { id: string; slug: string }) => {
  const changes: SpaceDataChange[] = [];
  const actions = actionsModuleOf({
    lookups: { getAction: () => Promise.resolve(undefined) },
    onDataChanged: change => changes.push(change)
  });
  const step = (id: string, action: string, params: Record<string, unknown>, afterNode = ''): ElementInteraction => ({
    id,
    title: id,
    type: id === 'start' ? 'trigger' : 'task',
    action,
    params,
    preview: {},
    elementId: null,
    beforeNode: '',
    afterNode,
    flowId: 'flow',
    enabled: true
  });
  const run = actions.runAction({
    entry: {
      id: 'save-menu',
      document: {
        name: 'Save the menu',
        nodes: {
          start: step('start', trigger === 'render' ? 'render' : 'call', { access: 'public' }, 'save'),
          save: step('save', 'kv.set', { key: 'menu', value: 'soup' }, 'again'),
          again: step('again', 'kv.set', { key: 'menu-at', value: 'now' })
        }
      }
    },
    input: {},
    callerId: 'ip:198.51.100.7',
    spaceId: 4,
    environment: 'production',
    trigger,
    runId: `save-${trigger}`,
    ...(tenant ? { tenant } : {})
  });

  return { run, changes };
};

// A salon's menu saved by its action stayed off its page until the page's data was kept no more: nothing told the
// page server the space's data had changed (Turnero).
describe('a space’s data written by a run', () => {
  it('is told with its space, environment and tenant, once for each write', async () => {
    const { run, changes } = writing('call', { id: 't-1', slug: 'lola' });
    expect((await run).status).toBe('completed');

    expect(changes).toEqual([
      { spaceId: 4, environment: 'production', tenant: 'lola' },
      { spaceId: 4, environment: 'production', tenant: 'lola' }
    ]);
  });

  it('is the space’s, every tenant’s, from a run for none', async () => {
    const { run, changes } = writing('call');
    await run;

    expect(changes[0]).toEqual({ spaceId: 4, environment: 'production' });
  });

  // What a page shows is what it read: a page counting its views would drop itself on every one.
  it('is not told of a render’s run', async () => {
    const { run, changes } = writing('render');
    const result = await run;

    expect(result.status, JSON.stringify(result.error)).toBe('completed');
    expect(changes).toEqual([]);
  });
});
