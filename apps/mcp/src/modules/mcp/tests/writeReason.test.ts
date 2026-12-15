import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, vi } from 'vitest';

import { CHANGE_REASON_MAX } from '@plitzi/sdk-shared/history';

import { emptySpace } from '../helpers';
import { createMcpServer } from '../server';

import type { SSRAdapters, SSRWriteContext } from '@plitzi/sdk-kernel/types';
import type { Schema } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

/**
 * A space an agent may write for the member it acts for — the schema it starts from given — each save of its schema
 * seen with what it was saved under. One connection reads the space once, as one request does.
 */
const connect = async (schema: Schema = emptySpace().schema) => {
  const saveSchema = vi.fn<
    (spaceId: number, place: WorkingPlace, schema: Schema, write: SSRWriteContext) => Promise<void>
  >(() => Promise.resolve());
  const adapters: Partial<SSRAdapters> = {
    authoring: {
      schema: { get: () => Promise.resolve(schema), save: saveSchema },
      style: { get: () => Promise.resolve(emptySpace().style) }
    }
  };
  const server = await createMcpServer({
    adapters,
    getGrant: () => Promise.resolve({ spaceId: 9, scope: 'agent', userId: 4, canWrite: true, client: 'Claude' })
  });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const apply = async (extra: Record<string, unknown> = {}) =>
    JSON.stringify(
      await client.callTool({
        name: 'plitzi_apply',
        arguments: { operations: [{ type: 'upsertPage', ref: 'home', slug: 'home' }], ...extra }
      })
    );

  const setAttributes = async (extra: Record<string, unknown> = {}) =>
    JSON.stringify(
      await client.callTool({
        name: 'plitzi_set_attributes',
        arguments: { ref: 'greeting', set: { content: 'Hello' }, ...extra }
      })
    );

  /** What the last save was made under, and what it saved. */
  const written = (): SSRWriteContext | undefined => saveSchema.mock.calls.at(-1)?.[3];
  const saved = (): Schema | undefined => saveSchema.mock.calls.at(-1)?.[2];

  return { saveSchema, apply, setAttributes, written, saved };
};

describe('what the person asked an agent for', () => {
  it('is saved with the change, under the member and the application that wrote it', async () => {
    const space = await connect();

    await space.apply({ reason: '  Add a home page for the launch  ' });

    const { batch, ...write } = space.written() ?? { batch: '' };

    expect(batch).not.toBe('');
    expect(write).toEqual({ userId: 4, client: 'Claude', reason: 'Add a home page for the launch' });
  });

  it('is left out when the agent says none', async () => {
    const space = await connect();

    await space.apply();

    const { batch, ...write } = space.written() ?? { batch: '' };

    expect(batch).not.toBe('');
    expect(write).toEqual({ userId: 4, client: 'Claude' });
  });

  it('is saved with a change an intent tool makes, as with plitzi_apply', async () => {
    const first = await connect();
    await first.apply({
      operations: [
        { type: 'upsertPage', ref: 'home', slug: 'home' },
        { type: 'upsertElement', pageRef: 'home', element: { ref: 'greeting', type: 'text', props: { content: 'Hi' } } }
      ]
    });
    const space = await connect(first.saved());

    await space.setAttributes({ reason: 'Say hello on the home page' });

    expect(space.saveSchema).toHaveBeenCalledTimes(1);
    expect(space.written()).toMatchObject({ reason: 'Say hello on the home page' });
  });

  it('refuses one longer than a line, saving nothing', async () => {
    const space = await connect();

    const refused = await space.apply({ reason: 'x'.repeat(CHANGE_REASON_MAX + 1) });

    expect(refused).toContain('reason');
    expect(space.saveSchema).not.toHaveBeenCalled();
  });
});
