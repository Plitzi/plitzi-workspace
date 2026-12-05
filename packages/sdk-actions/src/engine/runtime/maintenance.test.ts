import { afterEach, describe, expect, it, vi } from 'vitest';

import { watchMaintenance } from '@plitzi/sdk-kernel/maintenance';
import { defineFunctions } from '@plitzi/sdk-shared/functions';

import { ActionRunError } from './errors';
import { actionsModuleOf } from '../module';

import type { MaintenanceState } from '@plitzi/sdk-kernel/maintenance';
import type { ActionEntry, Environment, ElementInteraction, SpaceMaintenance } from '@plitzi/sdk-shared';

/**
 * Under maintenance nothing of a space runs, whoever asks and however it is reached — the engine's own refusal, under
 * every transport, for a deployment's own trigger too: the space's (its owner's, one environment of it) and the
 * deployment's (Plitzi's, every space at once).
 */

const node = (id: string, overrides: Partial<ElementInteraction>): ElementInteraction => ({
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

const WRITE: ActionEntry = {
  id: 'write',
  document: {
    name: 'Write',
    nodes: {
      start: node('start', { type: 'trigger', action: 'call', params: { access: 'public' }, afterNode: 'count' }),
      count: node('count', { action: 'kv.increment', params: { key: 'writes', amount: '1' } })
    }
  }
};

const stops: (() => void)[] = [];

afterEach(() => {
  stops.splice(0).forEach(stop => stop());
});

/** A module whose space 1 is under maintenance in `held`'s environment, while `held` says so. */
const engine = (held: { environment?: Environment }) => {
  const route = vi.fn(() => new Response('ran'));
  const getMaintenance = (spaceId: number, environment: Environment): Promise<SpaceMaintenance | undefined> =>
    Promise.resolve(
      spaceId === 1 && environment === held.environment
        ? { since: '2026-12-05T10:00:00Z', message: 'Moving the oven' }
        : undefined
    );
  const module = actionsModuleOf({
    lookups: { getAction: () => Promise.resolve(WRITE), getMaintenance },
    functions: { native: [defineFunctions({ routes: { 'POST /note': route } })] }
  });
  const run = (environment: Environment = 'main') =>
    module.runAction({
      entry: WRITE,
      input: {},
      callerId: 'owner',
      user: { id: 7, username: 'owner', email: 'owner@example.com', verified: true, permissions: [], roles: [] },
      spaceId: 1,
      environment,
      trigger: 'call',
      runId: `run-${String(Math.random())}`
    });
  const callRoute = async (environment: Environment = 'main') => {
    const handler = await module.routeFor(
      { spaceId: 1, environment, callerId: 'owner', signal: new AbortController().signal },
      'POST',
      '/note'
    );

    return (await handler?.handle(new Request('https://space.example/fn/note', { method: 'POST' })))?.response;
  };

  return { module, route, run, callRoute };
};

describe('a run of a space under maintenance', () => {
  it('is refused before anything runs, saying why — whoever asks — and only in that environment', async () => {
    const test = engine({ environment: 'main' });

    const refused = await test.run().catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(ActionRunError);
    expect(refused).toMatchObject({ reason: 'maintenance', message: 'Moving the oven' });
    expect(await test.module.kv(1, 'main').get('writes')).toBeUndefined();

    // Another environment of the same space is not under it.
    expect((await test.run('staging')).status).toBe('completed');
  });

  it('is a function’s route answered 503 in words, its code never started', async () => {
    const test = engine({ environment: 'main' });
    const answered = await test.callRoute();

    expect(answered?.status).toBe(503);
    expect(answered?.headers.get('retry-after')).toBe('300');
    expect(await answered?.json()).toEqual({ error: 'Moving the oven', reason: 'maintenance' });
    expect(test.route).not.toHaveBeenCalled();
    expect((await test.callRoute('staging'))?.status).toBe(200);
  });

  it('runs as before once it is over', async () => {
    const held: { environment?: Environment } = { environment: 'main' };
    const test = engine(held);
    delete held.environment;

    expect((await test.run()).status).toBe('completed');
    expect(await test.module.kv(1, 'main').get('writes')).toBe(1);
  });
});

describe('a run under the deployment’s maintenance', () => {
  it('is refused for every space, until it is over', async () => {
    let state: MaintenanceState = { on: true, since: '2026-12-05T10:00:00Z', message: 'Release 0.40' };
    const watch = watchMaintenance(
      { where: 'test', read: () => Promise.resolve(state), write: () => Promise.resolve() },
      { everyMs: 10 }
    );
    stops.push(watch.stop);
    await watch.ready;
    const test = engine({});

    await expect(test.run()).rejects.toMatchObject({ reason: 'maintenance', message: 'Release 0.40' });
    expect((await test.callRoute())?.status).toBe(503);
    expect(test.route).not.toHaveBeenCalled();

    state = { on: false };
    await vi.waitFor(async () => {
      expect((await test.run()).status).toBe('completed');
    });
  });
});
