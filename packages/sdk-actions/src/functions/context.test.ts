import { describe, expect, it } from 'vitest';

import { functionContextFor } from './context';

import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../engine/types';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * The tenant a space's code is handed: what its address named, and what its plan holds — read off the store as the
 * code starts, so a plan changed after the run was set (a job's, days later) is the one the code enforces.
 */

const CONTRACT: TenantsContract = {
  brand: {},
  plans: {
    free: { label: 'Free', features: [], default: true, seats: { included: 1 } },
    standard: {
      label: 'Standard',
      features: ['payments'],
      price: { amount: 19, currency: 'EUR', interval: 'month' },
      seats: { included: 5, price: 4, most: 20 }
    }
  },
  billing: { provider: 'stripe', credential: 'billing' }
};

const record = (overrides: Partial<ActionTenantRecord> = {}): ActionTenantRecord => ({
  id: 't-1',
  slug: 'lola',
  name: 'Lola',
  status: 'active',
  brand: {},
  plan: null,
  secrets: [],
  domains: [],
  embedSites: [],
  billing: null,
  suspension: null,
  ...overrides
});

const contextOf = (held: ActionTenantRecord | undefined, tenants = true): ActionTaskContext =>
  ({
    spaceId: 3,
    environment: 'main',
    runId: 'run-1',
    trigger: 'call',
    callerId: 'ip:1',
    tenant: { id: 't-1', slug: 'lola' },
    ...(tenants
      ? {
          tenants: {
            contract: () => Promise.resolve(CONTRACT),
            get: (id: string) => Promise.resolve(id === 't-1' ? held : undefined)
          } as unknown as ActionTenants // The code's tenant reads the contract and the record: nothing else.
        }
      : {}),
    kv: {},
    fetch,
    log: () => undefined,
    emit: () => undefined,
    signal: new AbortController().signal
  }) as unknown as ActionTaskContext; // What a function's context is built from; the rest is not read here.

describe("a function's tenant", () => {
  it('holds its plan, what it includes and its seats — those bought for it counted', async () => {
    const paying = record({
      plan: 'standard',
      billing: { provider: 'stripe', plan: 'standard', subscription: 'sub_1', status: 'active', seats: 3 }
    });

    expect((await functionContextFor(contextOf(paying), [])).tenant).toEqual({
      id: 't-1',
      slug: 'lola',
      plan: 'standard',
      features: ['payments'],
      seats: 8
    });
  });

  it('holds the default plan when given none, and what a plan it was moved off bought is not its', async () => {
    const moved = record({
      billing: { provider: 'manual', plan: 'standard', subscription: 'manual:t-1', status: 'canceled', seats: 3 }
    });

    expect((await functionContextFor(contextOf(moved), [])).tenant).toEqual({
      id: 't-1',
      slug: 'lola',
      plan: 'free',
      features: [],
      seats: 1
    });
  });

  it('holds nothing of a tenant the store no longer has, nor on a server that keeps none', async () => {
    const bare = { id: 't-1', slug: 'lola', features: [] };

    expect((await functionContextFor(contextOf(undefined), [])).tenant).toEqual(bare);
    expect((await functionContextFor(contextOf(record(), false), [])).tenant).toEqual(bare);
  });
});
