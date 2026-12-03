import { describe, expect, it } from 'vitest';

import { actionsModuleFor } from './moduleFor';

import type { ActionTenantStore } from './types';
import type { EngineServerConfig } from '../types';

const space = { action: () => Promise.resolve(undefined) };

const configWith = (action: Record<string, unknown>): EngineServerConfig =>
  ({ adapters: { space }, action }) as unknown as EngineServerConfig;

/** The module is optional by contract; every test here gives the space's actions, so an absent one is the test failing. */
const moduleFrom = (action: Record<string, unknown>) => {
  const module = actionsModuleFor(configWith(action));
  if (!module) {
    throw new Error('the space’s actions were given, so a module was expected');
  }

  return module;
};

const answer = { runId: 'run-1', status: 'completed' as const, output: { ok: true } };

const begin = {
  spaceId: 1,
  actionId: 'quote',
  callerId: 'user:1',
  input: {},
  idempotencyKey: 'delivery-1',
  ttlMs: 10_000
};

/**
 * The module is built in ONE place from a deployment's config, and every field it drops is a documented setting
 * that silently does nothing. That is the failure this file exists to catch: the type declares it, the docs promise
 * it, and only a test that goes through this function can tell whether it arrives.
 */
describe('actionsModuleFor', () => {
  it('is inert without the space’s actions: nothing to read means nothing to run', () => {
    expect(actionsModuleFor({ adapters: {} })).toBeUndefined();
  });

  // Regression: the seam dropped the tenants' store, and a server given its tenants offered no `tenant.*` task — a
  // product's support page and its sign-up answered "No server task is registered as tenant.list".
  it('offers the tenant tasks where the deployment keeps tenants, and only there', () => {
    // Only its presence turns them on; no task runs here.
    const store = {} as ActionTenantStore;
    const serving = actionsModuleFor({
      ...configWith({}),
      adapters: { space, tenants: { store } }
    }); // The fields `actionsModuleFor` reads: the space's actions and the server's tenants.

    expect(serving?.registry.get('tenant.list')).toBeDefined();
    expect(serving?.registry.get('tenant.setStatus')).toBeDefined();
    expect(moduleFrom({}).registry.get('tenant.list')).toBeUndefined();
  });

  it('hands the same module to everyone that asks for one config', () => {
    const config = configWith({});

    expect(actionsModuleFor(config)).toBe(actionsModuleFor(config));
  });

  it('carries the replay window through to the guards', async () => {
    const module = moduleFrom({ idempotency: { replayTtlMs: 60_000 } });
    const run = await module.guards.begin(begin);
    await module.guards.end(run, answer);

    await expect(module.guards.replay(begin)).resolves.toEqual(answer);
  });

  it('leaves replay off when the deployment did not ask for it', async () => {
    const module = moduleFrom({});
    const run = await module.guards.begin(begin);
    await module.guards.end(run, answer);

    await expect(module.guards.replay(begin)).resolves.toBeUndefined();
  });

  it('carries the concurrency ceilings through', async () => {
    const module = moduleFrom({ concurrency: { perSpace: 1 } });
    await module.guards.begin({ ...begin, idempotencyKey: 'a' });

    await expect(module.guards.begin({ ...begin, idempotencyKey: 'b' })).rejects.toThrow(/Too many/);
  });

  // Dropped here, a space's runs never stopped at its plan's allowance on a page server or a worker — only where a
  // deployment built the module itself — and a load round past it ran every one.
  it('carries the paywall on runs through', async () => {
    const entry = {
      id: 'quote',
      document: {
        name: 'Quote',
        nodes: {
          start: {
            id: 'start',
            title: 'start',
            type: 'trigger' as const,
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
            type: 'task' as const,
            action: 'flow.output',
            params: { values: '{"ok": true}' },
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
    const module = moduleFrom({
      admitRun: () => Promise.resolve('This space has used the 150 action runs its plan includes')
    });

    await expect(
      module.runAction({
        entry,
        input: {},
        callerId: 'user:1',
        spaceId: 1,
        environment: 'main',
        trigger: 'call',
        runId: 'r'
      })
    ).rejects.toMatchObject({ reason: 'quota', message: 'This space has used the 150 action runs its plan includes' });
  });
});
