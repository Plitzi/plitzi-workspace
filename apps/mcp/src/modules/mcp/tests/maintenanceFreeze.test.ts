import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { emptySpace } from '../helpers';
import { MAINTENANCE_FREEZE_CODE } from '../maintenanceFreeze';
import { createMcpServer } from '../server';

import type { SSRAdapters } from '@plitzi/sdk-kernel/types';
import type { SpaceMaintenanceStatus } from '@plitzi/sdk-shared';

/** The deployment's maintenance, as this process last read it: off unless a test turns it on. */
const deployment = vi.hoisted(() => ({ on: false }));

vi.mock('@plitzi/sdk-kernel/maintenance', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-kernel/maintenance')>()),
  maintenanceNow: () => (deployment.on ? { on: true, since: '2026-12-06T10:00:00.000Z' } : { on: false })
}));

afterEach(() => {
  deployment.on = false;
});

/** A space an agent may write, whose environments stand as `held` says — each write, and each end, seen. */
const connect = async (held: () => Promise<SpaceMaintenanceStatus[]>) => {
  const saveSchema = vi.fn(() => Promise.resolve());
  const end = vi.fn(() => Promise.resolve({ done: true as const, status: { environment: 'production' as const } }));
  const adapters: Partial<SSRAdapters> = {
    authoring: {
      schema: { get: () => Promise.resolve(emptySpace().schema), save: saveSchema },
      style: { get: () => Promise.resolve(emptySpace().style) },
      maintenance: {
        status: held,
        begin: () => Promise.reject(new Error('not asked here')),
        end
      }
    }
  };
  const server = await createMcpServer({
    adapters,
    getGrant: () => Promise.resolve({ spaceId: 9, scope: 'agent', userId: 4, canWrite: true })
  });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const apply = async () =>
    JSON.stringify(
      await client.callTool({
        name: 'plitzi_apply',
        arguments: { operations: [{ type: 'upsertPage', ref: 'home', slug: 'home' }] }
      })
    );
  const endIt = async () =>
    JSON.stringify(
      await client.callTool({ name: 'plitzi_maintenance', arguments: { action: 'off', environment: 'production' } })
    );

  return { saveSchema, end, apply, endIt };
};

const UNDER: SpaceMaintenanceStatus[] = [
  { environment: 'production', maintenance: { since: '2026-12-06T10:00:00.000Z' } },
  { environment: 'main' }
];

describe('an agent while the space is under maintenance', () => {
  it('changes nothing of it, saying why — and may still end it', async () => {
    const space = await connect(() => Promise.resolve(UNDER));

    const refused = await space.apply();
    expect(refused).toContain(MAINTENANCE_FREEZE_CODE);
    expect(refused).toContain('This space is under maintenance (production)');
    expect(space.saveSchema).not.toHaveBeenCalled();

    expect(await space.endIt()).not.toContain(MAINTENANCE_FREEZE_CODE);
    expect(space.end).toHaveBeenCalledWith(9, 'production', expect.anything());
  });

  it('writes as before once no environment is under one', async () => {
    const space = await connect(() => Promise.resolve([{ environment: 'production' }]));

    expect(await space.apply()).not.toContain(MAINTENANCE_FREEZE_CODE);
    expect(space.saveSchema).toHaveBeenCalled();
  });

  it('changes nothing where whether it is under one cannot be read', async () => {
    const space = await connect(() => Promise.reject(new Error('Mongo timed out')));

    expect(await space.apply()).toContain('could not be read (Mongo timed out)');
    expect(space.saveSchema).not.toHaveBeenCalled();
  });
});

describe('an agent while the deployment is under maintenance', () => {
  // Reached with the operator's token: a person looks at the release, an agent writes nothing — ending a space's own
  // maintenance included.
  it('writes nothing, whoever it acts for', async () => {
    deployment.on = true;
    const space = await connect(() => Promise.resolve([{ environment: 'production' }]));

    expect(await space.apply()).toContain('Plitzi is under maintenance');
    expect(await space.endIt()).toContain(MAINTENANCE_FREEZE_CODE);
    expect(space.saveSchema).not.toHaveBeenCalled();
    expect(space.end).not.toHaveBeenCalled();
  });
});
