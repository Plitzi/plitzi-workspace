import { describe, expect, it } from 'vitest';

import { readRequestMessage } from './messages';
import { FUNCTIONS_PROTOCOL, invocationContextOf } from './protocol';

import type { FunctionInvocationContext } from './protocol';

const LIMITS = { cpuMs: 100, wallMs: 1000, memoryMb: 64, outputBytes: 1024, calls: 10 };

const invoke = (context: Record<string, unknown>) =>
  JSON.stringify({
    type: 'invoke',
    protocol: FUNCTIONS_PROTOCOL,
    bundleId: 'b1',
    invocation: { kind: 'task', name: 'probe.run', params: {}, context },
    limits: LIMITS
  });

const FACTS = { spaceId: 1, environment: 'main', runId: 'r', trigger: 'render', callerId: 'ip:127.0.0.1' } as const;

const contextRead = (context: Record<string, unknown>) => {
  const message = readRequestMessage(invoke(context));

  return message?.type === 'invoke' ? message.invocation.context : undefined;
};

describe('the facts of a run, as the runner reads them off its invocation', () => {
  /** A space serving many tenants: its code reads `ctx.tenant` in the sandbox as it does in process. */
  it('keeps the tenant the run is for and what its plan holds — nothing else of it', () => {
    expect(
      contextRead({
        ...FACTS,
        tenant: {
          id: 't-1',
          slug: 'lola',
          plan: 'standard',
          features: ['payments', 7],
          seats: 8,
          brand: { name: 'Lola' }
        }
      })
    ).toEqual({
      ...FACTS,
      tenant: { id: 't-1', slug: 'lola', plan: 'standard', features: ['payments'], seats: 8 }
    });
    // Seats that are not a count are none: the code holds the plan to no number it was not given.
    expect(contextRead({ ...FACTS, tenant: { id: 't-1', slug: 'lola', seats: 2.5 } })).toEqual({
      ...FACTS,
      tenant: { id: 't-1', slug: 'lola', features: [] }
    });
  });

  it('drops a tenant that is not one, and keeps the run', () => {
    expect(contextRead({ ...FACTS, tenant: { id: 1, slug: 'lola' } })).toEqual(FACTS);
    expect(contextRead({ ...FACTS, tenant: 'lola' })).toEqual(FACTS);
  });

  it('keeps the tenant beside the person who asked', () => {
    const user = { id: 7, username: 'ana', email: 'ana@example.com', verified: true, permissions: [], roles: [] };

    expect(contextRead({ ...FACTS, user, tenant: { id: 't-1', slug: 'lola', features: [] } })).toEqual({
      ...FACTS,
      user,
      tenant: { id: 't-1', slug: 'lola', features: [] }
    });
  });
});

describe('the facts a run sends with each invocation', () => {
  it('are the contract’s, the tenant among them — and nothing else the run holds', () => {
    const run = {
      ...FACTS,
      tenant: { id: 't-1', slug: 'lola', plan: 'pro', features: ['team'], seats: 15 },
      kv: {},
      log: () => undefined
    } satisfies FunctionInvocationContext & Record<string, unknown>;

    expect(invocationContextOf(run)).toEqual({
      ...FACTS,
      tenant: { id: 't-1', slug: 'lola', plan: 'pro', features: ['team'], seats: 15 }
    });
    expect(invocationContextOf(FACTS)).toEqual(FACTS);
  });
});
