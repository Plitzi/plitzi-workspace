import { describe, expect, it } from 'vitest';

import { tenantHooksOutside } from './tenantEvents';
import { createMemoryJobQueue } from '../jobs/memoryQueue';

import type { ActionEntry, ElementInteraction } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * A tenant's hooks started from outside any run — a deployment's console changing a tenant: queued as the platform's
 * tasks queue them, in the tenant they are about, or said when they cannot be.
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

const NOTICE: ActionEntry = {
  id: 'salon-notice',
  document: {
    name: 'salon-notice',
    nodes: {
      start: node('start', { type: 'trigger', action: 'later', afterNode: 'work' }),
      work: node('work', { action: 'test.work' })
    }
  }
};

const CONTRACT: TenantsContract = { brand: {}, hooks: { suspended: 'salon-notice', served: 'missing' } };

const ACME = { id: 't-1', slug: 'acme', name: 'Acme' };

describe('tenant hooks outside a run', () => {
  it('queue the hook’s action in the tenant it is about, with what happened', async () => {
    const queue = createMemoryJobQueue();
    const logs: string[] = [];
    const hooks = tenantHooksOutside(
      { queue: () => queue, lookups: { getAction: () => Promise.resolve(NOTICE) }, maxAttempts: 3 },
      { spaceId: 7, environment: 'production' },
      line => logs.push(line)
    );
    await hooks.fire(CONTRACT, ACME, 'suspended', { reason: 'manual', note: 'Fraud' });

    const { jobs } = await queue.listJobs({ spaceIds: [7], status: 'pending', limit: 10, offset: 0 });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      environment: 'production',
      target: { kind: 'action', name: 'salon-notice', trigger: 'later', tenant: { id: 't-1', slug: 'acme' } },
      input: { event: 'suspended', reason: 'manual', note: 'Fraud', tenant: ACME }
    });
    expect(logs).toEqual([]);
  });

  it('start nothing for an event the contract names no action for, and say a hook that cannot be set', async () => {
    const queue = createMemoryJobQueue();
    const logs: string[] = [];
    const hooks = tenantHooksOutside(
      { queue: () => queue, lookups: { getAction: () => Promise.resolve(undefined) }, maxAttempts: 3 },
      { spaceId: 7, environment: 'main' },
      line => logs.push(line)
    );
    await hooks.fire(CONTRACT, ACME, 'reported');
    await hooks.fire(CONTRACT, ACME, 'served', { after: 'manual' });

    expect((await queue.listJobs({ spaceIds: [7], status: 'pending', limit: 10, offset: 0 })).jobs).toEqual([]);
    expect(logs).toEqual([
      'The served hook of the tenant "acme" (missing) did not run: Action "missing" is not one of this space\'s'
    ]);
  });

  it('say so on a server that runs no jobs', async () => {
    const logs: string[] = [];
    const hooks = tenantHooksOutside(
      { queue: () => undefined, lookups: { getAction: () => Promise.resolve(NOTICE) }, maxAttempts: 3 },
      { spaceId: 7, environment: 'main' },
      line => logs.push(line)
    );
    await hooks.fire(CONTRACT, ACME, 'suspended');

    expect(logs).toEqual([
      'The suspended hook of the tenant "acme" (salon-notice) did not run: this server runs no jobs'
    ]);
  });
});
